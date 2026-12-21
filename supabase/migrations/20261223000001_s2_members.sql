-- =============================================================================
-- Sprint S2 — Membres, tuteurs, saisons, licences, bureau, imports
-- Exigences : M03-01 à M03-05, M03-07, M02-06. Modèle : docs/03_modele_donnees_uml.md.
-- Règles : RLS partout (refus par défaut), données personnelles lisibles avec members.read seulement,
-- création de membres uniquement par fonctions (contrôle du tuteur des mineurs), journal d'audit.
-- =============================================================================

-- Majorité civile : paramètre pays (exportabilité), jamais une constante du code.
alter table public.countries
  add column age_of_majority smallint not null default 18 check (age_of_majority between 15 and 21);

-- Compteur des numéros de membre, par organisation (modifié uniquement par les fonctions).
alter table public.organizations add column member_seq integer not null default 0 check (member_seq >= 0);

-- ---------------------------------------------------------------------------
-- members (M03-01, M03-02)
-- ---------------------------------------------------------------------------
create table public.members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  member_number text not null check (member_number ~ '^M[0-9]{5,}$'),
  first_name text not null check (char_length(btrim(first_name)) between 1 and 100),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 100),
  gender text check (gender in ('female', 'male', 'other')),
  birth_date date check (birth_date between date '1900-01-01' and current_date),
  phone text check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  email text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address text check (char_length(address) <= 300),
  member_type text not null default 'player'
    check (member_type in ('player', 'coach', 'official', 'volunteer', 'supporter')),
  status text not null default 'active' check (status in ('active', 'suspended', 'former', 'pending')),
  joined_on date not null default current_date,
  photo_url text check (char_length(photo_url) <= 500),
  -- Part des champs facultatifs renseignés (qualité des données, M08).
  completeness_score smallint generated always as (
    ((birth_date is not null)::int + (gender is not null)::int + (phone is not null)::int
      + (email is not null)::int + (address is not null)::int + (photo_url is not null)::int) * 100 / 6
  ) stored,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, member_number)
);
-- Doublons (M03-05) : même e-mail, ou même identité et date de naissance, dans une organisation.
create unique index members_org_email_uq on public.members (organization_id, lower(email)) where email is not null;
create unique index members_org_identity_uq
  on public.members (organization_id, lower(btrim(first_name)), lower(btrim(last_name)), birth_date)
  where birth_date is not null;
create index members_org_name_idx on public.members (organization_id, last_name, first_name);
create index members_user_idx on public.members (user_id);
create trigger members_updated_at before update on public.members
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- member_guardians (M03-04) : tuteurs légaux et consentement parental
-- ---------------------------------------------------------------------------
create table public.member_guardians (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_id uuid not null,
  guardian_member_id uuid,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 200),
  relationship text not null check (char_length(btrim(relationship)) between 2 and 50),
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  email text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  consent_given_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Clés composites : un tuteur ne peut pas pointer vers le membre d'une autre organisation.
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade,
  foreign key (guardian_member_id, organization_id) references public.members (id, organization_id) on delete set null (guardian_member_id)
);
create index member_guardians_member_idx on public.member_guardians (member_id);
create index member_guardians_org_idx on public.member_guardians (organization_id);
create index member_guardians_guardian_idx on public.member_guardians (guardian_member_id);
create trigger member_guardians_updated_at before update on public.member_guardians
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- seasons (avancé du S3 : une licence est rattachée à une saison)
-- ---------------------------------------------------------------------------
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 2 and 50),
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on > starts_on),
  unique (id, organization_id),
  unique (organization_id, label)
);
create unique index seasons_one_current_uq on public.seasons (organization_id) where is_current;
create trigger seasons_updated_at before update on public.seasons
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- licenses (M03-03) : l'expiration se déduit de valid_until (alerte à 30 jours côté écran)
-- ---------------------------------------------------------------------------
create table public.licenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_id uuid not null,
  season_id uuid not null,
  discipline_id uuid not null references public.disciplines (id),
  license_number text not null check (char_length(btrim(license_number)) between 1 and 50),
  category text not null check (char_length(btrim(category)) between 1 and 50),
  issued_on date not null default current_date,
  valid_until date not null,
  status text not null default 'active' check (status in ('active', 'suspended', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until >= issued_on),
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade,
  foreign key (season_id, organization_id) references public.seasons (id, organization_id),
  unique (organization_id, license_number)
);
create index licenses_member_idx on public.licenses (member_id);
create index licenses_season_idx on public.licenses (season_id);
create index licenses_discipline_idx on public.licenses (discipline_id);
create index licenses_org_valid_idx on public.licenses (organization_id, valid_until);
create trigger licenses_updated_at before update on public.licenses
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- governance_positions (M02-06) : bureau et mandats
-- ---------------------------------------------------------------------------
create table public.governance_positions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_id uuid not null,
  title text not null check (char_length(btrim(title)) between 2 and 80),
  starts_on date not null,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade
);
create index governance_positions_org_idx on public.governance_positions (organization_id);
create index governance_positions_member_idx on public.governance_positions (member_id);
create trigger governance_positions_updated_at before update on public.governance_positions
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- import_jobs (M03-05) : historique et rapport d'erreurs (sans données personnelles)
-- ---------------------------------------------------------------------------
create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  file_name text not null check (char_length(file_name) between 1 and 200),
  total_rows integer not null check (total_rows between 0 and 2000),
  inserted_rows integer not null check (inserted_rows >= 0),
  error_rows integer not null check (error_rows >= 0),
  -- [{ "row": 12, "field": "email", "code": "duplicate" }] : numéros de ligne et codes uniquement.
  errors jsonb not null default '[]'::jsonb check (jsonb_typeof(errors) = 'array'),
  created_at timestamptz not null default now()
);
create index import_jobs_org_created_idx on public.import_jobs (organization_id, created_at desc);
create index import_jobs_created_by_idx on public.import_jobs (created_by);

