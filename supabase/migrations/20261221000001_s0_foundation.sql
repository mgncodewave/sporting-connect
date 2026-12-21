-- S0 — Fondations : référentiel pays, profils, organisations, rôles, appartenances, audit.
-- Réf. : docs/03_modele_donnees_uml.md (D1), docs/09_fiche_securite.md (§6, §7, §14), M01-04, M01-06, M01-07, M14.
-- La table « users » du modèle correspond à auth.users (Supabase Auth) : aucun hash de mot de passe en public.
-- Règle : RLS activée et forcée sur chaque table, refus par défaut, accès accordé explicitement.

-- ---------------------------------------------------------------------------
-- Schéma privé pour les fonctions d'autorisation (non exposé par l'API REST)
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.organization_type as enum ('club', 'association', 'league', 'federation');
create type public.organization_visibility as enum ('private', 'network', 'public');
create type public.organization_status as enum ('pending', 'active', 'suspended', 'archived');
create type public.membership_status as enum ('invited', 'active', 'suspended', 'left');

-- ---------------------------------------------------------------------------
-- Utilitaire : updated_at
-- ---------------------------------------------------------------------------
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- countries — référentiel pays (aucune valeur pays dans le code, cf. M14)
-- ---------------------------------------------------------------------------
create table public.countries (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{2}$'),
  name text not null check (char_length(name) between 2 and 100),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  default_locale text not null check (default_locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  timezone text not null,
  phone_prefix text not null check (phone_prefix ~ '^\+[0-9]{1,4}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- profiles — profil personnel (1-1 avec auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 100),
  last_name text not null default '' check (char_length(last_name) <= 100),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  birth_date date,
  country_id uuid references public.countries (id),
  locale text not null default 'fr' check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_country_id_idx on public.profiles (country_id);

-- ---------------------------------------------------------------------------
-- organizations — clubs, associations, ligues, fédérations (hiérarchie)
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  type public.organization_type not null,
  name text not null check (char_length(name) between 2 and 150),
  short_name text check (short_name is null or char_length(short_name) <= 30),
  country_id uuid not null references public.countries (id),
  parent_org_id uuid references public.organizations (id),
  registration_number text check (registration_number is null or char_length(registration_number) <= 50),
  founded_on date,
  address jsonb,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^\+[0-9]{6,15}$'),
  logo_url text,
  visibility public.organization_visibility not null default 'private',
  status public.organization_status not null default 'pending',
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint organizations_not_own_parent check (parent_org_id is null or parent_org_id <> id)
);
create index organizations_country_id_idx on public.organizations (country_id);
create index organizations_parent_org_id_idx on public.organizations (parent_org_id);

-- ---------------------------------------------------------------------------
-- roles — rôles système (organization_id null) ou personnalisés
-- permissions : tableau JSON de chaînes, ex. ["members.read", "finance.write"]
-- ---------------------------------------------------------------------------
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete cascade,
  code text not null check (code ~ '^[a-z][a-z0-9_]{1,49}$'),
  name text not null check (char_length(name) between 2 and 100),
  permissions jsonb not null default '[]'::jsonb check (jsonb_typeof(permissions) = 'array'),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint roles_system_is_global check (not is_system or organization_id is null)
);
create unique index roles_org_code_uq on public.roles (coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), code);
create index roles_organization_id_idx on public.roles (organization_id);

-- ---------------------------------------------------------------------------
-- user_organization_roles — appartenance d'un utilisateur à une organisation
-- ---------------------------------------------------------------------------
create table public.user_organization_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  role_id uuid not null references public.roles (id),
  status public.membership_status not null default 'active',
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, organization_id, role_id)
);
create index uor_user_org_idx on public.user_organization_roles (user_id, organization_id) where status = 'active';
create index uor_organization_id_idx on public.user_organization_roles (organization_id);
create index uor_role_id_idx on public.user_organization_roles (role_id);

-- ---------------------------------------------------------------------------
-- audit_logs — journal des actions sensibles (append-only, M01-07)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations (id) on delete set null,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z]+(\.[a-z_]+)+$'),
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_created_idx on public.audit_logs (organization_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_user_id);

