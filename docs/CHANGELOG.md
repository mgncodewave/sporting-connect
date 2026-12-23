# Journal des modifications

Format : date — version — document/zone — changement (exigences référencées).

## 2026-12-24 — Aide intégrée et préproduction

- Page Aide dans chaque organisation (une section par module : à quoi ça sert, comment faire, qui peut le faire, FAQ) et bouton « Aide » dans l'en-tête, qui ouvre la section de l'écran courant.
- Bouton « Afficher / Masquer » sur les champs mot de passe.
- Préproduction : SMTP Brevo, modèles d'e-mail avec le code (`{{ .Token }}`), code à 6 chiffres valable 10 minutes (réglages du tableau de bord Supabase, à refaire en production).

## 2026-12-23 — Site public : confiance et référencement

- Pages Mentions légales, Confidentialité et CGU (modèles, mentions [À COMPLÉTER] à valider par un juriste), liens dans le pied de page et à l'inscription.
- Bandeau de consentement (Accepter / Refuser / Personnaliser, modifiable) ; Cloudflare Web Analytics sans cookie chargé seulement après accord (`CF_ANALYTICS_TOKEN`).
- `sitemap.xml`, `robots.txt` avec sitemap, page 404 personnalisée, URL canoniques, image de partage Open Graph / Twitter, vérification Search Console (`GOOGLE_SITE_VERIFICATION`), `SITE_URL`.
- Logo décoratif de l'accueil en arrière-plan CSS (D-05) ; test de liens cassés sur les pages publiques.

## 2026-12-22 — Campagne de tests V1

- Rapport, matrice, registre des défauts (`docs/tests/`), conformité sécurité, traçabilité.
- Tests ajoutés : `security.spec`, `platform-admin.spec`, `security_catalog`.
- Corrigés : droits visiteurs en trop sur 5 fonctions réseau (D-01), redirection HTTP → HTTPS (D-02), en-tête CORP (D-03).

## 2026-12-22 — Site vitrine

- Pages publiques avant la connexion (maquette « home », « tarifs », « annuaire ») : Accueil, Fonctionnalités, Tarifs, Annuaire, Contact, au style « cartes flottantes ». Indexables ; l'application reste non indexée (robots.txt).
- 03 — schéma : `contact_messages` (RLS forcée, aucun accès client direct, purge des messages traités après un an) ; fonctions `list_public_plans`, `submit_contact_message` (serveur uniquement), `admin_contact_messages`, `admin_handle_contact_message` ; disciplines lisibles des visiteurs.
- Tarifs lus en base : « Tarif à venir » tant qu'un prix n'est pas saisi au back-office. Annuaire public : organisations de visibilité « Publique » uniquement.
- Back-office : onglet Messages de contact. Limitation des envois par adresse IP (en-tête Cloudflare `cf-connecting-ip`).
- Reportés : mentions légales (à fournir), envoi d'un e-mail de notification (fournisseur SMTP à choisir).

## 2026-12-22 — Hébergement

- adr/012 — application web sur Cloudflare Workers (adaptateur OpenNext), build Linux, secrets dans le tableau de bord.

## 2026-12-22 — S9

- 03 — schéma : `plans`, `plan_features`, `subscriptions`, `platform_invoices` (+ `plan_id`, `billing_cycle`), `platform_payments`, `privacy_requests` (+ `handled_by`, `resolution_note`) ; schéma privé : `platform_admins`, `rate_limits`. M12, back-office.
- adr/011 — formules en données (prix et limites à fixer), facturation serveur et webhook signé idempotent, back-office 2FA, effacement, limitation partagée, mode hors ligne.
- Écrans : Paramètres › Abonnement, Administration de la plateforme (formules, effacements, modération, assistance juridique), Espace expert, bannière hors ligne.
- Reportés : branchement de l'agrégateur Mobile Money (choix en attente), prix et limites des formules (à fournir), file de synchronisation hors ligne.

## 2026-12-22 — S8

- 03 — schéma : `data_consents` (finalité, version, source `self`/`written`, retrait historisé), `analytics_snapshots` (≥ 5, consentants seulement, calcul nocturne), `privacy_requests` (effacement), `budgets` et `budget_lines` (brouillon puis adopté). Fonctions `org_stats`, `set_consent`, `my_data_export`, `request_erasure`, `finance_summary`, `approve_budget`. M11-01, M11-02, M11-04, M11-05, M06-06, M06-08.
- adr/010 — consentements par finalité, seuil de 5, droits des personnes, budget et rapport annuel.
- Écrans : Statistiques, Qualité des données, consentements sur la fiche membre, Mon compte › Mes données, Finances › Budget et Rapport financier (impression PDF, Excel).
- Reportés : traitement des demandes d'effacement (back-office S9), tableaux de bord institutionnels (V2), suppression secondaire des agrégats exportés.

## 2026-12-22 — S7

