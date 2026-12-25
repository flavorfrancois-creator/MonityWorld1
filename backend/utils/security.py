"""Rate limiting des routes d'authentification et en-têtes de sécurité."""
import time
from collections import defaultdict, deque
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

# (préfixe de chemin, tentatives max, fenêtre en secondes)
LIMITS = [
    ("/api/auth/admin/login", 10, 300),
    ("/api/auth/login", 10, 300),
    ("/api/auth/verify-otp", 8, 300),
    ("/api/auth/resend-otp", 5, 300),
    ("/api/auth/forgot-password", 5, 900),
    ("/api/auth/reset-password", 8, 900),
]
_hits = defaultdict(deque)


def client_ip(request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_rate(key: str, limit: int, window: int, now: float = None) -> int:
    """Retourne 0 si autorisé, sinon le nombre de secondes à attendre."""
    now = time.monotonic() if now is None else now
    q = _hits[key]
    while q and q[0] <= now - window:
        q.popleft()
    if len(q) >= limit:
        return max(1, int(q[0] + window - now))
    q.append(now)
    return 0


class SecurityMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        if request.method == "POST":
            path = request.url.path.rstrip("/")
            for prefix, limit, window in LIMITS:
                if path == prefix:
                    wait = check_rate(f"{prefix}|{client_ip(request)}", limit, window)
                    if wait:
                        return JSONResponse(
                            {"detail": "Trop de tentatives. Réessayez plus tard."},
                            status_code=429, headers={"Retry-After": str(wait)})
                    break
        resp = await call_next(request)
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return resp
