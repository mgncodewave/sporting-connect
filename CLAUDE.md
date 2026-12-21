# Sporting Connect — règles permanentes

Plateforme SaaS de gestion des clubs, associations, ligues et fédérations sportives. Signature : « Gérer • Connecter • Développer ». Priorité V1 : clubs et associations. Exportable : jamais d'attribut lié à un pays dans le code.

## Documents (dans `docs/`) — lire seulement la section utile

01 cahier des charges • 02 fiche technique • 03 modèle de données • 04 design • 05 maquette • 09 sécurité • 10 prompts • CHANGELOG • adr/

> Dépôt public : 01, 09 et 10 sont **locaux uniquement** (gitignorés, contenu sensible). Ne jamais les committer ni les recopier dans un fichier versionné.

Priorité en cas de conflit : sécurité > cahier des charges > technique > données > design > maquette. Signaler tout conflit à Richard au lieu de trancher seul.

## Stack

pnpm monorepo • `apps/web` Next.js (App Router, TS strict, Tailwind v4) • `apps/api` NestJS (REST + OpenAPI) • `packages/ui` (tokens, composants) • `packages/shared` (zod, types, i18n) • PostgreSQL/Supabase (Auth, Storage, RLS) dans `supabase/` • Vitest/Jest • Playwright • GitHub Actions.

## Commandes

| But                   | Commande                                          |
| --------------------- | ------------------------------------------------- |
| Dev (web + api)       | `pnpm dev`                                        |
| Lint / types          | `pnpm lint` • `pnpm typecheck`                    |
| Tests unitaires + API | `pnpm test`                                       |
| Tests RLS (pgTAP)     | `pnpm test:rls` (Supabase local démarré)          |
| E2E                   | `pnpm test:e2e`                                   |
| Base locale           | `pnpm db:start` • `pnpm db:reset` (Docker requis) |
| Audit                 | `pnpm audit --prod`                               |

## Design

- Tokens : `packages/ui/src/tokens.css` (source : `docs/05_maquette/sporting-connect-tokens.json`). Aucune couleur, taille ou ombre en dur.
- Style de référence (validé par Richard le 21/12/2026) : dashboard « cartes flottantes » — fond clair, grandes cartes blanches très arrondies (`--radius-xl`), navigation en pills centrée, pill active marine foncé, accents orange, gros chiffres en Montserrat.
- Contraste : jamais de texte blanc sur orange ; bouton primaire = orange + texte marine.

## Règles non négociables

1. Plan court puis attente de « OK » avant d'implémenter un sprint.
2. RLS sur chaque table ; `service_role` jamais côté client ; aucun secret dans le dépôt, les logs ou les prompts.
3. Validation zod de toute entrée ; requêtes paramétrées ; contrôle d'accès côté serveur.
4. Une nouvelle migration pour chaque changement de schéma ; jamais d'édition d'une migration appliquée.
5. Tests pour tout ce qui touche aux droits, à l'argent, aux imports et aux consentements.
6. Contraste WCAG 2.2 AA ; zones tactiles ≥ 44 px.
7. Données analytiques : agrégats anonymisés, seuil ≥ 5.
8. Actions destructives uniquement avec accord explicite. Jamais de push sans accord.
9. Réponses concises : faits, fichiers, tests, risques, prochaine étape.
10. Termine chaque tâche par « Sécurité : OK » ou la liste des écarts.

## Mises à jour

Si les spécifications changent : mettre à jour le document dans `docs/` d'abord (version + `docs/CHANGELOG.md`), puis migrations, code, tests, maquette. Choix structurant → ADR dans `docs/adr/NNN-titre.md`.
