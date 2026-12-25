# SECURITY_AUDIT

Revue statique du code. Pas de pentest actif. Gravité : Critique / Élevée / Moyenne / Faible.

| # | Gravité | Constat | Preuve (fichier) | Remède |
|---|---|---|---|---|
| 1 | Élevée | Pas de limitation de tentatives sur connexion, OTP d’inscription et 2FA | `server.py` `/auth/login`, `/auth/verify-otp`, `/auth/verify-2fa` (seuls `integrations.py:209` et `sms_gateway.py:336` en ont) | Compteur par compte/IP, verrouillage progressif, délai exponentiel |
| 2 | Élevée | OTP à 6 chiffres générés avec `random` | `database.py: gen_otp`, `gen_account` | `secrets.choice`, expiration courte, usage unique |
| 3 | Élevée | CORS `*` + `allow_credentials=True` par défaut | `server.py:5678` | Variable `CORS_ORIGINS` obligatoire en production |
| 4 | Élevée | Permissions non systématiquement appliquées côté API (143 `get_admin`, ~48 contrôles de permission) | `routes/*.py` | Dépendance `require_perm()` sur chaque route admin |
| 5 | Élevée | Débit/crédit sans transaction ; pas de grand livre | `server.py` transferts | Voir DATABASE_REVIEW |
| 6 | Moyenne | JWT 7 jours, HS256, pas de refresh/révocation fine (une session unique est suivie) | `database.py:61` | Access 15 min + refresh rotatif, `jti` révocable |
| 7 | Moyenne | Jeton en `localStorage` | `frontend/src/context/AuthContext.js` | Cookie HttpOnly SameSite + CSRF, CSP stricte |
| 8 | Moyenne | Pas d’en-têtes de sécurité côté API (nginx du frontend en a) | `server.py` | Middleware (HSTS, nosniff, frame-ancestors, CSP) |
| 9 | Moyenne | Messages de connexion uniformes (bien) mais pas de protection contre l’énumération sur inscription (« déjà enregistré ») | `routes/auth.py`/`server.py` register | Réponses neutres + vérification par OTP |
| 10 | Moyenne | Pas de MFA obligatoire pour les administrateurs | `rbac.py`, login admin | TOTP/WebAuthn requis pour tout rôle admin |
| 11 | Moyenne | Pas de détection de comportements suspects ni de gestion d’incidents | — | Règles de vélocité + file d’alertes |
| 12 | Moyenne | Suppression de données au démarrage (marchands) | `server.py _startup_tasks` | Retirer ; opération one-shot manuelle |
| 13 | Moyenne | Le site e-commerce « déclaré » est auto-déclaré (en-tête) | `routes/ecommerce_service.py` | Signature HMAC des requêtes marchandes ou domaines vérifiés (DNS TXT) |
| 14 | Faible | Secrets : `JWT_SECRET` ≥ 16 caractères exigé (bien) ; clés API stockées/affichées — vérifier hachage au repos | `routes/payments_routes.py` api_keys | Stocker un hash, afficher une seule fois |
| 15 | Faible | SQL injection : non applicable (MongoDB). Risque d’injection d’opérateurs `$` via les corps JSON | `$regex` avec `escaped_q` (bien) | Valider les types Pydantic, interdire les dicts libres |
| 16 | Faible | XSS : React échappe par défaut ; vérifier `dangerouslySetInnerHTML` | frontend | Audit ciblé |
| 17 | Faible | CSRF : API en Bearer header → non exposée tant que le jeton n’est pas en cookie | — | Ajouter CSRF au passage aux cookies |
| 18 | Faible | Sauvegardes/incidents non documentés | — | Voir roadmap étape 0 |

## Points positifs vérifiés
- Mots de passe hachés avec bcrypt ; `JWT_SECRET` obligatoire.
- Débit protégé par `balance >= total` (`update_one` conditionnel) ; clés d’idempotence avec TTL.
- Webhooks e-commerce signés HMAC-SHA256 ; contrôle SSRF sur les URL marchandes.
- KYC admin exigé pour écritures sensibles ; soldes jamais modifiables via une route admin « libre » (dépôts passent par des transactions enregistrées) — à vérifier route par route lors de l’étape 1.
- Journal d’activité admin.

## Règle financière demandée
« Ne jamais permettre la modification directe et non autorisée des soldes » : aujourd’hui garantie par convention (aucune route d’édition de solde repérée), pas par conception. Le grand livre (étape 2 de la roadmap) la rendra structurelle.
