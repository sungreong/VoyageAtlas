import sqlite3
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from sqlmodel import Session, SQLModel, create_engine
from fastapi import HTTPException
from api.events import (favorite_media, update_event, update_trip, TripRead,
                        TripUpdate, FavoriteUpdate, export_data)
from models import Trip, TravelEvent, EventMedia
from migrate_db import migrate


class JournalTests(unittest.TestCase):
    def test_journal_roundtrip(self):
        engine = create_engine("sqlite://")
        SQLModel.metadata.create_all(engine)
        self.addCleanup(engine.dispose)
        with Session(engine) as db:
            trip = Trip(title="여행")
            db.add(trip)
            db.flush()
            event = TravelEvent(title="방문", trip_id=trip.id, start_datetime=datetime.now(),
                                from_name="서울", to_name="도쿄", from_lat=37, from_lng=127,
                                to_lat=35, to_lng=139)
            db.add(event)
            db.flush()
            media = EventMedia(url="test", event_id=event.id)
            db.add(media)
            db.commit()
            update_trip(trip.id, TripUpdate(journal={"tags":["봄"], "expenses":{"food":5000}}), db)
            update_event(event.id, {"journal":{"country":"JP", "temperature":0, "weather":"눈"}}, db)
            favorite_media(media.id, FavoriteUpdate(favorite=True), db)
            db.expire_all()
            result = TripRead.model_validate(trip, from_attributes=True)
            self.assertEqual(result.events[0].journal.temperature, 0)
            self.assertTrue(result.events[0].media_list[0].favorite)
            self.assertEqual(result.journal.expenses.food, 5000)
            self.assertEqual(export_data(session=db)["trips"][0]["journal"]["tags"], ["봄"])
            with self.assertRaises(HTTPException):
                update_event(event.id, {"journal":{"temperature":300}}, db)

    def test_preserve_old_records(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "voyage.db"
            with sqlite3.connect(path) as db:
                db.executescript("CREATE TABLE trip(title TEXT); INSERT INTO trip VALUES ('old');"
                                 "CREATE TABLE travelevent(id INTEGER); CREATE TABLE eventmedia(id INTEGER);"
                                 "INSERT INTO eventmedia VALUES (1);")
            db.close()
            connect = sqlite3.connect
            with patch("migrate_db.sqlite3.connect", side_effect=lambda _:connect(path)), patch("migrate_db.os.path.exists",return_value=True):
                migrate()
                migrate()
            db = connect(path)
            self.assertEqual(db.execute("SELECT title,journal FROM trip").fetchone(), ("old", None))
            self.assertEqual(db.execute("SELECT favorite FROM eventmedia").fetchone()[0], 0)
            db.close()
