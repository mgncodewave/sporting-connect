# ADR 010 — Consentements, statistiques et agrégats anonymisés

Date : 2026-12-22 — Statut : accepté — Sprint S8 (M11, M06-06, M06-08)

## Contexte

La plateforme doit produire des statistiques utiles aux clubs (M11-01) et préparer des données valorisables pour des partenaires institutionnels (V2), sans jamais permettre de reconnaître une personne et seulement avec son accord (M11-04, M11-05).

## Décision

- **Consentement par finalité, historisé** : `data_consents` (finalités `data_valorisation`, `communications`, version de la politique, source `self` ou `written`). Retirer = renseigner `revoked_at`, jamais supprimer. Écriture uniquement par `set_consent` : la personne pour sa propre fiche, ou un gestionnaire (`members.write`) qui enregistre un consentement donné par écrit pour un membre sans compte. Chaque changement est journalisé.
- **Seuil de 5 partout** : `org_stats` (réservé à `stats.read`) masque toute case de 1 à 4 (`null`, affiché « < 5 »). `analytics_snapshots` n'accepte que des valeurs ≥ 5 (contrainte) et n'est calculé qu'avec les membres actifs ayant consenti à la valorisation ; aucun client n'y a accès (RLS sans politique), il servira aux tableaux de bord institutionnels en V2.
- **Droits des personnes** : export JSON de ses propres données (`my_data_export`, journalisé) et demande d'effacement (`privacy_requests`, une demande ouverte à la fois), traitée dans le back-office (S9) pour respecter les obligations de conservation.
- **Budget et rapport** : un budget par saison (`budgets`, `budget_lines`), modifiable en brouillon puis verrouillé à l'adoption (`approve_budget`, journalisé). Le réalisé et le rapport annuel viennent de `finance_summary` (contre-passations déduites), sous la RLS de l'utilisateur. PDF par impression du navigateur, Excel généré côté serveur.

## Conséquences

- Une case masquée peut rester déductible par différence (total − autres cases) : accepté en V1 pour le tableau de bord interne d'un club, qui voit déjà ses membres ; les agrégats exportés (V2) devront ajouter une suppression secondaire.
- Changer le texte de la politique impose d'incrémenter `CONSENT_POLICY_VERSION`.
