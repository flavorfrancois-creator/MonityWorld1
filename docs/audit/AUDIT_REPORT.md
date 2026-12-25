# AUDIT_REPORT — Monity World (état au commit `b418fbf`, sauvegarde `backup-2026-12-25`)

Audit en lecture seule (phases 1-3). Aucun code ni donnée de production modifié.
Méthode : lecture du code, comptage des routes/collections, recoupement frontend ↔ API. **Non fait** : exécution contre la vraie base, tests de charge, pentest, revue de `integrations/`, `services/ocr_service.py` et du service WhatsApp (Node). Les affirmations « fonctionnel » ci-dessous signifient « le code est câblé de bout en bout », pas « testé en production ».

## 1. Architecture actuelle

| Couche | Technologie |
|---|---|
| Backend | FastAPI 0.110, Motor (MongoDB 6), python-jose (JWT HS256), bcrypt, WebAuthn, boto3 |
| Frontend | React (CRA + craco), Tailwind, shadcn/ui, react-router, axios, sonner |
| Service annexe | `whatsapp-service` (Node, sessions Puppeteer) |
| Déploiement | Docker Compose via Coolify (mongodb, whatsapp, backend, frontend/nginx) |
| Mobile | Routes de compatibilité `routes/mobile_compat.py`, `mobile_sms.py`, `sms_gateway.py` |

Volume : ~21 700 lignes Python ; `server.py` = 5 964 lignes ; ≈ 460 décorateurs de routes (≈ 149 dans `server.py`, ≈ 312 dans `routes/*`, dont les routeurs non inclus) ; ≈ 62 collections MongoDB ; 18 pages client, 31 pages/panneaux admin, 6 pages partenaire.

## 2. Authentification et rôles (existant)
- Connexion par téléphone ou e-mail + mot de passe (bcrypt). 2FA OTP via WhatsApp/SMS/e-mail (`/auth/verify-2fa`, activable par `toggle-2fa`). WebAuthn (empreinte) pour client et e-commerce. Session unique par utilisateur (`active_session_id`). JWT 7 jours.
- Rôles : `primary_admin` (niveau 0), `secondary_primary_admin` (1), `admin` (2), `manager` (3), `partner` (4), `client` (6). Hiérarchies de création et de suspension. KYC administrateur obligatoire pour les écritures sensibles (`get_admin_with_kyc`).
- RBAC : 111 permissions nommées dans `rbac.py` (modules users, partners, admins, transactions, kyc, virtual_cards, settings, services_country, rules_fees, rates, nfc_limits, currencies, countries, clients, analytics, dashboard…), périmètre par pays (`assigned_countries`).

## 3. Fonctionnalités disponibles
Client : inscription/KYC (OCR), portefeuilles multi-devises, transferts (téléphone, n° de compte, e-mail), conversion, recharge, retrait, QR, cartes virtuelles, cartes NFC/bancaires, liens de paiement, liens e-commerce payants (phase 2), épargne, cotisations/tontines, comptes gérés, parrainage, sécurité (2FA, empreinte).
Admin : tableau de bord, analytics, KYC (+ performances), utilisateurs, transactions, export comptable, devises/taux, pays, services par pays, devises par pays, partenaires, taux partenaires, limites NFC, cartes virtuelles, règles et frais, administrateurs (invitations, suspension, demandes d’affectation), WhatsApp, SMS gateway, intégrations financières/API, journal d’activité, terminologie, OTP.
Partenaire : tableau de bord, recharge, retrait, transactions, NFC.

## 4. Intégrations / notifications / paiements
WhatsApp (service Node), SMS (gateway relais + opérateurs mobile money), SMTP configurable, stockage objet (S3/Emergent), Google Vision/Gemini (OCR). Notifications in-app (`db.notifications`) + WhatsApp/SMS/e-mail. Paiements : mobile money, liens, e-commerce (webhook signé HMAC-SHA256), API marchands à clés (`api_keys`).

## 5. Journalisation
`admin_activity_logs` (via `log_admin_activity`), `whatsapp_logs`, `sms_logs`, `integration_logs`, `service_config_logs`. Pas de journal des actions **client**, ni de journal des changements de permissions dédié, ni d’horodatage infalsifiable.

## 6. Constats majeurs (détail dans SECURITY_AUDIT, DATABASE_REVIEW, API_REVIEW)
1. **Aucune limitation de tentatives** sur la connexion ni sur la vérification OTP principale (`/auth/login`, `/auth/verify-otp`, `/auth/verify-2fa`) ; seul `routes/integrations.py` et `sms_gateway.py` en ont.
2. **Un seul index MongoDB** créé (TTL des clés d’idempotence). Aucun index sur `users.phone/email/id`, `wallets.user_id`, `transactions.*`… → risque de lenteur et de doublons.
3. **Aucune transaction MongoDB** : les transferts débitent puis créditent séparément. Le débit est protégé (`balance >= total`), mais un crash entre les deux fait perdre des fonds.
4. **Code mort** : `routes/auth.py`, `wallets.py`, `transactions.py`, `cards.py`, `groups.py`, `savings.py`, `base.py` (≈ 2 200 lignes) ne sont **pas** inclus dans `server.py`. Ils dupliquent des routes déjà dans `server.py` et divergent (risque de modifier le mauvais fichier).
5. **Suppression au démarrage** : `_startup_tasks` supprime toutes les données `merchants/products/invoices/merchant_transactions` et les utilisateurs de rôle `merchant` à chaque démarrage (migration vers merchant1). À retirer une fois la migration terminée.
6. `random` (non cryptographique) utilisé pour OTP, numéros de compte, codes de parrainage (38 occurrences hors seed).
7. CORS par défaut `*` avec `allow_credentials=True`.
8. JWT 7 jours, sans révocation fine ni refresh ; token stocké en `localStorage` (exposé en cas de XSS).
9. Contrôle d’accès : 143 dépendances `get_admin` ; seulement ~48 contrôles `has_permission` explicites → beaucoup d’endpoints admin n’exigent que « être admin », pas la permission du module.
10. Pas de sauvegarde automatisée ni de plan de restauration documenté pour MongoDB.
11. Tests : 1 fichier (`test_ecommerce_billing.py`, 5 tests). Aucune non-régression sur transferts/RBAC.
12. Détection de site e-commerce déclarative (en-tête auto-déclaré) : protection faible, documentée.

## 7. Architecture recommandée
Voir `TARGET_ARCHITECTURE.md`. Principe : évolution par modules, sans réécriture ; couche `services/` pour la logique financière ; grand livre (ledger) à double entrée ; RBAC par données (collections `roles`, `permissions`) ; espaces (« workspaces ») commutables selon les rôles de l’utilisateur.
