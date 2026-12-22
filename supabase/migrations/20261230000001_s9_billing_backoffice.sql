-- Sprint S9 — Formules et abonnements (M12), administration de la plateforme, limitation partagée des tentatives.
-- Prix et limites des formules : non fixés ici (« [À COMPLÉTER] »), renseignés par l'administration de la plateforme.

-- ---------------------------------------------------------------------------
-- Administrateurs de la plateforme (schéma privé : jamais exposé, ajout uniquement en SQL).
-- ---------------------------------------------------------------------------
create table private.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now()
);

-- 2FA obligatoire : un administrateur de la plateforme sans session aal2 n'a aucun droit.
create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.platform_admins where user_id = (select auth.uid()))
    and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;

create function private.require_platform_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (select auth.uid());
end;
$$;

-- Pour l'interface : afficher ou non le lien du back-office (le contrôle réel reste dans chaque fonction).
create function public.am_i_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_platform_admin();
$$;

-- ---------------------------------------------------------------------------
-- Formules, limites, abonnements, factures (M12)
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  sort_order smallint not null default 0,
  -- null = prix non encore fixé ; jamais de prix inventé.
  price_monthly numeric(14, 2) check (price_monthly is null or price_monthly >= 0),
  price_yearly numeric(14, 2) check (price_yearly is null or price_yearly >= 0),
  currency_code text check (currency_code is null or currency_code ~ '^[A-Z]{3}$'),
  is_public boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index plans_one_default_uq on public.plans (is_default) where is_default;
create trigger plans_updated_at before update on public.plans
  for each row execute function private.set_updated_at();

create table public.plan_features (
  plan_id uuid not null references public.plans (id) on delete cascade,
  feature_key text not null check (feature_key in ('members.max', 'storage.mb')),
  limit_value integer check (limit_value is null or limit_value >= 0), -- null = illimité
  primary key (plan_id, feature_key)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  plan_id uuid not null references public.plans (id),
  status text not null default 'active' check (status in ('trialing', 'active', 'past_due', 'canceled')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  starts_at timestamptz not null default now(),
  renews_at timestamptz,
  trial_ends_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);
create unique index subscriptions_one_live_uq on public.subscriptions (organization_id) where status <> 'canceled';
create index subscriptions_plan_idx on public.subscriptions (plan_id);

create table public.platform_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  subscription_id uuid not null,
  number text not null unique check (char_length(number) between 3 and 40),
  amount numeric(14, 2) not null check (amount >= 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  issued_on date not null,
  due_on date not null check (due_on >= issued_on),
  status text not null default 'open' check (status in ('open', 'paid', 'void')),
  created_at timestamptz not null default now(),
  foreign key (subscription_id, organization_id) references public.subscriptions (id, organization_id) on delete cascade
);
create index platform_invoices_org_idx on public.platform_invoices (organization_id, issued_on desc);
create index platform_invoices_subscription_idx on public.platform_invoices (subscription_id);

create table public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null references public.platform_invoices (id) on delete cascade,
  method text not null check (method in ('mobile_money', 'card', 'bank_transfer', 'other')),
  provider_ref text check (provider_ref is null or char_length(provider_ref) <= 120),
  amount numeric(14, 2) not null check (amount > 0),
  paid_at timestamptz not null default now(),
  unique (method, provider_ref)
);
create index platform_payments_invoice_idx on public.platform_payments (invoice_id);
create index platform_payments_org_idx on public.platform_payments (organization_id);

-- Formules de base. Limites null = illimité tant que les valeurs ne sont pas fixées.
insert into public.plans (code, sort_order, is_default) values
  ('decouverte', 1, true), ('essentiel', 2, false), ('pro', 3, false), ('reseau', 4, false);
insert into public.plan_features (plan_id, feature_key)
select p.id, f.k from public.plans p cross join (values ('members.max'), ('storage.mb')) f(k);

