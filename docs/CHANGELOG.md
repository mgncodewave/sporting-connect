# Journal des modifications

Format : date — version — document/zone — changement (exigences référencées).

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
