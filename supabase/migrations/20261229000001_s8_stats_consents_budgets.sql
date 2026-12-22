-- =============================================================================
-- Sprint S8 — Statistiques, consentements, agrégats anonymisés, droits des personnes,
-- budget par saison (M06-06). Le rapport annuel (M06-08) réutilise finance_summary.
-- Seuil d'agrégation : aucun groupe de moins de 5 personnes n'est publié (M11-05).
-- =============================================================================

-- Masque un effectif : 1 à 4 personnes ne sont jamais publiées (null = « moins de 5 »).
create function private.mask_small(n bigint) returns bigint
language sql immutable set search_path = '' as $$
  select case when n between 1 and 4 then null else n end;
$$;

-- ---------------------------------------------------------------------------
-- M11-04 : consentements (historique conservé : révocation = revoked_at, jamais de suppression)
-- ---------------------------------------------------------------------------
create table public.data_consents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_id uuid not null,
  purpose text not null check (purpose in ('data_valorisation', 'communications')),
  policy_version text not null check (policy_version ~ '^[0-9A-Za-z.-]{1,20}$'),
  -- self : donné par la personne depuis son compte ; written : accord écrit saisi par l'organisation.
  source text not null check (source in ('self', 'written')),
  recorded_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id) on delete set null,
  check (revoked_at is null or revoked_at >= granted_at),
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade
);
create unique index data_consents_active_uq on public.data_consents (member_id, purpose) where revoked_at is null;
create index data_consents_org_idx on public.data_consents (organization_id);
create index data_consents_recorded_by_idx on public.data_consents (recorded_by);
create index data_consents_revoked_by_idx on public.data_consents (revoked_by);

-- La personne elle-même (fiche reliée à son compte).
create function private.is_member_self(p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.id = p_member and m.user_id = (select auth.uid()));
$$;

alter table public.data_consents enable row level security;
alter table public.data_consents force row level security;
revoke all on public.data_consents from anon, authenticated;
grant select on public.data_consents to authenticated;
create policy data_consents_select on public.data_consents for select to authenticated
  using (private.has_permission(organization_id, 'members.read') or private.is_member_self(member_id));
-- Pas d'INSERT / UPDATE / DELETE directs : uniquement set_consent (contrôle, journal d'audit).

