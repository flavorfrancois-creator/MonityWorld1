import importlib.util
import os

spec = importlib.util.spec_from_file_location(
    "ecommerce_billing", os.path.join(os.path.dirname(__file__), "..", "utils", "ecommerce_billing.py"))
eb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(eb)

TIERS = [{"from_count": 1, "to_count": 100, "fee": 10}, {"from_count": 101, "to_count": 200, "fee": 15}]


def test_fixed_plus_unit():
    cost = eb.compute_cost({"mode": "per_tx", "fixed_fee": 5, "unit_fee": 0.5, "currency": "USD"}, 100)
    assert cost["total"] == 55.0


def test_tier_upgrade_when_exceeding():
    p = {"mode": "tiers", "tiers": TIERS}
    assert eb.compute_cost(p, 100)["total"] == 10
    assert eb.compute_cost(p, 101)["total"] == 15
    assert eb.compute_cost(p, 0)["total"] == 10  # subscription tier even with no transaction
    assert eb.compute_cost(p, 999)["total"] == 15  # beyond the last tier: highest tier


def test_mixed_is_cumulative_and_order_only_affects_breakdown():
    p = {"mode": "mixed", "fixed_fee": 5, "unit_fee": 0.5, "tiers": TIERS, "mixed_order": "tiers_first"}
    cost = eb.compute_cost(p, 100)
    assert cost["total"] == 65.0
    assert [x["kind"] for x in cost["parts"]] == ["tiers", "per_tx"]


def test_validate_pricing_rejects_overlap():
    bad = [{"from_count": 1, "to_count": 100, "fee": 10}, {"from_count": 100, "to_count": 200, "fee": 15}]
    assert eb.validate_pricing("tiers", 0, 0, bad)
    assert eb.validate_pricing("tiers", 0, 0, TIERS) is None


def test_host_matching():
    assert eb.normalize_host("https://www.AfricaShop.win/path") == "africashop.win"
    assert eb.host_matches("africashop.win", "https://pay.africashop.win")
    assert not eb.host_matches("africashop.win", "https://evil-africashop.win")
    assert not eb.host_matches("africashop.win", None)