-- Toute organisation a un abonnement : la formule par défaut à la création, et pour l'existant.
create function private.subscribe_default_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.subscriptions (organization_id, plan_id)
  select new.id, p.id from public.plans p where p.is_default;
  return new;
end;
$$;
create trigger organizations_default_subscription after insert on public.organizations
  for each row execute function private.subscribe_default_plan();
insert into public.subscriptions (organization_id, plan_id)
select o.id, p.id from public.organizations o cross join public.plans p where p.is_default;

-- Limite applicable (null = illimité ou sans abonnement actif).
create function private.org_limit(p_org uuid, p_key text) returns integer
language sql stable security definer set search_path = '' as $$
  select f.limit_value
  from public.subscriptions s
  join public.plan_features f on f.plan_id = s.plan_id and f.feature_key = p_key
  where s.organization_id = p_org and s.status <> 'canceled';
$$;

create function private.enforce_member_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lim integer := private.org_limit(new.organization_id, 'members.max');
begin
  if lim is not null and new.status <> 'former' and (
    select count(*) from public.members m
    where m.organization_id = new.organization_id and m.status <> 'former' and m.id <> new.id
  ) >= lim then
    raise exception 'plan limit reached: members' using errcode = '54000';
  end if;
  return new;
end;
$$;
create trigger members_plan_limit before insert on public.members
  for each row execute function private.enforce_member_limit();
create trigger members_plan_limit_reactivate before update of status on public.members
  for each row when (old.status = 'former' and new.status <> 'former')
  execute function private.enforce_member_limit();

create function private.enforce_storage_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lim integer := private.org_limit(new.organization_id, 'storage.mb');
begin
  if lim is not null and (
    select coalesce(sum(v.size_bytes), 0) from public.document_versions v
    where v.organization_id = new.organization_id
  ) + new.size_bytes > lim::bigint * 1024 * 1024 then
    raise exception 'plan limit reached: storage' using errcode = '54000';
  end if;
  return new;
end;
$$;
create trigger document_versions_plan_limit before insert on public.document_versions
  for each row execute function private.enforce_storage_limit();

-- Utilisation et limites de l'organisation, pour la page « Mon abonnement ».
create function public.org_usage(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission(p_org, 'organization.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'members', (select count(*) from public.members where organization_id = p_org and status <> 'former'),
    'members_max', private.org_limit(p_org, 'members.max'),
    'storage_mb', (select round(coalesce(sum(size_bytes), 0) / 1048576.0, 1)
                   from public.document_versions where organization_id = p_org),
    'storage_max_mb', private.org_limit(p_org, 'storage.mb'));
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS : lecture par les administrateurs de l'organisation, écriture par fonctions uniquement.
-- ---------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.plans force row level security;
alter table public.plan_features enable row level security;
alter table public.plan_features force row level security;
alter table public.subscriptions enable row level security;
alter table public.subscriptions force row level security;
alter table public.platform_invoices enable row level security;
alter table public.platform_invoices force row level security;
alter table public.platform_payments enable row level security;
alter table public.platform_payments force row level security;

revoke all on public.plans, public.plan_features, public.subscriptions, public.platform_invoices,
  public.platform_payments from public, anon, authenticated;
grant select on public.plans, public.plan_features, public.subscriptions, public.platform_invoices,
  public.platform_payments to authenticated;

create policy plans_select on public.plans for select to authenticated
  using (is_public or private.is_platform_admin());
create policy plan_features_select on public.plan_features for select to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id and (p.is_public or private.is_platform_admin())));
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (private.has_permission(organization_id, 'organization.write') or private.is_platform_admin());
create policy platform_invoices_select on public.platform_invoices for select to authenticated
  using (private.has_permission(organization_id, 'organization.write') or private.is_platform_admin());
create policy platform_payments_select on public.platform_payments for select to authenticated
  using (private.has_permission(organization_id, 'organization.write') or private.is_platform_admin());

