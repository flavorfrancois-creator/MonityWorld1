"""Exporte (zip JSON) puis purge les données marchands héritées.

Usage (dans le conteneur backend) :
  python scripts/purge_merchant_data.py              # export seul (aucune suppression)
  python scripts/purge_merchant_data.py --confirm    # export, vérification, puis suppression
  CONFIRM=1 python scripts/purge_merchant_data.py    # équivalent, si l'option n'est pas reconnue
(tout sur UNE seule ligne)
"""
import asyncio, json, os, sys, zipfile, datetime
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from bson import json_util
from database import db

COLLECTIONS = ["merchants", "merchant_transactions", "invoices", "products"]


async def main(confirm: bool):
    out = os.environ.get("BACKUP_DIR", "/app/uploads")
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, f"merchant-data-{datetime.datetime.utcnow():%Y%m%d-%H%M%S}.zip")
    users = await db.users.find({"role": "merchant"}).to_list(100000)
    data = {"users(role=merchant)": users}
    for c in COLLECTIONS:
        data[c] = await db[c].find({}).to_list(1000000)
    counts = {k: len(v) for k, v in data.items()}
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for k, v in data.items():
            z.writestr(k.split("(")[0] + ".json", json.dumps(v, default=json_util.default, ensure_ascii=False, indent=1))
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
    print("Sauvegarde :", path, counts)
    if not confirm:
        print("Aucune suppression (ajoutez --confirm).")
        return
    ids = [u["id"] for u in users]
    for c in COLLECTIONS:
        r = await db[c].delete_many({})
        print("supprimé", c, r.deleted_count)
    if ids:
        r = await db.users.delete_many({"id": {"$in": ids}})
        print("supprimé users(merchant)", r.deleted_count)

if __name__ == "__main__":
    asyncio.run(main("--confirm" in sys.argv or os.environ.get("CONFIRM") == "1"))
