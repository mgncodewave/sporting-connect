# Registre des défauts — campagne de tests V1 (22/12/2026)

| ID | Gravité | Zone | Constat | Correctif | Statut |
| --- | --- | --- | --- | --- | --- |
| D-01 | Faible | Base de données | 5 fonctions réseau réservées aux comptes connectés (`request_connection`, `respond_connection`, `list_connections`, `list_network_posts`, `report_network_post`) restaient exécutables par le rôle visiteur (`anon`), par le droit par défaut du schéma. Elles refusaient déjà l'appel (contrôle interne), aucune donnée exposée. | Migration `20261231000002_revoke_anon_network_functions.sql` + test de catalogue `security_catalog.test.sql` (liste fermée des fonctions ouvertes aux visiteurs). | Corrigé, testé en local |
| D-02 | Faible | Hébergement | La préproduction répondait en HTTP sans rediriger vers HTTPS (le HSTS protège seulement après une première visite en HTTPS). | Redirection 308 HTTP → HTTPS dans `proxy.ts` (production uniquement, hors localhost). | Corrigé, à vérifier après déploiement |
| D-03 | Faible | En-têtes | `Cross-Origin-Resource-Policy` absent. | Ajouté (`same-origin`) dans `next.config.ts` + test SEC-01. | Corrigé, testé en local |
| D-04 | Faible | Back-office | Pour un non-administrateur, `/app/admin` affiche un écran d'erreur (code 200) au lieu de la page 404 : la page et le gabarit sont rendus en parallèle et la page échoue sur le refus de la base. Aucune donnée affichée. | À faire : vérifier le rôle dans la page avant les requêtes. | Ouvert |
| D-05 | Faible | Hébergement | Bonnes pratiques Lighthouse 96 : le logo décoratif de l'accueil est servi en 240 px pour un affichage de 480 px. | À faire : fournir une variante 2x du logo. | Ouvert |
| D-06 | Info | Tests locaux | En local (serveur de dev, base réutilisée), 4 parcours échouent par délais dépassés ou données d'anciennes exécutions (recherche annuaire, hors ligne en mode dev). La CI (base neuve, build de production) fait foi. | Lancer la suite locale sur une base réinitialisée et un build de production. | Ouvert (outillage) |
| D-07 | Faible | Dépendances | Alerte Dependabot (modérée) sur `terser` 5.46.0, corrigée en 5.51.3 : fuite du `sourcesContent` des sourcemaps d'entrée. Paquet tiré seulement par l'outillage de test (`vitest`/`vite`, dépendances de développement), absent du bundle servi. | À faire : mettre à jour `terser` (override pnpm) dans une PR dédiée. | Ouvert |

Aucun défaut critique ni majeur.