-- ---------------------------------------------------------------------------
-- Back-office : chaque action vérifie l'administrateur (2FA) et est journalisée.
-- ---------------------------------------------------------------------------
create function public.admin_set_plan_terms(p_plan uuid, p_price_monthly numeric, p_price_yearly numeric,
  p_currency text, p_members_max integer, p_storage_mb integer) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin();
begin
  update public.plans set price_monthly = p_price_monthly, price_yearly = p_price_yearly, currency_code = p_currency
  where id = p_plan;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
  update public.plan_features set limit_value = p_members_max where plan_id = p_plan and feature_key = 'members.max';
  update public.plan_features set limit_value = p_storage_mb where plan_id = p_plan and feature_key = 'storage.mb';
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id)
  values (uid, 'platform.plan_updated', 'plan', p_plan);
end;
$$;

-- Change la formule d'une organisation (en attendant le paiement en ligne, S9b).
create function public.admin_set_subscription(p_org uuid, p_plan uuid, p_cycle text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin();
begin
  if p_cycle not in ('monthly', 'yearly') or not exists (select 1 from public.plans where id = p_plan)
     or not exists (select 1 from public.organizations where id = p_org) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.subscriptions set status = 'canceled', canceled_at = now()
  where organization_id = p_org and status <> 'canceled';
  insert into public.subscriptions (organization_id, plan_id, billing_cycle) values (p_org, p_plan, p_cycle);
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_org, uid, 'platform.subscription_changed', 'plan', p_plan, jsonb_build_object('cycle', p_cycle));
end;
$$;

