import asyncio
import os
import sys

os.environ.setdefault("MONGO_URL", "mongodb://localhost")
os.environ.setdefault("DB_NAME", "t")
os.environ.setdefault("JWT_SECRET", "0123456789abcdef0123")
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from fastapi import HTTPException

from routes import country_dashboards as cd


def test_rejects_unknown_design_and_non_admin_roles():
    with pytest.raises(HTTPException) as e:
        asyncio.run(cd.set_country_dashboard("CD", cd.DesignReq(design="x"), {"id": "1", "role": "admin"}))
    assert e.value.status_code == 400
    with pytest.raises(HTTPException) as e:
        asyncio.run(cd.set_country_dashboard("CD", cd.DesignReq(design="glass"), {"id": "1", "role": "manager"}))
    assert e.value.status_code == 403


def test_all_designs_known_to_frontend():
    src = open(os.path.join(os.path.dirname(__file__), "../../frontend/src/utils/appearance.js")).read()
    for d in cd.DESIGNS:
        assert f"id: '{d}'" in src


def test_routes_are_under_api_prefix():
    assert all(r.path.startswith("/api/") for r in cd.router.routes)
