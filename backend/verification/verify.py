import email.message, logging, re
from urllib.parse import unquote, urlsplit
import requests
from security.guard import Blocked, DnsError, RedirectError, safe_request

log = logging.getLogger(__name__)
UA = {"User-Agent": "DownlinQ/0.1 (document link verifier)", "Accept": "*/*"}
MIME = {"pdf": "application/pdf", "doc": "application/msword", "xls": "application/vnd.ms-excel",
        "ppt": "application/vnd.ms-powerpoint", "txt": "text/plain; charset=utf-8", "epub": "application/epub+zip",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation"}
ERRORS = {401: ("auth_required", "Authentication required"), 403: ("restricted", "Access forbidden (login, subscription or publisher restriction)"),
          404: ("not_found", "Not found"), 410: ("expired", "Link expired or removed"), 429: ("rate_limited", "Remote server is rate limiting requests")}

def safe_label(url):
    p = urlsplit(url); return f"{p.hostname}{p.path}"  # never log query strings (may hold tokens)

def sniff(chunk, ctype, ext):
    if b"%PDF-" in chunk[:1024]: return "pdf"
    start = chunk[:512].lstrip().lower()
    if start.startswith((b"<!doctype html", b"<html", b"<head", b"<body", b"<?xml")) or "html" in ctype: return "html"
    if chunk[:4] == b"PK\x03\x04":
        if ext in ("docx", "xlsx", "pptx", "epub"): return ext
        return "epub" if b"application/epub+zip" in chunk[:100] else "zip"
    if chunk[:4] == b"\xd0\xcf\x11\xe0": return ext if ext in ("doc", "xls", "ppt") else "ole"
    if ext == "txt" or ctype.startswith("text/plain"):
        try: chunk[:-4].decode("utf-8"); return "txt"
        except UnicodeDecodeError: pass
    return None

def filename_for(disposition, final_url, fmt):
    name = None
    if disposition:
        m = email.message.Message(); m["content-disposition"] = disposition; name = m.get_filename()
    if not name: name = unquote(urlsplit(final_url).path.rsplit("/", 1)[-1])
    name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", name or "").strip(" .") or "document"
    if fmt and not name.lower().endswith("." + fmt): name += "." + fmt
    return name[:150]

def _err(out, r):
    st, msg = ERRORS.get(r.status_code, ("server_error", "Remote server error") if r.status_code >= 500 else ("failed", f"HTTP {r.status_code}"))
    r.close(); return {**out, "status": st, "http_status": r.status_code, "detail": msg}

def verify(url, fetch=safe_request):
    out = dict(url=url, final_url=None, status="failed", verified=False, http_status=None, content_type=None,
               size=None, filename=None, format=None, range_supported=False, detail="")
    try:
        head = fetch("HEAD", url, UA)
        if head.status_code in (400, 405, 501): head.close()  # HEAD unsupported -> GET
        elif head.status_code >= 400: return _err(out, head)
        else: head.close()
        get = fetch("GET", url, {**UA, "Range": "bytes=0-1023"})
        if get.status_code >= 400: return _err(out, get)
        chunk = b""
        for c in get.iter_content(1024):
            chunk += c
            if len(chunk) >= 1024: break
        get.close()
    except Blocked as e: return {**out, "status": "blocked", "detail": str(e)}
    except DnsError as e: return {**out, "status": "dns_failure", "detail": str(e)}
    except RedirectError as e: return {**out, "status": "redirect_error", "detail": str(e)}
    except requests.Timeout: return {**out, "status": "timeout", "detail": "Remote server timed out"}
    except requests.RequestException as e: return {**out, "status": "network_error", "detail": type(e).__name__}
    h = get.headers
    ctype = (h.get("Content-Type") or "").split(";")[0].strip().lower()
    final = getattr(get, "final_url", url)
    size = None
    if get.status_code == 206 and "/" in (h.get("Content-Range") or ""):
        tail = h["Content-Range"].rsplit("/", 1)[1]; size = int(tail) if tail.isdigit() else None
    elif (h.get("Content-Length") or "").isdigit(): size = int(h["Content-Length"])
    path = urlsplit(final).path
    ext = path.rsplit(".", 1)[-1].lower() if "." in path else ""
    fmt = sniff(chunk, ctype, ext)
    res = {**out, "final_url": final, "http_status": get.status_code, "content_type": ctype or None, "size": size,
           "range_supported": get.status_code == 206, "format": fmt}
    if fmt in MIME:
        res.update(status="verified", verified=True, filename=filename_for(h.get("Content-Disposition"), final, fmt),
                   detail="Content signature matches " + fmt.upper())
    else:
        res.update(status="unsupported", detail="Server returned an HTML page, not a document (login or landing page?)" if fmt == "html" else "Unrecognised or unsupported file type")
    log.info("verify %s -> %s", safe_label(url), res["status"])
    return res
