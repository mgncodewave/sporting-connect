-- =============================================================================
-- Sprint S6 — Réseau : profil public, annuaire, mises en relation, messagerie, annonces
-- Exigences : M08-01 à M08-04. Modèle : docs/03_modele_donnees_uml.md (D6). Écarts : ADR 008
-- (profil dans organization_profiles ; messages rattachés à la mise en relation ; signalements).
-- Principe : la table organizations reste visible de ses seuls membres ; l'annuaire, le profil et
-- le fil passent par des fonctions qui ne renvoient que des champs publics.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- organization_profiles (M08-02) : ce que l'organisation choisit de montrer
-- ---------------------------------------------------------------------------
create table public.organization_profiles (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  description text check (description is null or char_length(description) <= 1000),
  city text check (city is null or char_length(btrim(city)) between 2 and 80),
  show_email boolean not null default false,
  show_phone boolean not null default false,
  updated_at timestamptz not null default now()
);
create index organization_profiles_city_idx on public.organization_profiles (lower(city));
create trigger organization_profiles_updated_at before update on public.organization_profiles
  for each row execute function private.set_updated_at();

-- Visible du réseau : « network » pour tout membre d'une organisation, « public » aussi pour les visiteurs.
create function private.is_listed(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o
    where o.id = p_org and o.deleted_at is null and o.status in ('pending', 'active')
      and (o.visibility = 'public'
        or (o.visibility = 'network' and exists (
          select 1 from public.user_organization_roles r
          where r.user_id = (select auth.uid()) and r.status = 'active'))));
$$;