create function public.set_consent(p_member uuid, p_purpose text, p_grant boolean, p_policy_version text)
returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); v_org uuid; v_self boolean;
begin
  select organization_id, user_id = uid into v_org, v_self from public.members where id = p_member;
  if v_org is null or not (coalesce(v_self, false) or private.has_permission(v_org, 'members.write')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_grant then
    insert into public.data_consents (organization_id, member_id, purpose, policy_version, source, recorded_by)
    values (v_org, p_member, p_purpose, p_policy_version,
      case when coalesce(v_self, false) then 'self' else 'written' end, uid)
    on conflict (member_id, purpose) where revoked_at is null do nothing;
  else
    update public.data_consents set revoked_at = now(), revoked_by = uid
    where member_id = p_member and purpose = p_purpose and revoked_at is null;
  end if;
  if found then
    insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
    values (v_org, uid, case when p_grant then 'consent.granted' else 'consent.revoked' end, 'member', p_member,
      jsonb_build_object('purpose', p_purpose));
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- M11-01 / M11-05 : tableau de bord de l'organisation, petits effectifs masqués
-- ---------------------------------------------------------------------------
create function private.age_band(p_birth date) returns text
language sql stable set search_path = '' as $$
  select case
    when p_birth is null then 'unknown'
    when extract(year from age(current_date, p_birth)) < 12 then 'u12'
    when extract(year from age(current_date, p_birth)) < 18 then '12_17'
    when extract(year from age(current_date, p_birth)) < 35 then '18_34'
    when extract(year from age(current_date, p_birth)) < 55 then '35_54'
    else '55_plus' end;
$$;

create function public.org_stats(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  perform private.require_user();
  if not private.has_permission(p_org, 'stats.read') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with m as (select * from public.members where organization_id = p_org and status = 'active'),
  breakdown as (
    select 'gender' as dim, coalesce(gender, 'unknown') as key, count(*) as n from m group by 2
    union all select 'age', private.age_band(birth_date), count(*) from m group by 2
    union all select 'type', member_type, count(*) from m group by 2
    union all select 'status', status, count(*) from public.members where organization_id = p_org group by 2
  ),
  att as (
    select count(*) filter (where a.attended) as present, count(*) filter (where a.attended is not null) as noted
    from public.event_attendances a join public.events e on e.id = a.event_id
    where a.organization_id = p_org and e.starts_at >= now() - interval '90 days' and e.starts_at <= now()
  )
  select jsonb_build_object(
    'active', private.mask_small((select count(*) from m)),
    'breakdown', coalesce((select jsonb_agg(jsonb_build_object('dim', dim, 'key', key, 'n', private.mask_small(n))
                            order by dim, n desc) from breakdown), '[]'::jsonb),
    'licenses_valid', private.mask_small((select count(*) from public.licenses
                        where organization_id = p_org and status = 'active' and valid_until >= current_date)),
    -- Montants : pas des personnes, publiés tels quels.
    'fees_due', (select coalesce(sum(amount_due - amount_paid), 0) from public.member_fees
                 where organization_id = p_org and status in ('pending', 'partial')),
    'fees_paid', (select coalesce(sum(amount), 0) from public.payments
                  where organization_id = p_org and paid_at >= date_trunc('year', now())),
    -- Taux de présence (90 jours) publié seulement à partir de 5 pointages.
    'attendance_rate', (select case when noted >= 5 then round(100.0 * present / noted) end from att),
    'completeness_avg', (select round(avg(completeness_score)) from m)
  ) into v;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- M11-05 : agrégats anonymisés (socle des tableaux de bord institutionnels V2)
-- Uniquement les personnes ayant consenti à la valorisation ; aucun identifiant ; seuil 5.
-- Aucune lecture client : réservé à la plateforme (back-office, V2).
-- ---------------------------------------------------------------------------
create table public.analytics_snapshots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete cascade,
  country_id uuid not null references public.countries (id),
  period text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  metric_key text not null check (metric_key ~ '^[a-z_]+(\.[a-z_]+)*$'),
  dimensions jsonb not null default '{}'::jsonb,
  value numeric not null,
  min_group_size integer not null default 5 check (min_group_size >= 5),
  computed_at timestamptz not null default now(),
  check (value >= min_group_size),
  unique nulls not distinct (organization_id, country_id, period, metric_key, dimensions)
);
create index analytics_snapshots_country_idx on public.analytics_snapshots (country_id, period);
alter table public.analytics_snapshots enable row level security;
alter table public.analytics_snapshots force row level security;
revoke all on public.analytics_snapshots from anon, authenticated;

create function private.compute_analytics() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  with consenting as (
    select m.organization_id, o.country_id, m.gender, private.age_band(m.birth_date) as age_band
    from public.members m
    join public.organizations o on o.id = m.organization_id
    join public.data_consents c on c.member_id = m.id and c.purpose = 'data_valorisation' and c.revoked_at is null
    where m.status = 'active'
  ),
  rows as (
    select organization_id, country_id, 'members.by_gender' as metric_key,
      jsonb_build_object('gender', coalesce(gender, 'unknown')) as dimensions, count(*) as n
    from consenting group by 1, 2, 4
    union all
    select organization_id, country_id, 'members.by_age', jsonb_build_object('age_band', age_band), count(*)
    from consenting group by 1, 2, 4
    union all
    select null, country_id, 'members.by_gender', jsonb_build_object('gender', coalesce(gender, 'unknown')), count(*)
    from consenting group by 2, 4
  )
  insert into public.analytics_snapshots (organization_id, country_id, period, metric_key, dimensions, value)
  select organization_id, country_id, to_char(current_date, 'YYYY-MM'), metric_key, dimensions, n
  from rows where n >= 5
  on conflict (organization_id, country_id, period, metric_key, dimensions)
  do update set value = excluded.value, computed_at = now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
select cron.schedule('compute-analytics', '30 2 * * *', 'select private.compute_analytics()');

-- ---------------------------------------------------------------------------
-- Droits des personnes : accès (export) et demande d'effacement (traitée en back-office, S9)
-- ---------------------------------------------------------------------------
create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('erasure')),
  message text check (message is null or char_length(message) <= 1000),
  status text not null default 'open' check (status in ('open', 'done', 'rejected')),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create unique index privacy_requests_open_uq on public.privacy_requests (user_id, kind) where status = 'open';