-- ---------------------------------------------------------------------------
-- Règle des mineurs (M03-04) : un mineur garde toujours au moins un tuteur.
-- ---------------------------------------------------------------------------
create function private.is_minor(org uuid, birth date) returns boolean
language sql stable security definer set search_path = '' as $$
  select birth is not null and birth > (current_date - make_interval(years => c.age_of_majority))::date
  from public.organizations o join public.countries c on c.id = o.country_id
  where o.id = org;
$$;

create function private.has_guardian(member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.member_guardians where member_id = member);
$$;

-- Passage en mineur (date de naissance modifiée) sans tuteur : refusé.
create function private.members_guardian_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.birth_date is distinct from old.birth_date
     and private.is_minor(new.organization_id, new.birth_date)
     and not private.has_guardian(new.id) then
    raise exception 'guardian required for a minor' using errcode = '23514', constraint = 'members_minor_guardian';
  end if;
  return new;
end;
$$;
create trigger members_guardian_check before update of birth_date on public.members
  for each row execute function private.members_guardian_check();

-- Suppression du dernier tuteur d'un mineur : refusée (sauf si le membre lui-même est supprimé).
create function private.guardians_last_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_birth date;
begin
  select birth_date into v_birth from public.members where id = old.member_id;
  if found and private.is_minor(old.organization_id, v_birth)
     and not exists (select 1 from public.member_guardians where member_id = old.member_id and id <> old.id) then
    raise exception 'guardian required for a minor' using errcode = '23514', constraint = 'members_minor_guardian';
  end if;
  return old;
end;
$$;
create trigger member_guardians_last_check before delete on public.member_guardians
  for each row execute function private.guardians_last_check();

-- Suppression d'un membre : tracée dans le journal d'audit (sans données personnelles).
create function private.members_audit_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (old.organization_id, (select auth.uid()), 'member.delete', 'member', old.id);
  return old;
end;
$$;
create trigger members_audit_delete after delete on public.members
  for each row execute function private.members_audit_delete();

revoke all on function private.is_minor(uuid, date), private.has_guardian(uuid),
  private.members_guardian_check(), private.guardians_last_check(), private.members_audit_delete() from public, anon;
