-- S1 — Organisations, disciplines, rôles personnalisés, invitations, 2FA des administrateurs.
-- Réf. : M01-03, M01-04, M01-05, M01-06, M02-01 à M02-05 ; docs/03_modele_donnees_uml.md (D1).
-- Toute écriture sensible passe par des fonctions security definer qui revérifient les droits :
-- aucune clé service_role n'est nécessaire côté application.

-- ---------------------------------------------------------------------------
-- Catalogue des permissions (doit rester aligné sur packages/shared/src/permissions.ts)
-- ---------------------------------------------------------------------------
create function private.permission_catalog() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    'organization.read','organization.write','roles.read','roles.write',
    'members.read','members.write','teams.read','teams.write',
    'finance.read','finance.write','documents.read','documents.write',
    'network.read','network.write','legal.read','legal.write',
    'stats.read','audit.read'
  ];
$$;

create function private.valid_permissions(perms jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(perms) = 'array'
    and coalesce((select bool_and(jsonb_typeof(p) = 'string' and (p #>> '{}') = any(private.permission_catalog()))
                  from jsonb_array_elements(perms) p), true);
$$;

-- ---------------------------------------------------------------------------
-- Rôles : un rôle qui administre (roles.write ou organization.write) exige la 2FA (aal2).
-- ---------------------------------------------------------------------------
alter table public.roles
  add column requires_mfa boolean generated always as
    (permissions ? 'roles.write' or permissions ? 'organization.write') stored,
  add constraint roles_permissions_valid check (private.valid_permissions(permissions));

-- Un seul rôle par utilisateur et par organisation.
alter table public.user_organization_roles drop constraint user_organization_roles_user_id_organization_id_role_id_key;
alter table public.user_organization_roles add constraint uor_user_org_uq unique (user_id, organization_id);

create or replace function private.has_permission(org uuid, perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_organization_roles uor
    join public.roles ro on ro.id = uor.role_id
    where uor.user_id = (select auth.uid())
      and uor.organization_id = org
      and uor.status = 'active'
      and ro.permissions ? perm
      and (not ro.requires_mfa or coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2')
  );
$$;

-- Vrai si l'appelant détient toutes les permissions demandées (garde anti-escalade).
create function private.holds_all(org uuid, perms jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from jsonb_array_elements_text(perms) p where not private.has_permission(org, p)
  );
$$;
revoke all on function private.holds_all(uuid, jsonb) from public, anon;
grant execute on function private.holds_all(uuid, jsonb) to authenticated;
grant execute on function private.valid_permissions(jsonb) to authenticated;
grant execute on function private.permission_catalog() to authenticated;

-- ---------------------------------------------------------------------------
-- Organisations : paramètres régionaux et identité (M02-02, M02-04)
-- Le format de date découle de la locale (Intl) : pas de colonne dédiée.
-- ---------------------------------------------------------------------------
alter table public.organizations
  add column timezone text,
  add column primary_color text check (primary_color is null or primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column secondary_color text check (secondary_color is null or secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column created_by uuid references auth.users (id) on delete set null;
update public.organizations o set timezone = c.timezone from public.countries c where c.id = o.country_id;
alter table public.organizations alter column timezone set not null;
create index organizations_created_by_idx on public.organizations (created_by);

-- Seules les colonnes d'identité et de paramètres sont modifiables par un administrateur.
revoke update on public.organizations from authenticated;
grant update (name, short_name, registration_number, founded_on, address, email, phone, logo_url,
  primary_color, secondary_color, locale, timezone, currency_code, visibility)
  on public.organizations to authenticated;

-- ---------------------------------------------------------------------------
-- disciplines (référentiel) et organization_disciplines (M02-05)
-- ---------------------------------------------------------------------------
create table public.disciplines (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,49}$'),
  name text not null check (char_length(name) between 2 and 100),
  category text check (category is null or char_length(category) <= 50),
  is_team_sport boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger disciplines_updated_at before update on public.disciplines
  for each row execute function private.set_updated_at();

create table public.organization_disciplines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  discipline_id uuid not null references public.disciplines (id),
  created_at timestamptz not null default now(),
  unique (organization_id, discipline_id)
);
create index org_disciplines_discipline_idx on public.organization_disciplines (discipline_id);

-- ---------------------------------------------------------------------------
-- country_packs — pack pays (juridique, paiements, référentiels), squelette V1
-- ---------------------------------------------------------------------------
create table public.country_packs (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id),
  version text not null check (char_length(version) between 1 and 20),
  legal_pack_ref text not null check (char_length(legal_pack_ref) between 1 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country_id, version)
);
create index country_packs_country_idx on public.country_packs (country_id);
create trigger country_packs_updated_at before update on public.country_packs
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- invitations (M01-05) — seul le hash du jeton est stocké ; usage unique, 7 jours.
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^\+[0-9]{6,15}$'),
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  invited_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index invitations_org_idx on public.invitations (organization_id, created_at desc);
create index invitations_role_idx on public.invitations (role_id);
create index invitations_invited_by_idx on public.invitations (invited_by);
create index invitations_accepted_by_idx on public.invitations (accepted_by);
create unique index invitations_pending_uq on public.invitations (organization_id, lower(email))
  where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------------------
-- RLS des nouvelles tables
-- ---------------------------------------------------------------------------
alter table public.disciplines enable row level security;
alter table public.disciplines force row level security;
alter table public.organization_disciplines enable row level security;
alter table public.organization_disciplines force row level security;
alter table public.country_packs enable row level security;
alter table public.country_packs force row level security;
alter table public.invitations enable row level security;
alter table public.invitations force row level security;

revoke all on public.disciplines, public.organization_disciplines, public.country_packs, public.invitations from anon;
revoke insert, update, delete, truncate on public.disciplines, public.country_packs from authenticated;
revoke update, truncate on public.organization_disciplines from authenticated;
revoke all on public.invitations from authenticated;
-- Le hash du jeton n'est jamais lisible côté client.
grant select (id, organization_id, role_id, email, phone, expires_at, accepted_at, revoked_at, invited_by, created_at)
  on public.invitations to authenticated;

create policy disciplines_select on public.disciplines for select to authenticated using (true);
create policy country_packs_select on public.country_packs for select to authenticated using (is_active);

create policy org_disciplines_select on public.organization_disciplines for select to authenticated
  using (private.is_org_member(organization_id));
create policy org_disciplines_insert on public.organization_disciplines for insert to authenticated
  with check (private.has_permission(organization_id, 'organization.write'));
create policy org_disciplines_delete on public.organization_disciplines for delete to authenticated
  using (private.has_permission(organization_id, 'organization.write'));

create policy invitations_select on public.invitations for select to authenticated
  using (private.has_permission(organization_id, 'members.write'));
-- INSERT/UPDATE/DELETE : uniquement via create_invitation, revoke_invitation, accept_invitation.

-- Rôles personnalisés (M01-04) : jamais un rôle système, jamais plus que ce que l'on détient.
grant insert, update, delete on public.roles to authenticated;
create policy roles_insert_custom on public.roles for insert to authenticated
  with check (organization_id is not null and not is_system
    and private.has_permission(organization_id, 'roles.write')
    and private.holds_all(organization_id, permissions));
create policy roles_update_custom on public.roles for update to authenticated
  using (organization_id is not null and not is_system and private.has_permission(organization_id, 'roles.write'))
  with check (organization_id is not null and not is_system
    and private.has_permission(organization_id, 'roles.write')
    and private.holds_all(organization_id, permissions));
create policy roles_delete_custom on public.roles for delete to authenticated
  using (organization_id is not null and not is_system and private.has_permission(organization_id, 'roles.write'));

-- ---------------------------------------------------------------------------
-- Fonctions métier
-- ---------------------------------------------------------------------------
create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  return uid;
end;
$$;
grant execute on function private.require_user() to authenticated;

-- Création d'une organisation en une transaction : organisation + administrateur + disciplines + audit (M02-01).
create function public.create_organization(
  p_type public.organization_type,
  p_name text,
  p_country_code text,
  p_locale text,
  p_timezone text,
  p_currency_code text,
  p_discipline_codes text[] default '{}',
  p_short_name text default null,
  p_registration_number text default null,
  p_founded_on date default null,
  p_email text default null,
  p_phone text default null,
  p_primary_color text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_country public.countries;
  v_org uuid;
  v_found int;
begin
  select * into v_country from public.countries where code = p_country_code and is_active;
  if not found then raise exception 'unknown country' using errcode = '22023'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'unknown timezone' using errcode = '22023';
  end if;
  -- shortcut: plafond fixe anti-abus, à remplacer par les limites de formule (EntitlementsService, S9).
  if (select count(*) from public.organizations where created_by = uid) >= 10 then
    raise exception 'organization limit reached' using errcode = '54000';
  end if;

  insert into public.organizations (type, name, short_name, country_id, registration_number, founded_on,
    email, phone, primary_color, currency_code, locale, timezone, status, created_by)
  values (p_type, btrim(p_name), nullif(btrim(p_short_name), ''), v_country.id, nullif(btrim(p_registration_number), ''),
    p_founded_on, nullif(lower(btrim(p_email)), ''), nullif(p_phone, ''), p_primary_color,
    p_currency_code, p_locale, p_timezone, 'active', uid)
  returning id into v_org;

  insert into public.user_organization_roles (user_id, organization_id, role_id)
  select uid, v_org, id from public.roles where code = 'org_admin' and organization_id is null;

  insert into public.organization_disciplines (organization_id, discipline_id)
  select v_org, d.id from public.disciplines d where d.code = any(coalesce(p_discipline_codes, '{}'));
  get diagnostics v_found = row_count;
  if v_found <> coalesce(cardinality(p_discipline_codes), 0) then
    raise exception 'unknown discipline' using errcode = '22023';
  end if;

  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (v_org, uid, 'organization.create', 'organization', v_org);
  return v_org;
end;
$$;

-- Invitation (M01-05) : renvoie le jeton en clair une seule fois ; seul son hash est conservé.
create function public.create_invitation(p_organization_id uuid, p_role_id uuid, p_email text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_role public.roles;
  v_email text := lower(btrim(p_email));
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_id uuid;
begin
  if not private.has_permission(p_organization_id, 'members.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_role from public.roles
  where id = p_role_id and (organization_id is null or organization_id = p_organization_id);
  if not found then raise exception 'unknown role' using errcode = '22023'; end if;
  if not private.holds_all(p_organization_id, v_role.permissions) then
    raise exception 'cannot grant more than own permissions' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_organization_roles uor join auth.users u on u.id = uor.user_id
             where uor.organization_id = p_organization_id and uor.status = 'active' and lower(u.email) = v_email) then
    raise exception 'already a member' using errcode = '23505';
  end if;
  if (select count(*) from public.invitations where organization_id = p_organization_id
      and accepted_at is null and revoked_at is null and expires_at > now()) >= 200 then
    raise exception 'too many pending invitations' using errcode = '54000';
  end if;

  -- Une nouvelle invitation remplace l'invitation en attente pour la même adresse.
  update public.invitations set revoked_at = now()
  where organization_id = p_organization_id and lower(email) = v_email and accepted_at is null and revoked_at is null;

  insert into public.invitations (organization_id, role_id, email, token_hash, expires_at, invited_by)
  values (p_organization_id, p_role_id, v_email, sha256(convert_to(v_token, 'UTF8')), now() + interval '7 days', uid)
  returning id into v_id;

  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_organization_id, uid, 'invitation.create', 'invitation', v_id, jsonb_build_object('role', v_role.code));
  return v_token;
end;
$$;

create function public.revoke_invitation(p_invitation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_org uuid;
begin
  select organization_id into v_org from public.invitations
  where id = p_invitation_id and accepted_at is null and revoked_at is null;
  if not found or not private.has_permission(v_org, 'members.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.invitations set revoked_at = now() where id = p_invitation_id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (v_org, uid, 'invitation.revoke', 'invitation', p_invitation_id);
end;
$$;

-- Aperçu d'une invitation pour l'écran d'acceptation (sans exposer l'adresse invitée).
create function public.get_invitation(p_token text)
returns table (organization_name text, role_name text, status text)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_inv public.invitations;
begin
  select * into v_inv from public.invitations where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
  if not found then
    return query select null::text, null::text, 'not_found'::text;
    return;
  end if;
  return query
  select o.name, r.name,
    case
      when v_inv.revoked_at is not null then 'revoked'
      when v_inv.accepted_at is not null then 'used'
      when v_inv.expires_at <= now() then 'expired'
      when lower(v_inv.email) <> (select lower(u.email) from auth.users u where u.id = uid) then 'wrong_account'
      else 'valid'
    end
  from public.organizations o, public.roles r
  where o.id = v_inv.organization_id and r.id = v_inv.role_id;
end;
$$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_inv public.invitations;
  v_user_email text;
  v_existing public.user_organization_roles;
begin
  select * into v_inv from public.invitations
  where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'))
  for update;
  if not found or v_inv.revoked_at is not null or v_inv.accepted_at is not null or v_inv.expires_at <= now() then
    raise exception 'invalid invitation' using errcode = '22023';
  end if;
  select lower(email) into v_user_email from auth.users where id = uid and email_confirmed_at is not null;
  if v_user_email is distinct from lower(v_inv.email) then
    raise exception 'invitation belongs to another account' using errcode = '42501';
  end if;

  select * into v_existing from public.user_organization_roles
  where user_id = uid and organization_id = v_inv.organization_id;
  if found and v_existing.status = 'active' then
    raise exception 'already a member' using errcode = '23505';
  elsif found then
    update public.user_organization_roles set role_id = v_inv.role_id, status = 'active', joined_at = now()
    where id = v_existing.id;
  else
    insert into public.user_organization_roles (user_id, organization_id, role_id)
    values (uid, v_inv.organization_id, v_inv.role_id);
  end if;

  update public.invitations set accepted_at = now(), accepted_by = uid where id = v_inv.id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (v_inv.organization_id, uid, 'invitation.accept', 'invitation', v_inv.id);
  return v_inv.organization_id;
end;
$$;

-- Changement de rôle (M01-04). On ne modifie jamais son propre rôle : il reste donc toujours
-- au moins un administrateur (l'appelant), et personne ne peut s'auto-promouvoir.
create function public.set_member_role(p_organization_id uuid, p_user_id uuid, p_role_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_role public.roles;
  v_current jsonb;
begin
  if not private.has_permission(p_organization_id, 'roles.write') or p_user_id = uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_role from public.roles
  where id = p_role_id and (organization_id is null or organization_id = p_organization_id);
  if not found then raise exception 'unknown role' using errcode = '22023'; end if;
  select ro.permissions into v_current from public.user_organization_roles uor
  join public.roles ro on ro.id = uor.role_id
  where uor.organization_id = p_organization_id and uor.user_id = p_user_id and uor.status = 'active';
  if not found then raise exception 'not a member' using errcode = '22023'; end if;
  if not private.holds_all(p_organization_id, v_role.permissions) or not private.holds_all(p_organization_id, v_current) then
    raise exception 'cannot grant more than own permissions' using errcode = '42501';
  end if;
  update public.user_organization_roles set role_id = p_role_id
  where organization_id = p_organization_id and user_id = p_user_id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_organization_id, uid, 'member.role_change', 'user', p_user_id, jsonb_build_object('role', v_role.code));
end;
$$;

create function public.remove_member(p_organization_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_current jsonb;
begin
  if not private.has_permission(p_organization_id, 'roles.write') or p_user_id = uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select ro.permissions into v_current from public.user_organization_roles uor
  join public.roles ro on ro.id = uor.role_id
  where uor.organization_id = p_organization_id and uor.user_id = p_user_id and uor.status = 'active';
  if not found then raise exception 'not a member' using errcode = '22023'; end if;
  if not private.holds_all(p_organization_id, v_current) then
    raise exception 'cannot remove a more privileged member' using errcode = '42501';
  end if;
  update public.user_organization_roles set status = 'left'
  where organization_id = p_organization_id and user_id = p_user_id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (p_organization_id, uid, 'member.remove', 'user', p_user_id);
end;
$$;

-- Liste des membres d'une organisation (nom, e-mail, rôle) pour l'écran Paramètres.
create function public.list_org_members(p_organization_id uuid)
returns table (user_id uuid, first_name text, last_name text, email text, role_id uuid, role_name text, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission(p_organization_id, 'roles.read') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select uor.user_id, p.first_name, p.last_name, u.email::text, ro.id, ro.name, uor.joined_at
  from public.user_organization_roles uor
  join public.roles ro on ro.id = uor.role_id
  join auth.users u on u.id = uor.user_id
  left join public.profiles p on p.user_id = uor.user_id
  where uor.organization_id = p_organization_id and uor.status = 'active'
  order by uor.joined_at;
end;
$$;

-- Droits d'exécution : utilisateurs connectés uniquement.
do $$
declare f text;
begin
  foreach f in array array[
    'public.create_organization(public.organization_type, text, text, text, text, text, text[], text, text, date, text, text, text)',
    'public.create_invitation(uuid, uuid, text)',
    'public.revoke_invitation(uuid)',
    'public.get_invitation(text)',
    'public.accept_invitation(text)',
    'public.set_member_role(uuid, uuid, uuid)',
    'public.remove_member(uuid, uuid)',
    'public.list_org_members(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