-- Organisations et leur formule (recherche par nom).
create function public.admin_organizations(p_search text default null)
returns table (id uuid, name text, type text, created_at timestamptz, plan_code text, members bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select o.id, o.name, o.type::text, o.created_at, p.code,
    (select count(*) from public.members m where m.organization_id = o.id and m.status <> 'former')
  from public.organizations o
  left join public.subscriptions s on s.organization_id = o.id and s.status <> 'canceled'
  left join public.plans p on p.id = s.plan_id
  where p_search is null or o.name ilike '%' || replace(replace(p_search, '%', '\%'), '_', '\_') || '%'
  order by o.created_at desc
  limit 200;
end;
$$;

alter table public.privacy_requests
  add column handled_by uuid references auth.users (id),
  add column resolution_note text check (resolution_note is null or char_length(resolution_note) <= 1000);
create index privacy_requests_handled_by_idx on public.privacy_requests (handled_by);

-- Demandes d'effacement ouvertes, avec l'e-mail du compte (nécessaire pour répondre).
create function public.admin_privacy_requests()
returns table (id uuid, user_id uuid, email text, message text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select r.id, r.user_id, u.email::text, r.message, r.created_at
  from public.privacy_requests r join auth.users u on u.id = r.user_id
  where r.status = 'open'
  order by r.created_at;
end;
$$;

-- Effacement : anonymise le profil, détache les fiches de membre, retire les rôles et les consentements.
-- Les écritures financières et journaux restent (obligations légales), sans lien vers une identité lisible.
create function public.admin_resolve_privacy_request(p_request uuid, p_accept boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin(); r public.privacy_requests;
begin
  select * into r from public.privacy_requests where id = p_request and status = 'open' for update;
  if r.id is null then raise exception 'not found' using errcode = '42501'; end if;
  if char_length(coalesce(p_note, '')) > 1000 then raise exception 'note too long' using errcode = '22001'; end if;
  if p_accept then
    update public.profiles set first_name = '—', last_name = '—', avatar_url = null, birth_date = null
    where user_id = r.user_id;
    update public.data_consents set revoked_at = now(), revoked_by = uid
    where revoked_at is null and member_id in (select id from public.members where user_id = r.user_id);
    update public.members set user_id = null where user_id = r.user_id;
    update public.user_organization_roles set status = 'left' where user_id = r.user_id and status = 'active';
  end if;
  update public.privacy_requests
  set status = case when p_accept then 'done' else 'rejected' end, handled_at = now(), handled_by = uid,
      resolution_note = nullif(btrim(p_note), '')
  where id = p_request;
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id)
  values (uid, case when p_accept then 'privacy.erasure_done' else 'privacy.erasure_rejected' end,
          'privacy_request', p_request);
end;
$$;

-- Modération : annonces signalées au moins une fois et encore visibles.
create function public.admin_reported_posts()
returns table (id uuid, organization_name text, title text, body text, reports bigint, last_reason text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select p.id, o.name, p.title, p.body, count(r.id),
    (array_agg(r.reason order by r.created_at desc))[1]
  from public.network_posts p
  join public.network_post_reports r on r.post_id = p.id
  join public.organizations o on o.id = p.organization_id
  where p.status = 'active'
  group by p.id, o.name
  order by count(r.id) desc
  limit 100;
end;
$$;

create function public.admin_moderate_post(p_post uuid, p_hide boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin(); org uuid;
begin
  if p_hide then
    update public.network_posts set status = 'hidden' where id = p_post returning organization_id into org;
  else
    delete from public.network_post_reports where post_id = p_post;
    select organization_id into org from public.network_posts where id = p_post;
  end if;
  if org is null then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (org, uid, case when p_hide then 'network.post_hidden' else 'network.reports_dismissed' end,
          'network_post', p_post);
end;
$$;

-- Assistance juridique : demandes à attribuer et experts approuvés du même pays.
create function public.admin_legal_queue()
returns table (id uuid, organization_name text, country_id uuid, subject text, priority text, opened_at timestamptz,
  professional_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select q.id, o.name, o.country_id, q.subject, q.priority, q.opened_at, q.professional_id
  from public.legal_requests q join public.organizations o on o.id = q.organization_id
  where q.status in ('open', 'in_progress')
  order by q.professional_id is not null, q.priority = 'high' desc, q.opened_at
  limit 200;
end;
$$;

create function public.admin_professionals()
returns table (id uuid, country_id uuid, full_name text, specialty text, status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select p.id, p.country_id, coalesce(pr.first_name || ' ' || pr.last_name, ''), p.specialty, p.status
  from public.professionals p left join public.profiles pr on pr.user_id = p.user_id
  order by p.status, pr.last_name;
end;
$$;

create function public.admin_assign_legal_request(p_request uuid, p_professional uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin(); q public.legal_requests; c uuid;
begin
  select * into q from public.legal_requests where id = p_request and status in ('open', 'in_progress') for update;
  if q.id is null then raise exception 'not found' using errcode = '42501'; end if;
  select o.country_id into c from public.organizations o where o.id = q.organization_id;
  if not exists (select 1 from public.professionals p
                 where p.id = p_professional and p.status = 'approved' and p.country_id = c) then
    raise exception 'invalid professional' using errcode = '22023';
  end if;
  update public.legal_requests set professional_id = p_professional where id = p_request;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (q.organization_id, uid, 'legal.request_assigned', 'legal_request', p_request);
end;
$$;

create function public.admin_set_professional_status(p_professional uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin();
begin
  if p_status not in ('approved', 'suspended') then raise exception 'invalid status' using errcode = '22023'; end if;
  update public.professionals
  set status = p_status, approved_at = case when p_status = 'approved' then coalesce(approved_at, now()) end
  where id = p_professional;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (uid, 'legal.professional_' || p_status, 'professional', p_professional, '{}'::jsonb);
end;
$$;

-- Pack pays : publier, repasser en brouillon ou archiver une fiche, un modèle ou une obligation.
create function public.admin_legal_content()
returns table (kind text, id uuid, country_id uuid, title text, status text, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select 'resource', r.id, r.country_id, r.title, r.status::text, r.updated_at from public.legal_resources r
  union all
  select 'template', t.id, t.country_id, t.name, t.status::text, t.updated_at from public.legal_templates t
  union all
  select 'requirement', c.id, c.country_id, c.title, c.status::text, c.created_at from public.compliance_requirements c
  order by 4;
end;
$$;

create function public.admin_set_legal_status(p_kind text, p_id uuid, p_status public.content_status) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin();
begin
  case p_kind
    when 'resource' then update public.legal_resources set status = p_status where id = p_id;
    when 'template' then update public.legal_templates set status = p_status where id = p_id;
    when 'requirement' then update public.compliance_requirements set status = p_status where id = p_id;
    else raise exception 'invalid kind' using errcode = '22023';
  end case;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (uid, 'legal.content_' || p_status::text, 'legal_' || p_kind, p_id, '{}'::jsonb);
end;
$$;

-- Espace expert : les demandes qui me sont attribuées.
create function public.my_expert_requests()
returns table (id uuid, organization_name text, subject text, status text, priority text, opened_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select q.id, o.name, q.subject, q.status, q.priority, q.opened_at
  from public.legal_requests q join public.organizations o on o.id = q.organization_id
  where q.professional_id = private.my_professional_id()
  order by q.status = 'closed', q.opened_at desc
  limit 200;
$$;

-- ---------------------------------------------------------------------------
-- Limitation des tentatives partagée entre instances (remplace le compteur en mémoire).
-- Appelée uniquement par le serveur avec la clé secrète : les clés ne sont jamais choisies par un client.
-- ---------------------------------------------------------------------------
create table private.rate_limits (
  key text not null check (char_length(key) <= 200),
  hit_at timestamptz not null default now()
);
create index rate_limits_key_idx on private.rate_limits (key, hit_at desc);

create function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if p_max < 1 or p_window_seconds not between 1 and 86400 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_key));
  select count(*) into n from private.rate_limits
  where key = p_key and hit_at > now() - make_interval(secs => p_window_seconds);
  insert into private.rate_limits (key) values (p_key);
  return n >= p_max; -- true = limite atteinte
end;
$$;

select cron.schedule('purge-rate-limits', '*/15 * * * *',
  $$delete from private.rate_limits where hit_at < now() - interval '1 day'$$);

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------
revoke all on function private.is_platform_admin(), private.require_platform_admin(), private.org_limit(uuid, text),
  private.subscribe_default_plan(), private.enforce_member_limit(), private.enforce_storage_limit()
  from public, anon;
grant execute on function private.is_platform_admin(), private.require_platform_admin(), private.org_limit(uuid, text)
  to authenticated;

revoke all on function public.am_i_platform_admin(), public.org_usage(uuid),
  public.admin_set_plan_terms(uuid, numeric, numeric, text, integer, integer),
  public.admin_set_subscription(uuid, uuid, text), public.admin_organizations(text),
  public.admin_privacy_requests(), public.admin_resolve_privacy_request(uuid, boolean, text),
  public.admin_reported_posts(), public.admin_moderate_post(uuid, boolean),
  public.admin_legal_queue(), public.admin_professionals(), public.admin_assign_legal_request(uuid, uuid),
  public.admin_set_professional_status(uuid, text), public.admin_legal_content(),
  public.admin_set_legal_status(text, uuid, public.content_status), public.my_expert_requests(),
  public.hit_rate_limit(text, integer, integer)
  from public, anon;
grant execute on function public.am_i_platform_admin(), public.org_usage(uuid),
  public.admin_set_plan_terms(uuid, numeric, numeric, text, integer, integer),
  public.admin_set_subscription(uuid, uuid, text), public.admin_organizations(text),
  public.admin_privacy_requests(), public.admin_resolve_privacy_request(uuid, boolean, text),
  public.admin_reported_posts(), public.admin_moderate_post(uuid, boolean),
  public.admin_legal_queue(), public.admin_professionals(), public.admin_assign_legal_request(uuid, uuid),
  public.admin_set_professional_status(uuid, text), public.admin_legal_content(),
  public.admin_set_legal_status(text, uuid, public.content_status), public.my_expert_requests()
  to authenticated;
revoke all on function public.hit_rate_limit(text, integer, integer) from authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