-- updated_at triggers
create trigger countries_updated_at before update on public.countries for each row execute function private.set_updated_at();
create trigger profiles_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger organizations_updated_at before update on public.organizations for each row execute function private.set_updated_at();
create trigger roles_updated_at before update on public.roles for each row execute function private.set_updated_at();
create trigger uor_updated_at before update on public.user_organization_roles for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Fonctions d'autorisation (security definer, search_path vide, schéma privé)
-- ---------------------------------------------------------------------------
create function private.is_org_member(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_organization_roles r
    where r.organization_id = org
      and r.user_id = (select auth.uid())
      and r.status = 'active'
  );
$$;

create function private.has_permission(org uuid, perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_organization_roles uor
    join public.roles ro on ro.id = uor.role_id
    where uor.user_id = (select auth.uid())
      and uor.organization_id = org
      and uor.status = 'active'
      and ro.permissions ? perm
  );
$$;

revoke all on function private.is_org_member(uuid) from public, anon;
revoke all on function private.has_permission(uuid, text) from public, anon;
grant execute on function private.is_org_member(uuid) to authenticated;
grant execute on function private.has_permission(uuid, text) to authenticated;

-- Journalisation contrôlée : seul moyen d'écrire dans audit_logs côté client.
create function public.log_audit_event(p_action text, p_organization_id uuid default null,
  p_entity_type text default null, p_entity_id uuid default null, p_metadata jsonb default '{}'::jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_organization_id is not null and not private.is_org_member(p_organization_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(p_metadata::text) > 2000 then
    raise exception 'metadata too large' using errcode = '22023';
  end if;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_organization_id, (select auth.uid()), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
end;
$$;
revoke all on function public.log_audit_event(text, uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.log_audit_event(text, uuid, text, uuid, jsonb) to authenticated;

-- Création automatique du profil à l'inscription. Les métadonnées utilisateur ne servent
-- qu'à pré-remplir le nom affiché, jamais à une décision d'autorisation.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, first_name, last_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 100),
    left(coalesce(new.raw_user_meta_data ->> 'last_name', ''), 100)
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS : activée et forcée partout
-- ---------------------------------------------------------------------------
alter table public.countries enable row level security;
alter table public.countries force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.organizations enable row level security;
alter table public.organizations force row level security;
alter table public.roles enable row level security;
alter table public.roles force row level security;
alter table public.user_organization_roles enable row level security;
alter table public.user_organization_roles force row level security;
alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;

-- Privilèges de base : anon ne lit que le référentiel pays.
revoke all on public.profiles, public.organizations, public.roles,
  public.user_organization_roles, public.audit_logs from anon;
revoke insert, update, delete, truncate on public.countries from anon, authenticated;
revoke delete, truncate on public.profiles, public.organizations, public.roles,
  public.user_organization_roles from authenticated;
revoke insert, update, delete, truncate on public.audit_logs from authenticated;

-- countries : lecture publique des pays actifs ; écriture réservée au back-office (service serveur).
create policy countries_select on public.countries for select to anon, authenticated
  using (is_active);

-- profiles : chacun lit et modifie uniquement son propre profil (S1 : profils des co-membres).
create policy profiles_select_own on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
-- INSERT : uniquement via le trigger handle_new_user. DELETE : via suppression du compte (cascade).

-- organizations : visibles par leurs membres actifs ; modification avec permission.
create policy organizations_select_member on public.organizations for select to authenticated
  using (deleted_at is null and private.is_org_member(id));
create policy organizations_update_admin on public.organizations for update to authenticated
  using (private.has_permission(id, 'organization.write'))
  with check (private.has_permission(id, 'organization.write'));
-- INSERT : création d'organisation via l'API/fonction dédiée (S1). DELETE : suppression logique uniquement.

-- roles : rôles système lisibles par tout utilisateur connecté ; rôles d'une organisation par ses membres.
create policy roles_select on public.roles for select to authenticated
  using (organization_id is null or private.is_org_member(organization_id));
-- INSERT/UPDATE : rôles personnalisés en S1 (permission roles.write, jamais sur un rôle système).

-- user_organization_roles : ses propres appartenances, ou celles de l'organisation avec roles.read.
create policy uor_select on public.user_organization_roles for select to authenticated
  using (user_id = (select auth.uid()) or private.has_permission(organization_id, 'roles.read'));
-- INSERT/UPDATE : via invitations (S1), avec garde « pas d'auto-promotion » et « dernier admin ».

-- audit_logs : lecture avec permission audit.read ; écriture via log_audit_event uniquement ; jamais modifié.
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (organization_id is not null and private.has_permission(organization_id, 'audit.read'));