grant execute on function private.is_minor(uuid, date), private.has_guardian(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.members enable row level security;
alter table public.members force row level security;
alter table public.member_guardians enable row level security;
alter table public.member_guardians force row level security;
alter table public.seasons enable row level security;
alter table public.seasons force row level security;
alter table public.licenses enable row level security;
alter table public.licenses force row level security;
alter table public.governance_positions enable row level security;
alter table public.governance_positions force row level security;
alter table public.import_jobs enable row level security;
alter table public.import_jobs force row level security;

revoke all on public.members, public.member_guardians, public.seasons, public.licenses,
  public.governance_positions, public.import_jobs from anon, authenticated;

-- members : lecture members.read ; création par fonctions uniquement ; mise à jour colonne par colonne.
grant select, delete on public.members to authenticated;
grant update (first_name, last_name, gender, birth_date, phone, email, address, member_type, status,
  joined_on, photo_url) on public.members to authenticated;
create policy members_select on public.members for select to authenticated
  using (private.has_permission(organization_id, 'members.read'));
create policy members_update on public.members for update to authenticated
  using (private.has_permission(organization_id, 'members.write'))
  with check (private.has_permission(organization_id, 'members.write'));
create policy members_delete on public.members for delete to authenticated
  using (private.has_permission(organization_id, 'members.write'));

-- member_guardians
grant select, insert, delete on public.member_guardians to authenticated;
grant update (guardian_member_id, full_name, relationship, phone, email, consent_given_at)
  on public.member_guardians to authenticated;
create policy member_guardians_select on public.member_guardians for select to authenticated
  using (private.has_permission(organization_id, 'members.read'));
create policy member_guardians_insert on public.member_guardians for insert to authenticated
  with check (private.has_permission(organization_id, 'members.write'));
create policy member_guardians_update on public.member_guardians for update to authenticated
  using (private.has_permission(organization_id, 'members.write'))
  with check (private.has_permission(organization_id, 'members.write'));
create policy member_guardians_delete on public.member_guardians for delete to authenticated
  using (private.has_permission(organization_id, 'members.write'));

-- seasons : visibles par tous les membres de l'organisation, gérées avec members.write
grant select, insert, delete on public.seasons to authenticated;
grant update (label, starts_on, ends_on, is_current, closed_at) on public.seasons to authenticated;
create policy seasons_select on public.seasons for select to authenticated
  using (private.is_org_member(organization_id));
create policy seasons_insert on public.seasons for insert to authenticated
  with check (private.has_permission(organization_id, 'members.write'));
create policy seasons_update on public.seasons for update to authenticated
  using (private.has_permission(organization_id, 'members.write'))
  with check (private.has_permission(organization_id, 'members.write'));
create policy seasons_delete on public.seasons for delete to authenticated
  using (private.has_permission(organization_id, 'members.write'));

-- licenses
grant select, insert, delete on public.licenses to authenticated;
grant update (discipline_id, license_number, category, issued_on, valid_until, status)
  on public.licenses to authenticated;
create policy licenses_select on public.licenses for select to authenticated
  using (private.has_permission(organization_id, 'members.read'));
create policy licenses_insert on public.licenses for insert to authenticated
  with check (private.has_permission(organization_id, 'members.write'));
create policy licenses_update on public.licenses for update to authenticated
  using (private.has_permission(organization_id, 'members.write'))
  with check (private.has_permission(organization_id, 'members.write'));
create policy licenses_delete on public.licenses for delete to authenticated
  using (private.has_permission(organization_id, 'members.write'));

-- governance_positions : le bureau est visible par les membres, géré avec organization.write
grant select, insert, delete on public.governance_positions to authenticated;
grant update (title, starts_on, ends_on) on public.governance_positions to authenticated;
create policy governance_select on public.governance_positions for select to authenticated
  using (private.is_org_member(organization_id));
create policy governance_insert on public.governance_positions for insert to authenticated
  with check (private.has_permission(organization_id, 'organization.write'));
create policy governance_update on public.governance_positions for update to authenticated
  using (private.has_permission(organization_id, 'organization.write'))
  with check (private.has_permission(organization_id, 'organization.write'));
create policy governance_delete on public.governance_positions for delete to authenticated
  using (private.has_permission(organization_id, 'organization.write'));

-- import_jobs : lecture seule ; écrit uniquement par import_members
grant select on public.import_jobs to authenticated;
create policy import_jobs_select on public.import_jobs for select to authenticated
  using (private.has_permission(organization_id, 'members.read'));

-- ---------------------------------------------------------------------------
-- Fonctions métier
-- ---------------------------------------------------------------------------

-- Insère un membre (et ses tuteurs) après contrôle ; appelée par create_member et import_members.
-- p_member : { first_name, last_name, gender?, birth_date?, phone?, email?, address?, member_type?, status?,
--              joined_on?, guardians?: [{ full_name, relationship, phone, email?, consent? }] }
create function private.insert_member(p_org uuid, p_member jsonb, p_uid uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_seq integer;
  v_id uuid;
  v_birth date := nullif(p_member ->> 'birth_date', '')::date;
  v_guardians jsonb := coalesce(p_member -> 'guardians', '[]'::jsonb);
  g jsonb;
begin
  if jsonb_typeof(v_guardians) <> 'array' or jsonb_array_length(v_guardians) > 3 then
    raise exception 'invalid guardians' using errcode = '22023';
  end if;
  if private.is_minor(p_org, v_birth) and jsonb_array_length(v_guardians) = 0 then
    raise exception 'guardian required for a minor' using errcode = '23514', constraint = 'members_minor_guardian';
  end if;

  update public.organizations set member_seq = member_seq + 1 where id = p_org returning member_seq into v_seq;

  insert into public.members (organization_id, member_number, first_name, last_name, gender, birth_date, phone,
    email, address, member_type, status, joined_on, created_by)
  values (
    p_org, 'M' || lpad(v_seq::text, 5, '0'),
    btrim(p_member ->> 'first_name'), btrim(p_member ->> 'last_name'),
    nullif(p_member ->> 'gender', ''), v_birth,
    nullif(p_member ->> 'phone', ''), nullif(lower(btrim(p_member ->> 'email')), ''),
    nullif(btrim(p_member ->> 'address'), ''),
    coalesce(nullif(p_member ->> 'member_type', ''), 'player'),
    coalesce(nullif(p_member ->> 'status', ''), 'active'),
    coalesce(nullif(p_member ->> 'joined_on', '')::date, current_date),
    p_uid
  )
  returning id into v_id;

  for g in select * from jsonb_array_elements(v_guardians) loop
    insert into public.member_guardians (organization_id, member_id, full_name, relationship, phone, email,
      consent_given_at)
    values (p_org, v_id, btrim(g ->> 'full_name'), btrim(g ->> 'relationship'), g ->> 'phone',
      nullif(lower(btrim(g ->> 'email')), ''),
      case when (g ->> 'consent')::boolean then now() end);
  end loop;
  return v_id;
end;
$$;
revoke all on function private.insert_member(uuid, jsonb, uuid) from public, anon, authenticated;

-- Création unitaire (fiche membre).
create function public.create_member(p_organization_id uuid, p_member jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_id uuid;
begin
  if not private.has_permission(p_organization_id, 'members.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_id := private.insert_member(p_organization_id, p_member, uid);
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (p_organization_id, uid, 'member.create', 'member', v_id);
  return v_id;
end;
$$;

-- Import en masse (M03-05) : chaque ligne est insérée dans un sous-bloc ; une ligne en erreur
-- n'empêche pas les autres. Retour : { job_id, inserted, errors: [{ row, field, code }] }.
create function public.import_members(p_organization_id uuid, p_file_name text, p_rows jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_row jsonb;
  v_line integer;
  v_inserted integer := 0;
  v_errors jsonb := '[]'::jsonb;
  v_constraint text;
  v_job uuid;
begin
  if not private.has_permission(p_organization_id, 'members.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then
    raise exception 'too many rows' using errcode = '54000';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows) loop
    -- Numéro de ligne du fichier d'origine (en-tête = ligne 1), fourni par l'application.
    v_line := coalesce((v_row ->> 'line')::integer, 0);
    begin
      perform private.insert_member(p_organization_id, v_row, uid);
      v_inserted := v_inserted + 1;
    exception
      when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        v_errors := v_errors || jsonb_build_object('row', v_line, 'code', 'duplicate',
          'field', case when v_constraint = 'members_org_email_uq' then 'email' else 'identity' end);
      when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format
        or datetime_field_overflow or invalid_parameter_value then
        get stacked diagnostics v_constraint = constraint_name;
        v_errors := v_errors || jsonb_build_object('row', v_line,
          'code', case when v_constraint = 'members_minor_guardian' then 'guardian_required' else 'invalid' end,
          'field', case
            when v_constraint = 'members_minor_guardian' then 'guardian'
            when v_constraint like 'members_%_check' then replace(replace(v_constraint, 'members_', ''), '_check', '')
            when v_constraint like 'member_guardians_%' then 'guardian'
            else null end);
    end;
  end loop;

  insert into public.import_jobs (organization_id, created_by, file_name, total_rows, inserted_rows, error_rows, errors)
  values (p_organization_id, uid, left(coalesce(nullif(btrim(p_file_name), ''), 'import'), 200),
    jsonb_array_length(p_rows), v_inserted, jsonb_array_length(v_errors), v_errors)
  returning id into v_job;

  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_organization_id, uid, 'member.import', 'import_job', v_job,
    jsonb_build_object('inserted', v_inserted, 'errors', jsonb_array_length(v_errors)));

  return jsonb_build_object('job_id', v_job, 'inserted', v_inserted, 'errors', v_errors);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.create_member(uuid, jsonb)',
    'public.import_members(uuid, text, jsonb)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
