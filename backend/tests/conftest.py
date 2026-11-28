import pytest
from requests.structures import CaseInsensitiveDict
import security.guard as guard

class R:
    def __init__(self, status=200, headers=None, body=b"", raises=None):
        self.status_code, self.headers, self.body, self.raises = status, CaseInsensitiveDict(headers or {}), body, raises
    def iter_content(self, n=1024):
        for i in range(0, len(self.body), n): yield self.body[i:i + n]
        if self.raises: raise self.raises
    def close(self): pass

@pytest.fixture
def public_dns(monkeypatch):
    real = guard.resolve_ips  # *.test names resolve to a public IP; everything else resolves for real (literals, localhost)
    monkeypatch.setattr(guard, "resolve_ips", lambda host: ["93.184.216.34"] if host.endswith(".test") else real(host))
