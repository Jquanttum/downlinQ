import pytest
import requests
import security.guard as g
from downloads.stream import Interrupted, TooLarge, stream_body
from tests.conftest import R

BLOCKED = ["http://localhost/a.pdf", "http://127.0.0.1/a.pdf", "http://10.0.0.5/a.pdf", "http://192.168.1.1/a.pdf",
           "http://172.16.0.1/a.pdf", "http://[::1]/a.pdf", "http://[::ffff:127.0.0.1]/a.pdf", "http://2130706433/a.pdf",
           "http://169.254.169.254/latest/meta-data/", "http://metadata.google.internal/", "http://100.64.0.1/a.pdf",
           "ftp://example.test/a.pdf", "file:///etc/passwd", "javascript:alert(1)", "http://user:pw@example.test/a.pdf",
           "https://example.test:22/a.pdf"]

@pytest.mark.parametrize("url", BLOCKED)
def test_blocked_urls(url, public_dns):  # 26 localhost, 27 private IP, 28 metadata, 32 scheme
    with pytest.raises(g.Blocked): g.validate_url(url)

def test_public_url_allowed(public_dns): assert g.validate_url("https://example.test/a.pdf") == "93.184.216.34"

def test_dns_rebinding_hostname_resolving_private(monkeypatch):  # 30
    monkeypatch.setattr(g, "resolve_ips", lambda h: ["10.0.0.5"])
    with pytest.raises(g.Blocked): g.validate_url("https://evil.test/a.pdf")

def test_dns_rebinding_blocked_at_connect_time(monkeypatch):  # 30: validation passes, then DNS flips before connecting
    answers = iter([["93.184.216.34"], ["127.0.0.1"]])
    monkeypatch.setattr(g, "resolve_ips", lambda h: next(answers))
    g.validate_url("https://rebind.test/")
    with pytest.raises(g.Blocked): g._guarded_create_connection(("rebind.test", 443))

def test_malicious_redirect_to_internal(public_dns):  # 29
    send = lambda m, u, h: R(302, {"Location": "http://169.254.169.254/latest/meta-data/"})
    with pytest.raises(g.Blocked): g.safe_request("GET", "https://a.test/x", send=send)

def test_redirect_followed_and_final_url_recorded(public_dns):  # 18
    hops = {"https://a.test/x": R(301, {"Location": "/y.pdf"}), "https://a.test/y.pdf": R(200)}
    r = g.safe_request("GET", "https://a.test/x", send=lambda m, u, h: hops[u])
    assert r.final_url == "https://a.test/y.pdf"

def test_redirect_loop(public_dns):  # 19
    send = lambda m, u, h: R(302, {"Location": "https://a.test/b" if u.endswith("/a") else "https://a.test/a"})
    with pytest.raises(g.RedirectError): g.safe_request("GET", "https://a.test/a", send=send)

def test_oversized_response_aborts():  # 31, 24
    with pytest.raises(TooLarge): list(stream_body(R(body=b"x" * 5000), cap=1000, chunk=500))

def test_interrupted_transfer_is_reported():  # 23
    with pytest.raises(Interrupted): list(stream_body(R(body=b"x" * 10, raises=requests.ConnectionError("reset"))))

def test_complete_transfer_streams_all_bytes():
    assert b"".join(stream_body(R(body=b"abc" * 1000), chunk=100)) == b"abc" * 1000
