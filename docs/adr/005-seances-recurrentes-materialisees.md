# ADR 005 — Séances récurrentes matérialisées

Date : 2026-12-21 — Statut : accepté (sprint S3, M04-04)

## Contexte

Le modèle de données (03, `events.recurrence_rule`) prévoit une règle de récurrence stockée. Les clubs doivent pouvoir annuler ou déplacer une seule séance, convoquer et pointer la présence séance par séance (M04-05, M04-06).

## Décision

- Une série crée **une ligne par séance** dans `events`, reliées par `series_id`. `recurrence_rule` garde la règle d'origine à titre d'information.
- 100 séances au maximum par création ; la série est insérée en une seule requête (tout ou rien).
- L'heure saisie est celle du fuseau du club (`organizations.timezone`) ; les dates sont stockées en UTC.

## Conséquences

- Convocations et présences s'attachent simplement à une séance ; aucune expansion de règle à la lecture.
- Modifier toute une série demandera une action dédiée (par `series_id`), prévue si le besoin apparaît.
- Écart au modèle 03 : colonne `series_id` ajoutée, `notes` et `created_by` aussi.
