# Traçabilité exigences → tests

| Module | Tests de bout en bout | Tests base de données |
| --- | --- | --- |
| Comptes, organisations, 2FA (S1) | `auth.spec`, `organization.spec` | `s1_organizations`, `rls_isolation` |
| Membres, import, export (S2) | `members.spec` | `s2_members` |
| Équipes, calendrier (S3) | `teams-calendar.spec` | `s3_teams_events` |
| Finances, reçus (S4) | `finance.spec` | `s4_finances` |
| Documents, partage (S5) | `documents.spec` | `s5_documents` |
| Réseau, annuaire (S6) | `network.spec` | `s6_network` |
| Juridique (S7) | `legal.spec` | `s7_legal` |
| Statistiques, consentements, budget (S8) | `stats.spec` | `s8_stats_consents` |
| Abonnements, back-office, hors ligne (S9) | `subscription-offline.spec`, `platform-admin.spec` | `s9_billing_backoffice` |
| Site vitrine, contact (S10) | `public-site.spec` | `s10_public_site` |
| Sécurité transverse | `security.spec` | `security_catalog` |
