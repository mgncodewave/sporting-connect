-- =============================================================================
-- Sprint S3 — Saisons, équipes, lieux, calendrier, convocations et présences
-- Exigences : M04-01 à M04-06. Modèle : docs/03_modele_donnees_uml.md (D2).
-- Écart documenté (ADR 005) : les séances récurrentes sont matérialisées (une ligne par séance,
-- reliées par series_id) ; recurrence_rule garde la règle d'origine pour information.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- teams (M04-02)
-- ---------------------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  season_id uuid not null,
  discipline_id uuid not null references public.disciplines (id),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  category text not null check (char_length(btrim(category)) between 1 and 50),
  gender text check (gender in ('female', 'male', 'mixed')),
  head_coach_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, season_id, name),
  foreign key (season_id, organization_id) references public.seasons (id, organization_id) on delete cascade,
  foreign key (head_coach_id, organization_id) references public.members (id, organization_id) on delete set null (head_coach_id)
);
create index teams_season_idx on public.teams (season_id);
create index teams_discipline_idx on public.teams (discipline_id);
create index teams_coach_idx on public.teams (head_coach_id);
create trigger teams_updated_at before update on public.teams
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- team_members (M04-03)
-- ---------------------------------------------------------------------------
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  team_id uuid not null,
  member_id uuid not null,
  role text not null default 'player' check (role in ('player', 'captain', 'coach')),
  jersey_number smallint check (jersey_number between 0 and 999),
  joined_on date not null default current_date,
  left_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (left_on is null or left_on >= joined_on),
  foreign key (team_id, organization_id) references public.teams (id, organization_id) on delete cascade,
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade
);
-- Un membre n'est qu'une fois dans l'effectif actif d'une équipe.
create unique index team_members_active_uq on public.team_members (team_id, member_id) where left_on is null;
create index team_members_org_idx on public.team_members (organization_id);
create index team_members_member_idx on public.team_members (member_id);
create trigger team_members_updated_at before update on public.team_members
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- venues (lieux, version simple ; installations complètes en V2 : M04-07)
-- ---------------------------------------------------------------------------
create table public.venues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  address text check (char_length(address) <= 300),
  capacity integer check (capacity between 1 and 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, name)
);
create trigger venues_updated_at before update on public.venues
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- events (M04-04)
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  team_id uuid,
  venue_id uuid,
  series_id uuid,
  type text not null default 'training' check (type in ('training', 'match', 'meeting', 'other')),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  recurrence_rule text check (char_length(recurrence_rule) <= 200),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  notes text check (char_length(notes) <= 1000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours'),
  unique (id, organization_id),
  foreign key (team_id, organization_id) references public.teams (id, organization_id) on delete set null (team_id),
  foreign key (venue_id, organization_id) references public.venues (id, organization_id) on delete set null (venue_id)
);
create index events_org_starts_idx on public.events (organization_id, starts_at);
create index events_team_idx on public.events (team_id);
create index events_venue_idx on public.events (venue_id);
create index events_series_idx on public.events (series_id);
create trigger events_updated_at before update on public.events
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- event_attendances (M04-05 convocation, M04-06 présence)
-- ---------------------------------------------------------------------------
create table public.event_attendances (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  event_id uuid not null,
  member_id uuid not null,
  response text not null default 'pending' check (response in ('pending', 'yes', 'no', 'maybe')),
  attended boolean,
  noted_at timestamptz,
  noted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, member_id),
  foreign key (event_id, organization_id) references public.events (id, organization_id) on delete cascade,
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade
);
create index event_attendances_org_idx on public.event_attendances (organization_id);
create index event_attendances_member_idx on public.event_attendances (member_id);
create index event_attendances_noted_by_idx on public.event_attendances (noted_by);
create trigger event_attendances_updated_at before update on public.event_attendances
  for each row execute function private.set_updated_at();

-- Un membre relié à un compte peut répondre à sa convocation, jamais pointer sa propre présence.
create function private.is_own_member(member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where id = member and user_id = (select auth.uid()));
$$;

create function private.attendance_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.attended is distinct from old.attended then
    if not private.has_permission(new.organization_id, 'teams.write') then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    new.noted_at := now();
    new.noted_by := (select auth.uid());
  end if;
  return new;
end;
$$;
create trigger event_attendances_guard before update on public.event_attendances
  for each row execute function private.attendance_guard();

revoke all on function private.is_own_member(uuid), private.attendance_guard() from public, anon;
grant execute on function private.is_own_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.teams enable row level security;
alter table public.teams force row level security;
alter table public.team_members enable row level security;
alter table public.team_members force row level security;
alter table public.venues enable row level security;
alter table public.venues force row level security;
alter table public.events enable row level security;
alter table public.events force row level security;
alter table public.event_attendances enable row level security;
alter table public.event_attendances force row level security;

