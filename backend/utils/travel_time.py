from datetime import datetime
from typing import Optional

from pydantic import BaseModel, model_validator


class TravelTiming(BaseModel):
    departure_at: Optional[datetime] = None
    arrival_at: Optional[datetime] = None

    @model_validator(mode="after")
    def validate_order(self):
        a, b = self.departure_at, self.arrival_at
        if a and b:
            if (a.tzinfo is None) != (b.tzinfo is None) or b <= a:
                raise ValueError("출발과 도착의 시간대를 확인하고 도착을 출발 이후로 지정하세요.")
        return self

    def stored(self):
        return self.model_dump(mode="json", exclude_none=True)


def import_timing(row):
    if row.get("timing") is not None:
        return TravelTiming.model_validate(row["timing"]).stored()
    if row.get("date_only") == "1":
        return {}
    end = row.get("end_datetime")
    start = row.get("start_datetime") or row.get("date")
    departure = row.get("departure_at") or (start if end else None)
    arrival = row.get("arrival_at") or end
    if not departure and not arrival:
        if not start or len(start.strip()) <= 10:
            return {}
        departure = start
    return TravelTiming(departure_at=departure, arrival_at=arrival).stored()
