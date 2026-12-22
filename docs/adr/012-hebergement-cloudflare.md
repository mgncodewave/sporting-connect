# ADR 012 — Hébergement du site web sur Cloudflare

Date : 2026-12-22 — Statut : accepté

## Contexte

Richard a choisi Cloudflare pour héberger l'application web (au lieu de Vercel, dont l'offre gratuite exclut l'usage commercial). L'application n'est pas un site statique : rendu par requête (nonce CSP, session), actions serveur, `proxy.ts`, routes API (webhook de paiement).

## Décision

- **Cloudflare Workers** (menu « Workers & Pages » du tableau de bord), via l'adaptateur officiel `@opennextjs/cloudflare`. Cloudflare Pages seul ne sert qu'un export statique, incompatible avec l'application.
- Configuration : `apps/web/wrangler.jsonc` (drapeau `nodejs_compat`), `apps/web/open-next.config.ts` (aucun cache incrémental : tout est dynamique), `public/_headers` (fichiers `/_next/static/*` immuables, nécessaires à la lecture hors ligne et économes en données).
- Le `proxy.ts` (middleware Node de Next.js 16) est pris en charge par l'adaptateur à titre **expérimental** ; la suite E2E passe sur le moteur Cloudflare local (`wrangler`).
- Build sous **Linux** uniquement (CI ou build Cloudflare) : sous Windows, l'étape de copie crée des liens symboliques refusés sans le mode développeur.
- Secrets (`SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET`) dans le tableau de bord Cloudflare, jamais dans le dépôt.

## Conséquences

- Surveiller les versions de `@opennextjs/cloudflare` (support du `proxy.ts` encore expérimental).
- Rejouer `pnpm test:e2e` contre la préversion (`E2E_BASE_URL=http://localhost:8787`) avant chaque montée de version de Next.js ou de l'adaptateur.
