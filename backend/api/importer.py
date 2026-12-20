from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from datetime import datetime
from sqlmodel import Session
from database import get_session
from models import TravelEvent, EventMedia, Trip
from sqlmodel import select, col
import json
from typing import List
from datetime import date
from sqlalchemy.orm import selectinload
from utils.route_csv import import_csv_rows
from utils.route_excel import template, MIME
from utils.import_plan import CITIES, plan_import
from fastapi.responses import StreamingResponse
from xml.etree.ElementTree import ParseError
import csv

router = APIRouter(prefix="/data", tags=["data"])

@router.post("/csv")
def import_csv(file: UploadFile = File(...), trip_id: int | None = None, session: Session = Depends(get_session)):
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(400, "CSV 파일을 선택하세요.")
    try:
        return import_csv_rows(file.file, file.filename, session, trip_id)
    except ValueError as exc:
        session.rollback()
        raise HTTPException(400, str(exc)) from exc


@router.get("/export/json")
async def export_json(
    start_date: date,
    end_date: date,
    session: Session = Depends(get_session)
):
    # Find trips that have events within the date range
    statement = (
        select(Trip)
        .join(TravelEvent)
        .where(TravelEvent.start_datetime >= datetime.combine(start_date, datetime.min.time()))
        .where(TravelEvent.start_datetime <= datetime.combine(end_date, datetime.max.time()))
        .distinct()
        .options(selectinload(Trip.events).selectinload(TravelEvent.media_list))
    )
    
    trips = session.exec(statement).all()
    
    export_data = {
        "version": "1.0",
        "exported_at": datetime.now().isoformat(),
        "date_range": {
            "start": start_date.isoformat(),
            "end": end_date.isoformat()
        },
        "trips": [
            {
                "title": trip.title,
                "description": trip.description,
                "created_at": trip.created_at.isoformat() if trip.created_at else None,
                "events": [
                    {
                        "start_datetime": event.start_datetime.isoformat(),
                        "from_name": event.from_name,
                        "to_name": event.to_name,
                        "from_lat": event.from_lat,
                        "from_lng": event.from_lng,
                        "to_lat": event.to_lat,
                        "to_lng": event.to_lng,
                        "transport": event.transport,
                        "title": event.title,
                        "note": event.note,
                        "media_list": [
                            {
                                "url": media.url,
                                "media_type": media.media_type
                            } for media in event.media_list
                        ]
                    } for event in trip.events
                ]
            } for trip in trips
        ]
    }
    
    return export_data

@router.post("/import/json")
async def import_json(file: UploadFile = File(...), session: Session = Depends(get_session)):
    if not file.filename.endswith('.json'):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a JSON file.")
    
    contents = await file.read()
    try:
        data = json.loads(contents.decode('utf-8'))
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON format.")
        
    version = data.get("version", "1.0")
    trips_data = data.get("trips", [])
    
    imported_count = 0
    
    for trip_data in trips_data:
        # Create new Trip
        new_trip = Trip(
            title=f"{trip_data['title']} (Imported)",
            description=trip_data.get('description'),
            created_at=datetime.fromisoformat(trip_data['created_at']) if trip_data.get('created_at') else datetime.utcnow()
        )
        session.add(new_trip)
        session.flush() # Generate ID
        
        for event_data in trip_data.get("events", []):
            new_event = TravelEvent(
                trip_id=new_trip.id,
                start_datetime=datetime.fromisoformat(event_data['start_datetime']),
                from_name=event_data['from_name'],
                to_name=event_data['to_name'],
                from_lat=event_data['from_lat'],
                from_lng=event_data['from_lng'],
                to_lat=event_data['to_lat'],
                to_lng=event_data['to_lng'],
                transport=event_data.get('transport', 'plane'),
                title=event_data['title'],
                note=event_data.get('note')
            )
            session.add(new_event)
            session.flush()
            
            for media_data in event_data.get("media_list", []):
                new_media = EventMedia(
                    event_id=new_event.id,
                    url=media_data['url'],
                    media_type=media_data.get('media_type', 'image')
                )
                session.add(new_media)
        
        imported_count += 1
        
    session.commit()
    
    return {"message": f"Successfully imported {imported_count} trips."}


@router.get("/template.xlsx")
def workbook_template():
    return StreamingResponse(template(CITIES), media_type=MIME,
        headers={"Content-Disposition": "attachment; filename=voyage_routes_template.xlsx"})


@router.post("/routes")
def import_routes(file: UploadFile = File(...), save: bool = False, include_duplicates: bool = False,
                  session: Session = Depends(get_session)):
    raw = file.file.read(5 * 1024 * 1024 + 1)
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(413, "파일을 5MB 이하로 나눠 주세요.")
    try:
        return plan_import(raw, file.filename or "", session, save, include_duplicates)
    except json.JSONDecodeError as exc:
        raise HTTPException(422, f"JSON {exc.lineno}행 {exc.colno}열의 따옴표와 쉼표를 확인하세요.") from exc
    except (UnicodeError, csv.Error, ParseError, RecursionError) as exc:
        raise HTTPException(422, "파일 형식이나 UTF-8 인코딩을 확인하세요.") from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
