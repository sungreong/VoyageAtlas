import asyncio
from io import BytesIO
import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException, UploadFile
from sqlmodel import Session, SQLModel, create_engine, select

from api.events import SimpleTripRequest, create_simple_trip
from api.importer import import_csv
from models import TravelEvent, Trip
from utils.media_storage import S3MediaStorage
from utils.route_csv import export_csv


class JourneyTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        SQLModel.metadata.create_all(engine)
        self.session = Session(engine)
        self.addCleanup(engine.dispose)
        self.addCleanup(self.session.close)

    def test_mixed_transport_and_csv_round_trip(self):
        request = SimpleTripRequest(
            title='서울, 제주', start_city='서울', start_lat=37, start_lng=127,
            start_date='2026-01-01T00:00:00Z',
            legs=[
                dict(city_name='제주', arrival_date='2026-01-01T01:00:00Z', lat=33, lng=126, transport='ship',
                     timing=dict(departure_at='2026-01-01T04:15:00+09:00', arrival_at='2026-01-01T07:30:00+09:00')),
                dict(city_name='서울', arrival_date='2026-01-02T01:00:00Z', lat=37, lng=127)
            ]
        )
        result = asyncio.run(create_simple_trip(request, self.session))
        trip = self.session.get(Trip, result['trip_id'])
        self.assertEqual(len(result['event_ids']), 2)
        trip.events[0].note = '=1+2'
        exported = export_csv([trip])
        self.assertIn(b"'=1+2", exported.body)
        upload = UploadFile(BytesIO(exported.body), filename='routes.csv')
        summary = import_csv(upload, session=self.session)
        self.assertEqual(summary['imported_events'], 2)
        copy = self.session.exec(select(Trip).where(Trip.id != trip.id)).one()
        self.assertEqual(copy.title, trip.title)
        events = sorted(copy.events, key=lambda e: e.start_datetime)
        self.assertEqual([event.transport for event in events], ['ship', 'plane'])
        self.assertEqual(events[0].note, '=1+2')
        self.assertEqual(events[0].timing, trip.events[0].timing)
        self.assertEqual(events[0].timing['departure_at'], '2026-01-01T04:15:00+09:00')

    def test_overnight_timing_and_date_only(self):
        from utils.travel_time import import_timing
        self.assertEqual(import_timing({'date': '2026-01-01'}), {})
        row = {'start_datetime': '2026-01-01T23:00:00Z', 'end_datetime': '2026-01-02T05:00:00Z'}
        self.assertEqual(import_timing(row)['arrival_at'], row['end_datetime'])
        with self.assertRaises(ValueError):
            import_timing({**row, 'end_datetime': '2026-01-01T12:00:00Z'})

    def test_legacy_client_and_date_only_are_distinct(self):
        from api.events import TravelEventRead
        request = SimpleTripRequest(
            title="야간 이동", start_city="서울", start_lat=37, start_lng=127,
            start_date="2026-03-01T23:00:00+09:00",
            legs=[dict(city_name="제주", arrival_date="2026-03-02T06:00:00+09:00", lat=33, lng=126),
                  dict(city_name="서울", arrival_date="2026-03-03T12:00:00Z", lat=37, lng=127, timing={})]
        )
        result = asyncio.run(create_simple_trip(request, self.session))
        first, second = [self.session.get(TravelEvent, i) for i in result["event_ids"]]
        self.assertEqual(first.timing["departure_at"], "2026-03-01T23:00:00+09:00")
        self.assertEqual(TravelEventRead.model_validate(first).timing.arrival_at.hour, 6)
        self.assertEqual(second.timing, {})

    def test_invalid_csv_rolls_back_all_rows(self):
        body = (b'start_datetime,from_name,to_name,from_lat,from_lng,to_lat,to_lng\n'
                b'2026-01-01,A,B,0,0,1,1\n2026-01-02,B,C,1,1,100,0\n')
        with self.assertRaises(HTTPException) as error:
            import_csv(UploadFile(BytesIO(body), filename='test.csv'), session=self.session)
        self.assertEqual(error.exception.status_code, 400)
        self.assertIn('3행', error.exception.detail)
        self.assertEqual(self.session.exec(select(Trip)).all(), [])
        self.assertEqual(self.session.exec(select(TravelEvent)).all(), [])

    @patch.dict('os.environ', MINIO_BUCKET='example', MEDIA_PUBLIC_URL='http://local')
    def test_encoded_key_and_external_media(self):
        client = Mock()
        storage = S3MediaStorage(client)
        url = storage.save(5, '한글 #1%.jpg', BytesIO(b'photo'))
        key = client.upload_fileobj.call_args.args[2]
        storage.delete('http://external/example/events/5/foreign', 5)
        storage.delete(url, 6)
        client.delete_object.assert_not_called()
        storage.delete(url, 5)
        client.delete_object.assert_called_once_with(Bucket='example', Key=key)