revoke all on public.teams, public.team_members, public.venues, public.events, public.event_attendances
  from anon, authenticated;

-- teams
grant select, insert, delete on public.teams to authenticated;
grant update (discipline_id, name, category, gender, head_coach_id) on public.teams to authenticated;
create policy teams_select on public.teams for select to authenticated
  using (private.has_permission(organization_id, 'teams.read'));
create policy teams_insert on public.teams for insert to authenticated
  with check (private.has_permission(organization_id, 'teams.write'));
create policy teams_update on public.teams for update to authenticated
  using (private.has_permission(organization_id, 'teams.write'))
  with check (private.has_permission(organization_id, 'teams.write'));
create policy teams_delete on public.teams for delete to authenticated
  using (private.has_permission(organization_id, 'teams.write'));

-- team_members
grant select, insert, delete on public.team_members to authenticated;
grant update (role, jersey_number, left_on) on public.team_members to authenticated;
create policy team_members_select on public.team_members for select to authenticated
  using (private.has_permission(organization_id, 'teams.read'));
create policy team_members_insert on public.team_members for insert to authenticated
  with check (private.has_permission(organization_id, 'teams.write'));
create policy team_members_update on public.team_members for update to authenticated
  using (private.has_permission(organization_id, 'teams.write'))
  with check (private.has_permission(organization_id, 'teams.write'));
create policy team_members_delete on public.team_members for delete to authenticated
  using (private.has_permission(organization_id, 'teams.write'));

-- venues : visibles par tous les membres de l'organisation
grant select, insert, delete on public.venues to authenticated;
grant update (name, address, capacity) on public.venues to authenticated;
create policy venues_select on public.venues for select to authenticated
  using (private.is_org_member(organization_id));
create policy venues_insert on public.venues for insert to authenticated
  with check (private.has_permission(organization_id, 'teams.write'));
create policy venues_update on public.venues for update to authenticated
  using (private.has_permission(organization_id, 'teams.write'))
  with check (private.has_permission(organization_id, 'teams.write'));
create policy venues_delete on public.venues for delete to authenticated
  using (private.has_permission(organization_id, 'teams.write'));

-- events : le calendrier est visible par tous les membres de l'organisation
grant select, insert, delete on public.events to authenticated;
grant update (team_id, venue_id, type, title, starts_at, ends_at, status, notes) on public.events to authenticated;
create policy events_select on public.events for select to authenticated
  using (private.is_org_member(organization_id));
create policy events_insert on public.events for insert to authenticated
  with check (private.has_permission(organization_id, 'teams.write') and created_by = (select auth.uid()));
create policy events_update on public.events for update to authenticated
  using (private.has_permission(organization_id, 'teams.write'))
  with check (private.has_permission(organization_id, 'teams.write'));
create policy events_delete on public.events for delete to authenticated
  using (private.has_permission(organization_id, 'teams.write'));

-- event_attendances : le staff gère ; un membre relié à un compte voit et met à jour sa propre réponse
grant select, insert, delete on public.event_attendances to authenticated;
grant update (response, attended) on public.event_attendances to authenticated;
create policy attendances_select on public.event_attendances for select to authenticated
  using (private.has_permission(organization_id, 'teams.read') or private.is_own_member(member_id));
create policy attendances_insert on public.event_attendances for insert to authenticated
  with check (private.has_permission(organization_id, 'teams.write'));
create policy attendances_update on public.event_attendances for update to authenticated
  using (private.has_permission(organization_id, 'teams.write') or private.is_own_member(member_id))
  with check (private.has_permission(organization_id, 'teams.write') or private.is_own_member(member_id));
create policy attendances_delete on public.event_attendances for delete to authenticated
  using (private.has_permission(organization_id, 'teams.write'));

-- ---------------------------------------------------------------------------
-- Fonctions métier (security invoker : la RLS de l'appelant s'applique)
-- ---------------------------------------------------------------------------

-- M04-01 : une seule saison courante (index partiel) : bascule atomique.
create function public.set_current_season(p_season_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.seasons where id = p_season_id and closed_at is null;
  if not found or not private.has_permission(v_org, 'members.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.seasons set is_current = false where organization_id = v_org and is_current;
  update public.seasons set is_current = true where id = p_season_id;
end;
$$;

-- M04-05 : convoque l'effectif actif de l'équipe de la séance (idempotent). Retourne le nombre de convoqués.
create function public.convene_team(p_event_id uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_org uuid;
  v_team uuid;
  v_count integer;
begin
  select organization_id, team_id into v_org, v_team from public.events where id = p_event_id;
  if not found or not private.has_permission(v_org, 'teams.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.event_attendances (organization_id, event_id, member_id)
  select v_org, p_event_id, tm.member_id
  from public.team_members tm
  where tm.team_id = v_team and tm.left_on is null
  on conflict (event_id, member_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.set_current_season(uuid)', 'public.convene_team(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
