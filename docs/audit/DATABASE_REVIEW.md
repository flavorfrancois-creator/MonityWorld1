# DATABASE_REVIEW (MongoDB 6)

## Inventaire (≈ 62 collections, par volume d’usage dans le code)
Cœur : `users` (275 usages), `wallets` (178), `transactions` (78), `notifications` (57), `virtual_cards` (81), `groups`/`group_messages`/`group_contributions`, `savings`, `currencies`, `countries`, `partners`/`partner_transactions`/`partner_rates`, `ecommerce_links|sites|invoices|pricing|service_requests|validations`, `api_keys`, `payment_links`, `bank_cards`/`cards`, `webauthn_credentials|challenges`, `admin_activity_logs`/`activity_logs`, `admin_invitations`, `assignment_requests`, configuration (`admin_settings`, `settings`, `transaction_rules`, `international_rules`, `nfc_card_limits`…), messagerie (`whatsapp_*`, `sms_*`, `smtp_configs`), intégrations (`financial_integrations`, `integration_*`, `mobile_money_transactions`, `mobile_payment_operators`).

## Problèmes
| # | Gravité | Problème | Détail / Remède |
|---|---|---|---|
| 1 | Élevée | **Un seul index** (TTL `idempotency_keys`) | Créer : `users.id` (unique), `users.phone` et `users.email` (uniques partiels), `users.account_number` (unique), `wallets(user_id,currency)` unique, `transactions(sender_id,created_at)`, `(receiver_id,created_at)`, `ecommerce_link_code`, `notifications(user_id,created_at)`. Migration réversible = `dropIndex`. Vérifier d’abord les doublons existants. |
| 2 | Élevée | Pas d’unicité garantie par la base | Unicité vérifiée seulement par `find_one` puis `insert` (course possible) |
| 3 | Élevée | Pas de transactions multi-documents | Nécessite replica set (le Mongo de Coolify est autonome). Alternative : ledger idempotent + reprise |
| 4 | Élevée | Pas de grand livre | Soldes stockés dans `wallets.balance`, historique dans `transactions`, sans écriture d’équilibre → rapprochement impossible |
| 5 | Moyenne | Montants en `float` | Erreurs d’arrondi cumulées. Cible : entiers en plus petite unité ou `Decimal128` |
| 6 | Moyenne | Deux collections de journaux (`admin_activity_logs`, `activity_logs`), deux de cartes (`cards`, `virtual_cards`, `bank_cards`), deux de paramètres (`admin_settings`, `settings`) | À consolider sans suppression (vues/alias) |
| 7 | Moyenne | Documents `users` surchargés (OTP, sessions, KYC, préférences) | Séparer OTP/sessions (collections avec TTL) |
| 8 | Moyenne | Dates en chaînes ISO | Comparaisons lexicographiques OK mais pas de TTL natif ; migrer vers `Date` progressivement |
| 9 | Faible | Collections marchandes supprimées au démarrage | Voir AUDIT_REPORT §6.5 |
| 10 | Faible | Pas de schéma de validation (`$jsonSchema`) | Ajouter sur `wallets`, `transactions` |

## Modèle cible (additions, sans doublon)
`roles`, `permissions`, `user_roles` (avec `scope`: pays/agence/boutique, `expires_at`), `permission_audit`, `ledger_accounts`, `ledger_entries` (immuable), `approvals` (maker/checker), `fraud_alerts`, `user_devices`, `ui_preferences` (ou champ dans `users`), `workspaces`.

## Règles de migration
1. Sauvegarde `mongodump` avant chaque étape.
2. Script idempotent, mode `--dry-run`, journalisé.
3. Scripts d’annulation fournis pour chaque migration.
4. Aucune modification de données de production sans validation.
