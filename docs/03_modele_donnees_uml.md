<!-- Converti depuis 03_Modele_de_donnees_UML_Sporting_Connect.docx — version 1.0 — source de vérité : ce fichier .md -->

> _[Figure 1 : voir le .docx original]_

Modèle de données et interactions UML

Diagrammes entité-association et dictionnaire des tables

Gérer • Connecter • Développer

| Projet | Version | Date | Auteur |
|---|---|---|---|
| Sporting Connect | v1.0 | 14 décembre 2026 | Richard Ngoubadjambo |

Sommaire

## 1. Introduction

Ce document présente le modèle de données de Sporting Connect : 61 tables, 123 relations, organisées en 7 domaines. Il décrit les interactions entre les tables sous forme de diagrammes UML (classes / entité-association), avec les cardinalités, puis fournit le dictionnaire des tables.

### 1.1 Principes de conception

- Multi-organisations (multi-tenant) : toute donnée opérationnelle porte un organization_id ; l'isolation est garantie par des politiques de sécurité au niveau des lignes (RLS).
- Exportable : aucune colonne ni table spécifique à un pays ; pays, devise, langue et packs juridiques sont des données (countries, country_packs, legal_*).
- Hiérarchie souple : organizations.parent_org_id permet club → ligue → fédération.
- Séparation compte / personne : users (connexion) est distinct de members (registre sportif) ; un membre peut ne pas avoir de compte.
- Données valorisables : consentements explicites (data_consents) et indicateurs agrégés (analytics_snapshots) séparés des données nominatives.
- Traçabilité : audit_logs et colonnes communes sur chaque table.

### 1.2 Conventions

| Élément | Règle |
|---|---|
| Identifiants | id UUID v4 en clé primaire sur toutes les tables ; clés étrangères nommées <table>_id |
| Colonnes communes | created_at, updated_at (horodatages UTC), deleted_at (suppression logique), created_by lorsque pertinent |
| Nommage | snake_case, pluriel pour les tables, anglais technique pour le schéma ; libellés métier en français dans l'interface |
| Types | uuid, text, int, num (décimal 14,2), date, ts (timestamptz), bool, json (jsonb), enum (type énuméré) |
| Montants | Stockés en décimal, avec devise portée par l'organisation ou le compte financier |
| Légende des diagrammes | Bleu : tables du domaine ; orange : tables externes rappelées pour le contexte ; PK clé primaire ; FK clé étrangère ; UQ unicité |

### 1.3 Notation des relations

| Symbole | Signification |
|---|---|
| Patte d'oie côté enfant, barre côté parent | Relation N:1 obligatoire (chaque enfant référence exactement un parent) |
| Patte d'oie côté enfant, barre + cercle côté parent | Relation N:1 optionnelle (clé étrangère nullable) |
| Deux relations N:1 vers deux tables | Table d'association : relation N:N entre les deux tables |

## 2. Vue d'ensemble des domaines

| Domaine | Rôle | Tables principales |
|---|---|---|
| D1 Identité et organisations | Comptes, organisations, rôles, hiérarchie | users, profiles, organizations, roles, user_organization_roles |
| D2 Membres et activités | Registre, saisons, équipes, événements | members, licenses, seasons, teams, events |
| D3 Compétitions (V2) | Championnats, rencontres, résultats | competitions, matches, match_events |
| D4 Finances | Comptes, écritures, cotisations, budgets | transactions, member_fees, payments, budgets |
| D5 Documents et communication | Archivage, annonces, messagerie | documents, document_versions, announcements, messages |
| D6 Réseau et juridique | Annuaire, annonces, conformité, demandes d'experts | org_connections, legal_resources, legal_requests |
| D7 Abonnements et données | Plans, facturation, consentements, analyses | subscriptions, data_consents, analytics_snapshots |

## 3. Diagrammes entité-association

### 3.1 Domaine D1 — Identité, organisations et rôles

> _[Figure 2 : voir le .docx original]_

Figure 1 — D1 — Identité, organisations et rôles

### 3.2 Domaine D2 — Membres, saisons, équipes et activités

> _[Figure 3 : voir le .docx original]_

Figure 2 — D2 — Membres, saisons, équipes et activités

### 3.3 Domaine D3 — Compétitions et résultats (V2)

> _[Figure 4 : voir le .docx original]_

Figure 3 — D3 — Compétitions et résultats (V2)

### 3.4 Domaine D4 — Finances et cotisations

> _[Figure 5 : voir le .docx original]_

