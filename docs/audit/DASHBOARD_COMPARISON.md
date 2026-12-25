# DASHBOARD_COMPARISON — 20 espaces de référence vs Monity World

Catégories : **A** développée et fonctionnelle · **B** développée mais incomplète · **C** existante, à améliorer · **D** absente · **E** inadaptée/redondante pour une plateforme de monétique.
« Existant » = présent dans le code et câblé frontend → API → base. Non testé en production.

| # | Dashboard de référence | Équivalent dans Monity World | Cat. | Existant | Manquant |
|---|---|---|---|---|---|
| 1 | Super Admin | `primary_admin` / `secondary_primary_admin` : AdminDashboard, Administrateurs, Paramètres, Pays, Devises, Intégrations, Journal | **B** | Hiérarchie, suspension, KYC admin, invitations, périmètre pays | Rôles personnalisables par l’UI, accès temporaires, historique des changements de permissions, vue santé système |
| 2 | Admin | Rôle `admin` : utilisateurs, KYC, transactions, règles, partenaires | **C** | Menu filtré par permission (frontend) | Application systématique des permissions côté backend (143 `get_admin` vs ~48 contrôles) |
| 3 | Management | Rôle `manager` (mêmes pages, droits réduits) | **C** | Rôle + hiérarchie | Tableau de bord dédié, objectifs/KPI d’équipe, validation à deux personnes |
| 4 | Employee | Aucun (les employés = admins/managers) | **D** | — | Espace employé : tâches, demandes internes, présence (utile seulement si Monity a du personnel opérationnel) |
| 5 | Branch / Agency | Rôle `partner` : recharge, retrait, NFC, transactions | **B** | Dépôt/retrait par agent, taux partenaires | Multi-agences hiérarchiques, caisse/clôture journalière, plafonds par agence, rapprochement de caisse |
| 6 | Supplier | — | **E** | — | Non pertinent pour le transfert d’argent. À créer seulement si Monity achète auprès de fournisseurs (cartes physiques, SMS) |
| 7 | Logistics | — | **E** | — | Pertinent seulement pour la livraison de cartes NFC physiques |
| 8 | Warehouse | — | **E** | — | Idem : stock de cartes/terminaux uniquement |
| 9 | Customer Support | `AdminWhatsapp`, demandes d’affectation, notifications | **B** | Messagerie WhatsApp, journaux | Système de tickets, SLA, historique par client, litiges/chargebacks |
| 10 | Moderator | KYC (`AdminKYC`) | **B** | File KYC, approbation/rejet | Modération de contenu (messages de groupes, liens), file de signalements |
| 11 | Seller / Merchant | Liens e-commerce payants, liens de paiement, clés API. Le portail marchand complet a été **retiré** (app `merchant1`) | **B** | Sites approuvés, charte, facturation, webhooks signés | Tableau de bord marchand (ventes, remboursements, règlements), remboursements, sandbox, intégration avec `merchant1` |
| 12 | Customer | Application client (18 pages) | **A/C** | Portefeuilles, transferts, cartes, épargne, tontines, QR, sécurité | Interfaces interchangeables, limites personnelles, historique des sessions/appareils, export de relevés |
| 13 | Finance | Règles/frais, devises/taux, intégrations financières, dépôt client admin | **B** | Frais par pays, taux, marges | Grand livre à double entrée, comptes de contrepartie (float), règlements/settlement, rapprochement bancaire, double validation des opérations élevées |
| 14 | Accounting | `AdminAccountingExport` | **B** | Export comptable | Plan comptable, écritures automatiques, clôtures, TVA/taxes |
| 15 | Marketing | Parrainage seulement | **D/B** | Code de parrainage, bonus | Campagnes, coupons, segments, notifications ciblées |
| 16 | Analytics | `AdminAnalytics`, `AdminKYCDashboard`, `admin_stats` | **A/C** | Stats par pays/période | Cohortes, rétention, graphes exportables, tableaux planifiés |
| 17 | Security | `AdminActivityLogs`, SecurityPage (client) | **B** | Journal admin, 2FA, WebAuthn | Alertes de comportement suspect, gestion d’incidents, blocage IP/appareil, anti-fraude/AML |
| 18 | Technical / DevOps | `/health`, statut de démarrage | **D/B** | Healthchecks Docker | Page santé (DB, WhatsApp, files), sauvegardes, journaux d’erreurs, versions |
| 19 | Legal & Compliance | KYC, charte e-commerce, CGU (`TermsDialog`) | **B** | Acceptation de CGU, charte versionnée | Registre des consentements, déclarations de soupçon (AML), conservation/suppression RGPD, rapports réglementaires |
| 20 | Affiliate / Partner | Parrainage + rôle `partner` | **B** | Codes de parrainage, commissions partenaires | Suivi des filiations, commissions d’affiliation, paiements d’affiliés |

## Synthèse
- **Existants et utilisables** : 1, 2, 3, 5, 9, 10, 11, 12, 13, 14, 16, 17, 19, 20 (niveaux B/C).
- **Absents** : 4 (Employee), 18 (DevOps, quasi), 15 (Marketing, quasi).
- **Inadaptés à ne pas créer sans besoin métier** : 6, 7, 8 (Supplier, Logistics, Warehouse) — les créer seraient des « menus fictifs ».
- **Observation clé** : le projet est organisé par rôle (client / admin / partenaire) et non par « espace ». Les 20 dashboards sont réalisables comme des **espaces** dont les menus sont dérivés des permissions, sans créer 20 applications.
