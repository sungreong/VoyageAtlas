from typing import Annotated, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Amount = Annotated[int, Field(ge=0, le=999999999999, strict=True)]


class Expenses(BaseModel):
    model_config = ConfigDict(extra="forbid")
    travel: Amount = 0
    lodging: Amount = 0
    food: Amount = 0
    other: Amount = 0


class TripJournal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tags: list[Label] = Field(default_factory=list, max_length=30)
    companions: list[Label] = Field(default_factory=list, max_length=30)
    expenses: Expenses = Field(default_factory=Expenses)


class StopJournal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    country: Optional[str] = Field(default=None, pattern="^[A-Z]{2}$")
    weather: Optional[Literal["맑음", "흐림", "비", "눈", "안개", "바람"]] = None
    temperature: Optional[float] = Field(default=None, ge=-100, le=70)
    favorite: bool = False


class FavoriteUpdate(BaseModel):
    favorite: bool
