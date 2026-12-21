<!-- Converti depuis 02_Fiche_technique_Sporting_Connect.docx — version 1.0 — source de vérité : ce fichier .md -->

> _[Figure 1 : voir le .docx original]_

Fiche technique

Architecture, technologies et exploitation

Gérer • Connecter • Développer

| Projet | Version | Date | Auteur |
|---|---|---|---|
| Sporting Connect | v1.0 | 14 décembre 2026 | Richard Ngoubadjambo |

Sommaire

## 1. Synthèse technique

Sporting Connect est une application SaaS multi-organisations accessible par navigateur (PWA) dès la V1, puis par application mobile native en V2. Elle repose sur une base PostgreSQL relationnelle, une API métier Node.js et un front React/Next.js. Les choix privilégient la rapidité de livraison de la V1, la sécurité des données et l'exportabilité vers d'autres pays.

| Domaine | Choix retenu |
|---|---|
| Front web | Next.js (React, TypeScript), Tailwind CSS, composants accessibles, PWA |
| Mobile (V2) | Flutter (iOS et Android) partageant l'API |
| Back-end | Node.js + NestJS (TypeScript), API REST documentée OpenAPI |
| Base de données | PostgreSQL géré (Supabase) avec RLS, extensions pg_trgm et pgcrypto |
| Authentification | Supabase Auth : e-mail, téléphone (OTP), 2FA, JWT |
| Stockage | Stockage objets chiffré (Supabase Storage / S3 compatible) avec URL signées |
| Hébergement | Front sur Vercel ; base et stockage Supabase (région Europe, évaluation d'une région Afrique) ; API sur conteneur managé |
| Paiements | Abstraction multi-prestataires : Mobile Money (Airtel Money, Moov Money) via agrégateur, carte via Stripe |
| Notifications | E-mail transactionnel, passerelle SMS locale, Firebase Cloud Messaging (push V2) |
| CI/CD | GitHub, GitHub Actions, environnements dev / staging / production |
| Observabilité | Sentry, journaux centralisés, métriques et alertes |

## 2. Architecture

> _[Figure 2 : voir le .docx original]_

Figure 1 — Architecture logique de Sporting Connect

### 2.1 Choix et justification

- PostgreSQL plutôt que NoSQL : données fortement relationnelles (organisations, membres, finances), besoin de transactions, de contraintes d'intégrité et d'analyses statistiques. Firebase reste utilisable pour les notifications push.
- Supabase : authentification, stockage et RLS prêts à l'emploi, qui accélèrent la V1 sans verrouiller le projet (PostgreSQL standard, migration possible).
- API métier dédiée : règles métier (cotisations, conformité, plans) centralisées, réutilisées par le web et le mobile.
- Monolithe modulaire en V1 (un déploiement, modules isolés) : plus simple à exploiter qu'une architecture en microservices ; extraction possible plus tard.

### 2.2 Modules applicatifs

| Module | Responsabilités |
|---|---|
| identity | Comptes, sessions, rôles, invitations |
| organizations | Organisations, hiérarchie, paramètres pays, disciplines |
| members | Registre, licences, tuteurs, imports |
| activities | Saisons, équipes, événements, présences |
| competitions | Compétitions, calendriers, résultats (V2) |
| finance | Comptes, écritures, cotisations, budgets, reçus, rapports |
| documents | Dossiers, versions, partage, expirations |
| network | Annuaire, connexions, annonces, messagerie |
| legal | Ressources, modèles, conformité, demandes d'experts |
| analytics | Agrégats anonymisés, consentements, tableaux institutionnels |
| billing | Plans, abonnements, factures, paiements |
| admin | Back-office, support, packs pays, audit |

## 3. Multi-organisations et exportabilité

- Toute table opérationnelle porte organization_id ; politiques RLS : un utilisateur ne voit que les lignes des organisations où il a un rôle actif.
- Le pays est une donnée : countries (devise, fuseau, préfixe téléphonique, langue) et country_packs (contenu juridique, prestataires de paiement, référentiels).
- Les textes juridiques, modèles et obligations sont versionnés par pays ; l'ajout d'un pays ne demande aucun déploiement de code.
- Internationalisation : fichiers de traduction (i18n), formats de date/montant via Intl, devise par organisation.
- Aucun identifiant, route ou libellé ne contient de référence à un pays.

## 4. Sécurité

| Menace / besoin | Mesure |
|---|---|
| Accès non autorisé | Authentification forte (2FA), JWT courts avec rafraîchissement, RBAC, RLS, vérification systématique côté serveur |
| Fuite entre organisations | Tests automatisés d'isolation sur chaque table et endpoint ; revue de chaque politique RLS |
| Injection, XSS, CSRF | Requêtes paramétrées, validation des entrées (schémas), échappement, en-têtes CSP, cookies SameSite |
| Données sensibles | Chiffrement en transit (TLS 1.2+) et au repos ; champs et documents sensibles chiffrés ; masquage dans les journaux |
| Fichiers malveillants | Contrôle du type et de la taille, analyse antivirus, stockage hors racine web, URL signées à durée limitée |
| Abus et attaques | Limitation de débit, WAF, détection de bots, verrouillage progressif des comptes |
| Secrets | Gestionnaire de secrets, rotation, aucun secret dans le dépôt |
| Traçabilité | Journal d'audit immuable (connexions, exports, suppressions, changements de rôle) |
| Dépendances | Analyse automatique (Dependabot, audit npm), mise à jour mensuelle |
| Personnel de la plateforme | Accès support tracé, moindre privilège, impersonation limitée et journalisée |

### 4.1 Protection des données personnelles

- Registre des traitements, politique de confidentialité et conditions d'utilisation par pays.
- Consentement granulaire pour la valorisation ; retrait possible à tout moment.
- Droits d'accès, de rectification, d'export et d'effacement par self-service ou via support (délai maximal de 30 jours).
- Pseudonymisation avant agrégation ; seuil minimal de 5 individus par indicateur publié.
- Hébergement et transferts de données documentés (clauses contractuelles, localisation).

## 5. API et intégrations

- API REST versionnée (/v1), JSON, pagination par curseur, filtres standardisés, idempotence sur les paiements.
- Documentation OpenAPI générée ; SDK TypeScript partagé avec le front.
- Webhooks sortants (nouveau membre, paiement reçu, document expiré) pour les partenaires (V2).
- Connecteurs : paiements, SMS, e-mail, stockage, cartographie (OpenStreetMap), export comptable CSV.

#### Exemples de points d'accès

| Méthode | Chemin | Description |
|---|---|---|
| POST | /v1/organizations | Créer une organisation |
| GET | /v1/organizations/{id}/members | Lister les membres (filtres, pagination) |
| POST | /v1/organizations/{id}/members/import | Importer des membres (CSV/Excel) |
| POST | /v1/organizations/{id}/fee-plans | Créer un plan de cotisation |
| POST | /v1/member-fees/{id}/payments | Enregistrer un paiement |
| GET | /v1/organizations/{id}/finance/summary | Synthèse financière |
| POST | /v1/organizations/{id}/documents | Déposer un document |
| GET | /v1/legal/resources | Ressources juridiques du pays de l'organisation |
| POST | /v1/organizations/{id}/legal-requests | Ouvrir une demande d'expert |
| GET | /v1/analytics/institutions/overview | Indicateurs agrégés (rôle institution) |

## 6. Performance et disponibilité

| Sujet | Cible et moyen |
|---|---|
| Temps de chargement | < 3 s en 3G/4G : découpage du code, images optimisées, mise en cache, rendu serveur des pages publiques |
| API | 95e centile < 500 ms ; index sur organization_id et clés de recherche ; pagination obligatoire |
| Connectivité limitée | PWA avec cache des écrans clés, envoi différé des formulaires (V2), compression |
| Disponibilité | 99,5 % ; sondes de santé ; déploiement sans interruption |
| Sauvegardes | Quotidiennes, rétention 30 jours, restauration testée chaque trimestre ; RPO 24 h, RTO 4 h |
| Montée en charge | Pools de connexions, réplicas de lecture pour l'analytique, files de tâches pour les envois massifs |

## 7. Qualité, tests et livraison

- Tests unitaires (logique métier), d'intégration (API + base), de bout en bout (parcours critiques), de sécurité et d'isolation.
- Revue de code obligatoire, lint, formatage, typage strict, couverture ≥ 70 % sur la logique métier.
- Migrations de base versionnées et réversibles ; seeds par pays.
- Environnements : développement local, staging (données fictives), production ; promotion par pipeline.
- Accessibilité vérifiée (axe, tests manuels clavier/lecteur d'écran).

## 8. Données analytiques

- Entrepôt logique : schéma analytics alimenté par tâches planifiées à partir des données consenties.
- Indicateurs : effectifs par discipline, âge, genre, région ; licences ; évolution annuelle ; santé financière agrégée ; activité des organisations.
- Contrôles de qualité : complétude, doublons, cohérence des référentiels, détection d'anomalies.
- Accès institutionnel via vues et API dédiées, jamais aux données nominatives.

## 9. Exploitation

| Sujet | Dispositif |
|---|---|
| Supervision | Tableaux de bord techniques, alertes (erreurs, latence, files, espace disque) |
| Support | Outil de tickets, base de connaissances, SLA par plan |
| Journalisation | Journaux applicatifs 90 jours ; audit 24 mois |
| Gestion des incidents | Procédure d'astreinte, communication de statut, retour d'expérience |
| Coûts | Estimation mensuelle V1 : hébergement et services 150 à 400 USD selon la charge ; SMS et paiements à la consommation |

## 10. Feuille de route technique

| Jalon | Contenu |
|---|---|
| Sprint 0 | Dépôt, CI/CD, design system, schéma de base, authentification, RLS de base |
| Sprints 1 à 3 | Organisations, rôles, membres, import, saisons et équipes |
| Sprints 4 à 6 | Finances, cotisations, reçus, documents, notifications |
| Sprints 7 à 9 | Réseau, juridique, statistiques, abonnements, back-office, PWA |
| Recette et pilote | Tests, sécurité, accessibilité, 10 organisations pilotes |
| V2 | Compétitions, application mobile, paiements intégrés, tableaux institutionnels, anglais |

## 11. Risques techniques

| Risque | Mesure |
|---|---|
| Fuite de données inter-organisations | Tests d'isolation automatisés, revue des politiques RLS, audit externe |
| Dépendance à un fournisseur | PostgreSQL standard, couche d'abstraction pour paiements, stockage et SMS |
| Contenu juridique incomplet | Collaboration avec juristes, versionnage, avertissement légal |
| Réseau instable | PWA, optimisation du poids des pages, retours d'erreur clairs |
| Dette technique | Modules isolés, revues, refactorisations planifiées à chaque jalon |