alter table public.privacy_requests enable row level security;
alter table public.privacy_requests force row level security;
revoke all on public.privacy_requests from anon, authenticated;
grant select on public.privacy_requests to authenticated;
create policy privacy_requests_select_own on public.privacy_requests for select to authenticated
  using (user_id = (select auth.uid()));

create function public.request_erasure(p_message text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); v_id uuid;
begin
  insert into public.privacy_requests (user_id, kind, message)
  values (uid, 'erasure', nullif(btrim(p_message), ''))
  on conflict (user_id, kind) where status = 'open' do nothing
  returning id into v_id;
  if v_id is not null then
    insert into public.audit_logs (actor_user_id, action, entity_type, entity_id)
    values (uid, 'privacy.erasure_requested', 'privacy_request', v_id);
  end if;
  return v_id;
end;
$$;

-- Export de ses propres données (droit d'accès) : profil, rattachements, fiches membres, consentements.
create function public.my_data_export() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); v jsonb;
begin
  select jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('email', u.email, 'created_at', u.created_at) from auth.users u where u.id = uid),
    'profile', (select to_jsonb(p) - 'id' - 'user_id' from public.profiles p where p.user_id = uid),
    'organizations', coalesce((select jsonb_agg(jsonb_build_object('organization', o.name, 'role', ro.name, 'status', r.status))
       from public.user_organization_roles r
       join public.organizations o on o.id = r.organization_id
       join public.roles ro on ro.id = r.role_id
       where r.user_id = uid), '[]'::jsonb),
    'member_records', coalesce((select jsonb_agg(jsonb_build_object(
         'organization', o.name, 'member_number', m.member_number, 'first_name', m.first_name,
         'last_name', m.last_name, 'gender', m.gender, 'birth_date', m.birth_date, 'phone', m.phone,
         'email', m.email, 'address', m.address, 'member_type', m.member_type, 'status', m.status,
         'joined_on', m.joined_on,
         'consents', coalesce((select jsonb_agg(jsonb_build_object('purpose', c.purpose,
             'policy_version', c.policy_version, 'source', c.source, 'granted_at', c.granted_at,
             'revoked_at', c.revoked_at) order by c.granted_at)
           from public.data_consents c where c.member_id = m.id), '[]'::jsonb)))
       from public.members m join public.organizations o on o.id = m.organization_id
       where m.user_id = uid), '[]'::jsonb)
  ) into v;
  insert into public.audit_logs (actor_user_id, action) values (uid, 'privacy.exported');
  return v;
end;
$$;

-- Fiches membres reliées à mon compte, avec l'état de mes consentements.
create function public.my_member_records()
returns table (member_id uuid, organization_name text, member_number text, purpose text, granted_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, o.name, m.member_number, c.purpose, c.granted_at
  from public.members m
  join public.organizations o on o.id = m.organization_id
  left join public.data_consents c on c.member_id = m.id and c.revoked_at is null
  where m.user_id = (select auth.uid())
  order by o.name;
$$;

-- ---------------------------------------------------------------------------
-- M06-06 : budget prévisionnel par saison et suivi des écarts
-- ---------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  season_id uuid not null,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  approved_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, season_id),
  foreign key (season_id, organization_id) references public.seasons (id, organization_id) on delete cascade
);
create index budgets_season_idx on public.budgets (season_id);
create index budgets_created_by_idx on public.budgets (created_by);
create index budgets_approved_by_idx on public.budgets (approved_by);
create trigger budgets_updated_at before update on public.budgets for each row execute function private.set_updated_at();

create table public.budget_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  budget_id uuid not null,
  category_id uuid not null references public.transaction_categories (id),
  planned_amount numeric(14, 2) not null check (planned_amount > 0 and planned_amount < 1000000000000),
  created_at timestamptz not null default now(),
  unique (budget_id, category_id),
  foreign key (budget_id, organization_id) references public.budgets (id, organization_id) on delete cascade
);
create index budget_lines_org_idx on public.budget_lines (organization_id);
create index budget_lines_category_idx on public.budget_lines (category_id);

