import hashlib
import hmac
import io
import json
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from uuid import uuid4
from unittest.mock import patch

from fastapi.testclient import TestClient
from openpyxl import Workbook
from PIL import Image

from backend import main, admin


class ExtensionsTest(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(main, "DB", Path(directory) / "test.db"))
        self.enterContext(patch.dict(os.environ, {
            "FORMA_BOOTSTRAP_EMAIL": "owner@example.test",
            "FORMA_BOOTSTRAP_PASSWORD": "example-password-for-tests-only",
            "FORMA_PUBLIC_URL": "", "FORMA_BILLING_ENABLED":"true",
        }))
        self.client = self.enterContext(TestClient(main.app))
        self.login()

    def login(self):
        result = self.client.post("/api/v1/auth/login", json={
            "email": "owner@example.test", "password": "example-password-for-tests-only",
        })
        self.assertEqual(result.status_code, 200, result.text)

    def test_admin_mfa_is_separate_replay_safe_and_audited(self):
        endpoint = "/api/v1/admin"
        self.assertEqual(self.client.get(endpoint + "/organizations").json()["code"], "permission_denied")
        with main.db(True) as connection:
            seed = admin.enroll(connection, "owner@example.test")
        self.assertEqual(self.client.get(endpoint + "/organizations").json()["code"], "mfa_required")
        code = admin.otp(seed, int(main.now().timestamp() // 30))
        self.assertEqual(self.client.post(endpoint + "/mfa", json={"code": code}).status_code, 200)
        self.assertEqual(self.client.post(endpoint + "/mfa", json={"code": code}).json()["code"], "invalid_mfa")
        org = self.client.get(endpoint + "/organizations").json()[0]
        url = endpoint + "/licenses/" + org["id"]
        self.assertEqual(self.client.post(url + "/suspend", json={"reason": "Test suspension"}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/license").json()["status"], "suspended")
        expiry = datetime.fromisoformat(org["expires"]) + timedelta(days=1)
        self.assertEqual(self.client.post(url + "/extend", json={"reason": "Test extension", "expires": expiry.isoformat()}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/license").json()["status"], "suspended")
        self.assertEqual(len(self.client.get(endpoint + "/audit").json()), 2)
        self.client.post("/api/v1/auth/logout")
        self.login()
        self.assertEqual(self.client.get(endpoint + "/organizations").json()["code"], "mfa_required")

    def test_canvas_versions_and_overflow(self):
        person = self.client.post("/api/v1/people", json={"full_name": "O‘g‘li Ўктам"}).json()
        layout = {"width": 210, "height": 148, "elements": [
            {"id": str(uuid4()), "kind": "text", "x": 12, "y": 11, "width": 100, "height": 12,
             "text": "{{person.full_name}}", "size": 16},
            {"id": str(uuid4()), "kind": "qr", "x": 140, "y": 95, "width": 26, "height": 26},
        ]}
        body = {"title": "Сертификат", "mode": "canvas", "layout": layout, "person_id": person["id"]}
        result = self.client.post("/api/v1/documents", json=body)
        self.assertEqual(result.status_code, 201, result.text)
        url = "/api/v1/documents/" + result.json()["id"]
        layout["elements"][0]["height"] = 2
        self.assertEqual(self.client.patch(url, json=body | {"version": 1}).status_code, 200)
        self.assertEqual(self.client.post(url + "/issue", json={"version": 2}).json()["code"], "layout_overflow")
        layout["elements"][0]["height"] = 25
        self.assertEqual(self.client.patch(url, json=body | {"version": 2}).status_code, 200)
        issued = self.client.post(url + "/issue", json={"version": 3})
        self.assertEqual(issued.status_code, 200, issued.text)
        self.assertIn("Ўктам", issued.json()["rendered_layout"].encode().decode())
        self.assertTrue(self.client.get(url + "/pdf").content.startswith(b"%PDF"))
        self.assertEqual(len(self.client.get(url + "/versions").json()), 4)

    def test_tested_automation_and_docx_roundtrip(self):
        rules = "/api/v1/automations"
        rule = self.client.post(rules, json={"name": "Создать бланк", "group_name": "Python", "template_id": "letter"})
        self.assertEqual(rule.status_code, 201, rule.text)
        url = rules + "/" + rule.json()["id"]
        self.assertEqual(self.client.patch(url, json={"enabled": True}).json()["code"], "automation_needs_test")
        self.assertEqual(self.client.post(url + "/test").status_code, 200)
        self.assertEqual(self.client.patch(url, json={"enabled": True}).status_code, 200)
        self.client.post("/api/v1/people", json={"full_name": "Test", "group_name": "Other"})
        self.assertEqual(self.client.get(url + "/runs").json(), [])
        self.client.post("/api/v1/people", json={"full_name": "Имя", "group_name": "python"})
        runs = self.client.get(url + "/runs").json()
        self.assertEqual(len(runs), 1)
        docx = self.client.get("/api/v1/documents/" + runs[0]["document_id"] + "/docx")
        self.assertEqual(docx.status_code, 200, docx.text[:80] if not docx.is_success else "")
        preview = self.client.post("/api/v1/templates/import-docx", content=docx.content)
        self.assertEqual(preview.json()["title"], "Фирменный бланк")
        self.assertEqual(self.client.post("/api/v1/templates/import-docx", content=b"invalid").status_code, 422)

    def test_payment_retries_and_distinct_events_do_not_extend_twice(self):
        key = "test-payment-key-" * 3
        with main.db() as connection:
            org = connection.execute("SELECT * FROM organizations").fetchone()
        event = {"event_id": "event1", "transaction_id": "transaction1",
                 "organization_id": org["id"], "action": "paid", "days": 15}

        def send(payload, sign=True):
            data = json.dumps(payload).encode()
            stamp = str(int(main.now().timestamp()))
            signature = hmac.new(key.encode(), stamp.encode() + b"." + data, hashlib.sha256).hexdigest()
            return self.client.post("/api/v1/payments/webhook", content=data,
                                    headers={"X-Forma-Timestamp": stamp, "X-Forma-Signature": signature if sign else ""})

        with patch.dict(os.environ, {"FORMA_PAYMENT_WEBHOOK_KEY": key}):
            self.assertEqual(send(event, sign=False).status_code, 401)
            self.assertEqual(send(event).status_code, 200)
            self.assertEqual(send(event).status_code, 200)
            self.assertEqual(send(event | {"event_id": "event2"}).status_code, 200)
            self.assertEqual(send(event | {"days": 1}).status_code, 409)
            expiry = self.client.get("/api/v1/license").json()["expires_at"]
            self.assertEqual(datetime.fromisoformat(expiry), datetime.fromisoformat(org["expires"]) + timedelta(days=15))
            self.assertEqual(send(event | {"event_id": "event3", "action": "refunded", "days": 0}).status_code, 200)
            self.assertEqual(self.client.get("/api/v1/license").json()["expires_at"], expiry)

    def test_telegram_link_deduplication_and_draft(self):
        secret = "test-telegram-secret-" * 2
        with patch.dict(os.environ, {"FORMA_TELEGRAM_BOT": "FormaTestBot", "FORMA_TELEGRAM_WEBHOOK_SECRET": secret}):
            result = self.client.post("/api/v1/telegram/link")
            code = parse_qs(urlparse(result.json()["url"]).query)["start"][0]

            def update(text, update_id, signed=True):
                return self.client.post("/api/v1/telegram/webhook", json={"update_id": update_id,
                    "message": {"chat": {"id": 12, "type": "private"}, "from": {"id": 12}, "text": text}},
                    headers={"X-Telegram-Bot-Api-Secret-Token": secret if signed else ""})

            self.assertEqual(update("/start " + code, 1, signed=False).status_code, 401)
            self.assertEqual(update("/start " + code, 1).json()["method"], "sendMessage")
            self.assertTrue(self.client.get("/api/v1/telegram").json()["linked"])
            self.assertEqual(update("/draft certificate", 2).json()["method"], "sendMessage")
            self.assertEqual(update("/draft certificate", 2).json(), {"ok": True})
            self.assertEqual(len(self.client.get("/api/v1/documents").json()), 1)
            self.assertEqual(self.client.delete("/api/v1/telegram/link").status_code, 200)
            self.assertFalse(self.client.get("/api/v1/telegram").json()["linked"])

    def test_mapped_workbook_favorites_and_image_pdf(self):
        workbook = Workbook()
        workbook.active.title = "Служебный"
        workbook.active.append(["Примечание"])
        sheet = workbook.create_sheet("Ученики")
        sheet.append(["Курс", "Имя"])
        sheet.append(["Python", "Аида"])
        data = io.BytesIO()
        workbook.save(data)
        preview = self.client.post("/api/v1/people/import?format=xlsx&inspect=true", content=data.getvalue())
        self.assertEqual(preview.json()["sheets"][1]["columns"][:2], ["Курс", "Имя"])
        result = self.client.post("/api/v1/people/import", params={
            "format": "xlsx", "sheet": "Ученики", "mapping": '{"full_name":1,"group_name":0}',
        }, content=data.getvalue())
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["sample"][0]["full_name"], "Аида")
        url = "/api/v1/templates/certificate/favorite"
        self.assertEqual(self.client.put(url, json={"favorite": True}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/dashboard").json()["favorites"][0]["id"], "certificate")
        self.assertEqual(self.client.put(url, json={"favorite": False}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/dashboard").json()["favorites"], [])
        data = io.BytesIO()
        Image.new("RGB", (60, 40), (10, 20, 30)).save(data, format="JPEG")
        asset = self.client.post("/api/v1/assets", content=data.getvalue())
        self.assertEqual(asset.status_code, 201, asset.text)
        image = {"id": str(uuid4()), "kind": "image", "asset_id": asset.json()["id"],
                 "x": 10, "y": 10, "width": 50, "height": 30}
        self.assertEqual(self.client.get("/api/v1/assets/" + image["asset_id"]).headers["content-type"], "image/png")
        doc = {"title": "Логотип", "mode": "canvas", "layout": {"elements": [image]}}
        result = self.client.post("/api/v1/documents", json=doc)
        self.assertEqual(result.status_code, 201, result.text)
        self.assertTrue(self.client.get("/api/v1/documents/" + result.json()["id"] + "/pdf").content.startswith(b"%PDF"))
        image["asset_id"] = str(uuid4())
        self.assertEqual(self.client.post("/api/v1/documents", json=doc).status_code, 404)
        html = self.client.post("/api/v1/templates/import-html", content="<h1>Шаблон</h1><script>hidden</script><p>Текст</p>".encode())
        self.assertEqual(html.json(), {"title": "Шаблон", "body": "Шаблон\n\nТекст"})

    def test_formatted_pages_and_group_specific_batch_parameters(self):
        for name, group in (("Аида", "A"), ("Малика", "B")):
            result = self.client.post("/api/v1/people", json={"full_name": name, "group_name": group})
            self.assertEqual(result.status_code, 201)
        content = "# Тема\n- Строка\n[[page]]\n{{person.full_name}} · {{document.date}} · {{contract.amount}}"
        document = {"title": "Партия", "body": content, "formatted": True}
        plan = self.client.post("/api/v1/batches/preview", json={
            "document": document, "groups": ["A", "B"], "parameters": {"contract.amount": "100 000 UZS"},
            "group_overrides": {"A": {"document.date": "2030-01-01"}, "B": {"document.date": "2030-02-02"}},
        })
        self.assertEqual(plan.status_code, 200, plan.text)
        self.assertEqual(plan.json()["count"], 2)
        self.assertEqual(self.client.post("/api/v1/batches", json={"id": plan.json()["id"]}).status_code, 202)
        from backend.workflows import work_once
        for _ in range(3):
            self.assertTrue(work_once())
        rows = self.client.get("/api/v1/documents?archive=true").json()
        self.assertEqual({row["rendered"].splitlines()[-1] for row in rows},
                         {"Аида · 2030-01-01 · 100 000 UZS", "Малика · 2030-02-02 · 100 000 UZS"})
        pdf = self.client.get("/api/v1/documents/" + rows[0]["id"] + "/pdf")
        self.assertEqual(pdf.status_code, 200)
        self.assertIn(b"/Count 2", pdf.content)
        docx = self.client.get("/api/v1/documents/" + rows[0]["id"] + "/docx")
        from zipfile import ZipFile
        with ZipFile(io.BytesIO(docx.content)) as archive:
            from xml.etree import ElementTree
            from backend.docx import WORD
            xml = ElementTree.fromstring(archive.read("word/document.xml"))
            br = xml.find(f".//{{{WORD}}}br")
            self.assertEqual(br.attrib[f"{{{WORD}}}type"], "page")

    def test_ai_styling_is_scoped_and_applied_once(self):
        import httpx
        source = self.client.post("/api/v1/documents", json={
            "title": "Сертификат", "mode": "canvas", "layout": {"elements": [
                {"id": str(uuid4()), "kind": "text", "text": "Сертификат",
                 "x": 22, "y": 35, "width": 100, "height": 28, "size": 16}
            ]},
        })
        doc = source.json()
        variants = [{"accent": "#222222", "border": border, "align": alignment, "emphasis": 1}
                    for border, alignment in (("none", "L"), ("single", "R"), ("double", "C"))]
        upstream = httpx.Response(200, request=httpx.Request("POST", "https://generativelanguage.googleapis.com"),
                                  json={"candidates": [{"content": {"parts": [{"text": json.dumps({"variants": variants})}]}}]})
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test", "FORMA_GEMINI_MODEL": "test-model"}), \
                patch("backend.workflows.httpx.post", return_value=upstream) as provider:
            response = self.client.post("/api/v1/ai/design", json={"document_id": doc["id"], "message": "Три рамки"})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(len(response.json()), 3)
            self.assertNotIn("Сертификат", json.dumps(provider.call_args.kwargs["json"], ensure_ascii=False))
        plans = response.json()
        first = self.client.post("/api/v1/ai/plans/" + plans[2]["id"] + "/confirm")
        self.assertEqual(first.json()["version"], 2)
        self.assertEqual(len(json.loads(first.json()["layout"])["elements"]), 3)
        second = self.client.post("/api/v1/ai/plans/" + plans[0]["id"] + "/confirm")
        self.assertEqual(second.json()["code"], "version_conflict_or_locked")

    def test_svg_and_pdf_background_import(self):
        svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="#111"/></svg>'
        source = self.client.post("/api/v1/assets?format=svg", content=svg)
        self.assertEqual(source.status_code, 201, source.text)
        malicious = b'<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.test/x.png"/></svg>'
        self.assertEqual(self.client.post("/api/v1/assets?format=svg", content=malicious).status_code, 422)
        document = self.client.post("/api/v1/documents", json={"title": "Фон"})
        pdf = self.client.get("/api/v1/documents/" + document.json()["id"] + "/pdf").content
        imported = self.client.post("/api/v1/assets?format=pdf", content=pdf)
        self.assertEqual(imported.status_code, 201, imported.text)
        asset = self.client.get("/api/v1/assets/" + imported.json()["id"])
        self.assertEqual(asset.headers["content-type"], "image/png")

    def test_org_roles_and_archive_enforcement(self):
        org = self.client.put("/api/v1/organization", json={"name": "Forma Test", "number_prefix": "FRM"}).json()
        self.assertEqual(org["number_prefix"], "FRM")
        new_user = self.client.post("/api/v1/organization/users", json={
            "email": "viewer@example.test", "role": "viewer", "password": "test-not-a-real-password",
        })
        self.assertEqual(new_user.status_code, 201, new_user.text)
        doc = self.client.post("/api/v1/documents", json={"title": "Черновик"})
        url = "/api/v1/documents/" + doc.json()["id"]
        issued = self.client.post(url + "/issue", json={"version": 1})
        self.assertTrue(issued.json()["number"].startswith("FRM-"))
        with main.db(True) as connection:
            seed = admin.enroll(connection, "owner@example.test")
        code = admin.otp(seed, int(main.now().timestamp() // 30))
        self.assertEqual(self.client.post("/api/v1/admin/mfa", json={"code": code}).status_code, 200)
        endpoint = "/api/v1/admin/organizations/" + doc.json()["org"] + "/archive"
        self.assertEqual(self.client.post(endpoint, json={"name": "incorrect", "reason": "Архив тест"}).status_code, 422)
        self.assertEqual(self.client.post(endpoint, json={"name": "Forma Test", "reason": "Архив тест"}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/license").json()["status"], "archived")
        self.assertEqual(self.client.post("/api/v1/documents", json={"title": "Отклонён"}).status_code, 403)
        self.assertEqual(self.client.get(url + "/pdf").status_code, 200)

    def test_external_asset_objects_are_private(self):
        objects = {}
        def put(key, data):
            objects[key] = data
        def get(row):
            return objects[row["object_key"]]
        data = io.BytesIO()
        Image.new("RGB", (16, 12)).save(data, "PNG")
        with patch("backend.storage.bucket", return_value="test-bucket"), \
                patch("backend.storage.put", side_effect=put), patch("backend.storage.get", side_effect=get):
            response = self.client.post("/api/v1/assets", content=data.getvalue())
            self.assertEqual(response.status_code, 201, response.text)
            key = response.json()["id"]
            with main.db() as connection:
                row = connection.execute("SELECT data,object_key,object_bytes FROM canvas_assets WHERE id=?", (key,)).fetchone()
            self.assertEqual(row["data"], b"")
            self.assertEqual(row["object_bytes"], len(objects[row["object_key"]]))
            self.assertTrue(self.client.get("/api/v1/assets/" + key).content.startswith(b"\x89PNG"))
            self.client.post("/api/v1/auth/logout")
            self.assertEqual(self.client.get("/api/v1/assets/" + key).status_code, 401)

    def test_template_versioning_and_approval(self):
        duplicate = self.client.post("/api/v1/templates/certificate/duplicate?language=uz")
        self.assertEqual(duplicate.status_code, 201, duplicate.text)
        url = "/api/v1/templates/" + duplicate.json()["id"]
        template = self.client.get(url).json()
        self.assertEqual(template["title"], "Sertifikat")
        change = template | {"title": "Kurs sertifikati"}
        self.assertEqual(self.client.patch(url, json=change).json()["version"], 2)
        self.assertEqual(self.client.patch(url, json=change).status_code, 409)
        result = self.client.post(url + "/approve", json={"version": 2})
        self.assertEqual(result.json()["status"], "approved")
        self.assertEqual(self.client.patch(url, json=change | {"version": 3}).status_code, 409)
        versions = self.client.get(url + "/versions").json()
        self.assertEqual([item["version"] for item in versions], [3, 2, 1])
        self.assertEqual(self.client.patch("/api/v1/templates/certificate", json=change).status_code, 404)

    def test_free_mode_ignores_expiry_and_rejects_payment_events(self):
        with patch.dict(os.environ, {"FORMA_BILLING_ENABLED": "false", "FORMA_PAYMENT_WEBHOOK_KEY": "a" * 40}):
            with main.db(True) as connection:
                connection.execute("UPDATE organizations SET expires='2020-01-01T00:00:00+00:00'")
            self.assertEqual(self.client.get("/api/v1/license").json()["status"], "free")
            self.assertEqual(self.client.post("/api/v1/documents", json={"title": "Бесплатный"}).status_code, 201)
            self.assertEqual(self.client.post("/api/v1/payments/webhook").status_code, 503)
            with main.db(True) as connection:
                connection.execute("UPDATE organizations SET suspended=1")
            self.assertEqual(self.client.post("/api/v1/documents", json={"title": "Отключённый"}).status_code, 403)

    def test_table_variables_and_multiple_canvas_pages(self):
        person = self.client.post("/api/v1/people", json={"full_name": "Тестовый участник"}).json()
        table = {"kind": "table", "id": str(uuid4()), "x": 10, "y": 10, "width": 140, "height": 42, "size": 12,
                 "header": True, "cells": [["Имя", "Номер"], ["{{person.full_name}}", "{{document.number}}"]]}
        doc = {"title": "Таблица", "mode": "canvas", "person_id": person["id"],
               "layout": {"elements": [table], "pages": [{"width": 210, "height": 297, "elements": []}]}}
        created = self.client.post("/api/v1/documents", json=doc)
        self.assertEqual(created.status_code, 201, created.text)
        url = "/api/v1/documents/" + created.json()["id"]
        result = self.client.post(url + "/issue", json={"version": 1})
        self.assertEqual(result.status_code, 200, result.text)
        rendered = json.loads(result.json()["rendered_layout"])
        self.assertEqual(rendered["elements"][0]["cells"][1], ["Тестовый участник", result.json()["number"]])
        pdf = self.client.get(url + "/pdf")
        self.assertIn(b"/Count 2", pdf.content)
        table["cells"] = [["invalid", "width"], ["only one"]]
        self.assertEqual(self.client.post("/api/v1/documents", json=doc).status_code, 422)

    def test_fidelity_import_keeps_pages_and_enables_overlays(self):
        from fpdf import FPDF
        output = FPDF()
        output.set_font("Helvetica", size=12)
        for label in ("First page", "Second page"):
            output.add_page()
            output.cell(0, 12, label)
        response = self.client.post("/api/v1/assets/import-layout?format=pdf", content=bytes(output.output()))
        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertEqual(payload["page_count"], 2)
        last = payload["layout"]["pages"][0]
        self.assertEqual(last["elements"][0]["kind"], "image")
        last["elements"].append({"kind": "text", "id": str(uuid4()), "text": "Overlay", "x": 5, "y": 30, "width": 80, "height": 15})
        result = self.client.post("/api/v1/documents", json={"title": "Imported", "mode": "canvas", "layout": payload["layout"]})
        self.assertEqual(result.status_code, 201, result.text)
        export = self.client.get("/api/v1/documents/" + result.json()["id"] + "/pdf")
        self.assertEqual(export.status_code, 200)
        self.assertIn(b"/Count 2", export.content)

    def test_html_and_docx_keep_visual_page_breaks(self):
        import shutil
        html = b'<style>table{border-collapse:collapse}td{border:1px solid black}</style><table><tr><td>First</td></tr></table><p style="break-before:page">Second</p>'
        response = self.client.post("/api/v1/assets/import-layout?format=html", content=html)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["page_count"], 2)
        if shutil.which("soffice"):
            from backend.docx import export
            data = export("Template", "# Heading\n[[page]]\nSecond", formatted=True)
            response = self.client.post("/api/v1/assets/import-layout?format=docx", content=data)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["page_count"], 2)

    def test_ai_illustration_requires_confirmation(self):
        import base64
        import httpx
        source = self.client.post("/api/v1/documents", json={"title": "Private", "mode": "canvas", "layout": {}})
        key = source.json()["id"]
        image = io.BytesIO()
        Image.new("RGB", (24, 30)).save(image, "PNG")
        generated = base64.b64encode(image.getvalue()).decode()
        upstream = httpx.Response(200, request=httpx.Request("POST", "https://generativelanguage.googleapis.com"),
                                  json={"candidates":[{"content":{"parts":[{"inlineData":{"data":generated}}]}}]})
        with patch.dict(os.environ, {"FORMA_GEMINI_IMAGE_MODEL":"test","GEMINI_API_KEY":"test"}), \
                patch("backend.workflows.httpx.post", return_value=upstream) as provider:
            proposal = self.client.post("/api/v1/ai/illustration", json={"document_id":key,"message":"Decorative waves"})
            self.assertEqual(proposal.status_code, 200, proposal.text)
            self.assertNotIn("Private", str(provider.call_args.kwargs["json"]))
        current = self.client.get("/api/v1/documents/" + key).json()
        self.assertEqual(json.loads(current["layout"])["elements"], [])
        confirmed = self.client.post("/api/v1/ai/plans/" + proposal.json()["id"] + "/confirm")
        self.assertEqual(confirmed.status_code, 200, confirmed.text)
        self.assertEqual(json.loads(confirmed.json()["layout"])["elements"][0]["kind"], "image")

    def test_gemini_command_executes_only_after_confirmation(self):
        import httpx
        def response(action):
            return httpx.Response(200, request=httpx.Request("POST", "https://generativelanguage.googleapis.com"), json={
                "candidates":[{"content":{"parts":[{"text":json.dumps(action)}]}}]})
        with patch.dict(os.environ, {"GEMINI_API_KEY":"test-only-value"}), patch("backend.workflows.httpx.post") as provider:
            provider.return_value = response({"action":"add_person","full_name":"Аида","group_name":"Python"})
            proposal = self.client.post("/api/v1/ai/chat", json={"message":"Добавь Аиду в Python"})
            self.assertEqual(proposal.status_code, 200, proposal.text)
            self.assertEqual(self.client.get("/api/v1/people").json(), [])
            path = "/api/v1/ai/plans/" + proposal.json()["id"] + "/confirm"
            first = self.client.post(path).json()
            self.assertEqual(self.client.post(path).json()["person"]["id"], first["person"]["id"])
            provider.return_value = response({"action":"find_people","query":"Аида"})
            results = self.client.post("/api/v1/ai/chat", json={"message":"Найди Аиду"}).json()
            self.assertEqual(results["results"][0]["title"], "Аида")
            provider.return_value = response({"action":"batch","title":"Сертификат","body":"{{person.full_name}}",
                                              "category":"certificate","group_name":"Python"})
            plan = self.client.post("/api/v1/ai/chat", json={"message":"Выпусти сертификаты группе Python"})
            self.assertEqual(plan.status_code, 200, plan.text)
            self.assertEqual(self.client.get("/api/v1/documents").json(), [])
            self.assertEqual(self.client.post("/api/v1/batches", json={"id":plan.json()["id"]}).status_code, 202)
            from backend.workflows import work_once
            self.assertTrue(work_once())
            self.assertEqual(self.client.get("/api/v1/documents").json()[0]["rendered"], "Аида")

    def test_gemini_key_is_validated_encrypted_and_never_returned(self):
        import httpx
        token = "not-a-production-key"
        accepted = httpx.Response(200, request=httpx.Request("GET", "https://generativelanguage.googleapis.com"),
                                  json={"supportedGenerationMethods":["generateContent"]})
        with patch("backend.gemini.httpx.get",return_value=accepted):
            saved = self.client.put("/api/v1/ai/settings", json={"key":token,"model":"gemini-flash-latest"})
        self.assertEqual(saved.status_code,200,saved.text)
        self.assertNotIn(token,saved.text)
        self.assertNotIn(token,self.client.get("/api/v1/ai/settings").text)
        with main.db() as connection:
            record = connection.execute("SELECT org,token FROM gemini_settings").fetchone()
        self.assertNotIn(token,record["token"])
        self.assertEqual(main.gemini.settings(record["org"])[0],token)

    def test_nvidia_provider_runs_a_confirmed_action(self):
        import httpx
        action = {"action":"add_person","full_name":"NVIDIA test","group_name":"AI"}
        response = httpx.Response(200, request=httpx.Request("POST", main.gemini.NVIDIA_URL),
                                  json={"choices":[{"message":{"content":json.dumps(action)}}]})
        with patch("backend.gemini.httpx.post", return_value=response) as endpoint:
            config = self.client.put("/api/v1/ai/settings", json={
                "provider":"nvidia","key":"synthetic-test-token","model":"nvidia/test-model"})
            self.assertEqual(config.status_code, 200, config.text)
            self.assertTrue(self.client.get("/api/v1/ai/settings").json()["providers"]["nvidia"]["configured"])
            plan = self.client.post("/api/v1/ai/chat", json={"message":"Add person","provider":"nvidia"})
            self.assertEqual(plan.status_code,200,plan.text)
            self.assertEqual(endpoint.call_args.args[0], main.gemini.NVIDIA_URL)
            self.assertEqual(endpoint.call_args.kwargs["json"]["model"], "nvidia/test-model")
        self.assertEqual(self.client.get("/api/v1/people").json(), [])
        result = self.client.post("/api/v1/ai/plans/"+plan.json()["id"]+"/confirm")
        self.assertEqual(result.status_code,200,result.text)
        self.assertEqual(self.client.get("/api/v1/people").json()[0]["full_name"], "NVIDIA test")

    def test_imax_starter_and_canvas_ai_preview(self):
        import httpx
        starter = self.client.get("/api/v1/templates").json()[0]
        self.assertEqual(starter["id"], "imax-reference")
        original = starter["layouts"]["ru"]
        self.assertEqual((original["width"], original["height"]), (210, 297))
        self.assertTrue(any(item["slot"] == "logo" for item in original["elements"]))
        self.assertTrue(any(item["kind"] == "signature" for item in original["elements"]))
        changes = {"message":"Готово к предпросмотру","edits":[
            {"action":"background","color":"#edf0ff"},
            {"action":"update","index":4,"text":"НОВАЯ СПРАВКА","size":20},
        ]}
        upstream = httpx.Response(200, request=httpx.Request("POST", "https://generativelanguage.googleapis.com"),
                                  json={"candidates":[{"content":{"parts":[{"text":json.dumps(changes)}]}}]})
        with patch.dict(os.environ, {"GEMINI_API_KEY":"test","FORMA_GEMINI_MODEL":"test-model"}), \
                 patch("backend.workflows.httpx.post", return_value=upstream):
            response = self.client.post("/api/v1/ai/editor", json={"layout":original, "message":"Измени заголовок"})
        self.assertEqual(response.status_code, 200, response.text)
        layout = response.json()["layout"]
        self.assertEqual(layout["background"], "#edf0ff")
        self.assertEqual(layout["elements"][4]["text"], "НОВАЯ СПРАВКА")
        self.assertEqual(self.client.get("/api/v1/documents").json(), [])
        result = self.client.post("/api/v1/documents", json={"title":"Справка","mode":"canvas","layout":layout})
        self.assertEqual(result.status_code, 201, result.text)
        key = result.json()["id"]
        pdf = self.client.get("/api/v1/documents/" + key + "/pdf")
        self.assertEqual(pdf.status_code, 200, pdf.text[:160] if not pdf.is_success else "")
        self.assertTrue(pdf.content.startswith(b"%PDF"))
