import pytest
import requests
from security.guard import DnsError, Blocked
from tests.conftest import R
from verification.verify import filename_for, verify

PDF = b"%PDF-1.7\n" + b"0" * 2000
def fetcher(head, get):
    def f(method, url, headers):
        r = head if method == "HEAD" else get
        if isinstance(r, Exception): raise r
        r.final_url = url; return r
    return f

def test_valid_pdf_with_range():  # 11, 15
    f = fetcher(R(200, {"Content-Type": "application/pdf"}), R(206, {"Content-Type": "application/pdf", "Content-Range": "bytes 0-1023/54321"}, PDF[:1024]))
    r = verify("https://a.test/paper.pdf", f)
    assert (r["status"], r["verified"], r["format"], r["size"], r["range_supported"]) == ("verified", True, "pdf", 54321, True)

def test_html_served_from_pdf_url():  # 12
    f = fetcher(R(200, {"Content-Type": "text/html"}), R(200, {"Content-Type": "text/html"}, b"<!DOCTYPE html><html>login</html>"))
    r = verify("https://a.test/paper.pdf", f)
    assert r["status"] == "unsupported" and not r["verified"] and "HTML" in r["detail"]

def test_pdf_signature_beats_wrong_content_type():
    f = fetcher(R(200, {"Content-Type": "text/html"}), R(200, {"Content-Type": "text/html"}, PDF))
    assert verify("https://a.test/x", f)["format"] == "pdf"

def test_missing_content_type():  # 13
    r = verify("https://a.test/x", fetcher(R(200), R(200, body=PDF)))
    assert r["verified"] and r["content_type"] is None

def test_head_unsupported_falls_back_to_get():  # 14
    assert verify("https://a.test/x", fetcher(R(405), R(200, body=PDF)))["verified"]

def test_fake_pdf_extension_without_signature():  # 25
    r = verify("https://a.test/x.pdf", fetcher(R(200), R(200, {"Content-Type": "application/pdf"}, b"just text, not pdf" * 10)))
    assert not r["verified"] and r["status"] == "unsupported"

@pytest.mark.parametrize("code,status", [(401, "auth_required"), (403, "restricted"), (404, "not_found"), (410, "expired"), (429, "rate_limited"), (503, "server_error"), (400, "failed")])
def test_error_statuses(code, status):  # 16, 17
    assert verify("https://a.test/x", fetcher(R(code), R(code)))["status"] == status

def test_get_error_after_ok_head():
    assert verify("https://a.test/x", fetcher(R(200), R(403)))["status"] == "restricted"

@pytest.mark.parametrize("exc,status", [(requests.Timeout(), "timeout"), (DnsError("x"), "dns_failure"), (Blocked("x"), "blocked"), (requests.ConnectionError(), "network_error")])
def test_network_failures(exc, status):  # 20
    assert verify("https://a.test/x", fetcher(exc, exc))["status"] == status

def test_ooxml_and_text_types():
    zipb = b"PK\x03\x04" + b"0" * 100
    assert verify("https://a.test/r.docx", fetcher(R(200), R(200, body=zipb)))["format"] == "docx"
    assert verify("https://a.test/n.txt", fetcher(R(200), R(200, {"Content-Type": "text/plain"}, b"hello")))["format"] == "txt"

def test_filename_preserved_from_content_disposition():  # 21
    assert filename_for('attachment; filename="My Paper.pdf"', "https://a.test/x", "pdf") == "My Paper.pdf"
    assert filename_for("attachment; filename*=UTF-8''na%C3%AFve.pdf", "https://a.test/x", "pdf") == "naïve.pdf"

def test_missing_filename_generated():  # 22
    assert filename_for(None, "https://a.test/doi/pdfdirect/9977058", "pdf") == "9977058.pdf"
    assert filename_for(None, "https://a.test/", "pdf") == "document.pdf"
    assert "/" not in filename_for('attachment; filename="../../evil.pdf"', "https://a.test/", "pdf")
