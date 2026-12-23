import importlib.util
import json
from pathlib import Path
import shutil
import sqlite3
import tempfile
import unittest
import zipfile

from openpyxl import load_workbook

ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("planning_workbook",ROOT/"scripts/social-media/planning_workbook.py")
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
START="2026-12-28"

class WorkbookTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        for rel in ("functions/_lib/social-media-planning.js","package.json"):
            dest=self.root/rel;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/rel,dest)
        self.lfa=self.root/"functions/_lib/latest-article-register.json"
        self.lfa.write_text(json.dumps({"records":[{"id":"LFA-001","title":"Article","kind":"published-article"},{"id":"LFA-002","title":"Preview","kind":"editorial-preview"}]}),encoding="utf-8")
        dg=self.root/"src/data/diagnosticsguides/library.json";dg.parent.mkdir(parents=True)
        dg.write_text(json.dumps({"resources":[{"resourceId":"example-dg","title":"Resource","status":"review-required"}]}),encoding="utf-8")
        self.xlsx=self.root/"plan.xlsx"
        mod.export_workbook(START,self.xlsx,self.root)
    def edit(self,fn):
        wb=load_workbook(self.xlsx);fn(wb);wb.save(self.xlsx);wb.close()
    def preview(self):
        return mod.preview_workbook(START,self.xlsx,self.root)
    def test_empty_round_trip_and_exclusive_export(self):
        r=self.preview();self.assertTrue(r["valid"]);self.assertFalse(r["commit_allowed"]);self.assertEqual(r["proposals"],[])
        with self.assertRaises(FileExistsError):mod.export_workbook(START,self.xlsx,self.root)
    def test_existing_sources_are_only_held_proposals(self):
        def edit(wb):
            s=wb["Assignments"];s["E2"]="LFA";s["F2"]="LFA-002";s["E3"]="DG";s["F3"]="example-dg"
        self.edit(edit);r=self.preview()
        self.assertTrue(r["valid"]);self.assertEqual(len(r["proposals"]),2)
        self.assertTrue(all(p["source_reference_exists"] and not p["source_release_verified"] and p["state"]=="draft-held" for p in r["proposals"]))
        self.assertFalse(r["publication_allowed"])
    def test_unknown_or_partial_assignment_blocks_entire_batch(self):
        def edit(wb):
            s=wb["Assignments"];s["E2"]="LFA";s["F2"]="LFA-001";s["E3"]="DG";s["F3"]="nonexistent";s["E4"]="LFA"
        self.edit(edit);r=self.preview();self.assertFalse(r["valid"]);self.assertEqual(r["proposals"],[]);self.assertEqual(len(r["errors"]),2)
    def test_changed_source_makes_snapshot_stale(self):
        data=json.loads(self.lfa.read_text());data["records"][0]["title"]="Changed"
        self.lfa.write_text(json.dumps(data));r=self.preview();self.assertFalse(r["valid"])
        self.assertTrue(any("snapshot changed" in x for x in r["errors"]))
    def test_slot_and_reference_sheet_are_read_only(self):
        def edit(wb):
            wb["Assignments"]["A2"]="SMD-SLOT-2026-01-01";wb["Sources"]["C2"]="Edited"
        self.edit(edit);self.assertFalse(self.preview()["valid"])
    def test_formula_rejected(self):
        self.edit(lambda wb:setattr(wb["Assignments"]["F2"],"value","=1+1"))
        with self.assertRaisesRegex(ValueError,"Formulas"):self.preview()
    def test_extra_sheet_rejected(self):
        self.edit(lambda wb:wb.create_sheet("Other"))
        with self.assertRaises(ValueError):self.preview()
    def test_external_hyperlink_rejected(self):
        self.edit(lambda wb:setattr(wb["Assignments"]["F2"],"hyperlink","https://example.com"))
        with self.assertRaises(ValueError):self.preview()
    def test_duplicate_zip_member_rejected(self):
        extra=self.root/"mock.xlsx"
        with zipfile.ZipFile(extra,"w") as z:
            z.writestr("a.xml","<x/>")
            z.writestr("a.xml","<x/>")
        with self.assertRaisesRegex(ValueError,"duplicate"):mod.inspect_zip(extra.read_bytes())
    def test_unsupported_system(self):
        def edit(wb):
            wb["Assignments"]["E2"]="GALLERY";wb["Assignments"]["F2"]="any"
        self.edit(edit);self.assertFalse(self.preview()["valid"])
    def test_hidden_sheet_rejected(self):
        self.edit(lambda wb:setattr(wb["Sources"],"sheet_state","hidden"))
        with self.assertRaisesRegex(ValueError,"hidden"):self.preview()

class StorageTest(unittest.TestCase):
    def test_held_sql_immutable_and_unique(self):
        db=sqlite3.connect(":memory:");self.addCleanup(db.close);db.execute("PRAGMA foreign_keys=ON")
        db.executescript((ROOT/"scripts/sql/social-media-v1.sql").read_text())
        sql=(ROOT/"scripts/sql/social-media-planning-v1.sql").read_text();db.executescript(sql);db.executescript(sql)
        row=("batch","SMD-04B-V1.0",START,"a"*64,"b"*64,"2026-12-23T00:00:00Z","synthetic")
        insert="INSERT INTO sm_import_batch(batch_id,contract_version,start_date,snapshot_sha256,workbook_sha256,created_at,actor_id) VALUES(?,?,?,?,?,?,?)"
        db.execute(insert,row)
        db.execute("INSERT INTO sm_import_row(batch_id,slot_id,source_system,source_id) VALUES(?,?,?,?)",("batch","SMD-SLOT-"+START,"LFA","LFA-001"))
        with self.assertRaises(sqlite3.IntegrityError):db.execute(insert,("other",*row[1:]))
        for statement in ("UPDATE sm_import_row SET source_release_verified=1","DELETE FROM sm_import_row","UPDATE sm_import_batch SET state='approved'","DELETE FROM sm_import_batch"):
            with self.assertRaises(sqlite3.IntegrityError):db.execute(statement)
        self.assertEqual(db.execute("SELECT state FROM sm_import_row").fetchone()[0],"draft-held")

if __name__=="__main__":unittest.main()
