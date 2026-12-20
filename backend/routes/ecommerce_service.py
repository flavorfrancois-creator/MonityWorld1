"""
Monity World - Paid e-commerce links service.
Users request the service per site; administrators approve/reject, set pricing per country;
users accept the charter; usage is billed monthly from the user's wallet.
"""
import asyncio
import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from database import db, get_current_user, get_admin, get_admin_with_kyc, gen_id, now_iso
from rbac import can_access_country
from utils.activity import log_admin_activity
from utils.ecommerce_billing import (
    normalize_host, host_matches, validate_pricing, compute_cost
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Ecommerce service"])

DEFAULT_CHARTER = (
    "Charte d'utilisation du service Liens E-commerce\n"
    "1. Le service est strictement limité au site déclaré dans la demande approuvée.\n"
    "2. Un seul lien de réception et un seul lien d'envoi sont autorisés par site.\n"
    "3. L'utilisation des liens ou des API depuis un autre site entraîne la suspension automatique du service.\n"
    "4. Les frais sont facturés chaque mois selon la grille tarifaire de votre pays et prélevés sur votre portefeuille.\n"
    "5. Une transaction n'est comptabilisée que lorsqu'elle aboutit.\n"
    "6. Le non-paiement d'une facture suspend le service jusqu'au règlement.\n"
    "7. Vous restez responsable de la conformité des ventes réalisées sur votre site."
)


class ServiceRequestReq(BaseModel):
    site_url: str
    use_receive: bool = True
    use_send: bool = False
    note: Optional[str] = None


class ReviewReq(BaseModel):
    approve: bool
    note: Optional[str] = None


class TierReq(BaseModel):
    from_count: int
    to_count: int
    fee: float


class PricingReq(BaseModel):
    mode: str  # per_tx | tiers | mixed
    currency: str = "USD"
    fixed_fee: float = 0.0
    unit_fee: float = 0.0
    tiers: List[TierReq] = []
    mixed_order: str = "per_tx_first"  # per_tx_first | tiers_first (mixed mode)


class CharterReq(BaseModel):
    text: str


class SuspendReq(BaseModel):
    reason: Optional[str] = None


# ---------- helpers ----------
def _period(dt: datetime) -> str:
    return dt.strftime("%Y-%m")


def _month_bounds(period: str):
    y, m = map(int, period.split("-"))
    start = datetime(y, m, 1, tzinfo=timezone.utc)
    end = datetime(y + (m == 12), (m % 12) + 1, 1, tzinfo=timezone.utc)
    return start.isoformat(), end.isoformat()


async def get_pricing(country: str) -> Optional[dict]:
    for code in (country, "*"):
        doc = await db.ecommerce_pricing.find_one({"country": code}, {"_id": 0})
        if doc:
            return doc
    return None


async def ensure_default_pricing(country: str) -> Optional[dict]:
    """First request in a country creates an editable grid of mode 1 (5 + 0.5 x transactions)."""
    pricing = await get_pricing(country)
    if pricing or not country:
        return pricing
    from config.countries import get_country_config
    currency = (get_country_config(country) or {}).get("default_currency", "USD")
    doc = {"country": country.upper(), "mode": "per_tx", "currency": currency, "fixed_fee": 5.0,
           "unit_fee": 0.5, "tiers": [], "mixed_order": "per_tx_first", "auto_created": True,
           "updated_at": now_iso()}
    await db.ecommerce_pricing.update_one({"country": doc["country"]}, {"$setOnInsert": doc}, upsert=True)
    return await get_pricing(country)


async def get_charter() -> dict:
    doc = await db.admin_settings.find_one({"key": "ecommerce_charter"}, {"_id": 0})
    if doc:
        return {"version": doc.get("version", 1), "text": doc["text"]}
    return {"version": 1, "text": DEFAULT_CHARTER}


async def site_link_codes(site_id: str) -> List[str]:
    links = await db.ecommerce_links.find({"site_id": site_id}, {"_id": 0, "link_code": 1}).to_list(10)
    return [l["link_code"] for l in links]


async def count_transactions(site_id: str, period: str) -> int:
    """Completed e-commerce transactions of a site during a month."""
    codes = await site_link_codes(site_id)
    if not codes:
        return 0
    start, end = _month_bounds(period)
    txs = await db.transactions.find({
        "ecommerce_link_code": {"$in": codes},
        "status": "completed",
        "type": {"$in": ["ecommerce_receive", "ecommerce_send"]},
    }, {"_id": 0, "created_at": 1}).to_list(100000)
    return sum(1 for t in txs if start <= t["created_at"] < end)


async def _notify(user_id: str, message: str, ntype: str):
    await db.notifications.insert_one({
        "id": gen_id(), "user_id": user_id, "message": message, "type": ntype,
        "is_read": False, "created_at": now_iso()
    })


async def _alert_admins(country: str, message: str):
    admins = await db.users.find(
        {"role": {"$in": ["admin", "manager", "primary_admin", "secondary_primary_admin"]}}, {"_id": 0}
    ).to_list(500)
    for a in admins:
        if can_access_country(a, country):
            await _notify(a["id"], message, "ecommerce_service_alert")


async def enforce_site(link: dict, claimed_site: Optional[str]):
    """Gate for public link endpoints: the service must be active and used from the registered site.
    Use from another site suspends the service automatically."""
    site_id = link.get("site_id")
    if not site_id:
        return  # link created before the paid service existed
    site = await db.ecommerce_sites.find_one({"id": site_id}, {"_id": 0})
    if not site or site["status"] != "active":
        raise HTTPException(403, "Le service e-commerce de ce site est suspendu")
    if not claimed_site:
        raise HTTPException(403, "Site d'origine non identifié. Utilisez le code d'intégration fourni.")
    if not host_matches(site["site_host"], claimed_site):
        await db.ecommerce_sites.update_one({"id": site_id}, {"$set": {
            "status": "suspended", "suspended_reason": "other_site_usage",
            "suspended_at": now_iso(), "last_foreign_site": normalize_host(claimed_site)}})
        await _notify(site["user_id"], f"Service e-commerce suspendu: utilisation détectée depuis un autre site ({normalize_host(claimed_site)}).", "ecommerce_service_suspended")
        await _alert_admins(site.get("country", ""), f"Service e-commerce suspendu automatiquement pour {site['site_host']}: usage depuis {normalize_host(claimed_site)}.")
        raise HTTPException(403, "Service suspendu: utilisation depuis un site non déclaré")


# ---------- user endpoints ----------
@router.get("/ecommerce-service/charter")
async def charter(u=Depends(get_current_user)):
    return await get_charter()


@router.get("/ecommerce-service/pricing")
async def my_pricing(u=Depends(get_current_user)):
    pricing = await get_pricing(u.get("country", ""))
    return {"pricing": pricing}


@router.post("/ecommerce-service/requests")
async def create_request(req: ServiceRequestReq, u=Depends(get_current_user)):
    host = normalize_host(req.site_url)
    if not host or "." not in host:
        raise HTTPException(400, "Adresse de site invalide")
    if not req.use_receive and not req.use_send:
        raise HTTPException(400, "Choisissez au moins un service (réception ou envoi)")
    if not await ensure_default_pricing(u.get("country", "")):
        raise HTTPException(400, "Ce service n'est pas encore disponible dans votre pays")
    if await db.ecommerce_service_requests.find_one(
            {"user_id": u["id"], "site_host": host, "status": "pending"}):
        raise HTTPException(400, "Une demande est déjà en attente pour ce site")
    doc = {
        "id": gen_id(), "user_id": u["id"], "user_name": u.get("name"), "user_phone": u.get("phone"),
        "country": u.get("country", ""), "site_url": req.site_url.strip(), "site_host": host,
        "use_receive": req.use_receive, "use_send": req.use_send, "note": req.note,
        "status": "pending", "created_at": now_iso()
    }
    await db.ecommerce_service_requests.insert_one(doc)
    doc.pop("_id", None)
    await _alert_admins(doc["country"], f"Nouvelle demande Liens E-commerce de {u.get('name')} pour {host}.")
    return {"message": "Demande envoyée pour approbation", "request": doc}


@router.get("/ecommerce-service/requests")
async def my_requests(u=Depends(get_current_user)):
    reqs = await db.ecommerce_service_requests.find({"user_id": u["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    sites = await db.ecommerce_sites.find({"user_id": u["id"]}, {"_id": 0}).to_list(100)
    pricing = await get_pricing(u.get("country", ""))
    period = _period(datetime.now(timezone.utc))
    for s in sites:
        count = await count_transactions(s["id"], period)
        s["current_period"] = period
        s["current_count"] = count
        s["current_cost"] = compute_cost(pricing, count) if pricing else None
        links = await db.ecommerce_links.find({"site_id": s["id"]}, {"_id": 0, "link_type": 1}).to_list(10)
        s["links"] = [l["link_type"] for l in links]
        s["unpaid_invoices"] = await db.ecommerce_invoices.find(
            {"site_id": s["id"], "status": "unpaid"}, {"_id": 0}).to_list(24)
    return {"requests": reqs, "sites": sites, "pricing": pricing, "charter": await get_charter()}


@router.post("/ecommerce-service/sites/{site_id}/accept-charter")
async def accept_charter(site_id: str, u=Depends(get_current_user)):
    site = await db.ecommerce_sites.find_one({"id": site_id, "user_id": u["id"]})
    if not site:
        raise HTTPException(404, "Site non trouvé")
    ch = await get_charter()
    update = {"charter_version": ch["version"], "charter_accepted_at": now_iso()}
    if site["status"] == "awaiting_charter":
        update.update({"status": "active", "activated_at": now_iso()})
    await db.ecommerce_sites.update_one({"id": site_id}, {"$set": update})
    return {"message": "Charte acceptée, le service est actif" if site["status"] == "awaiting_charter" else "Charte acceptée"}


@router.post("/ecommerce-service/sites/{site_id}/pay-invoices")
async def pay_invoices(site_id: str, u=Depends(get_current_user)):
    site = await db.ecommerce_sites.find_one({"id": site_id, "user_id": u["id"]})
    if not site:
        raise HTTPException(404, "Site non trouvé")
    invoices = await db.ecommerce_invoices.find({"site_id": site_id, "status": "unpaid"}, {"_id": 0}).to_list(24)
    if not invoices:
        raise HTTPException(400, "Aucune facture impayée")
    paid = 0
    for inv in invoices:
        if await _debit_invoice(site, inv):
            paid += 1
    if paid == len(invoices) and site.get("suspended_reason") == "unpaid_invoice":
        await db.ecommerce_sites.update_one({"id": site_id}, {"$set": {"status": "active", "suspended_reason": None}})
    if paid < len(invoices):
        raise HTTPException(400, "Solde insuffisant pour régler toutes les factures")
    return {"message": "Factures réglées"}


# ---------- billing ----------
async def _debit_invoice(site: dict, inv: dict) -> bool:
    wallet = await db.wallets.find_one({"user_id": site["user_id"], "currency": inv["currency"]})
    if inv["amount"] > 0 and (not wallet or wallet["balance"] < inv["amount"]):
        return False
    n = now_iso()
    if inv["amount"] > 0:
        await db.wallets.update_one({"user_id": site["user_id"], "currency": inv["currency"]},
                                    {"$inc": {"balance": -inv["amount"]}})
        user = await db.users.find_one({"id": site["user_id"]}) or {}
        await db.transactions.insert_one({
            "id": gen_id(), "sender_id": site["user_id"], "sender_name": user.get("name"),
            "sender_phone": user.get("phone"), "sender_country": site.get("country"),
            "receiver_id": None, "receiver_name": "Monity World", "receiver_phone": None,
            "amount": inv["amount"], "fee": 0.0, "currency": inv["currency"],
            "type": "ecommerce_service_fee", "status": "completed",
            "description": f"Service Liens E-commerce {site['site_host']} - {inv['period']}",
            "created_at": n, "completed_at": n
        })
    await db.ecommerce_invoices.update_one({"id": inv["id"]}, {"$set": {"status": "paid", "paid_at": n}})
    await _notify(site["user_id"], f"Facture Liens E-commerce {inv['period']} ({site['site_host']}): {inv['amount']} {inv['currency']} prélevés.", "ecommerce_service_invoice")
    return True


async def settle_due_invoices(now: Optional[datetime] = None) -> int:
    """Invoice every completed month of every site once (idempotent per site+period) and debit the wallet.
    Unpaid invoices suspend the site until settled."""
    now = now or datetime.now(timezone.utc)
    current = _period(now)
    created = 0
    sites = await db.ecommerce_sites.find({"activated_at": {"$ne": None}}, {"_id": 0}).to_list(100000)
    for site in sites:
        pricing = await get_pricing(site.get("country", ""))
        if not pricing:
            continue
        period = _period(datetime.fromisoformat(site["activated_at"].replace("Z", "+00:00")))
        while period < current:
            if not await db.ecommerce_invoices.find_one({"site_id": site["id"], "period": period}):
                count = await count_transactions(site["id"], period)
                cost = compute_cost(pricing, count)
                inv = {"id": gen_id(), "site_id": site["id"], "user_id": site["user_id"], "site_host": site["site_host"],
                       "period": period, "tx_count": count, "amount": cost["total"], "currency": cost["currency"],
                       "breakdown": cost["parts"], "status": "unpaid", "created_at": now_iso()}
                await db.ecommerce_invoices.insert_one(inv)
                created += 1
                if not await _debit_invoice(site, inv):
                    await db.ecommerce_sites.update_one({"id": site["id"]}, {"$set": {
                        "status": "suspended", "suspended_reason": "unpaid_invoice", "suspended_at": now_iso()}})
                    await _notify(site["user_id"], f"Service e-commerce suspendu pour {site['site_host']}: facture {period} impayée ({cost['total']} {cost['currency']}).", "ecommerce_service_suspended")
            y, m = map(int, period.split("-"))
            period = f"{y + (m == 12)}-{(m % 12) + 1:02d}"
    return created


async def billing_loop():
    while True:
        try:
            await settle_due_invoices()
        except Exception as e:
            logger.error(f"E-commerce billing failed: {e}")
        await asyncio.sleep(6 * 3600)


# ---------- admin endpoints ----------
def _scope(adm: dict, doc: dict):
    if not can_access_country(adm, doc.get("country", "")):
        raise HTTPException(403, "Pays hors de votre périmètre")


@router.get("/admin/ecommerce-service/requests")
async def admin_requests(status: Optional[str] = None, adm=Depends(get_admin)):
    q = {"status": status} if status else {}
    docs = await db.ecommerce_service_requests.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return {"requests": [d for d in docs if can_access_country(adm, d.get("country", ""))]}


@router.post("/admin/ecommerce-service/requests/{rid}/review")
async def admin_review(rid: str, req: ReviewReq, adm=Depends(get_admin_with_kyc)):
    doc = await db.ecommerce_service_requests.find_one({"id": rid})
    if not doc:
        raise HTTPException(404, "Demande non trouvée")
    _scope(adm, doc)
    if doc["status"] != "pending":
        raise HTTPException(400, "Demande déjà traitée")
    n = now_iso()
    update = {"status": "approved" if req.approve else "rejected", "review_note": req.note,
              "reviewed_by": adm["id"], "reviewed_by_name": adm.get("name"), "reviewed_at": n}
    if req.approve:
        site = await db.ecommerce_sites.find_one({"user_id": doc["user_id"], "site_host": doc["site_host"]})
        if site:
            await db.ecommerce_sites.update_one({"id": site["id"]}, {"$set": {
                "use_receive": site["use_receive"] or doc["use_receive"],
                "use_send": site["use_send"] or doc["use_send"]}})
            site_id = site["id"]
        else:
            site_id = gen_id()
            await db.ecommerce_sites.insert_one({
                "id": site_id, "user_id": doc["user_id"], "user_name": doc.get("user_name"),
                "country": doc["country"], "site_url": doc["site_url"], "site_host": doc["site_host"],
                "use_receive": doc["use_receive"], "use_send": doc["use_send"],
                "status": "awaiting_charter", "activated_at": None, "created_at": n})
        update["site_id"] = site_id
    await db.ecommerce_service_requests.update_one({"id": rid}, {"$set": update})
    await _notify(doc["user_id"],
                  f"Votre demande Liens E-commerce pour {doc['site_host']} a été "
                  + ("approuvée. Acceptez la charte pour activer le service." if req.approve else f"rejetée. {req.note or ''}"),
                  "ecommerce_service_review")
    await log_admin_activity(adm, "update", "settings", details={"action": "ecommerce_request_review", "request": rid, "approved": req.approve})
    return {"message": "Demande approuvée" if req.approve else "Demande rejetée"}


@router.get("/admin/ecommerce-service/pricing")
async def admin_get_pricing(adm=Depends(get_admin)):
    docs = await db.ecommerce_pricing.find({}, {"_id": 0}).to_list(300)
    return {"pricing": [d for d in docs if d["country"] == "*" or can_access_country(adm, d["country"])]}


@router.put("/admin/ecommerce-service/pricing/{country}")
async def admin_set_pricing(country: str, req: PricingReq, adm=Depends(get_admin_with_kyc)):
    code = country.upper()
    if code != "*":
        if not await db.countries.find_one({"code": code}):
            raise HTTPException(404, "Pays non trouvé")
        if not can_access_country(adm, code):
            raise HTTPException(403, "Pays hors de votre périmètre")
    elif adm.get("assigned_countries"):
        raise HTTPException(403, "Seul un administrateur global peut définir la grille par défaut")
    if req.mixed_order not in ("per_tx_first", "tiers_first"):
        raise HTTPException(400, "Ordre mixte invalide")
    tiers = [t.dict() for t in req.tiers]
    err = validate_pricing(req.mode, req.fixed_fee, req.unit_fee, tiers)
    if err:
        raise HTTPException(400, err)
    doc = {"country": code, "mode": req.mode, "currency": req.currency.upper(), "fixed_fee": req.fixed_fee,
           "unit_fee": req.unit_fee, "tiers": sorted(tiers, key=lambda t: t["from_count"]),
           "mixed_order": req.mixed_order, "updated_at": now_iso(), "updated_by": adm["id"]}
    await db.ecommerce_pricing.update_one({"country": code}, {"$set": doc}, upsert=True)
    await log_admin_activity(adm, "update", "settings", details={"action": "ecommerce_pricing", "country": code, "mode": req.mode})
    return {"message": "Tarification enregistrée", "pricing": doc}


@router.put("/admin/ecommerce-service/charter")
async def admin_set_charter(req: CharterReq, adm=Depends(get_admin_with_kyc)):
    if adm.get("assigned_countries"):
        raise HTTPException(403, "Seul un administrateur global peut modifier la charte")
    if len(req.text.strip()) < 50:
        raise HTTPException(400, "Charte trop courte")
    current = await get_charter()
    await db.admin_settings.update_one({"key": "ecommerce_charter"}, {"$set": {
        "key": "ecommerce_charter", "text": req.text.strip(), "version": current["version"] + 1,
        "updated_at": now_iso()}}, upsert=True)
    return {"message": "Charte mise à jour", "version": current["version"] + 1}


@router.get("/admin/ecommerce-service/sites")
async def admin_sites(adm=Depends(get_admin)):
    sites = await db.ecommerce_sites.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    sites = [s for s in sites if can_access_country(adm, s.get("country", ""))]
    period = _period(datetime.now(timezone.utc))
    for s in sites:
        pricing = await get_pricing(s.get("country", ""))
        s["current_count"] = await count_transactions(s["id"], period)
        s["current_cost"] = compute_cost(pricing, s["current_count"]) if pricing else None
        s["unpaid_count"] = len(await db.ecommerce_invoices.find({"site_id": s["id"], "status": "unpaid"}, {"_id": 1}).to_list(100))
    return {"sites": sites}


@router.post("/admin/ecommerce-service/sites/{site_id}/suspend")
async def admin_suspend(site_id: str, req: SuspendReq, adm=Depends(get_admin_with_kyc)):
    site = await db.ecommerce_sites.find_one({"id": site_id})
    if not site:
        raise HTTPException(404, "Site non trouvé")
    _scope(adm, site)
    await db.ecommerce_sites.update_one({"id": site_id}, {"$set": {
        "status": "suspended", "suspended_reason": req.reason or "admin", "suspended_at": now_iso()}})
    await _notify(site["user_id"], f"Service e-commerce suspendu pour {site['site_host']}.", "ecommerce_service_suspended")
    await log_admin_activity(adm, "update", "settings", details={"action": "ecommerce_site_suspend", "site": site_id})
    return {"message": "Service suspendu"}


@router.post("/admin/ecommerce-service/sites/{site_id}/unsuspend")
async def admin_unsuspend(site_id: str, adm=Depends(get_admin_with_kyc)):
    site = await db.ecommerce_sites.find_one({"id": site_id})
    if not site:
        raise HTTPException(404, "Site non trouvé")
    _scope(adm, site)
    if not site.get("activated_at"):
        raise HTTPException(400, "La charte n'a pas encore été acceptée")
    if await db.ecommerce_invoices.find_one({"site_id": site_id, "status": "unpaid"}):
        raise HTTPException(400, "Des factures sont impayées")
    await db.ecommerce_sites.update_one({"id": site_id}, {"$set": {"status": "active", "suspended_reason": None}})
    await _notify(site["user_id"], f"Service e-commerce réactivé pour {site['site_host']}.", "ecommerce_service_review")
    await log_admin_activity(adm, "update", "settings", details={"action": "ecommerce_site_unsuspend", "site": site_id})
    return {"message": "Service réactivé"}


@router.post("/admin/ecommerce-service/settle")
async def admin_settle(adm=Depends(get_admin_with_kyc)):
    if adm.get("assigned_countries"):
        raise HTTPException(403, "Réservé aux administrateurs globaux")
    return {"invoices_created": await settle_due_invoices()}
