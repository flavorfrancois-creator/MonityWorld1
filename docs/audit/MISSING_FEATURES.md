# MISSING_FEATURES — tableau comparatif priorisé

Priorités : P0 critique (sécurité/intégrité) · P1 indispensable · P2 amélioration importante · P3 avancé.
Difficulté : F faible · M moyenne · E élevée.
Cat. = A/B/C/D/E (voir DASHBOARD_COMPARISON).

| Dashboard | Fonctionnalité | État actuel | Problème identifié | Amélioration recommandée | Prio | Diff. |
|---|---|---|---|---|---|---|
| Sécurité | Limitation des tentatives de connexion / OTP | D | Force brute possible sur `/auth/login`, `/auth/verify-otp`, `/auth/verify-2fa` | Compteur par compte + IP, verrouillage progressif, 429 | P0 | F |
| Finance | Atomicité des transferts | C | Débit puis crédit sans transaction ; crash = fonds perdus | Transactions MongoDB (replica set) ou ledger avec écritures pivot et reprise | P0 | M |
| Finance | Grand livre à double entrée | D | Soldes modifiés directement (`$inc`) sans écriture comptable d’équilibre | Collection `ledger_entries` immuable, soldes dérivés/réconciliés | P0 | E |
| Super Admin | Application des permissions côté backend | C | 143 `get_admin` vs ~48 vérifications de permission | Dépendance `require_perm("module.action")` sur chaque route admin | P0 | M |
| DevOps | Sauvegardes MongoDB + test de restauration | D | Aucune sauvegarde automatisée | `mongodump` planifié (Coolify Backups) + stockage S3 chiffré | P0 | F |
| Technique | Suppression de données marchands à chaque démarrage | E | `_startup_tasks` supprime merchants/products/invoices | Retirer après confirmation que `merchant1` a repris les données | P0 | F |
| Sécurité | CORS `*` avec credentials | C | Origines trop larges | Liste blanche via `CORS_ORIGINS` obligatoire en prod | P0 | F |
| Sécurité | Aléa cryptographique | C | `random` pour OTP/n° de compte | `secrets` | P0 | F |
| Base de données | Index MongoDB | D | 1 seul index (TTL) | Index uniques `users.phone/email/id`, `wallets(user_id,currency)`, `transactions(created_at,sender_id,receiver_id)` | P0 | F |
| Technique | Code mort dupliqué | E | 7 routeurs non inclus (~2 200 lignes) | Supprimer après validation (autorisation requise) | P1 | F |
| Sécurité | MFA TOTP / clés de sécurité obligatoires pour admins | B | 2FA par OTP messagerie, WebAuthn client uniquement | TOTP + WebAuthn pour tous les admins | P1 | M |
| Sécurité | Gestion des sessions | B | Session unique, JWT 7 j, pas de liste d’appareils | JWT court + refresh, liste d’appareils, déconnexion à distance | P1 | M |
| Sécurité | Alertes de comportement suspect / anti-fraude | D | — | Règles de vélocité, pays/appareil inhabituels, file d’alertes | P1 | E |
| Finance | Double validation des opérations élevées (4 yeux) | D | Un admin peut déposer pour un client seul | Workflow `maker/checker` au-dessus d’un seuil par pays | P1 | M |
| Finance | Règlements et rapprochement (settlement) | D | — | Soldes de contrepartie (float), rapprochement avec opérateurs | P1 | E |
| Super Admin | Rôles personnalisables sans code | C | Rôles figés dans `rbac.py` | Collections `roles` / `permissions` / `user_roles`, UI d’édition | P1 | M |
| Super Admin | Historique des modifications de permissions | D | Journal général seulement | `permission_audit` dédié (qui, quoi, avant/après) | P1 | F |
| Super Admin | Accès temporaires | D | — | `user_roles.expires_at` | P2 | F |
| Branch | Multi-agences hiérarchique, caisse, clôture | B | Partenaires plats | Agences/sous-agences, caisse journalière, plafonds | P2 | M |
| Support | Tickets et litiges | D | WhatsApp seulement | Module tickets + litiges/remboursements | P2 | M |
| Merchant | Remboursements et tableau de bord marchand | D | Liens + webhooks seulement | Refund API, ventes, règlements | P2 | M |
| Merchant | Rejeu/retry des webhooks, `transaction_id` null en échec | D | Proposé à africashop, non fait | File de retry avec backoff | P2 | F |
| Legal | AML / déclaration de soupçon, registre des consentements, RGPD | D/B | CGU acceptées, KYC | Registre de consentements, export/suppression de données, rapports | P1 | M |
| Security | Journal des actions client + immuabilité | B | Journal admin seulement | Journal d’audit append-only avec hachage chaînée | P2 | M |
| DevOps | Page santé et journaux d’erreurs | D | `/health` | Tableau santé DB/WhatsApp/queue, Sentry | P2 | F |
| Analytics | Cohortes, exports planifiés | B | Stats par pays | Rapports planifiés par e-mail | P3 | M |
| Marketing | Campagnes, coupons, segments | D | Parrainage seul | Module campagnes | P3 | M |
| Employee | Espace employé | D | — | À créer seulement si besoin confirmé | P3 | M |
| Client | Interfaces interchangeables (thèmes/dispositions) | D | Un seul thème/menu | Sélecteur d’interface (Classique, Compact, Simplifié, Pro) enregistré dans le profil | P2 | M |
| Qualité | Tests automatisés | D | 5 tests | Tests transferts, RBAC, e-commerce, non-régression API | P1 | M |
| Frontend | Jeton en `localStorage` | C | Vol possible via XSS | Cookies HttpOnly + CSRF, ou CSP stricte | P1 | M |
| Supplier / Logistics / Warehouse | Espaces dédiés | E | Hors périmètre monétique | Ne pas créer sans besoin (menus fictifs) | — | — |
