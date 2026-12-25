"""Design de tableau de bord des clients, choisi par l'administrateur pour chaque pays."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database import db, get_admin, get_current_user, now_iso
from rbac import can_access_country

router = APIRouter(prefix="/api")

DESIGNS = ["classique", "analytics", "glass", "pulse", "pastel", "cyber", "frost"]
DEFAULT_KEY = "ALL"  # design de repli pour les pays sans choix
WRITE_ROLES = {"admin", "primary_admin", "secondary_primary_admin"}


class DesignReq(BaseModel):
    design: str


@router.get("/admin/country-dashboards")
async def list_country_dashboards(admin=Depends(get_admin)):
    chosen = {d["country"]: d["design"] async for d in db.country_dashboard_designs.find({}, {"_id": 0})}
    countries = await db.countries.find({}, {"_id": 0, "code": 1, "name": 1, "flag": 1}).sort("name", 1).to_list(500)
    rows = [{"code": c["code"], "name": c.get("name", c["code"]), "flag": c.get("flag", ""),
             "design": chosen.get(c["code"]), "editable": can_access_country(admin, c["code"])} for c in countries]
    return {"designs": DESIGNS, "default": chosen.get(DEFAULT_KEY, "classique"), "countries": rows}


@router.put("/admin/country-dashboards/{code}")
async def set_country_dashboard(code: str, req: DesignReq, admin=Depends(get_admin)):
    code = code.upper()
    if admin.get("role") not in WRITE_ROLES:
        raise HTTPException(403, "Accès refusé")
    if req.design not in DESIGNS:
        raise HTTPException(400, "Design inconnu")
    if code != DEFAULT_KEY:
        if not await db.countries.find_one({"code": code}, {"_id": 1}):
            raise HTTPException(404, "Pays introuvable")
        if not can_access_country(admin, code):
            raise HTTPException(403, "Pays hors de votre périmètre")
    elif admin.get("role") == "admin" and admin.get("assigned_countries"):
        raise HTTPException(403, "Le design par défaut est réservé aux administrateurs sans restriction de pays")
    await db.country_dashboard_designs.update_one(
        {"country": code},
        {"$set": {"design": req.design, "updated_by": admin["id"], "updated_at": now_iso()}},
        upsert=True,
    )
    return {"country": code, "design": req.design}


@router.delete("/admin/country-dashboards/{code}")
async def reset_country_dashboard(code: str, admin=Depends(get_admin)):
    code = code.upper()
    if admin.get("role") not in WRITE_ROLES:
        raise HTTPException(403, "Accès refusé")
    if code != DEFAULT_KEY and not can_access_country(admin, code):
        raise HTTPException(403, "Pays hors de votre périmètre")
    await db.country_dashboard_designs.delete_one({"country": code})
    return {"country": code, "design": None}


@router.get("/dashboard-design")
async def my_dashboard_design(user=Depends(get_current_user)):
    for key in (user.get("country"), DEFAULT_KEY):
        if key:
            doc = await db.country_dashboard_designs.find_one({"country": key}, {"_id": 0, "design": 1})
            if doc and doc["design"] in DESIGNS:
                return {"design": doc["design"]}
    return {"design": "classique"}
