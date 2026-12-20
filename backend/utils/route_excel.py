"""Route sheets shared by the Excel template, downloads and import preview."""
from datetime import date, datetime
from io import BytesIO
from zipfile import ZipFile, BadZipFile
import json
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils.exceptions import InvalidFileException

MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
HEADERS = ["여행명", "출발 일시", "출발지", "도착지", "교통수단", "도착 일시", "메모",
           "출발 위도", "출발 경도", "도착 위도", "도착 경도", "구간명", "여행 ID"]
FIELDS = ["trip_title", "start_datetime", "from_name", "to_name", "transport", "end_datetime",
          "note", "from_lat", "from_lng", "to_lat", "to_lng", "title", "trip_ref"]
ENGLISH = ["Trip Title", "Date", "From", "To", "Transport", "End Date", "Note",
           "From Latitude", "From Longitude", "To Latitude", "To Longitude", "Event Title", "Trip ID"]
EXTRA = ["departure_at", "arrival_at", "date_only", "journal", "trip_journal"]
ALIASES = dict(zip(HEADERS + ENGLISH, FIELDS * 2))
ALIASES.update({"여행 이름":"trip_title", "여행제목":"trip_title", "출발일":"start_datetime", "날짜":"start_datetime",
                "출발일시":"start_datetime", "출발도시":"from_name", "도착도시":"to_name", "도착일시":"end_datetime",
                "이동수단":"transport", "비고":"note", "from":"from_name", "to":"to_name", "date":"start_datetime"})
ALIASES = {key.lower().replace(" ", ""): value for key,value in ALIASES.items()}


def add_sheet(book, name, headers, rows):
    ws = book.create_sheet(name)
    ws.append(headers)
    for index,row in enumerate(rows,2):
        ws.append(row)
        for col in range(1,len(headers)+1):
            cell = ws.cell(index,col)
            if isinstance(cell.value, str):
                cell.data_type = "s"
    for cell in ws[1]:
        cell.font = Font(color="FFFFFF", bold=True)
        cell.fill = PatternFill("solid", fgColor="135560")
        ws.column_dimensions[cell.column_letter].width = 23
    ws.row_dimensions[1].height = 24
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    return ws


def workbook_bytes(book):
    stream = BytesIO()
    book.save(stream)
    stream.seek(0)
    return stream


def template(cities=None):
    book = Workbook()
    book.remove(book.active)
    ws = add_sheet(book, "Routes", HEADERS, [])
    select = DataValidation(type="list", formula1='"비행기,기차,자동차,배,스타십"', allow_blank=True)
    ws.add_data_validation(select)
    select.add("E2:E2001")
    for col in ("B", "F"):
        ws.column_dimensions[col].number_format = "yyyy-mm-dd hh:mm"
    add_sheet(book, "입력 예시", HEADERS, [
        ["부산 주말", "2025-06-07 09:00", "서울", "부산", "기차", "2025-06-07 11:40", "첫날"],
        ["부산 주말", "2025-06-08", "부산", "서울", "기차"]])
    guide = add_sheet(book, "작성 안내", ["항목", "입력 방법"], [
        ["Routes", "첫 시트에 한 구간씩 입력하세요. 예시와 안내 시트는 가져오지 않습니다."],
        ["출발 일시 · 출발지 · 도착지", "필수 항목입니다. 시각을 모르면 2025-06-07처럼 날짜만 입력하세요."],
        ["여행명 · 여행 ID", "같은 이름은 하나로 묶습니다. 이름이 같아도 다른 여행이면 ID를 구분하세요."],
        ["시간대", "시차가 있으면 두 일시를 모두 2025-06-07T10:00:00+09:00 형식의 텍스트로 쓰세요."],
        ["좌표", "내장 목록에 없는 장소는 위도와 경도를 함께 입력하세요. 위도는 ±90, 경도는 ±180 이내입니다."],
        ["교통수단", "빈칸은 비행기로 처리합니다. 수식 대신 값을 입력하세요."]])
    guide.column_dimensions["B"].width = 105
    if cities:
        add_sheet(book, "자동 좌표", ["도시 이름","위도","경도"],
                  [[city, *cities[city]] for city in sorted(cities)])
    return workbook_bytes(book)


def export_excel(data, detailed):
    book = Workbook()
    book.remove(book.active)
    routes, trips, preps = [], [], []
    for trip in data["trips"]:
        ref, title = trip["trip_id"], trip["trip_title"]
        trips.append([ref,title,trip.get("trip_description"),trip.get("trip_note"),trip.get("trip_cost"),trip.get("created_at")])
        for route in trip["routes"]:
            timing = route.get("timing") or {}
            routes.append([title,route["date"],route["from"],route["to"],route["transport"],None,
                           route.get("note"),route["from_lat"],route["from_lng"],route["to_lat"],route["to_lng"],
                           route.get("title"),ref,timing.get("departure_at"),timing.get("arrival_at"),
                           int(route.get("timing")=={}),json.dumps(route.get("journal"),ensure_ascii=False),
                           json.dumps(trip.get("journal"),ensure_ascii=False),route.get("event_id")])
        for item in trip.get("preparations",[]):
            preps.append([title,item["category"],item["item"],item["checked"],ref])
    add_sheet(book,"Routes",ENGLISH+EXTRA+["Event ID"],routes)
    if detailed:
        add_sheet(book,"Trips",["Trip ID","Title","Description","Note","Cost","Created At"],trips)
        if preps:
            add_sheet(book,"Preparations",["Trip Title","Category","Item","Checked","Trip ID"],preps)
    return workbook_bytes(book)


def rows_from_excel(raw):
    try:
        with ZipFile(BytesIO(raw)) as archive:
            if len(archive.filelist)>500 or sum(f.file_size for f in archive.filelist)>32*1024**2:
                raise ValueError("압축을 푼 엑셀 파일이 너무 커요. 시트를 나눠 주세요.")
        book = load_workbook(BytesIO(raw), read_only=True, data_only=False, keep_links=False)
    except (BadZipFile, InvalidFileException, KeyError, OSError) as exc:
        raise ValueError("열 수 없는 엑셀 파일입니다. 암호를 해제하고 .xlsx로 저장하세요.") from exc
    try:
        ws = next((s for s in book.worksheets if s.title.strip().lower() in ("routes","경로","여행기록")),None)
        if ws is None:
            if len(book.worksheets)!=1:
                raise ValueError("이동 기록 시트의 이름을 Routes로 변경하세요.")
            ws = book.worksheets[0]
        ws.reset_dimensions()
        for index, cells in enumerate(ws.iter_rows(),1):
            if index > 10001 or len(cells)>64:
                raise ValueError("시트는 64열, 10000행 이내로 정리하세요.")
            row = []
            for cell in cells:
                if cell.data_type in ("f","e"):
                    raise ValueError(f"{cell.coordinate} 셀의 수식이나 오류를 실제 값으로 바꿔 주세요.")
                val = cell.value
                if isinstance(val, datetime) and val.time()==datetime.min.time() and "h" not in cell.number_format.lower():
                    val = val.date()
                row.append(val.isoformat() if isinstance(val,date) else str(val).strip() if val is not None else "")
            yield index,row
    finally:
        book.close()
