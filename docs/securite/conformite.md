# Conformité sécurité — état au 22/12/2026

Synthèse des contrôles vérifiés par les tests (détail : [matrice](../tests/matrice-tests.md)).

| Exigence | Mise en œuvre | Preuve |
| --- | --- | --- |
| RLS sur toutes les tables | 55/55 tables en RLS activée et forcée ; `using (true)` limité aux disciplines (référentiel en lecture) | `security_catalog.test.sql`, `rls_isolation.test.sql` |
| Fonctions privilégiées | `security definer` avec `search_path = ''` ; liste fermée des fonctions ouvertes aux visiteurs | `security_catalog.test.sql` |
| Clé secrète côté serveur uniquement | Utilisée par 4 modules serveur (webhook, lien de partage, limite de débit, contact) ; absente du bundle client | recherche dans `.next/static` |
| Aucun secret dans le dépôt | gitleaks en pré-commit et en CI | 60 commits analysés, aucune fuite |
| Authentification | Sessions Supabase en cookies HttpOnly ; jeton d'accès 15 min, rotation des jetons de rafraîchissement ; 2FA obligatoire pour les administrateurs | `config.jsonc`, `organization.spec`, `platform-admin.spec` |
| Mots de passe | 12 caractères minimum, minuscule, majuscule et chiffre | `passwordSchema`, `config.jsonc` |
| Validation des entrées | zod côté serveur sur chaque action ; contraintes `check` en base | tests unitaires, `s10_public_site` |
| Anti-abus | Limites de débit partagées (base) sur les actions sensibles ; pot de miel sur le contact | `rate-limit.ts`, `public-site.spec` |
| En-têtes | HSTS preload, CSP à nonce avec `strict-dynamic`, `frame-ancestors 'none'`, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP | `security.spec` SEC-01 |
| HTTPS | TLS 1.2/1.3 seulement ; redirection HTTP → HTTPS | openssl ; D-02 |
| Données analytiques | Agrégats anonymisés, seuil ≥ 5 | `stats.spec`, `s8_stats_consents` |
| Journal d'audit | Lecture seule pour les utilisateurs (aucun droit d'écriture ni de suppression) | droits de `audit_logs` |

Points ouverts : D-04, D-05 et les contrôles « non vérifié » du [rapport](../tests/rapport-2026-12-22.md).