-- Catégorie utilisable par l'organisation : catégorie système ou la sienne.
create function private.category_usable(p_category uuid, p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transaction_categories c
                 where c.id = p_category and (c.organization_id is null or c.organization_id = p_org));
$$;

create function private.budget_is_draft(p_budget uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.budgets b where b.id = p_budget and b.status = 'draft');
$$;

alter table public.budgets enable row level security;
alter table public.budgets force row level security;
alter table public.budget_lines enable row level security;
alter table public.budget_lines force row level security;
revoke all on public.budgets, public.budget_lines from anon, authenticated;

grant select, insert (organization_id, season_id, name), delete on public.budgets to authenticated;
create policy budgets_select on public.budgets for select to authenticated
  using (private.has_permission(organization_id, 'finance.read'));
create policy budgets_insert on public.budgets for insert to authenticated
  with check (private.has_permission(organization_id, 'finance.write') and created_by = (select auth.uid()));
create policy budgets_delete on public.budgets for delete to authenticated
  using (private.has_permission(organization_id, 'finance.write') and status = 'draft');
-- Approbation uniquement par approve_budget (journalisée) : pas de policy UPDATE.

grant select, insert (organization_id, budget_id, category_id, planned_amount), update (planned_amount), delete
  on public.budget_lines to authenticated;
create policy budget_lines_select on public.budget_lines for select to authenticated
  using (private.has_permission(organization_id, 'finance.read'));
create policy budget_lines_insert on public.budget_lines for insert to authenticated
  with check (private.has_permission(organization_id, 'finance.write') and private.budget_is_draft(budget_id)
    and private.category_usable(category_id, organization_id));
create policy budget_lines_update on public.budget_lines for update to authenticated
  using (private.has_permission(organization_id, 'finance.write') and private.budget_is_draft(budget_id))
  with check (private.has_permission(organization_id, 'finance.write') and private.budget_is_draft(budget_id));
create policy budget_lines_delete on public.budget_lines for delete to authenticated
  using (private.has_permission(organization_id, 'finance.write') and private.budget_is_draft(budget_id));

create function public.approve_budget(p_budget uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); v_org uuid;
begin
  select organization_id into v_org from public.budgets where id = p_budget and status = 'draft';
  if v_org is null or not private.has_permission(v_org, 'finance.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.budgets set status = 'approved', approved_at = now(), approved_by = uid where id = p_budget;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (v_org, uid, 'budget.approved', 'budget', p_budget);
end;
$$;

-- Réalisé par catégorie sur une période (écritures et contre-passations comprises). Droits de l'appelant (RLS).
create function public.finance_summary(p_org uuid, p_from date, p_to date)
returns table (category_id uuid, category_code text, category_name text, direction text, total numeric)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.code, c.name, c.direction,
    sum(case when t.direction = c.direction then t.amount else -t.amount end)
  from public.transactions t
  join public.transaction_categories c on c.id = t.category_id
  where t.organization_id = p_org and t.occurred_on between p_from and p_to
  group by c.id, c.code, c.name, c.direction
  order by c.direction, 5 desc;
$$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------
revoke all on function private.mask_small(bigint), private.is_member_self(uuid), private.age_band(date),
  private.compute_analytics(), private.category_usable(uuid, uuid), private.budget_is_draft(uuid)
  from public, anon;
grant execute on function private.is_member_self(uuid), private.category_usable(uuid, uuid),
  private.budget_is_draft(uuid) to authenticated;
revoke all on function public.set_consent(uuid, text, boolean, text), public.org_stats(uuid),
  public.request_erasure(text), public.my_data_export(), public.my_member_records(),
  public.approve_budget(uuid), public.finance_summary(uuid, date, date) from public, anon;
grant execute on function public.set_consent(uuid, text, boolean, text), public.org_stats(uuid),
  public.request_erasure(text), public.my_data_export(), public.my_member_records(),
  public.approve_budget(uuid), public.finance_summary(uuid, date, date) to authenticated;
