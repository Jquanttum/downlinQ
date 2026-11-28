import requests
MAX_BYTES = 200 * 1024 * 1024
class TooLarge(Exception): pass
class Interrupted(Exception): pass

def stream_body(resp, cap=MAX_BYTES, chunk=65536):
    """Yield the body; aborts loudly (never silently truncates) on overflow or transfer errors."""
    total = 0
    try:
        for c in resp.iter_content(chunk):
            total += len(c)
            if total > cap: raise TooLarge(f"Document exceeds {cap} bytes")
            yield c
    except requests.RequestException as e:
        raise Interrupted(str(e)) from e
    finally:
        resp.close()
