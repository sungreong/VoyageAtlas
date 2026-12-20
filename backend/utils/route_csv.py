"""UTF-8 route CSV. Source trip references group rows, never select existing DB IDs."""
import csv
from datetime import datetime
from io import StringIO, TextIOWrapper
from pathlib import Path
from urllib.parse import urlsplit

from fastapi.responses import Response

from models import EventMedia, TravelEvent, Trip
from .media_utils import get_media_type
from .travel_time import import_timing

COORDS = ("from_lat", "from_lng", "to_lat", "to_lng")
REQUIRED = ("start_datetime", "from_name", "to_name", *COORDS)
BASE_COLUMNS = ("trip_ref", "trip_title", *REQUIRED, "transport", "title", "note")


COLUMNS = (*BASE_COLUMNS, "departure_at", "arrival_at", "date_only")


def _safe(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "'")):
        return "'" + value
    return value


def export_csv(trips):
    buffer = StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=COLUMNS)
    writer.writeheader()
    for trip in trips:
        for event in sorted(trip.events, key=lambda e: (e.start_datetime, e.id)):
            row = {key: _safe(getattr(event, key)) for key in BASE_COLUMNS[2:]}
            row.update(event.timing or {})
            row["date_only"] = int(event.timing == {})
            row.update(trip_ref=trip.id, trip_title=_safe(trip.title),
                       start_datetime=event.start_datetime.isoformat())
            writer.writerow(row)
    return Response(buffer.getvalue().encode("utf-8-sig"), media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=voyage_routes.csv"})


def _parse(row):
    if None in row or any(not (row.get(key) or "").strip() for key in REQUIRED):
        raise ValueError("필수 값과 열 개수를 확인하세요.")
    try:
        date = datetime.fromisoformat(row["start_datetime"].strip())
        coords = {key: float(row[key]) for key in COORDS}
    except ValueError as exc:
        raise ValueError("날짜와 좌표 형식을 확인하세요.") from exc
    for key, value in coords.items():
        limit = 90 if key.endswith("lat") else 180
        if not -limit <= value <= limit:
            raise ValueError(f"{key} 좌표 범위를 확인하세요.")
    url = row.get("media_url")
    if url and (urlsplit(url).scheme not in {"https", "http"} or not urlsplit(url).hostname):
        raise ValueError("미디어 주소는 http 또는 https로 시작해야 합니다.")
    return TravelEvent(
        start_datetime=date, timing=import_timing(row), **coords, from_name=row["from_name"], to_name=row["to_name"],
        title=row.get("title") or f'{row["from_name"]} → {row["to_name"]}',
        transport=row.get("transport") or "plane", note=row.get("note") or None,
    )


def import_csv_rows(stream, filename, session, trip_id=None):
    target = session.get(Trip, trip_id) if trip_id is not None else None
    if trip_id is not None and target is None:
        raise ValueError("추가할 여행을 찾지 못했습니다.")
    source = TextIOWrapper(stream, encoding="utf-8-sig", newline="")
    groups = {}
    count = 0
    try:
        reader = csv.DictReader(source, strict=True)
        fields = reader.fieldnames or []
        if not set(REQUIRED).issubset(fields) or len(fields) != len(set(fields)):
            raise ValueError("CSV 열 이름을 확인하세요. 필수 항목은 " + ", ".join(REQUIRED))
        for row in reader:
            if "trip_ref" in fields:
                row = {key: value.removeprefix("'") if isinstance(value, str) else value
                       for key, value in row.items()}
            try:
                event = _parse(row)
            except ValueError as exc:
                raise ValueError(f"{reader.line_num}행에서 오류가 발생했습니다. {exc}") from exc
            title = row.get("trip_title") or Path(filename).stem
            ref = row.get("trip_ref") or title
            if target is None and ref not in groups:
                groups[ref] = Trip(title=title)
                session.add(groups[ref])
            event.trip = target or groups[ref]
            url = row.get("media_url")
            if url:
                event.media_list.append(EventMedia(url=url, media_type=get_media_type(urlsplit(url).path)))
            session.add(event)
            count += 1
        if not count:
            raise ValueError("가져올 이동 기록이 없습니다.")
    except (UnicodeError, csv.Error) as exc:
        raise ValueError("UTF-8 인코딩과 CSV 따옴표를 확인하세요.") from exc
    finally:
        source.detach()
    session.commit()
    return {"imported": count, "failed": 0, "errors": [],
            "imported_trips": len(groups), "imported_events": count}
