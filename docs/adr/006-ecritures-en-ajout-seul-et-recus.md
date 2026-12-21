# ADR 006 — Écritures en ajout seul, encaissement atomique et reçus générés à la demande

Date : 2026-12-21 — Statut : accepté (sprint S4, M06-01 à M06-05)

## Contexte

Les finances d'un club doivent être justifiables (assemblée générale, contrôle). Une écriture modifiée ou supprimée après coup fait perdre cette preuve. Un encaissement touche quatre données (paiement, écriture, reste dû, numéro de reçu) qui ne doivent jamais diverger.

## Décision

- `transactions` est en **ajout seul** : aucun droit UPDATE ni DELETE. Une erreur se corrige par une **contre-passation** (`reversal_of`) : même compte, catégorie et montant, sens opposé, une seule fois. L'écriture d'un encaissement de cotisation ne se contre-passe pas seule.
- L'encaissement passe uniquement par `record_payment` (fonction de base) : paiement, écriture de recette, mise à jour du reste dû et numéro de reçu séquentiel par organisation (`R<année>-<n°>`), dans une même transaction. `amount_paid` n'est jamais écrit par le client ; le statut se déduit des montants ; « en retard » se calcule à partir de l'échéance.
- Le reçu PDF est **généré à la demande** à partir du paiement enregistré, par un petit générateur interne (texte seul, sans dépendance). L'archivage dans les documents et le logo viendront avec le stockage (S5).
- V1 : une seule devise par organisation (celle de l'organisation, imposée par la base). Multi-devises : M06-11 (V2).

## Conséquences

- Les soldes se calculent (vue `account_balances`) au lieu d'être stockés : aucun écart possible.
- Le reçu affiché est toujours cohérent avec la base ; un reçu ne peut pas être « réédité » avec d'autres montants.
- Annuler un paiement demandera une action dédiée (remboursement + contre-passation), prévue si le besoin apparaît.
