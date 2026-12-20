"""Pricing rules for the paid e-commerce links service (pure functions, no I/O)."""
from typing import List, Optional
from urllib.parse import urlparse

MODES = ("per_tx", "tiers", "mixed")


def normalize_host(url_or_host: Optional[str]) -> Optional[str]:
    """Lower-cased host without 'www.' and port; accepts a URL or a bare host."""
    if not url_or_host:
        return None
    value = url_or_host.strip()
    parsed = urlparse(value if "://" in value else f"https://{value}")
    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    return host or None


def host_matches(site_host: str, claimed: Optional[str]) -> bool:
    """True when the claimed host is the registered site or one of its subdomains."""
    claimed_host = normalize_host(claimed)
    if not claimed_host or not site_host:
        return False
    return claimed_host == site_host or claimed_host.endswith("." + site_host)


def validate_pricing(mode: str, fixed_fee: float, unit_fee: float, tiers: List[dict]) -> Optional[str]:
    """Return an error message, or None when the configuration is valid."""
    if mode not in MODES:
        return "Mode de tarification invalide"
    if fixed_fee < 0 or unit_fee < 0:
        return "Les coûts ne peuvent pas être négatifs"
    if mode in ("tiers", "mixed"):
        if not tiers:
            return "Au moins une plage est requise"
        previous_end = 0
        for t in sorted(tiers, key=lambda x: x["from_count"]):
            if t["from_count"] < 1 or t["to_count"] < t["from_count"] or t["fee"] < 0:
                return "Plage invalide (début ≥ 1, fin ≥ début, coût ≥ 0)"
            if t["from_count"] <= previous_end:
                return "Les plages ne doivent pas se chevaucher"
            previous_end = t["to_count"]
    return None


def tier_for(tiers: List[dict], count: int) -> Optional[dict]:
    """Tier containing `count`; below the first tier uses the first; above the last uses the last
    (the customer is moved up to the highest tier defined by the administrator)."""
    ordered = sorted(tiers, key=lambda x: x["from_count"])
    if not ordered:
        return None
    for t in ordered:
        if t["from_count"] <= count <= t["to_count"]:
            return t
    return ordered[0] if count < ordered[0]["from_count"] else ordered[-1]


def compute_cost(pricing: dict, count: int) -> dict:
    """Monthly cost for `count` completed transactions.
    per_tx: fixed + unit*count. tiers: fee of the matching tier.
    mixed: both added together; `mixed_order` only controls the order of the breakdown."""
    mode = pricing["mode"]
    parts = []
    if mode in ("per_tx", "mixed"):
        amount = round(pricing.get("fixed_fee", 0) + pricing.get("unit_fee", 0) * count, 2)
        parts.append({"kind": "per_tx", "amount": amount, "fixed_fee": pricing.get("fixed_fee", 0),
                      "unit_fee": pricing.get("unit_fee", 0), "count": count})
    if mode in ("tiers", "mixed"):
        tier = tier_for(pricing.get("tiers", []), count)
        parts.append({"kind": "tiers", "amount": round(tier["fee"], 2) if tier else 0.0,
                      "tier": {"from_count": tier["from_count"], "to_count": tier["to_count"]} if tier else None})
    if mode == "mixed" and pricing.get("mixed_order") == "tiers_first":
        parts.reverse()
    return {"total": round(sum(p["amount"] for p in parts), 2), "parts": parts,
            "currency": pricing.get("currency", "USD"), "count": count}