- 03 — schéma : `legal_resources`, `legal_templates`, `compliance_requirements` (pack pays, statut de publication), `organization_compliance` (échéance, preuve, renouvellement annuel), `professionals`, `legal_requests`, `legal_request_messages`. M09-01 à M09-04, M09-06, M09-07.
- adr/009 — pack pays en données, aucun contenu juridique réel avant validation par un juriste, modèles remplis dans le navigateur.
- Contenu de démonstration local/CI : `supabase/fixtures/legal_demo.sql`.
- Reportés : attribution des demandes et espace expert (S9), M09-05 et M09-08 (V2).

## 2026-12-22 — S6

- 03 — schéma : `organization_profiles` (présentation, ville, affichage des coordonnées), `org_connections` (paire unique, `pending/accepted/declined`), `org_messages` (ajout seul), `network_posts` (≤ 90 jours), `network_post_reports`. M08-01 à M08-04.
- adr/008 — visibilité choisie, annuaire par fonctions, mise en relation et messagerie entre organisations, annonces signalables.
- Correctif : limite de tentatives 2FA par compte (10) et par IP (60) au lieu de 10 par IP.
- Reportés : modération plateforme des annonces signalées, messagerie entre personnes.

## 2026-12-22 — S5

- 03 — schéma : `document_folders`, `documents` (+ `tags text[]`, `confidentiality`, `member_id`), `document_versions` (+ `checksum`, `scan_status`), `document_shares` (rôle ou empreinte de jeton), `notifications` (+ `dedupe_key`) ; bucket privé `documents`. M07-01 à M07-07, M10-01 (in-app).
- adr/007 — stockage privé, versions en ajout seul, partage par lien à jeton haché, alertes d'expiration.
- Correctif S4 : l'échéance par défaut des cotisations suit le fuseau de l'organisation.
- Fichiers bloqués jusqu'à validation par un gestionnaire (`document_versions.scan_status`, `reviewed_by`, `reviewed_at`).
- Reportés : antivirus automatique, e-mail/SMS des notifications, archivage des reçus, pièces jointes de la fiche membre (M03-08).

## 2026-12-21 — S4

- 03 — schéma : `financial_accounts`, `transaction_categories` (catégories système par code traduit), `transactions` (+ `reversal_of`, ajout seul), `fee_plans`, `member_fees`, `payments` (+ `organization_id`, `created_by`), `organizations.receipt_seq`, vue `account_balances`. M06-01 à M06-05, M06-07.
- adr/006 — écritures en ajout seul, encaissement atomique, reçus PDF générés à la demande.
- Relances : lien WhatsApp prérempli ; relances automatiques avec les notifications (S5). Budget (M06-06) et rapport annuel (M06-08) reportés ; logo et archivage du reçu en S5.

## 2026-12-21 — S3

- 03 — schéma : `teams`, `team_members`, `venues` (version simple), `events` (+ `series_id`, `notes`, `created_by`), `event_attendances` (+ `noted_by`). M04-01 à M04-06.
- adr/005 — séances récurrentes matérialisées, une ligne par séance.
- Convocations : pas d'envoi automatique en V1 S3 ; message prêt à partager sur WhatsApp. Envoi e-mail/SMS avec les notifications (S5).

## 2026-12-21 — S2

- 03 — schéma : `members`, `member_guardians`, `seasons`, `licenses`, `governance_positions`, `import_jobs` ; `countries.age_of_majority`, `organizations.member_seq`. M03-01 à M03-05, M02-06 (table seulement).
- Import : 2 Mo et 2 000 lignes au maximum ; rapport sans données personnelles. Export PDF reporté en S4, pièces jointes M03-08 en S5.

## 2026-12-22 — S1

- 01 (local) — M01-03 précisée : 2FA obligatoire pour les administrateurs, facultative pour les autres (ADR 003).
- 03 — schéma : `disciplines`, `organization_disciplines`, `country_packs`, `invitations` ; `organizations` + fuseau, couleurs, créateur ; `roles.requires_mfa` ; un rôle par membre et par organisation. Le format de date découle de la locale (pas de colonne).
- adr/003 — 2FA obligatoire pour les administrateurs ; invitations par lien à usage unique.
- Reportés : M02-06 (bureau) en S2, M02-07 (page publique) en S6, invitations par e-mail après choix du fournisseur SMTP.

## 2026-12-21 — S0

- dépôt public : 01 (cahier des charges), 09 (fiche sécurité) et 10 (prompts) restent locaux, hors Git.
- 04 — v1.1 : ajout des jetons du style « cartes flottantes » (ADR 002) et des paires de contraste corrigées.
- docs — v1.0 : conversion des spécifications .docx en Markdown (`docs/*.md`). Les figures UML restent dans les .docx d'origine.
- adr/001 — choix de la stack et de l'organisation du monorepo.
- adr/002 — style visuel « cartes flottantes » inspiré de la capture de référence, concilié avec la charte.
