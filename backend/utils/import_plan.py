"""Validate files without writing. Rebuild the plan on confirmation."""
from pathlib import Path
import csv
import json
import re
from io import StringIO
from urllib.parse import urlsplit
from sqlmodel import select
from sqlalchemy.orm import selectinload
from models import Trip, EventMedia
from .journal import TripJournal, StopJournal
from .route_csv import _parse
from .route_excel import ALIASES, rows_from_excel
from .media_utils import get_media_type
from .geocoder import CITY_COORDS, COUNTRY_REPRESENTATIVE_CITIES

CITIES = {c["city"].casefold():(c["lat"],c["lng"]) for c in COUNTRY_REPRESENTATIVE_CITIES.values()}
CITIES.update({k.casefold():v for k,v in CITY_COORDS.items()})
MODES = {"비행기":"plane","항공":"plane","기차":"train","열차":"train","ktx":"train","자동차":"ground",
         "차":"ground","차량":"ground","배":"ship","선박":"ship","페리":"ship","스타십":"starship",
         "airplane":"plane","flight":"plane","rail":"train","ferry":"ship","boat":"ship",
         "plane":"plane","train":"train","ship":"ship","ground":"ground","car":"car","bus":"bus",
         "starship":"starship","hero":"hero","ufo":"ufo","comet":"comet"}


def json_rows(raw):
    text = raw.decode("utf-8-sig").strip()
    if text.startswith("```") and text.endswith("```"):
        text = text.partition("\n")[2][:-3].strip()
    data = json.loads(text)
    if not isinstance(data,dict) or not isinstance(data.get("trips"),list):
        raise ValueError("JSON의 최상위에 trips 배열이 필요해요.")
    for i, trip in enumerate(data["trips"],1):
        if not isinstance(trip,dict):
            raise ValueError(f"여행 {i}의 형식을 확인하세요.")
        routes = trip.get("routes") or trip.get("events")
        if not routes or not isinstance(routes,list):
            raise ValueError(f"여행 {i}에 routes 배열과 이동 기록을 입력하세요.")
        for j, route in enumerate(routes,1):
            if not isinstance(route,dict):
                raise ValueError(f"여행 {i}의 {j}번째 구간을 확인하세요.")
            yield f"여행 {i} · 구간 {j}", {
                **route, "trip_ref":str(i), "trip_title":trip.get("trip_title") or trip.get("title"),
                "trip_journal":trip.get("journal"), "from_name":route.get("from_name") or route.get("from"),
                "to_name":route.get("to_name") or route.get("to"),
                "start_datetime":route.get("start_datetime") or route.get("date")
            }


def rows(raw, suffix):
    if suffix==".json":
        yield from json_rows(raw)
        return
    if suffix==".xlsx":
        source = rows_from_excel(raw)
    elif suffix in (".csv",".tsv"):
        sep = "\t" if suffix==".tsv" else ","
        source = enumerate(csv.reader(StringIO(raw.decode("utf-8-sig")),delimiter=sep,strict=True),1)
    else:
        raise ValueError("Excel(.xlsx), UTF-8 CSV 또는 JSON을 선택하세요.")
    keys = None
    for index, values in source:
        if not any(values):
            continue
        if keys is None:
            keys = []
            for name in values:
                key = name.strip().lower()
                keys.append(ALIASES.get(key.replace(" ",""),key))
            if len(set(filter(None,keys)))!=len(list(filter(None,keys))):
                raise ValueError("같은 의미의 열이 두 개 있어요. 열 이름을 확인하세요.")
            if not {"from_name","to_name","start_datetime"}.issubset(keys):
                raise ValueError("첫 행에 출발지, 도착지, 출발 일시 열이 필요해요. 양식을 확인하세요.")
            continue
        if any(values[len(keys):]) or any(v and not k for k,v in zip(keys,values)):
            raise ValueError(f"{index}행에 제목이 없는 열이 있어요.")
        row = dict(zip(keys,values))
        if suffix==".csv" and "trip_ref" in keys:
            row = {k:v.removeprefix("'") for k,v in row.items()}
        yield f"{index}행",row


def journal(value,schema):
    if isinstance(value,str) and value:
        value = json.loads(value)
    if not value:
        return None
    try:
        return schema.model_validate(value).model_dump()
    except ValueError as exc:
        raise ValueError("여행 태그, 지출 또는 날씨 기록을 확인하세요.") from exc


def normalize_date(value):
    # Korean Excel pastes year-first dates with dots and optional AM/PM.
    match = re.fullmatch(r"(\d{4})[-./]\s*(\d{1,2})[-./]\s*(\d{1,2})\.?(?:\s+(?:(오전|오후)\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?)?", value.strip())
    if not match:
        return value.strip()
    year,month,day,period,hour,minute,second = match.groups()
    result = f"{year}-{int(month):02}-{int(day):02}"
    if hour is None:
        return result
    hours = int(hour)
    if period:
        if not 1 <= hours <= 12:
            raise ValueError("오전·오후 시각은 1~12시로 입력하세요.")
        hours = hours % 12 + (12 if period=="오후" else 0)
    return f"{result}T{hours:02}:{minute}:{second or '00'}"


