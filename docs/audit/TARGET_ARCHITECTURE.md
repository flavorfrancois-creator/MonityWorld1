# TARGET_ARCHITECTURE

Principe : **évolution**, pas réécriture. Le monolithe FastAPI reste ; on ajoute des couches derrière les routes existantes.

## 1. Couches
```
frontend (React)  →  routes (HTTP, validation)  →  services (règles métier)  →  repositories (Mongo)
                                   │                         │
                         require_perm()               ledger / audit / notifications
```
- `services/` : `wallet_service`, `ledger_service`, `auth_service`, `notification_service`, `approval_service`, `fraud_service`. Les routes existantes appellent progressivement ces services.
- `config/settings.py` : configuration centralisée.

## 2. Identité, rôles, permissions (RBAC)
- Collections `roles`, `permissions`, `user_roles` (plusieurs rôles par utilisateur), chacune avec `scope` : `{company, shop, agency, country}` et `expires_at` (accès temporaire).
- Permission = `module.menu.action`, actions : `view, create, update, delete, approve, reject, export, admin`.
- Les 111 permissions actuelles de `rbac.py` sont **importées** comme données initiales (migration, pas de perte). `rbac.py` reste le repli.
- Application uniquement côté backend : `Depends(require_perm("module.action"))` + filtre de données par scope (`scope_query(user)`).
- `permission_audit` : qui/quoi/avant/après.

## 3. Espaces (« workspaces ») — réponse aux 20 dashboards
Un espace = ensemble de menus dérivés des permissions. L’utilisateur voit seulement ceux auxquels il a droit et peut en changer (sélecteur dans l’en-tête).

| Espace | Source existante | Statut |
|---|---|---|
| Super Admin, Admin, Management | Layout admin actuel | À scinder en menus par permission |
| Agence/Partenaire, Affiliation | `PartnerLayout` | À fusionner dans le même shell |
| Marchand | Liens e-commerce + `merchant1` | Tableau de bord à créer |
| Client | `Layout` client | Existant |
| Finance, Comptabilité, Analytics, Sécurité, Conformité, Support, Modération, DevOps | Pages admin existantes regroupées | Regroupement + pages manquantes (voir MISSING_FEATURES) |
| Employee, Marketing | — | Optionnels |
| Supplier, Logistics, Warehouse | — | **Non créés** (hors métier) |

Menus type par espace : Vue d’ensemble · Opérations · Utilisateurs concernés · Données · Statistiques · Rapports · Notifications · Historique · Paramètres — **seulement les entrées qui ont une action réelle**.

## 4. Interfaces interchangeables (demande utilisateur)
Préférence stockée dans le profil (`ui_preferences`), appliquée sans rechargement :
1. **Classique** (actuelle, sidebar).
2. **Compact** (barre latérale réduite, tableaux denses).
3. **Simplifiée** (grosses cartes, 5 actions principales, pour utilisateurs novices/mobile).
4. **Pro** (raccourcis clavier, filtres avancés, pour agents et finance).
Chaque interface réutilise les mêmes pages/API ; seuls le shell, la navigation et la densité changent. Thème clair/sombre et langue en plus.

## 5. Finance et monétique
- **Ledger** à double entrée immuable : chaque transaction = ≥ 2 écritures équilibrées ; solde = somme des écritures (cache dans `wallets.balance` réconcilié).
- Comptes de contrepartie : float opérateurs, revenus de frais, séquestre e-commerce.
- Montants en entiers (plus petite unité) ou `Decimal128`.
- `approvals` maker/checker au-dessus de seuils par pays/devise.
- Idempotence sur toute écriture financière ; règlements et rapprochement quotidiens.
- Lutte anti-fraude : vélocité, nouveaux appareils, listes de blocage, file d’alertes ; AML : seuils déclaratifs.
- Cartes : tokenisation côté fournisseur, jamais de PAN complet/CVV stockés (à vérifier pour `virtual_cards`).

## 6. Multi-tenant
`company_id`, `shop_id`, `agency_id` optionnels sur les entités concernées (non-null seulement pour les nouveaux modules) ; `country` existe déjà. Les requêtes passent par `scope_query`.

## 7. Transverses
Notifications centralisées (in-app, e-mail, SMS, WhatsApp) ; documents (stockage objet existant) ; journal d’audit append-only chaîné par hachage ; reporting planifié ; i18n (clés de traduction côté frontend, `TerminologyContext` existant à étendre) ; multidevise (existant) ; sauvegardes, observabilité (health, logs structurés, Sentry).

## 8. Hors périmètre / à décider
Haute disponibilité Mongo (replica set) : nécessaire pour les transactions multi-documents ; à décider avec l’hébergement Coolify.
