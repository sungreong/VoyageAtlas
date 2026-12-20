import unittest
import json
from datetime import datetime, date
from sqlmodel import Session, SQLModel, create_engine, select
from openpyxl import load_workbook
from utils.route_excel import template, workbook_bytes, export_excel
from utils.import_plan import plan_import
from models import Trip
from api.events import build_basic_export_data, build_detailed_export_data


class RouteReviewTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        SQLModel.metadata.create_all(engine)
        self.db = Session(engine)
        self.addCleanup(engine.dispose)
        self.addCleanup(self.db.close)

    def workbook(self, *rows):
        wb = load_workbook(template())
        for row in rows:
            wb.active.append(row)
        return workbook_bytes(wb).getvalue()

    def run_import(self, content, ext="xlsx", save=False, include=False):
        if isinstance(content, str):
            content = content.encode()
        return plan_import(content, "demo."+ext, self.db, save, include)

    def test_template_and_review(self):
        with self.assertRaisesRegex(ValueError, "이동 구간"):
            self.run_import(template().getvalue())
        content = self.workbook(["여행", date(2025,5,1), "서울", "부산", "기차"],
                                ["여행", datetime(2025,5,2,23), "부산", "서울", "자동차", datetime(2025,5,3,1)])
        preview = self.run_import(content)
        self.assertEqual(preview["imported_events"],2)
        self.assertEqual(preview["routes"][0]["start"],"2025-05-01")
        self.assertEqual(preview["routes"][1]["timing"]["arrival_at"], "2025-05-03T01:00:00")
        self.assertFalse(self.db.exec(select(Trip)).all())
        self.run_import(content,save=True)
        self.assertEqual(self.run_import(content,save=True)["imported_events"],0)
        self.assertTrue(self.run_import(content)["routes"][0]["duplicate"])
        self.assertEqual(self.run_import(content,save=True,include=True)["imported_events"],2)

    def test_collect_errors_no_partial_write(self):
        content = self.workbook(["여행","2025-01-01","서울","부산"],
            ["여행","2025-02-30","서울","부산"],["여행","2025-01-02","서울","unknown"],
            ["여행","2025-01-02","서울","부산","기차",None,None,95,120],
            ["여행","2025-01-03 10:00","서울","부산","기차","2025-01-02 09:00"])
        errors = self.run_import(content,save=True)["errors"]
        self.assertEqual([e[:2] for e in errors], ["3행","4행","5행","6행"])
        self.assertFalse(self.db.exec(select(Trip)).all())
        with self.assertRaisesRegex(ValueError,"G2"):
            self.run_import(self.workbook(["여행","2025-01-01","서울","부산","기차",None,"=1+2"]))

    def test_agent_and_export_import(self):
        data = {"trips":[{"trip_title":"=1+2","journal":{"tags":["봄"]},"routes":[
            {"from":"서울","to":"도쿄","date":"2025-06-01T23:30:00+09:00",
             "end_datetime":"2025-06-02T01:30:00+09:00","note":"=1+3","journal":{"weather":"맑음"}}]}]}
        self.run_import('```json\n'+json.dumps(data)+'\n```', 'json', True)
        trips = self.db.exec(select(Trip)).all()
        for detailed in [True,False]:
            data = build_detailed_export_data(trips,self.db) if detailed else build_basic_export_data(trips)
            raw = export_excel(data,detailed).getvalue()
            result = self.run_import(raw)
            self.assertEqual(result["duplicates"],1)
            leg = result["routes"][0]
            self.assertEqual(leg["note"],"=1+3")
            self.assertEqual(leg["timing"]["arrival_at"],"2025-06-02T01:30:00+09:00")
        self.run_import(raw,save=True,include=True)
        new_trip = self.db.exec(select(Trip).where(Trip.id!=trips[0].id)).one()
        self.assertEqual(new_trip.journal["tags"],["봄"])
        self.assertEqual(new_trip.events[0].journal["weather"],"맑음")

    def test_paste_and_csv(self):
        data = "여행명\t날짜\t출발지\t도착지\t교통수단\t도착 일시\n봄\t2025. 6. 7. 오후 2:30\t서울\t부산\tKTX\t"
        result = self.run_import(data,"tsv")
        self.assertEqual(result["routes"][0]["start"],"2025-06-07T14:30:00")
        result = self.run_import(data.replace("\t",","),"csv")
        self.assertEqual(result["routes"][0]["transport"],"train")
        result = self.run_import(data+"\n"+data.split("\n")[1],"tsv",True)
        self.assertIn("중복",result["errors"][0])

    def test_legacy_excel(self):
        wb = load_workbook(template())
        sheet = wb.active
        sheet.delete_rows(1)
        sheet.append(["Trip Title","From","To","From Latitude","From Longitude","To Latitude","To Longitude","Date","Transport"])
        sheet.append(["Vacation","A","B",0,1,-22,105,"2020-02-10","plane"])
        self.assertEqual(self.run_import(workbook_bytes(wb).getvalue())["routes"][0]["coords"],[0,1,-22,105])