def parse_leg(row):
    auto = []
    for key in ("from_name","to_name","start_datetime","title","note","media_url","transport",
                "departure_at","arrival_at","end_datetime"):
        if row.get(key) is not None and not isinstance(row[key],str):
            raise ValueError(f"{key} 형식을 확인하세요.")
    for side,label in (("from","출발"),("to","도착")):
        city = (row.get(side+"_name") or "").strip()
        if not city:
            raise ValueError(f"{label}지를 입력하세요.")
        row[side+"_name"] = city
        lat,lng = side+"_lat",side+"_lng"
        if all(row.get(k) in ("",None) for k in (lat,lng)) and city.casefold() in CITIES:
            row[lat],row[lng] = CITIES[city.casefold()]
            auto.append(city)
        for key in (lat,lng):
            if row.get(key) in ("",None) or isinstance(row[key],bool):
                raise ValueError(f"{city}의 {label} 위도와 경도를 모두 입력하세요.")
            row[key] = str(row[key])
    if not (row.get("start_datetime") or "").strip():
        raise ValueError("출발 일시를 입력하세요.")
    for field in ("start_datetime","end_datetime","departure_at","arrival_at"):
        if not row.get(field):
            row.pop(field, None)
        else:
            row[field] = normalize_date(row[field])
            if field!="start_datetime" and len(row[field])<=10:
                raise ValueError("시각까지 입력하거나 도착 일시를 비워 주세요.")
    mode = (row.get("transport") or "plane").strip().lower()
    if mode not in MODES:
        raise ValueError("교통수단은 비행기, 기차, 자동차, 배 등의 지원 항목을 사용하세요.")
    row["transport"] = MODES[mode]
    if row.get("timing") is not None and not isinstance(row["timing"],dict):
        raise ValueError("timing은 출발과 도착 시각을 담은 객체여야 합니다.")
    if row.get("end_datetime") and len(row["start_datetime"].strip()) <= 10:
        raise ValueError("도착 일시를 입력하면 출발 시각도 필요해요.")
    if row.get("end_datetime"):
        row.pop("timing",None)
        row.pop("date_only",None)
        row.pop("arrival_at",None)
        row.pop("departure_at",None)
    try:
        event = _parse(row)
    except ValueError as exc:
        if hasattr(exc,"errors"):
            raise ValueError("시각 형식, 시간대와 도착 순서를 확인하세요.") from exc
        raise
    if row.get("media_url"):
        url = row["media_url"]
        event.media_list.append(EventMedia(url=url,media_type=get_media_type(urlsplit(url).path)))
    event.journal = journal(row.get("journal"),StopJournal)
    return event,auto


def key(event):
    return (event.start_datetime.replace(tzinfo=None),event.from_name,event.to_name,
            event.transport,event.from_lat,event.from_lng,event.to_lat,event.to_lng)


def plan_import(raw, filename, session, save=False, include_duplicates=False):
    groups, errors, previews, route_keys = {}, [], [], set()
    preview_rows = {}
    for count,(source,row) in enumerate(rows(raw,Path(filename).suffix.lower()),1):
        if count > 2000:
            raise ValueError("한 번에 2,000구간까지 가져올 수 있어요.")
        try:
            title = row.get("trip_title") or Path(filename).stem
            if not isinstance(title,str) or not title.strip():
                raise ValueError("여행 이름을 확인하세요.")
            title = title.strip()
            ref = row.get("trip_ref") or title
            if not isinstance(ref,str):
                raise ValueError("여행 ID를 확인하세요.")
            event,auto = parse_leg(row)
            trip = groups.get(ref)
            if trip is None:
                trip = Trip(title=title,journal=journal(row.get("trip_journal"),TripJournal))
                groups[ref] = trip
            if trip.title!=title:
                raise ValueError("같은 여행 ID에 서로 다른 이름이 있어요.")
            if (ref,key(event)) in route_keys:
                raise ValueError("같은 여행에 동일한 이동 구간이 중복되어 있어요. 일시와 여행 ID를 확인하세요.")
            route_keys.add((ref,key(event)))
            trip.events.append(event)
            start = event.start_datetime.isoformat() if event.timing else event.start_datetime.date().isoformat()
            previews.append({"source":source,"trip":title,"start":start,
                             "coords":[event.from_lat,event.from_lng,event.to_lat,event.to_lng],
                             "from":event.from_name,"to":event.to_name,"transport":event.transport,
                             "auto":auto,"timing":event.timing,"note":event.note})
            preview_rows.setdefault(ref,[]).append(previews[-1])
        except ValueError as exc:
            errors.append(f"{source} · {exc}")
            if len(errors)>=20:
                break
    if errors:
        return {"errors":errors}
    if not previews:
        raise ValueError("가져올 이동 구간이 없어요. Routes 시트나 입력 내용을 확인하세요.")
    candidates = session.exec(select(Trip).where(Trip.title.in_({t.title for t in groups.values()}))
                              .options(selectinload(Trip.events))).all()
    def signature(t):
        return (t.title,tuple(sorted(key(e) for e in t.events)))
    seen = {signature(t) for t in candidates}
    duplicates, selected = 0,[]
    for ref,trip in groups.items():
        sign = signature(trip)
        if sign in seen:
            duplicates += 1
            for preview in preview_rows[ref]:
                preview["duplicate"] = True
            if not include_duplicates:
                continue
        seen.add(sign)
        selected.append(trip)
    result = {"errors":[], "routes":previews,"duplicates":duplicates,"trips":len(groups),
              "imported_trips":len(selected),"imported_events":sum(len(t.events) for t in selected)}
    if save and selected:
        session.add_all(selected)
        session.commit()
    return result
