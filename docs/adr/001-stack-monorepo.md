# ADR 001 — Stack et monorepo

- Statut : accepté (21/12/2026)
- Contexte : le prompt principal impose un monorepo pnpm (Next.js, NestJS, Supabase). Le standard personnel de Richard prévoit Express ; la fiche technique (§2.1) demande une API métier dédiée et un monolithe modulaire.
- Décision : pnpm workspaces ; `apps/web` Next.js App Router + Tailwind v4 ; `apps/api` NestJS (modules = modules métier M01–M14, OpenAPI) ; `packages/ui` tokens + composants ; `packages/shared` schémas zod, types, i18n ; `supabase/` migrations SQL versionnées et tests pgTAP. NestJS est retenu plutôt qu'Express car la structure en modules, guards et DTO correspond au monolithe modulaire décrit. Pas de Turborepo en V1 (pnpm `-r` suffit).
- Conséquences : un seul lockfile ; CI sur Node 24 LTS ; la base est accessible par l'API (client Postgres côté serveur) et par le web via Supabase Auth uniquement, la RLS protégeant tout accès direct.
