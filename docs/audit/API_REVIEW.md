# API_REVIEW

≈ 461 décorateurs (GET 169, POST 211, PATCH 31, PUT 18, DELETE 32). Préfixe `/api`. Documentation OpenAPI FastAPI automatique.

## Organisation
- `server.py` (≈ 149 routes) : auth, portefeuilles/transferts, groupes, épargne, profil, WebAuthn, comptes administrateurs.
- Routeurs inclus : `admin_whatsapp`, `partner_routes`, `virtual_cards_routes`, `admin_mgmt`, `payments_routes`, `ecommerce_service`, `admin_analytics`, `nfc_bank_cards`, `mobile_sms`, `admin_rules`, `admin_stats`, `admin_countries`, `mobile_compat`, `sms_gateway`, plus `integrations` (importé partiellement).
- **7 routeurs non inclus (code mort)** : `routes/auth.py`, `wallets.py`, `transactions.py`, `cards.py`, `groups.py`, `savings.py`, `base.py`. Les routes équivalentes vivent dans `server.py`. Modifier ces fichiers n’a **aucun effet** en production. (Note : l’ajout de `receiver_email` y a été reporté par précaution mais seul `server.py` compte.)

## Constats
| # | Gravité | Constat | Recommandation |
|---|---|---|---|
| 1 | Élevée | Autorisation inégale : `get_admin` seul sur 143 routes | `require_perm()` uniforme, test automatisé qui échoue si une route admin n’a pas de permission déclarée |
| 2 | Élevée | Pas de limitation de débit | Middleware de limitation par IP/compte sur auth, OTP, paiement public |
| 3 | Moyenne | Pas de versionnage d’API | `/api/v1` avec alias ; `mobile_compat` garde l’ancien contrat |
| 4 | Moyenne | Corps `Body(...)`/champs libres pour certaines routes (ex. `verify-2fa`) | Modèles Pydantic stricts |
| 5 | Moyenne | Pagination hétérogène (`page/limit` vs `to_list(500…100000)`) | Pagination obligatoire et plafonnée |
| 6 | Moyenne | `to_list(100000)` dans la facturation e-commerce et des listes admin | Agrégations côté base |
| 7 | Moyenne | Format d’erreur non uniforme (`detail` texte) | Enveloppe `{code, message, request_id}` |
| 8 | Faible | Pas d’identifiant de corrélation | `X-Request-ID` + log |
| 9 | Faible | Idempotence présente sur transferts (clé), absente ailleurs (recharge, retrait, e-commerce `/send`) | Étendre aux écritures financières |
| 10 | Faible | Tests API : 5 tests unitaires seulement | Suite de non-régression (voir roadmap) |

## Compatibilité mobile
`mobile_compat.py` expose un contrat distinct (transferts, recharge, retrait). À geler comme contrat de non-régression : tout changement de schéma doit rester rétro-compatible (champs ajoutés seulement).

## Frontend ↔ API
Les pages client/admin appellent les routes via `utils/api` (axios). Vérifié par lecture : e-commerce, paiement par e-mail, profil. Une vérification exhaustive bouton par bouton nécessite une exécution contre un environnement de test (prévue à l’étape 0 de la roadmap).