Figure 4 — D4 — Finances et cotisations

### 3.5 Domaine D5 — Documents et communication

> _[Figure 6 : voir le .docx original]_

Figure 5 — D5 — Documents et communication

### 3.6 Domaine D6 — Réseautage et assistance juridique

> _[Figure 7 : voir le .docx original]_

Figure 6 — D6 — Réseautage et assistance juridique

### 3.7 Domaine D7 — Abonnements, données et gouvernance

> _[Figure 8 : voir le .docx original]_

Figure 7 — D7 — Abonnements, données et gouvernance

## 4. Interactions clés entre tables

Les scénarios suivants décrivent comment les tables collaborent pour réaliser les fonctions principales.

#### 4.1 Création d'une organisation

- users : le compte est créé, puis profiles reçoit l'identité.
- organizations : création avec country_id, currency_code, locale (hérités de countries).
- roles + user_organization_roles : le créateur reçoit le rôle administrateur.
- organization_disciplines : disciplines choisies dans disciplines.
- subscriptions : abonnement initial au plan Découverte (plans).
- audit_logs : trace de création.

#### 4.2 Inscription d'un membre et licence

- members : création de la fiche (avec member_guardians pour un mineur).
- licenses : licence rattachée à seasons et disciplines.
- team_members : affectation à une équipe (teams).
- member_fees : cotisation générée depuis fee_plans.
- data_consents : consentements enregistrés.

#### 4.3 Encaissement d'une cotisation

- payments référence member_fees et met à jour amount_paid et status.
- transactions : écriture de recette dans un financial_accounts, catégorie transaction_categories.
- documents : reçu PDF archivé et lié par transactions.receipt_document_id.
- notifications : le membre reçoit le reçu.

#### 4.4 Demande d'assistance juridique

- compliance_requirements (par pays et type) alimente organization_compliance de l'organisation.
- legal_requests ouvre une demande, assignée à un professionals agréé.
- legal_request_messages conserve les échanges et pièces jointes (documents).
- notifications informe les parties ; audit_logs trace l'accès.

#### 4.5 Valorisation des données

- data_consents filtre les personnes dont les données peuvent être agrégées.
- Une tâche planifiée calcule analytics_snapshots à partir de members, licenses, teams, transactions (agrégats seulement).
- Les valeurs inférieures au seuil min_group_size sont supprimées ou fusionnées.
- Les institutions consultent uniquement analytics_snapshots, jamais les tables nominatives.

## 5. Contraintes d'intégrité principales

| Table | Contrainte |
|---|---|
| user_organization_roles | Unique (user_id, organization_id) ; un seul rôle principal par organisation |
| members | Unique (organization_id, member_number) |
| licenses | Unique (member_id, season_id, discipline_id) ; valid_until ≥ issued_on |
| team_members | Unique (team_id, member_id) pour une période active |
| seasons | Une seule saison courante par organisation (index partiel) |
| transactions | amount > 0 ; la direction (recette/dépense) doit correspondre à la catégorie |
| member_fees | amount_paid ≤ amount_due ; statut calculé à partir des paiements |
| documents | current_version_id doit référencer une version du même document |
| organizations | parent_org_id ≠ id ; absence de cycle (contrôle applicatif et trigger) |
| org_connections | Unique (requester_org_id, target_org_id) ; requester ≠ target |
| analytics_snapshots | min_group_size ≥ 5 pour toute publication externe |
| data_consents | Historique conservé ; révocation par ajout de revoked_at, jamais par suppression |

## 6. Sécurité des données au niveau du schéma

