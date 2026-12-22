# ADR 009 — Assistance juridique et pack pays

Date : 2026-12-22 — Statut : accepté — Sprint S7 (M09)

## Contexte

Le contenu juridique dépend du pays (M09-07) et engage la plateforme : il ne doit être ni inventé ni modifiable par un club.

## Décision

- **Pack pays = données** : `legal_resources`, `legal_templates`, `compliance_requirements` portent un `country_id` et un statut (`draft`, `published`, `archived`). Une organisation ne lit que le contenu publié du pays de ses organisations ; aucune écriture côté client (publication par migrations, puis back-office en S9). Ajouter un pays ne demande aucun code.
- **Aucun contenu juridique réel n'est livré** : le pack Gabon sera fourni et validé par un juriste partenaire. Un contenu de démonstration marqué « [À COMPLÉTER — à valider par un juriste] » existe pour le local et la CI (`supabase/fixtures/legal_demo.sql`) ; il n'est pas dans `seed.sql`, qui part en staging.
- **Modèles remplis dans le navigateur** : les variables `{{cle}}` sont complétées côté client puis imprimées ou enregistrées en PDF par le navigateur. Les valeurs saisies ne quittent pas le poste ; pas de générateur PDF multipage à maintenir.
- **Conformité** : une ligne par échéance (`organization_compliance`), créée depuis le pack (`sync_compliance`), validée avec une preuve facultative issue des Documents ; une obligation annuelle repart à +1 an. Rappel in-app 30 jours avant (cron quotidien).
- **Demandes de conseil** : ouvertes par les détenteurs de `legal.write` (contenu potentiellement sensible), attribuées à un expert approuvé par la plateforme, visibles des seuls deux côtés ; messages en ajout seul ; l'organisation clôture.
- **Avertissement légal** (M09-06) sur chaque écran juridique.

## Conséquences

- Sans contenu validé, la production affiche « aucun contenu publié ».
- L'attribution des demandes et l'espace expert arrivent avec le back-office (S9).
- M09-05 (assistant « Que faire si… ») et M09-08 (veille) restent en V2.
