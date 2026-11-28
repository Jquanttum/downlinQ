import api.views as v
from rest_framework.test import APIClient
from tests.conftest import R

def test_health(): assert APIClient().get("/api/health").json() == {"status": "ok"}
def test_verify_requires_url(): assert APIClient().post("/api/verify", {}, format="json").status_code == 400

def test_verify_endpoint(monkeypatch):
    monkeypatch.setattr(v, "verify", lambda u: {"status": "verified", "verified": True})
    assert APIClient().post("/api/verify", {"url": "https://a.test/x.pdf"}, format="json").json()["verified"]

def test_download_refuses_unverified(monkeypatch):
    monkeypatch.setattr(v, "verify", lambda u: {"status": "restricted", "verified": False})
    assert APIClient().get("/api/download", {"url": "https://a.test/x"}).status_code == 422

def test_download_streams_verified_document(monkeypatch):
    res = {"status": "verified", "verified": True, "format": "pdf", "final_url": "https://a.test/x", "filename": "Paper.pdf"}
    monkeypatch.setattr(v, "verify", lambda u: res)
    monkeypatch.setattr(v, "safe_request", lambda m, u, h: R(200, {"Content-Length": "9"}, b"%PDF-1234"))
    r = APIClient().get("/api/download", {"url": "https://a.test/x"})
    assert b"".join(r.streaming_content) == b"%PDF-1234"
    assert 'Paper.pdf' in r["Content-Disposition"] and r["X-Content-Type-Options"] == "nosniff" and r["Content-Type"] == "application/pdf"