-- ---------------------------------------------------------------------------
-- org_connections (M08-03)
-- ---------------------------------------------------------------------------
create table public.org_connections (
  id uuid primary key default gen_random_uuid(),
  requester_org_id uuid not null references public.organizations (id) on delete cascade,
  target_org_id uuid not null references public.organizations (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  message text check (message is null or char_length(message) <= 500),
  created_by uuid not null references auth.users (id),
  responded_by uuid references auth.users (id),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  check (requester_org_id <> target_org_id)
);
-- Une seule relation par paire, quel que soit le sens.
create unique index org_connections_pair_idx on public.org_connections
  (least(requester_org_id, target_org_id), greatest(requester_org_id, target_org_id));
create index org_connections_requester_idx on public.org_connections (requester_org_id);
create index org_connections_target_idx on public.org_connections (target_org_id);
create index org_connections_created_by_idx on public.org_connections (created_by);
create index org_connections_responded_by_idx on public.org_connections (responded_by);

-- ---------------------------------------------------------------------------
-- org_messages (M08-03) : ajout seul, uniquement entre organisations connectées
-- ---------------------------------------------------------------------------
create table public.org_messages (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.org_connections (id) on delete cascade,
  sender_org_id uuid not null references public.organizations (id) on delete cascade,
  sender_user_id uuid not null references auth.users (id),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index org_messages_connection_idx on public.org_messages (connection_id, created_at);
create index org_messages_sender_org_idx on public.org_messages (sender_org_id);
create index org_messages_sender_user_idx on public.org_messages (sender_user_id);

-- Accès à une conversation : droit network.write dans l'une des deux organisations, relation acceptée.
create function private.can_use_connection(p_connection uuid, p_org uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.org_connections c
    where c.id = p_connection and c.status = 'accepted'
      and ((c.requester_org_id = coalesce(p_org, c.requester_org_id) and private.has_permission(c.requester_org_id, 'network.write'))
        or (c.target_org_id = coalesce(p_org, c.target_org_id) and private.has_permission(c.target_org_id, 'network.write'))));
$$;

-- ---------------------------------------------------------------------------
-- network_posts (M08-04) + signalements
-- ---------------------------------------------------------------------------
create table public.network_posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  author_id uuid not null references auth.users (id),
  post_type text not null check (post_type in ('players', 'friendly', 'volunteers', 'equipment', 'other')),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  body text not null check (char_length(btrim(body)) between 3 and 2000),
  discipline_id uuid references public.disciplines (id),
  expires_on date not null,
  -- hidden : masquée après signalement, en attente de modération (back-office S9).
  status text not null default 'active' check (status in ('active', 'hidden', 'closed')),
  created_at timestamptz not null default now(),
  check (expires_on <= (created_at at time zone 'UTC')::date + 90)
);
create index network_posts_feed_idx on public.network_posts (status, expires_on, created_at desc);
create index network_posts_org_idx on public.network_posts (organization_id);
create index network_posts_author_idx on public.network_posts (author_id);
create index network_posts_discipline_idx on public.network_posts (discipline_id);

create table public.network_post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.network_posts (id) on delete cascade,
  reporter_user_id uuid not null references auth.users (id),
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  unique (post_id, reporter_user_id)
);
create index network_post_reports_reporter_idx on public.network_post_reports (reporter_user_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.organization_profiles enable row level security;
alter table public.organization_profiles force row level security;
alter table public.org_connections enable row level security;
alter table public.org_connections force row level security;
alter table public.org_messages enable row level security;
alter table public.org_messages force row level security;
alter table public.network_posts enable row level security;
alter table public.network_posts force row level security;
alter table public.network_post_reports enable row level security;
alter table public.network_post_reports force row level security;

revoke all on public.organization_profiles, public.org_connections, public.org_messages, public.network_posts,
  public.network_post_reports from anon, authenticated;

-- Profil : lu par les membres de l'organisation (les autres passent par get_org_profile), écrit par organization.write.
grant select, insert on public.organization_profiles to authenticated;
grant update (description, city, show_email, show_phone) on public.organization_profiles to authenticated;
create policy profiles_org_select on public.organization_profiles for select to authenticated
  using (private.is_org_member(organization_id));
create policy profiles_org_insert on public.organization_profiles for insert to authenticated
  with check (private.has_permission(organization_id, 'organization.write'));
create policy profiles_org_update on public.organization_profiles for update to authenticated
  using (private.has_permission(organization_id, 'organization.write'))
  with check (private.has_permission(organization_id, 'organization.write'));

-- Relations : lues par les deux organisations ; écrites seulement par les fonctions ci-dessous.
grant select on public.org_connections to authenticated;
create policy connections_select on public.org_connections for select to authenticated
  using (private.has_permission(requester_org_id, 'network.read') or private.has_permission(target_org_id, 'network.read'));

-- Messages : réservés aux gestionnaires réseau des deux organisations connectées.
grant select on public.org_messages to authenticated;
grant insert (connection_id, sender_org_id, sender_user_id, body) on public.org_messages to authenticated;
create policy messages_select on public.org_messages for select to authenticated
  using (private.can_use_connection(connection_id));
create policy messages_insert on public.org_messages for insert to authenticated
  with check (sender_user_id = (select auth.uid()) and private.can_use_connection(connection_id, sender_org_id));

-- Annonces : l'organisation gère les siennes ; le fil passe par list_network_posts.
grant select, delete on public.network_posts to authenticated;
grant insert (organization_id, author_id, post_type, title, body, discipline_id, expires_on) on public.network_posts to authenticated;
grant update (title, body, discipline_id, expires_on) on public.network_posts to authenticated;
create policy posts_org_select on public.network_posts for select to authenticated
  using (private.has_permission(organization_id, 'network.read'));
create policy posts_org_insert on public.network_posts for insert to authenticated
  with check (private.has_permission(organization_id, 'network.write') and author_id = (select auth.uid())
    and expires_on >= current_date);
create policy posts_org_update on public.network_posts for update to authenticated
  using (private.has_permission(organization_id, 'network.write') and status = 'active')
  with check (private.has_permission(organization_id, 'network.write') and status = 'active');
create policy posts_org_delete on public.network_posts for delete to authenticated
  using (private.has_permission(organization_id, 'network.write'));

-- Signalements : écrits par report_network_post, jamais lus par les clients (modération S9).

-- ---------------------------------------------------------------------------
-- Fonctions
-- ---------------------------------------------------------------------------

-- M08-01 : annuaire filtré. Uniquement des champs publics.
create function public.search_directory(p_q text default null, p_country text default null, p_city text default null,
  p_discipline text default null, p_type public.organization_type default null, p_limit integer default 50)
returns table (id uuid, name text, short_name text, type public.organization_type, country_code text,
  country_name text, city text, disciplines text[])
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.short_name, o.type, c.code, c.name, p.city,
    coalesce((select array_agg(d.code order by d.code) from public.organization_disciplines od
      join public.disciplines d on d.id = od.discipline_id where od.organization_id = o.id), '{}')
  from public.organizations o
  join public.countries c on c.id = o.country_id
  left join public.organization_profiles p on p.organization_id = o.id
  where private.is_listed(o.id)
    and (p_q is null or o.name ilike '%' || p_q || '%' or o.short_name ilike '%' || p_q || '%')
    and (p_country is null or c.code = p_country)
    and (p_city is null or p.city ilike p_city)
    and (p_type is null or o.type = p_type)
    and (p_discipline is null or exists (select 1 from public.organization_disciplines od
      join public.disciplines d on d.id = od.discipline_id where od.organization_id = o.id and d.code = p_discipline))
  order by o.name
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- M08-02 : profil d'une organisation listée (contacts seulement si l'organisation les montre).
create function public.get_org_profile(p_org uuid)
returns table (id uuid, name text, short_name text, type public.organization_type, country_name text, city text,
  description text, founded_on date, email text, phone text, disciplines text[])
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.short_name, o.type, c.name, p.city, p.description, o.founded_on,
    case when p.show_email then o.email end, case when p.show_phone then o.phone end,
    coalesce((select array_agg(d.code order by d.code) from public.organization_disciplines od
      join public.disciplines d on d.id = od.discipline_id where od.organization_id = o.id), '{}')
  from public.organizations o
  join public.countries c on c.id = o.country_id
  left join public.organization_profiles p on p.organization_id = o.id
  where o.id = p_org and (private.is_listed(o.id) or private.is_org_member(o.id));
