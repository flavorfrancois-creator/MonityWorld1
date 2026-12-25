import os
os.environ.setdefault("MONGO_URL", "mongodb://localhost")
os.environ.setdefault("DB_NAME", "t")
os.environ.setdefault("JWT_SECRET", "0123456789abcdef0123")
import asyncio
import pytest
from fastapi import HTTPException
from config.countries import COUNTRIES, get_default_currencies


def test_country_default_is_national_currency():
    assert get_default_currencies("CD") == ("CDF", "USD")
    for code, cfg in COUNTRIES.items():
        if code != "US":
            assert cfg["default_currency"] != "USD", code


def test_seeds_unique_and_cover_countries():
    import server
    codes = [c["code"] for c in server.CURRENCIES_SEED]
    assert len(codes) == len(set(codes))
    assert {c["currency_code"] for c in server.COUNTRIES_SEED} <= set(codes)


def test_physical_card_requires_pin():
    from routes.nfc_bank_cards import create_card_document
    from models.schemas import StandaloneCardReq
    req = StandaloneCardReq(name="x", nfc_serial_number="04:A1:B2:C3:D4:E5:F6")
    with pytest.raises(HTTPException) as e:
        asyncio.run(create_card_document(req, {"id": "a"}))
    assert e.value.status_code == 400
