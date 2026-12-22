# Matrice de tests — V1 (22/12/2026)

Légende : ✓ passé • ✗ échec • NV non vérifié (avec la raison).

| Domaine | Exigence | Test | Résultat |
| --- | --- | --- | --- |
| Build | Installation figée, lint, types, build de production | `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm --filter @sc/web build` | ✓ |
| Unitaires | Schémas zod, i18n, règles métier | Vitest shared 48, web 14, api 10 | ✓ 72/72 |
| Couverture | Code partagé et web | `vitest --coverage` | shared 92 % lignes, web 74 % lignes |
| Comptes | Inscription, code e-mail, connexion, mot de passe oublié | `auth.spec`, `organization.spec` | ✓ (CI) |
| Organisation | Création, 2FA obligatoire de l'admin, invitation | `organization.spec` | ✓ (CI) |
| Membres | Fiche, mineurs et tuteur, import 100 lignes, export | `members.spec`, `s2_members` | ✓ |
| Équipes / calendrier | Saison, équipe, convocation, présences | `teams-calendar.spec`, `s3_teams_events` | ✓ |
| Finances | Cotisation, reçu PDF, écritures, contre-passation, budget | `finance.spec`, `stats.spec`, `s4_finances` | ✓ |
| Documents | Dépôt, versions, lien de partage, alerte d'expiration | `documents.spec`, `s5_documents` | ✓ (CI) |
| Réseau | Annuaire, mise en relation, messages, annonces | `network.spec`, `s6_network` | ✓ (CI) |
| Juridique | Pack, modèles, conformité, demande d'expert | `legal.spec`, `s7_legal` | ✓ |
| Statistiques / consentements | Seuil ≥ 5, consentements, droits RGPD | `stats.spec`, `s8_stats_consents` | ✓ |
| Abonnements / back-office | Formules, back-office fermé, hors ligne | `subscription-offline.spec`, `s9_billing_backoffice` | ✓ (CI) |
| Site vitrine | Pages publiques, tarifs « à venir », contact, robots | `public-site.spec`, `s10_public_site` | ✓ |
| Admin plateforme | Back-office avec 2FA, messages de contact, refus sans 2FA | `platform-admin.spec` (compte `@test.local` généré) | ✓ |
| RLS | RLS activée et forcée sur les 55 tables, isolation A/B | `rls_isolation`, `security_catalog` | ✓ |
| Fonctions visiteurs | Liste fermée des fonctions exécutables par `anon` | `security_catalog` | ✓ après D-01 |
| En-têtes | HSTS, CSP nonce, XFO, nosniff, Referrer, Permissions, COOP, CORP, pas de `X-Powered-By` | `security.spec` SEC-01 | ✓ |
| Fichiers sensibles | `.env`, `.git`, `package.json`, config non servis | `security.spec` SEC-02 | ✓ |
| XSS | Script injecté bloqué par la CSP ; contenu affiché comme texte | `security.spec` SEC-03, SEC-04 | ✓ |
| IDOR | Organisation d'un tiers et ses exports inaccessibles | `security.spec` SEC-04, `rls_isolation` | ✓ |
| Secrets | Historique Git, bundle client, variables publiques | gitleaks (60 commits), recherche dans `.next/static`, `NEXT_PUBLIC_*` | ✓ aucun |
| Dépendances | Vulnérabilités | `pnpm audit --prod` (CI) | ✓ |
| TLS (préproduction) | TLS 1.2/1.3 seulement, certificat valide | openssl | ✓ (TLS 1.0/1.1 refusés, Let's Encrypt jusqu'au 07/03/2027) |
| HTTPS | Redirection HTTP → HTTPS | curl | ✗ avant D-02, NV après (à redéployer) |
| Anti-spam | Limites de débit sur connexion, inscription, OTP, contact ; pot de miel | revue de code des 12 fichiers d'actions, `public-site.spec` | ✓ |
| Performance | Accueil mobile 4G lente, CPU ×4 | trace DevTools | ✓ LCP 2,4 s, CLS 0 |
| Charge légère | 10 utilisateurs, 30 s, 4 pages publiques | k6 (Docker) | ✓ 384 requêtes, 0 % d'erreur, p95 1,11 s |
| Accessibilité | Accueil mobile | Lighthouse | ✓ 100 (SEO 100, bonnes pratiques 96) |
| Accessibilité | Autres pages | axe | NV : seul l'accueil a été audité |
| Analyse statique | Semgrep, OWASP ZAP | — | NV : non lancés dans cette campagne |
| Paiement | Mobile Money | — | NV : agrégateur non choisi, webhook seulement (signature testée en unitaire) |
| E-mails réels | SMTP de production | — | NV : fournisseur non choisi (Mailpit en local) |
