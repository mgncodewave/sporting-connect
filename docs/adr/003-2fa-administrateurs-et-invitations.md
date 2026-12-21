# ADR 003 — 2FA obligatoire pour les administrateurs, invitations par lien

- Statut : accepté (Richard, 21/12/2026)
- Exigences : M01-03, M01-05

## Contexte

Le cahier des charges prévoit une 2FA « facultative » (M01-03, priorité S). Les administrateurs d'une organisation gèrent les rôles, les membres et, à partir de S4, les finances : la compromission d'un seul compte expose toute l'organisation. Par ailleurs, l'envoi d'e-mails transactionnels demande un fournisseur SMTP et un nom de domaine, pas encore disponibles.

## Décision

1. La 2FA (TOTP, application d'authentification) est **obligatoire pour tout rôle qui détient `roles.write` ou `organization.write`**, facultative pour les autres. Elle est imposée à deux niveaux : l'application redirige vers `/mfa`, et la base refuse ces permissions sans session `aal2` (`private.has_permission`, colonne générée `roles.requires_mfa`). Un rôle personnalisé qui donne ces permissions hérite automatiquement de l'exigence.
2. En S1, les invitations sont des **liens à usage unique** (7 jours, liés à une adresse e-mail, jeton de 256 bits dont seul le hash SHA-256 est stocké), partagés par copie ou WhatsApp. L'envoi par e-mail viendra avec le fournisseur SMTP (S2 au plus tôt).

## Conséquences

- L'assistant de création comporte une étape 5 « Sécurité et équipe » : enrôlement 2FA puis invitations.
- Le cahier des charges (local) M01-03 est précisé en conséquence.
- Perte du téléphone d'un administrateur : procédure de récupération à prévoir (codes de secours ou réinitialisation par un autre administrateur) — à traiter avant la mise en production (S9).
