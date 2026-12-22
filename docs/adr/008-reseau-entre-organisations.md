# ADR 008 — Réseau entre organisations

Date : 2026-12-22 — Statut : accepté — Sprint S6 (M08)

## Contexte

Les clubs doivent se trouver, se mettre en relation et échanger, sans exposer les données d'une organisation à celles qui ne l'ont pas choisi.

## Décision

- **Visibilité choisie par l'organisation** (`organizations.visibility`) : `private` (défaut, absente de l'annuaire), `network` (visible des utilisateurs membres d'une organisation inscrite), `public`. Coordonnées affichées seulement si l'organisation coche `show_email` / `show_phone`.
- **Annuaire et fiche par fonctions** (`search_directory`, `get_org_profile`) qui ne renvoient que les champs publics : aucune lecture directe de `organizations` hors de son organisation.
- **Mise en relation** : une seule paire par couple d'organisations (index unique sur `least/greatest`), créée et acceptée uniquement par fonctions (`request_connection`, `respond_connection`), réponse unique, notification in-app et journal d'audit.
- **Messagerie** : `org_messages` en ajout seul, lisible et écrite seulement par les détenteurs de `network.write` des deux organisations d'une relation acceptée.
- **Annonces** : durée maximale 90 jours ; un signalement masque l'annonce en attente de modération (`report_network_post`).
- Limites de débit côté serveur sur demandes, messages, annonces et signalements.

## Conséquences

- Pas de messagerie entre personnes en V1 : l'échange se fait au nom de l'organisation.
- La modération des annonces signalées (rétablir ou supprimer) reste à outiller côté plateforme (S9).
- Le limiteur de débit est en mémoire : à déplacer vers un stockage partagé avant plusieurs instances (S9).