$$;

create function private.notify_network(p_org uuid, p_type text, p_payload jsonb, p_dedupe text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, organization_id, type, payload, dedupe_key)
  select r.user_id, p_org, p_type, p_payload, p_dedupe
  from public.user_organization_roles r
  join public.roles ro on ro.id = r.role_id and ro.permissions ? 'network.write'
  where r.organization_id = p_org and r.status = 'active'
  on conflict (user_id, dedupe_key) do nothing;
$$;

-- M08-03 : demande de mise en relation vers une organisation listée.
create function public.request_connection(p_from uuid, p_to uuid, p_message text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_id uuid;
  v_name text;
begin
  if not private.has_permission(p_from, 'network.write') or not private.is_listed(p_to) or p_from = p_to then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_message is not null and char_length(p_message) > 500 then
    raise exception 'message too long' using errcode = '22001';
  end if;
  insert into public.org_connections (requester_org_id, target_org_id, message, created_by)
  values (p_from, p_to, nullif(btrim(p_message), ''), uid)
  returning id into v_id;
  select name into v_name from public.organizations where id = p_from;
  perform private.notify_network(p_to, 'network.connection_requested',
    jsonb_build_object('connection_id', v_id, 'org_name', v_name), 'conn-req:' || v_id);
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (p_from, uid, 'network.connection_requested', 'org_connection', v_id);
  return v_id;
end;
$$;

-- M08-03 : réponse de l'organisation sollicitée.
create function public.respond_connection(p_connection uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  c public.org_connections;
  v_name text;
begin
  select * into c from public.org_connections where id = p_connection for update;
  if not found or p_accept is null or not private.has_permission(c.target_org_id, 'network.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if c.status <> 'pending' then
    raise exception 'already answered' using errcode = '23514', constraint = 'org_connections_answer';
  end if;
  update public.org_connections
  set status = case when p_accept then 'accepted' else 'declined' end, responded_by = uid, responded_at = now()
  where id = p_connection;
  select name into v_name from public.organizations where id = c.target_org_id;
  perform private.notify_network(c.requester_org_id,
    case when p_accept then 'network.connection_accepted' else 'network.connection_declined' end,
    jsonb_build_object('connection_id', c.id, 'org_name', v_name), 'conn-resp:' || c.id);
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (c.target_org_id, uid, case when p_accept then 'network.connection_accepted' else 'network.connection_declined' end,
    'org_connection', c.id);
end;
$$;

-- Relations d'une organisation avec le nom de l'autre partie (même si elle n'est pas listée).
create function public.list_connections(p_org uuid)
returns table (id uuid, other_org_id uuid, other_name text, status text, outgoing boolean, message text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, o.id, o.name, c.status, c.requester_org_id = p_org, c.message, c.created_at
  from public.org_connections c
  join public.organizations o on o.id = case when c.requester_org_id = p_org then c.target_org_id else c.requester_org_id end
  where private.has_permission(p_org, 'network.read') and p_org in (c.requester_org_id, c.target_org_id)
  order by c.created_at desc
  limit 200;
$$;

-- M08-04 : fil des annonces actives et non expirées des organisations listées (et des siennes).
create function public.list_network_posts(p_type text default null, p_discipline text default null, p_limit integer default 50)
returns table (id uuid, organization_id uuid, org_name text, post_type text, title text, body text,
  discipline_code text, expires_on date, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.id, o.id, o.name, n.post_type, n.title, n.body, d.code, n.expires_on, n.created_at
  from public.network_posts n
  join public.organizations o on o.id = n.organization_id
  left join public.disciplines d on d.id = n.discipline_id
  where n.status = 'active' and n.expires_on >= current_date
    and exists (select 1 from public.user_organization_roles r where r.user_id = (select auth.uid()) and r.status = 'active')
    and (private.is_listed(o.id) or private.is_org_member(o.id))
    and (p_type is null or n.post_type = p_type)
    and (p_discipline is null or d.code = p_discipline)
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- Signalement : l'annonce est masquée jusqu'à modération. Un signalement par personne.
create function public.report_network_post(p_post uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  n public.network_posts;
begin
  select * into n from public.network_posts where id = p_post;
  if not found or n.status <> 'active'
    or not exists (select 1 from public.user_organization_roles r where r.user_id = uid and r.status = 'active') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.network_post_reports (post_id, reporter_user_id, reason) values (p_post, uid, btrim(p_reason));
  update public.network_posts set status = 'hidden' where id = p_post;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (n.organization_id, uid, 'network.post_reported', 'network_post', p_post);
end;
$$;

revoke all on function private.is_listed(uuid), private.can_use_connection(uuid, uuid),
  private.notify_network(uuid, text, jsonb, text) from public, anon;
grant execute on function private.is_listed(uuid), private.can_use_connection(uuid, uuid) to authenticated;
grant execute on function private.is_listed(uuid) to anon;

revoke all on function public.search_directory(text, text, text, text, public.organization_type, integer),
  public.get_org_profile(uuid), public.request_connection(uuid, uuid, text), public.respond_connection(uuid, boolean),
  public.list_connections(uuid), public.list_network_posts(text, text, integer), public.report_network_post(uuid, text)
  from public;
grant execute on function public.search_directory(text, text, text, text, public.organization_type, integer),
  public.get_org_profile(uuid) to anon, authenticated;
grant execute on function public.request_connection(uuid, uuid, text), public.respond_connection(uuid, boolean),
  public.list_connections(uuid), public.list_network_posts(text, text, integer), public.report_network_post(uuid, text)
  to authenticated;