- RLS sur toutes les tables portant organization_id : accès limité aux organisations où l'utilisateur possède un rôle actif.
- Permissions fines lues dans roles.permissions (par exemple finance.read, finance.write, members.write).
- Champs sensibles (santé, pièces d'identité) stockés dans des documents chiffrés avec accès restreint ; jamais dans les tables analytiques.
- Vues dédiées pour les institutions (agrégats) ; aucun accès direct aux tables opérationnelles.
- Suppression logique, anonymisation sur demande de suppression, purge planifiée selon la rétention.

## 7. Dictionnaire des tables

### D1 — Identité et organisations

#### countries

Référentiel des pays et paramètres régionaux.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| code | text | UQ |  | non |
| name | text |  |  | non |
| currency_code | text |  |  | non |
| default_locale | text |  |  | non |
| timezone | text |  |  | non |
| phone_prefix | text |  |  | non |
| is_active | bool |  |  | non |

#### country_packs

Pack pays (contenu juridique, paiements, référentiels).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| country_id | uuid | FK | countries | non |
| version | text |  |  | non |
| legal_pack_ref | text |  |  | non |
| payment_providers | json |  |  | non |
| published_at | ts |  |  | oui |
| status | enum |  |  | non |

#### users

Comptes de connexion (authentification).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| email | text | UQ |  | oui |
| phone | text | UQ |  | oui |
| password_hash | text |  |  | oui |
| status | enum |  |  | non |
| locale | text |  |  | non |
| last_login_at | ts |  |  | oui |
| two_factor_enabled | bool |  |  | non |

#### profiles

Profil personnel de l'utilisateur.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| user_id | uuid | FK, UQ | users | non |
| first_name | text |  |  | non |
| last_name | text |  |  | non |
| avatar_url | text |  |  | oui |
| birth_date | date |  |  | oui |
| country_id | uuid | FK | countries | oui |

#### organizations

Clubs, associations, ligues, fédérations (hiérarchie).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| type | enum |  |  | non |
| name | text |  |  | non |
| short_name | text |  |  | oui |
| country_id | uuid | FK | countries | non |
| parent_org_id | uuid | FK | organizations | oui |
| registration_number | text |  |  | oui |
| founded_on | date |  |  | oui |
| address | json |  |  | oui |
| email | text |  |  | oui |
| phone | text |  |  | oui |
| logo_url | text |  |  | oui |
| visibility | enum |  |  | non |
| status | enum |  |  | non |
| currency_code | text |  |  | non |
| locale | text |  |  | non |

#### roles

Rôles et permissions (système et personnalisés).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | oui |
| code | text |  |  | non |
| name | text |  |  | non |
| permissions | json |  |  | non |
| is_system | bool |  |  | non |

#### user_organization_roles

Appartenance d'un utilisateur à une organisation avec un rôle.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| user_id | uuid | FK | users | non |
| organization_id | uuid | FK | organizations | non |
| role_id | uuid | FK | roles | non |
| status | enum |  |  | non |
| joined_at | ts |  |  | non |

#### invitations

Invitations à rejoindre une organisation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| role_id | uuid | FK | roles | non |
| email | text |  |  | oui |
| phone | text |  |  | oui |
| token | text | UQ |  | non |
| expires_at | ts |  |  | non |
| accepted_at | ts |  |  | oui |
| invited_by | uuid | FK | users | non |

#### disciplines

Référentiel des disciplines sportives.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| code | text | UQ |  | non |
| name | text |  |  | non |
| category | text |  |  | oui |
| is_team_sport | bool |  |  | non |

#### organization_disciplines

Disciplines pratiquées par une organisation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| discipline_id | uuid | FK | disciplines | non |

### D2 — Membres et activités

#### members

Registre des membres et licenciés d'une organisation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| user_id | uuid | FK | users | oui |
| member_number | text |  |  | non |
| first_name | text |  |  | non |
| last_name | text |  |  | non |
| gender | enum |  |  | oui |
| birth_date | date |  |  | oui |
| phone | text |  |  | oui |
| email | text |  |  | oui |
| address | json |  |  | oui |
| member_type | enum |  |  | non |
| status | enum |  |  | non |
| joined_on | date |  |  | non |
| photo_url | text |  |  | oui |
| completeness_score | int |  |  | non |

#### member_guardians

Tuteurs légaux des membres mineurs.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| member_id | uuid | FK | members | non |
| guardian_member_id | uuid | FK | members | oui |
| full_name | text |  |  | non |
| relationship | text |  |  | non |
| phone | text |  |  | non |
| consent_given_at | ts |  |  | oui |

#### governance_positions

Bureau et mandats des dirigeants.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| member_id | uuid | FK | members | non |
| title | text |  |  | non |
| starts_on | date |  |  | non |
| ends_on | date |  |  | oui |

#### seasons

Saisons sportives.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| label | text |  |  | non |
| starts_on | date |  |  | non |
| ends_on | date |  |  | non |
| is_current | bool |  |  | non |
| closed_at | ts |  |  | oui |

#### licenses

Licences des membres par saison.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| member_id | uuid | FK | members | non |
| season_id | uuid | FK | seasons | non |
| discipline_id | uuid | FK | disciplines | non |
| license_number | text |  |  | non |
| category | text |  |  | non |
| issued_on | date |  |  | non |
| valid_until | date |  |  | non |
| status | enum |  |  | non |

#### teams

Équipes par saison, discipline et catégorie.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| season_id | uuid | FK | seasons | non |
| discipline_id | uuid | FK | disciplines | non |
| name | text |  |  | non |
| category | text |  |  | non |
| gender | enum |  |  | oui |
| head_coach_id | uuid | FK | members | oui |

#### team_members

Affectation des membres aux équipes.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| team_id | uuid | FK | teams | non |
| member_id | uuid | FK | members | non |
| role | enum |  |  | non |
| jersey_number | int |  |  | oui |
| joined_on | date |  |  | non |
| left_on | date |  |  | oui |

#### venues

Installations et lieux.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | oui |
| name | text |  |  | non |
| address | json |  |  | oui |
| capacity | int |  |  | oui |
| latitude | num |  |  | oui |
| longitude | num |  |  | oui |

#### events

Entraînements, réunions, événements.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| team_id | uuid | FK | teams | oui |
| venue_id | uuid | FK | venues | oui |
| type | enum |  |  | non |
| title | text |  |  | non |
| starts_at | ts |  |  | non |
| ends_at | ts |  |  | non |
| recurrence_rule | text |  |  | oui |
| status | enum |  |  | non |

#### event_attendances

Présences et réponses aux convocations.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| event_id | uuid | FK | events | non |
| member_id | uuid | FK | members | non |
| response | enum |  |  | non |
| attended | bool |  |  | oui |
| noted_at | ts |  |  | oui |

### D3 — Compétitions

#### competitions

Championnats, coupes, tournois (V2).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organizer_org_id | uuid | FK | organizations | non |
| season_id | uuid | FK | seasons | oui |
| discipline_id | uuid | FK | disciplines | non |
| name | text |  |  | non |
| format | enum |  |  | non |
| category | text |  |  | non |
| starts_on | date |  |  | non |
| ends_on | date |  |  | oui |
| status | enum |  |  | non |

#### competition_entries

Équipes engagées dans une compétition.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| competition_id | uuid | FK | competitions | non |
| team_id | uuid | FK | teams | non |
| status | enum |  |  | non |
| group_label | text |  |  | oui |
| registered_at | ts |  |  | non |

#### matches

Rencontres d'une compétition.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| competition_id | uuid | FK | competitions | non |
| home_entry_id | uuid | FK | competition_entries | non |
| away_entry_id | uuid | FK | competition_entries | non |
| venue_id | uuid | FK | venues | oui |
| round | text |  |  | oui |
| scheduled_at | ts |  |  | oui |
| home_score | int |  |  | oui |
| away_score | int |  |  | oui |
| status | enum |  |  | non |

#### match_events

Événements de match (buts, cartons).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| match_id | uuid | FK | matches | non |
| member_id | uuid | FK | members | oui |
| event_type | enum |  |  | non |
| minute | int |  |  | oui |
| notes | text |  |  | oui |

### D4 — Finances

#### financial_accounts

Comptes : caisse, banque, Mobile Money.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| name | text |  |  | non |
| type | enum |  |  | non |
| currency_code | text |  |  | non |
| opening_balance | num |  |  | non |
| is_active | bool |  |  | non |

#### transaction_categories

Catégories de recettes et dépenses.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | oui |
| parent_id | uuid | FK | transaction_categories | oui |
| name | text |  |  | non |
| direction | enum |  |  | non |

#### transactions

Écritures de recettes et dépenses.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| account_id | uuid | FK | financial_accounts | non |
| category_id | uuid | FK | transaction_categories | non |
| season_id | uuid | FK | seasons | oui |
| direction | enum |  |  | non |
| amount | num |  |  | non |
| occurred_on | date |  |  | non |
| counterparty | text |  |  | oui |
| description | text |  |  | oui |
| receipt_document_id | uuid | FK | documents | oui |
| created_by | uuid | FK | users | non |

#### fee_plans

Plans de cotisation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| season_id | uuid | FK | seasons | non |
| name | text |  |  | non |
| amount | num |  |  | non |
| category | text |  |  | oui |
| due_date | date |  |  | oui |

#### member_fees

Cotisations dues par membre.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| member_id | uuid | FK | members | non |
| fee_plan_id | uuid | FK | fee_plans | non |
| amount_due | num |  |  | non |
| amount_paid | num |  |  | non |
| status | enum |  |  | non |
| due_date | date |  |  | non |

#### payments

Paiements reçus (rattachés à une cotisation).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| member_fee_id | uuid | FK | member_fees | non |
| transaction_id | uuid | FK | transactions | oui |
| amount | num |  |  | non |
| method | enum |  |  | non |
| provider_ref | text |  |  | oui |
| paid_at | ts |  |  | non |
| receipt_number | text |  |  | oui |

#### budgets

Budgets prévisionnels.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| season_id | uuid | FK | seasons | non |
| name | text |  |  | non |
| status | enum |  |  | non |

#### budget_lines

Lignes de budget.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| budget_id | uuid | FK | budgets | non |
| category_id | uuid | FK | transaction_categories | non |
| planned_amount | num |  |  | non |

### D5 — Documents et communication

#### document_folders

Arborescence de dossiers.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| parent_id | uuid | FK | document_folders | oui |
| name | text |  |  | non |
| category | enum |  |  | non |

#### documents

Documents archivés.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| folder_id | uuid | FK | document_folders | oui |
| member_id | uuid | FK | members | oui |
| title | text |  |  | non |
| doc_type | enum |  |  | non |
| confidentiality | enum |  |  | non |
| expires_on | date |  |  | oui |
| current_version_id | uuid |  |  | oui |
| uploaded_by | uuid | FK | users | non |

#### document_versions

Versions d'un document.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| document_id | uuid | FK | documents | non |
| version_no | int |  |  | non |
| storage_path | text |  |  | non |
| mime_type | text |  |  | non |
| size_bytes | int |  |  | non |
| checksum | text |  |  | non |
| created_at | ts |  |  | non |

#### document_tags

Étiquettes.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| label | text |  |  | non |

#### document_tag_links

Association documents–étiquettes.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| document_id | uuid | FK | documents | non |
| tag_id | uuid | FK | document_tags | non |

#### document_shares

Partages de documents.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| document_id | uuid | FK | documents | non |
| shared_with_role_id | uuid | FK | roles | oui |
| share_token | text | UQ |  | oui |
| expires_at | ts |  |  | oui |
| created_by | uuid | FK | users | non |

#### announcements

Annonces internes à un groupe.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| team_id | uuid | FK | teams | oui |
| author_id | uuid | FK | users | non |
| title | text |  |  | non |
| body | text |  |  | non |
| channels | json |  |  | non |
| scheduled_at | ts |  |  | oui |
| sent_at | ts |  |  | oui |

#### notifications

Notifications utilisateur.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| user_id | uuid | FK | users | non |
| organization_id | uuid | FK | organizations | oui |
| type | text |  |  | non |
| payload | json |  |  | non |
| channel | enum |  |  | non |
| read_at | ts |  |  | oui |
| sent_at | ts |  |  | non |

#### conversations

Fils de discussion entre organisations ou membres.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | oui |
| subject | text |  |  | oui |
| type | enum |  |  | non |

#### conversation_participants

Participants d'une conversation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| conversation_id | uuid | FK | conversations | non |
| user_id | uuid | FK | users | non |
| last_read_at | ts |  |  | oui |

#### messages

Messages.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| conversation_id | uuid | FK | conversations | non |
| sender_id | uuid | FK | users | non |
| body | text |  |  | non |
| attachment_document_id | uuid | FK | documents | oui |
| sent_at | ts |  |  | non |

### D6 — Réseau et juridique

#### org_connections

Relations entre organisations.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| requester_org_id | uuid | FK | organizations | non |
| target_org_id | uuid | FK | organizations | non |
| status | enum |  |  | non |
| message | text |  |  | oui |
| responded_at | ts |  |  | oui |

#### network_posts

Annonces du réseau (recherche joueurs, matchs amicaux).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| author_id | uuid | FK | users | non |
| post_type | enum |  |  | non |
| title | text |  |  | non |
| body | text |  |  | non |
| discipline_id | uuid | FK | disciplines | oui |
| expires_at | ts |  |  | oui |
| status | enum |  |  | non |

#### partnership_opportunities

Opportunités de partenariat et de sponsoring (V2).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| publisher_org_id | uuid | FK | organizations | non |
| title | text |  |  | non |
| description | text |  |  | non |
| budget_range | text |  |  | oui |
| deadline | date |  |  | oui |
| status | enum |  |  | non |

#### professionals

Experts et partenaires agréés.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| user_id | uuid | FK | users | non |
| profession | enum |  |  | non |
| country_id | uuid | FK | countries | non |
| specialty | text |  |  | oui |
| bio | text |  |  | oui |
| approved_at | ts |  |  | oui |
| status | enum |  |  | non |

#### legal_resources

Bibliothèque juridique par pays.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| country_id | uuid | FK | countries | non |
| category | enum |  |  | non |
| title | text |  |  | non |
| summary | text |  |  | non |
| body | text |  |  | non |
| source_ref | text |  |  | oui |
| language | text |  |  | non |
| reviewed_at | date |  |  | non |
| status | enum |  |  | non |

#### legal_templates

Modèles de documents juridiques par pays.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| country_id | uuid | FK | countries | non |
| category | enum |  |  | non |
| name | text |  |  | non |
| template_body | text |  |  | non |
| variables | json |  |  | non |
| language | text |  |  | non |
| version | text |  |  | non |

#### compliance_requirements

Obligations réglementaires par pays et type d'organisation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| country_id | uuid | FK | countries | non |
| org_type | enum |  |  | non |
| title | text |  |  | non |
| description | text |  |  | non |
| frequency | text |  |  | oui |
| legal_reference | text |  |  | oui |

#### organization_compliance

Suivi de conformité de l'organisation.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| requirement_id | uuid | FK | compliance_requirements | non |
| status | enum |  |  | non |
| due_on | date |  |  | oui |
| completed_on | date |  |  | oui |
| proof_document_id | uuid | FK | documents | oui |

#### legal_requests

Demandes de conseil à un expert.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| requested_by | uuid | FK | users | non |
| professional_id | uuid | FK | professionals | oui |
| subject | text |  |  | non |
| description | text |  |  | non |
| status | enum |  |  | non |
| priority | enum |  |  | non |
| opened_at | ts |  |  | non |
| closed_at | ts |  |  | oui |

#### legal_request_messages

Échanges liés à une demande.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| legal_request_id | uuid | FK | legal_requests | non |
| sender_id | uuid | FK | users | non |
| body | text |  |  | non |
| attachment_document_id | uuid | FK | documents | oui |
| sent_at | ts |  |  | non |

### D7 — Abonnements et données

#### plans

Formules de service.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| code | text | UQ |  | non |
| name | text |  |  | non |
| price_monthly | num |  |  | non |
| price_yearly | num |  |  | non |
| currency_code | text |  |  | non |
| is_public | bool |  |  | non |

#### plan_features

Limites et fonctionnalités par plan.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| plan_id | uuid | FK | plans | non |
| feature_key | text |  |  | non |
| limit_value | int |  |  | oui |
| is_enabled | bool |  |  | non |

#### subscriptions

Abonnements des organisations.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | non |
| plan_id | uuid | FK | plans | non |
| status | enum |  |  | non |
| billing_cycle | enum |  |  | non |
| starts_at | ts |  |  | non |
| renews_at | ts |  |  | oui |
| canceled_at | ts |  |  | oui |
| trial_ends_at | ts |  |  | oui |

#### platform_invoices

Factures de la plateforme.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| subscription_id | uuid | FK | subscriptions | non |
| number | text | UQ |  | non |
| amount | num |  |  | non |
| currency_code | text |  |  | non |
| issued_on | date |  |  | non |
| due_on | date |  |  | non |
| status | enum |  |  | non |

#### platform_payments

Paiements des abonnements.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| invoice_id | uuid | FK | platform_invoices | non |
| method | enum |  |  | non |
| provider_ref | text |  |  | oui |
| amount | num |  |  | non |
| paid_at | ts |  |  | non |

#### data_consents

Consentements (valorisation des données, communications).

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| user_id | uuid | FK | users | oui |
| member_id | uuid | FK | members | oui |
| organization_id | uuid | FK | organizations | non |
| purpose | enum |  |  | non |
| granted | bool |  |  | non |
| granted_at | ts |  |  | non |
| revoked_at | ts |  |  | oui |
| policy_version | text |  |  | non |

#### analytics_snapshots

Indicateurs agrégés et anonymisés.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | oui |
| country_id | uuid | FK | countries | non |
| discipline_id | uuid | FK | disciplines | oui |
| period | text |  |  | non |
| metric_key | text |  |  | non |
| dimensions | json |  |  | non |
| value | num |  |  | non |
| min_group_size | int |  |  | non |
| computed_at | ts |  |  | non |

#### audit_logs

Journal d'audit.

| Colonne | Type | Clé | Réf. | Null |
|---|---|---|---|---|
| id | uuid | PK |  | non |
| organization_id | uuid | FK | organizations | oui |
| user_id | uuid | FK | users | oui |
| action | text |  |  | non |
| entity | text |  |  | non |
| entity_id | uuid |  |  | oui |
| ip_address | text |  |  | oui |
| metadata | json |  |  | oui |
| occurred_at | ts |  |  | non |
