from django.http import StreamingHttpResponse
from django.utils.http import content_disposition_header
from rest_framework.decorators import api_view
from rest_framework.response import Response
from downloads.stream import MAX_BYTES, stream_body
from security.guard import safe_request
from verification.verify import MIME, UA, verify

@api_view(["GET"])
def health(request): return Response({"status": "ok"})

def _url(request):
    u = request.data.get("url") if request.method == "POST" else request.query_params.get("url")
    return u.strip() if isinstance(u, str) and 0 < len(u) <= 4096 else None

@api_view(["POST"])
def verify_view(request):
    u = _url(request)
    return Response(verify(u)) if u else Response({"error": "A 'url' string is required"}, status=400)

@api_view(["GET"])
def download_view(request):
    u = _url(request)
    if not u: return Response({"error": "A 'url' string is required"}, status=400)
    res = verify(u)
    if not res["verified"]: return Response(res, status=422)  # never stream anything unverified
    try: r = safe_request("GET", res["final_url"], UA)
    except Exception: return Response({**res, "status": "failed", "detail": "Could not start download"}, status=502)
    size = int(r.headers.get("Content-Length") or 0)
    if r.status_code != 200 or size > MAX_BYTES:
        r.close(); return Response({**res, "status": "failed", "detail": "Document unavailable or too large"}, status=413 if size > MAX_BYTES else 502)
    out = StreamingHttpResponse(stream_body(r), content_type=MIME[res["format"]])
    out["Content-Disposition"] = content_disposition_header(True, res["filename"])
    out["X-Content-Type-Options"] = "nosniff"
    if size: out["Content-Length"] = size
    return out
