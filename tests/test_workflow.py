import io
import os
import secrets
import tempfile
import unittest

import httpx
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from openpyxl import Workbook

from backend import main
from backend.workflows import work_once


class WorkflowTest(unittest.TestCase):
    def test_ai_proposal_requires_confirmation(self):
        with tempfile.TemporaryDirectory() as directory:
            password = secrets.token_urlsafe(20)
            email = "owner@example.test"
            draft = main.Document(title="Certificate", category="certificate", mode="canvas",
                                  body="Awarded to {{person.full_name}}", language="en")
            upstream = httpx.Response(200, request=httpx.Request("POST", "https://generativelanguage.googleapis.com"),
                                      json={"candidates":[{"content":{"parts":[{"text":draft.model_dump_json()}]}}]})
            with patch.object(main, "DB", Path(directory) / "test.db"), patch.dict(os.environ, {
                "FORMA_BOOTSTRAP_EMAIL": email, "FORMA_BOOTSTRAP_PASSWORD": password,
                "FORMA_PUBLIC_URL": "", "FORMA_BILLING_ENABLED":"true", "GEMINI_API_KEY": "test-placeholder", "FORMA_GEMINI_MODEL": "test-model",
            }), TestClient(main.app) as client, patch("backend.workflows.httpx.post", return_value=upstream):
                self.assertEqual(client.post("/api/v1/auth/login", json={"email":email,"password":password}).status_code, 200)
                proposal = client.post("/api/v1/ai/chat", json={"message":"Prepare a certificate","language":"en"})
                self.assertEqual(proposal.status_code, 200, proposal.text)
                self.assertEqual(client.get("/api/v1/documents").json(), [])
                url = "/api/v1/ai/plans/" + proposal.json()["id"] + "/confirm"
                first = client.post(url)
                self.assertEqual(first.status_code, 200)
                self.assertEqual(client.post(url).json()["id"], first.json()["id"])
                self.assertEqual(len(client.get("/api/v1/documents").json()), 1)
                self.assertEqual(client.post("/api/v1/templates", json=draft.model_dump()).status_code, 201)
                self.assertEqual(len(client.get("/api/v1/templates").json()), len(main.TEMPLATES) + 1)

    def test_import_issue_and_tenant_boundaries(self):
        with tempfile.TemporaryDirectory() as directory:
            password = secrets.token_urlsafe(20)
            email = "owner@example.test"
            with patch.object(main, "DB", Path(directory) / "test.db"), patch.dict(os.environ, {
                "FORMA_BOOTSTRAP_EMAIL": email,
                "FORMA_BOOTSTRAP_PASSWORD": password,
                "FORMA_PUBLIC_URL": "", "FORMA_BILLING_ENABLED":"true",
                "GEMINI_API_KEY": "",
            }), TestClient(main.app) as client:
                self.assertEqual(client.get("/api/v1/health").status_code, 200)
                self.assertIn("Forma.", client.get("/").text)
                self.assertEqual(client.get("/api/v1/documents").status_code, 401)
                response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(client.post("/api/v1/ai/chat", json={"message":"Сертификат"}).status_code, 503)
                workbook = Workbook()
                workbook.active.append(["full_name", "group_name"])
                for index in range(1000):
                    workbook.active.append([f"Ўктам O‘g‘li №{index}", "Python"])
                workbook.active.append(["Ўктам O‘g‘li №0", "Python"])
                workbook.active.append(["", "Python"])
                data = io.BytesIO()
                workbook.save(data)
                preview = client.post("/api/v1/people/import?format=xlsx", content=data.getvalue()).json()
                self.assertEqual(preview["count"], 1000, preview)
                self.assertEqual({error["error"] for error in preview["errors"]}, {"duplicate", "invalid_person"})
                commit_url = f'/api/v1/imports/{preview["id"]}/commit'
                for _ in range(2):
                    self.assertEqual(client.post(commit_url).json(), {"imported": 1000})
                body = {"title":"Сертификат", "mode":"canvas", "category":"certificate",
                        "body":"Имя: {{person.full_name}}"}
                batch = client.post("/api/v1/batches/preview", json={"document":body, "group_name":"Python"}).json()
                self.assertEqual(batch["count"], 1000, batch)
                self.assertFalse(work_once())
                self.assertEqual(client.post("/api/v1/batches", json={"id":"unknown"}).status_code, 404)
                for _ in range(2):
                    self.assertEqual(client.post("/api/v1/batches", json={"id":batch["id"]}).status_code, 202)
                for _ in range(1001):
                    self.assertTrue(work_once())
                self.assertFalse(work_once())
                report = client.get(f'/api/v1/batches/{batch["id"]}').json()
                self.assertEqual(report["counts"], {"issued":1000})
                with main.db() as connection:
                    totals = connection.execute("SELECT count(*),count(DISTINCT number),count(DISTINCT rendered) FROM documents").fetchone()
                    self.assertEqual(tuple(totals), (1000, 1000, 1000))
                doc = client.get("/api/v1/documents?q=сертификат&archive=true").json()[0]
                base = "/api/v1/documents/" + doc["id"]
                pdf = client.get(base + "/pdf")
                self.assertEqual(pdf.status_code, 200, pdf.text[:200] if pdf.status_code != 200 else "")
                self.assertTrue(pdf.content.startswith(b"%PDF"))
                verify = "/api/v1/verify/" + doc["token"]
                self.assertEqual(client.get(verify).json()["status"], "issued")
                self.assertNotIn("recipient", client.get(verify).json())
                self.assertEqual(client.post(base + "/revoke").status_code, 200)
                self.assertEqual(client.get(verify).json()["status"], "revoked")
                with main.db(True) as connection:
                    other = main.new_id()
                    salt = secrets.token_hex(16)
                    connection.execute("INSERT INTO organizations(id,name,expires) VALUES(?,?,?)",
                                       (other, "Other", "2099-01-01T00:00:00+00:00"))
                    connection.execute("INSERT INTO users VALUES(?,?,?,?,?,?)",
                                       (main.new_id(), other, "other@example.test", salt,
                                        main.password_hash(password, salt), "owner"))
                    connection.execute("UPDATE organizations SET expires='2000-01-01T00:00:00+00:00' WHERE id=?", (doc["org"],))
                self.assertEqual(client.post("/api/v1/documents", json=body).status_code, 403)
                self.assertEqual(client.get(base).status_code, 200)
                client.post("/api/v1/auth/logout")
                self.assertEqual(client.post("/api/v1/auth/login", json={"email":"other@example.test","password":password}).status_code, 200)
                self.assertEqual(client.get(base).status_code, 404)
                self.assertEqual(client.get(base + "/pdf").status_code, 404)
                self.assertEqual(client.get(f'/api/v1/batches/{batch["id"]}').status_code, 404)
                self.assertEqual(client.get("/api/v1/people").json(), [])


if __name__ == "__main__":
    unittest.main()
