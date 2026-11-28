"""SSRF defence. Every outbound connection is validated at URL level AND at socket level
(the socket hook resolves, validates and connects to the validated IP, which defeats DNS rebinding)."""
import ipaddress, socket
from urllib.parse import urljoin, urlsplit
import requests
from urllib3.util import connection as _conn

class Blocked(Exception): pass
class DnsError(Exception): pass
class RedirectError(Exception): pass

MAX_REDIRECTS, TIMEOUT = 5, (5, 15)
ALLOWED_PORTS = {None, 80, 443, 8080, 8443}
METADATA_HOSTS = {"metadata.google.internal", "metadata", "169.254.169.254", "100.100.100.200"}

def resolve_ips(host):
    try:
        return list(dict.fromkeys(i[4][0] for i in socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)))
    except socket.gaierror as e:
        raise DnsError(f"DNS lookup failed for {host}") from e

def check_ip(ip):
    a = ipaddress.ip_address(ip.split("%")[0])
    if isinstance(a, ipaddress.IPv6Address) and a.ipv4_mapped: a = a.ipv4_mapped
    if not a.is_global or a.is_multicast or a.is_loopback or a.is_private or a.is_link_local or a.is_reserved or a.is_unspecified:
        raise Blocked(f"Destination address {a} is not publicly routable")
    return str(a)

def validate_url(url):
    p = urlsplit(url)
    if p.scheme not in ("http", "https"): raise Blocked(f"Unsupported scheme: {p.scheme or 'none'}")
    if not p.hostname: raise Blocked("URL has no host")
    if p.username or p.password: raise Blocked("Credentials in URLs are not allowed")
    try: port = p.port
    except ValueError: raise Blocked("Invalid port")
    if port not in ALLOWED_PORTS: raise Blocked(f"Port {port} is not allowed")
    host = p.hostname.lower().rstrip(".")
    if host in METADATA_HOSTS: raise Blocked("Cloud metadata endpoints are blocked")
    ips = resolve_ips(host)
    for ip in ips: check_ip(ip)
    return ips[0]

_orig_create_connection = _conn.create_connection
def _guarded_create_connection(address, *a, **k):
    host, port = address
    ips = resolve_ips(host.strip("[]"))
    for ip in ips: check_ip(ip)
    return _orig_create_connection((ips[0], port), *a, **k)
_conn.create_connection = _guarded_create_connection

def _send_once(method, url, headers):
    return requests.request(method, url, headers=headers, stream=True, allow_redirects=False, timeout=TIMEOUT)

def safe_request(method, url, headers=None, send=_send_once):
    """Manual redirect handling: every hop is revalidated; loops and long chains are rejected."""
    seen = set()
    for _ in range(MAX_REDIRECTS + 1):
        validate_url(url)
        if url in seen: raise RedirectError("Redirect loop detected")
        seen.add(url)
        r = send(method, url, dict(headers or {}))
        loc = r.headers.get("Location")
        if r.status_code in (301, 302, 303, 307, 308) and loc:
            r.close(); url = urljoin(url, loc); continue
        r.final_url = url
        return r
    raise RedirectError("Too many redirects")
