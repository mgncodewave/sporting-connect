# Sporting Connect

Plateforme SaaS de gestion des clubs, associations, ligues et fédérations sportives — **Gérer • Connecter • Développer**.

## Prérequis

Node 24+ (voir `.nvmrc`), pnpm 10, Docker Desktop (Supabase local), gitleaks (`winget install Gitleaks.Gitleaks`).

## Démarrage

```bash
pnpm install
pnpm db:start                       # Supabase local (Docker) : migrations + seed
pnpm exec supabase status           # récupérer l'URL et la clé publishable locales
cp .env.example apps/web/.env.local # puis compléter (voir commentaires)
cp .env.example apps/api/.env
pnpm dev                            # web http://localhost:3000 • api http://localhost:4000/v1 (OpenAPI : /docs)
```

E-mails locaux (codes OTP) : Mailpit http://127.0.0.1:54324.

## Vérifications

| Commande                       | Contenu                                                             |
| ------------------------------ | ------------------------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` | ESLint (web), oxlint (api), TypeScript strict                       |
| `pnpm test`                    | Vitest : schémas, rate limit, API (Supertest : JWT, CORS, en-têtes) |
| `pnpm test:rls`                | pgTAP : isolation entre organisations                               |
| `pnpm test:e2e`                | Playwright : inscription, OTP, déconnexion, connexion               |

## Structure

`apps/web` Next.js • `apps/api` NestJS • `packages/ui` tokens + composants • `packages/shared` zod + i18n • `supabase/` migrations, seed, tests • `docs/` spécifications, ADR, CHANGELOG.

Règles de travail : voir [CLAUDE.md](CLAUDE.md).
