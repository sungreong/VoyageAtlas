from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import DateTime, JSON
from sqlmodel import SQLModel, Field, Relationship

def utc_timestamp():
    return datetime.now(timezone.utc).replace(tzinfo=None)


# Keep existing SQLite wall-clock values, including local EXIF timestamps.
class Trip(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    journal: Optional[dict] = Field(default=None, sa_type=JSON)
    description: Optional[str] = None
    note: Optional[str] = None  # User reflection
    cost: Optional[float] = None # Total cost
    created_at: datetime = Field(default_factory=utc_timestamp, sa_type=DateTime)
    events: List["TravelEvent"] = Relationship(back_populates="trip")

class EventMedia(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    event_id: int = Field(foreign_key="travelevent.id")
    favorite: bool = False
    url: str
    media_type: str = "image"  # pano_image, image, video
    
    # Intelligence fields
    captured_at: Optional[datetime] = Field(default=None, sa_type=DateTime)
    lat: Optional[float] = None
    lng: Optional[float] = None
    city: Optional[str] = None
    country: Optional[str] = None
    
    event: "TravelEvent" = Relationship(back_populates="media_list")

class TravelEvent(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    trip_id: int = Field(foreign_key="trip.id")
    
    start_datetime: datetime = Field(sa_type=DateTime)
    # None denotes legacy records. An empty object denotes a date-only entry.
    journal: Optional[dict] = Field(default=None, sa_type=JSON)
    timing: Optional[dict] = Field(default=None, sa_type=JSON)
    from_name: str
    to_name: str
    from_lat: float
    from_lng: float
    to_lat: float
    to_lng: float
    
    transport: str = "plane"  # plane, train, car
    title: str
    note: Optional[str] = None
    
    media_list: List[EventMedia] = Relationship(
        back_populates="event",
        sa_relationship_kwargs={"cascade": "all, delete"}
    )
    trip: Trip = Relationship(back_populates="events")

class TripPreparation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    trip_id: int = Field(foreign_key="trip.id")
    category: str = Field(default="Packing") # e.g. Packing, Checklist, Finance
    item_name: str
    is_checked: bool = Field(default=False)
    created_at: datetime = Field(default_factory=utc_timestamp, sa_type=DateTime)

class LocationFavorite(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    lat: float
    lng: float
    city: Optional[str] = None
    region: Optional[str] = None
    country: Optional[str] = None
    display_name: Optional[str] = None
    source: Optional[str] = None
    created_at: datetime = Field(default_factory=utc_timestamp, sa_type=DateTime)
    updated_at: datetime = Field(default_factory=utc_timestamp, sa_type=DateTime)
