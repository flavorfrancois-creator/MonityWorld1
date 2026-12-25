# IMPLEMENTATION_ROADMAP

**Aucune étape n’est lancée sans autorisation explicite.** Un module à la fois, test avant la suivante, migrations réversibles, sauvegarde `mongodump` avant chacune. Une PR par étape, déploiement manuel par vous dans Coolify.

| Étape | Contenu | Fichiers concernés | Migration BD | Dépendances | Risques | Tests |
|---|---|---|---|---|---|---|
| **0. Filet de sécurité** | Sauvegarde Mongo planifiée ; environnement de test (Mongo + fixtures) ; suite de non-régression sur transferts, auth, mobile_compat, e-commerce | `backend/tests/*`, `docker-compose.test.yml` (nouveau), doc Coolify | Aucune | Un Mongo de test | Faible | Tests API de bout en bout |
| **1. Durcissement P0** | Limitation de tentatives (login/OTP/2FA) ; `secrets` pour OTP ; CORS strict ; en-têtes de sécurité ; retrait de la suppression marchande au démarrage (après votre accord) | `database.py`, `server.py`, middleware nouveau `utils/security.py` | Collection `auth_attempts` (TTL) | Aucune | Verrouillage légitime des utilisateurs → seuils configurables | Tests force brute, non-régression login/mobile |
| **2. Index et intégrité** | Index uniques/performance ; détection de doublons préalable | script `scripts/migrate_indexes.py` | Index (réversible par `dropIndex`) | Étape 0 | Doublons existants bloquent un index unique → rapport d’abord | Script en `--dry-run` sur copie |
| **3. RBAC backend** | `require_perm` ; carte route→permission ; test qui échoue si route admin sans permission ; import des 111 permissions en base ; `permission_audit` | `rbac.py`, `routes/*`, `server.py` | `roles`, `permissions`, `user_roles`, `permission_audit` | Étape 1 | Casser l’accès d’admins existants → mode « log seulement » puis « bloquant » | Matrice rôle × route |
| **4. Ledger et atomicité** | `ledger_entries` ; transfert via service unique ; reprise sur incident ; réconciliation | `services/ledger_service.py`, `server.py` transferts | `ledger_*` (additif) | Étapes 0, 2 ; replica set recommandé | **Élevé** : module financier critique, déployer en double écriture d’abord | Propriétés : conservation de la somme, idempotence, pannes simulées |
| **5. Maker/checker + anti-fraude** | Approbations par seuil ; règles de vélocité ; alertes | `services/approval_service.py`, `fraud_service.py`, pages admin | `approvals`, `fraud_alerts` | Étape 3 | Faux positifs | Scénarios de fraude |
| **6. Sessions et MFA** | JWT court + refresh, liste d’appareils, TOTP/WebAuthn admin, cookies HttpOnly + CSRF | `database.py`, `routes/auth`, frontend `AuthContext` | `user_devices` | Étape 1 | Déconnexions massives ; compatibilité mobile (garder Bearer) | Tests mobile + web |
| **7. Interfaces interchangeables** | Sélecteur d’interface (Classique, Compact, Simplifiée, Pro), thème, langue ; stockage dans le profil | `components/Layout.jsx`, `AdminLayout.jsx`, nouveau `ui/` shells, `/auth/me` prefs | champ `ui_preferences` | Aucune | Régression visuelle | Tests visuels manuels, build |
| **8. Espaces par rôle** | Shell unique, menus dérivés des permissions, sélecteur d’espace | `App.js`, layouts | `workspaces` (config) | Étape 3 | Moyen | Matrice rôle × menu |
| **9. Modules métier** | Support (tickets), Marchand (ventes/remboursements), Agences (caisse), Conformité (consentements/AML), DevOps (santé) — un par un | nouveaux routeurs + pages | collections additives | Étapes 3, 4 | Dérive de périmètre | Par module |
| **10. Nettoyage** | Suppression du code mort (7 routeurs), consolidation des journaux — **avec votre accord explicite** | `routes/auth|wallets|transactions|cards|groups|savings|base.py` | Aucune | Étape 0 | Faible si tests verts | Non-régression complète |

## Ordre recommandé
0 → 1 → 2 → 3 → 7 (visible rapidement, faible risque) → 4 → 5 → 6 → 8 → 9 → 10.

## Décisions à prendre (réponses attendues)
1. Souhaitez-vous un **replica set** MongoDB (transactions natives) ou la voie ledger idempotent seule ?
2. Les migrations marchandes vers `merchant1` sont-elles terminées (pour retirer la suppression au démarrage) ?
3. Espaces à créer réellement : Employee, Marketing, Supplier/Logistics/Warehouse sont-ils pertinents pour votre activité ?
4. Autorisation de supprimer le code mort (étape 10) ?
5. Par quelle étape commencer ?
