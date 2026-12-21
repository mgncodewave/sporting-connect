# Journal des modifications

Format : date — version — document/zone — changement (exigences référencées).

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
