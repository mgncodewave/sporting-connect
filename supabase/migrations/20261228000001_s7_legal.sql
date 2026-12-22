-- =============================================================================
-- Sprint S7 — Assistance juridique : pack pays, bibliothèque, modèles, conformité, demandes d'expert
-- Exigences : M09-01 à M09-04, M09-06, M09-07. Modèle : docs/03_modele_donnees_uml.md (D6). Écarts : ADR 009.
-- Principe : le contenu juridique appartient à un pays et n'est publié que par la plateforme
-- (migrations, seed, back-office S9) ; une organisation lit le pack de son pays, rien d'autre.
-- =============================================================================

create type public.legal_category as enum
  ('creation', 'statutes', 'assemblies', 'tax', 'insurance', 'contracts', 'data_protection', 'other');
create type public.content_status as enum ('draft', 'published', 'archived');

-- Pays où l'utilisateur appartient à au moins une organisation active.
create function private.in_user_country(p_country uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_organization_roles r
    join public.organizations o on o.id = r.organization_id and o.deleted_at is null
    where r.user_id = (select auth.uid()) and r.status = 'active' and o.country_id = p_country);
$$;

-- ---------------------------------------------------------------------------
-- Pack pays (M09-07) : ressources, modèles, obligations
-- ---------------------------------------------------------------------------
create table public.legal_resources (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id),
  category public.legal_category not null,
  title text not null check (char_length(title) between 3 and 200),
  summary text not null check (char_length(summary) between 3 and 500),
  body text not null check (char_length(body) between 3 and 50000),
  source_ref text check (source_ref is null or char_length(source_ref) <= 300),
  language text not null check (language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  reviewed_at date not null,
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index legal_resources_country_idx on public.legal_resources (country_id, category) where status = 'published';
create trigger legal_resources_updated_at before update on public.legal_resources
  for each row execute function private.set_updated_at();

create table public.legal_templates (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id),
  category public.legal_category not null,
  name text not null check (char_length(name) between 3 and 200),
  -- Variables écrites {{cle}} ; la liste décrit chaque champ à saisir : [{"key","label"}].
  template_body text not null check (char_length(template_body) between 3 and 100000),
  variables jsonb not null default '[]' check (jsonb_typeof(variables) = 'array'),
  language text not null check (language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  version text not null check (char_length(version) between 1 and 20),
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index legal_templates_country_idx on public.legal_templates (country_id, category) where status = 'published';
create trigger legal_templates_updated_at before update on public.legal_templates
  for each row execute function private.set_updated_at();

create table public.compliance_requirements (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id),
  org_type public.organization_type not null,
  title text not null check (char_length(title) between 3 and 200),
  description text not null check (char_length(description) between 3 and 2000),
  frequency text not null check (frequency in ('once', 'yearly')),
  legal_reference text check (legal_reference is null or char_length(legal_reference) <= 300),
  status public.content_status not null default 'draft',
  created_at timestamptz not null default now()
);
create index compliance_requirements_country_idx on public.compliance_requirements (country_id, org_type)
  where status = 'published';

-- ---------------------------------------------------------------------------
-- organization_compliance (M09-03) : une ligne par échéance ; l'annuelle se renouvelle à la validation
-- ---------------------------------------------------------------------------
create table public.organization_compliance (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  requirement_id uuid not null references public.compliance_requirements (id),
  status text not null default 'todo' check (status in ('todo', 'done', 'not_applicable')),
  due_on date,
  completed_on date,
  completed_by uuid references auth.users (id),
  proof_document_id uuid,
  created_at timestamptz not null default now(),
  foreign key (proof_document_id, organization_id) references public.documents (id, organization_id),
  check ((status = 'done') = (completed_on is not null))
);
create unique index organization_compliance_open_idx on public.organization_compliance (organization_id, requirement_id)
  where status = 'todo';
create index organization_compliance_org_idx on public.organization_compliance (organization_id);
create index organization_compliance_requirement_idx on public.organization_compliance (requirement_id);
create index organization_compliance_proof_idx on public.organization_compliance (proof_document_id);
create index organization_compliance_completed_by_idx on public.organization_compliance (completed_by);

-- ---------------------------------------------------------------------------
-- Experts partenaires et demandes de conseil (M09-04)
-- ---------------------------------------------------------------------------
create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  country_id uuid not null references public.countries (id),
  specialty text check (specialty is null or char_length(specialty) <= 200),
  bio text check (bio is null or char_length(bio) <= 2000),
  approved_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  created_at timestamptz not null default now()
);
create index professionals_country_idx on public.professionals (country_id);

create function private.my_professional_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.professionals where user_id = (select auth.uid()) and status = 'approved';
$$;

create table public.legal_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  requested_by uuid not null references auth.users (id),
  -- Attribué par la plateforme (back-office S9) ; jamais par l'organisation.
  professional_id uuid references public.professionals (id),
  subject text not null check (char_length(btrim(subject)) between 3 and 150),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'answered', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (id, organization_id)
);
create index legal_requests_org_idx on public.legal_requests (organization_id, opened_at desc);
create index legal_requests_professional_idx on public.legal_requests (professional_id);
create index legal_requests_requested_by_idx on public.legal_requests (requested_by);

-- Les deux côtés d'une demande : les gestionnaires juridiques de l'organisation et l'expert attribué.
create function private.can_use_legal_request(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.legal_requests q
    where q.id = p_request
      and (private.has_permission(q.organization_id, 'legal.write')
        or (q.professional_id is not null and q.professional_id = private.my_professional_id())));
$$;

create table public.legal_request_messages (
  id uuid primary key default gen_random_uuid(),
  legal_request_id uuid not null references public.legal_requests (id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users (id),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  sent_at timestamptz not null default now()
);
create index legal_request_messages_request_idx on public.legal_request_messages (legal_request_id, sent_at);
create index legal_request_messages_sender_idx on public.legal_request_messages (sender_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.legal_resources enable row level security;
alter table public.legal_resources force row level security;
alter table public.legal_templates enable row level security;
alter table public.legal_templates force row level security;
alter table public.compliance_requirements enable row level security;
alter table public.compliance_requirements force row level security;
alter table public.organization_compliance enable row level security;
alter table public.organization_compliance force row level security;
alter table public.professionals enable row level security;
alter table public.professionals force row level security;
alter table public.legal_requests enable row level security;
alter table public.legal_requests force row level security;
alter table public.legal_request_messages enable row level security;
alter table public.legal_request_messages force row level security;

revoke all on public.legal_resources, public.legal_templates, public.compliance_requirements,
  public.organization_compliance, public.professionals, public.legal_requests,
  public.legal_request_messages from anon, authenticated;

-- Pack pays : lecture seule du contenu publié du pays de l'une de ses organisations.
-- Aucune écriture côté client : publication par la plateforme uniquement.
grant select on public.legal_resources, public.legal_templates, public.compliance_requirements to authenticated;
create policy legal_resources_select on public.legal_resources for select to authenticated
  using (status = 'published' and private.in_user_country(country_id));
create policy legal_templates_select on public.legal_templates for select to authenticated
  using (status = 'published' and private.in_user_country(country_id));
create policy compliance_requirements_select on public.compliance_requirements for select to authenticated
  using (status = 'published' and private.in_user_country(country_id));

-- Conformité : lecture legal.read ; écriture uniquement par les fonctions ci-dessous (audit, renouvellement).
grant select on public.organization_compliance to authenticated;
create policy organization_compliance_select on public.organization_compliance for select to authenticated
  using (private.has_permission(organization_id, 'legal.read'));

-- Experts : chacun voit sa propre fiche ; l'organisation voit l'expert attribué via list_legal_requests.
grant select on public.professionals to authenticated;
create policy professionals_select_own on public.professionals for select to authenticated
  using (user_id = (select auth.uid()));

-- Demandes : le côté organisation (legal.write, données sensibles) et l'expert attribué.
-- Création et changements de statut uniquement par fonctions.
grant select on public.legal_requests to authenticated;
create policy legal_requests_select on public.legal_requests for select to authenticated
  using (private.can_use_legal_request(id));

-- Messages : ajout seul, des deux côtés d'une demande non clôturée.
grant select, insert (legal_request_id, body) on public.legal_request_messages to authenticated;
create policy legal_request_messages_select on public.legal_request_messages for select to authenticated
  using (private.can_use_legal_request(legal_request_id));
create policy legal_request_messages_insert on public.legal_request_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.can_use_legal_request(legal_request_id)
    and exists (select 1 from public.legal_requests q where q.id = legal_request_id and q.status <> 'closed'));
-- Pas de policy UPDATE / DELETE : l'historique des échanges est conservé tel quel.

-- ---------------------------------------------------------------------------
-- Fonctions
-- ---------------------------------------------------------------------------

-- M09-03 : crée les échéances manquantes du pack (pays + type) ; idempotent.
create function public.sync_compliance(p_org uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  perform private.require_user();
  if not private.has_permission(p_org, 'legal.read') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.organization_compliance (organization_id, requirement_id)
  select o.id, cr.id
  from public.organizations o
  join public.compliance_requirements cr
    on cr.country_id = o.country_id and cr.org_type = o.type and cr.status = 'published'
  where o.id = p_org
    and not exists (select 1 from public.organization_compliance oc
                    where oc.organization_id = o.id and oc.requirement_id = cr.id)
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function public.set_compliance_due(p_item uuid, p_due date) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); v_org uuid;
begin
  select organization_id into v_org from public.organization_compliance where id = p_item and status = 'todo';
  if v_org is null or not private.has_permission(v_org, 'legal.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.organization_compliance set due_on = p_due where id = p_item;
  perform private.notify_compliance_due(p_item);
end;
$$;

-- Validation : preuve facultative (document de l'organisation) ; une obligation annuelle repart à +1 an.
create function public.complete_compliance(p_item uuid, p_proof uuid default null, p_not_applicable boolean default false)
returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); r public.organization_compliance; v_freq text;
begin
  select * into r from public.organization_compliance where id = p_item and status = 'todo';
  if r.id is null or not private.has_permission(r.organization_id, 'legal.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_proof is not null and not exists (
    select 1 from public.documents d where d.id = p_proof and d.organization_id = r.organization_id) then
    raise exception 'proof not found' using errcode = '23503';
  end if;
  update public.organization_compliance
  set status = case when p_not_applicable then 'not_applicable' else 'done' end,
      completed_on = case when p_not_applicable then null else current_date end,
      completed_by = uid, proof_document_id = p_proof
  where id = p_item;
  select frequency into v_freq from public.compliance_requirements where id = r.requirement_id;
  if v_freq = 'yearly' and not p_not_applicable then
    insert into public.organization_compliance (organization_id, requirement_id, due_on)
    values (r.organization_id, r.requirement_id, (coalesce(r.due_on, current_date) + interval '1 year')::date);
  end if;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (r.organization_id, uid,
    case when p_not_applicable then 'compliance.not_applicable' else 'compliance.completed' end,
    'organization_compliance', p_item);
end;
$$;

-- Rappel in-app aux gestionnaires juridiques, 30 jours avant l'échéance (une fois par échéance).
create function private.notify_compliance_due(p_item uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  insert into public.notifications (user_id, organization_id, type, payload, dedupe_key)
  select r.user_id, oc.organization_id, 'compliance.due',
    jsonb_build_object('item_id', oc.id, 'title', cr.title, 'due_on', oc.due_on),
    'compliance-due:' || oc.id || ':' || oc.due_on
  from public.organization_compliance oc
  join public.compliance_requirements cr on cr.id = oc.requirement_id
  join public.user_organization_roles r on r.organization_id = oc.organization_id and r.status = 'active'
  join public.roles ro on ro.id = r.role_id and ro.permissions ? 'legal.write'
  where oc.status = 'todo' and oc.due_on is not null and oc.due_on <= current_date + 30
    and (p_item is null or oc.id = p_item)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
select cron.schedule('notify-compliance-due', '15 5 * * *', 'select private.notify_compliance_due()');

-- M09-04 : ouverture d'une demande de conseil.
create function public.open_legal_request(p_org uuid, p_subject text, p_description text, p_priority text default 'normal')
returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); v_id uuid;
begin
  if not private.has_permission(p_org, 'legal.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.legal_requests (organization_id, requested_by, subject, description, priority)
  values (p_org, uid, btrim(p_subject), btrim(p_description), p_priority)
  returning id into v_id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (p_org, uid, 'legal.request_opened', 'legal_request', v_id);
  return v_id;
end;
$$;

-- Statut : l'expert attribué fait avancer (in_progress, answered) ; l'organisation clôture.
create function public.set_legal_request_status(p_request uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); q public.legal_requests;
begin
  select * into q from public.legal_requests where id = p_request;
  if q.id is null or q.status = 'closed' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status = 'closed' then
    if not private.has_permission(q.organization_id, 'legal.write') then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  elsif p_status in ('in_progress', 'answered') then
    if q.professional_id is null or q.professional_id is distinct from private.my_professional_id() then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  else
    raise exception 'invalid status' using errcode = '22023';
  end if;
  update public.legal_requests
  set status = p_status, closed_at = case when p_status = 'closed' then now() end
  where id = p_request;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (q.organization_id, uid, 'legal.request_' || p_status, 'legal_request', p_request);
end;
$$;

-- Demandes de l'organisation avec la spécialité de l'expert attribué (sans ses données personnelles).
create function public.list_legal_requests(p_org uuid)
returns table (id uuid, subject text, status text, priority text, opened_at timestamptz,
  closed_at timestamptz, professional_specialty text, assigned boolean)
language sql stable security definer set search_path = '' as $$
  select q.id, q.subject, q.status, q.priority, q.opened_at, q.closed_at, p.specialty, q.professional_id is not null
  from public.legal_requests q
  left join public.professionals p on p.id = q.professional_id
  where q.organization_id = p_org and private.has_permission(p_org, 'legal.write')
  order by q.opened_at desc
  limit 100;
$$;

-- Un message de l'expert avertit l'organisation ; un message de l'organisation avertit l'expert.
create function private.legal_message_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q public.legal_requests;
begin
  select * into q from public.legal_requests where id = new.legal_request_id;
  insert into public.notifications (user_id, organization_id, type, payload, dedupe_key)
  select r.user_id, q.organization_id, 'legal.message',
    jsonb_build_object('request_id', q.id, 'subject', q.subject), 'legal-msg:' || new.id
  from public.user_organization_roles r
  join public.roles ro on ro.id = r.role_id and ro.permissions ? 'legal.write'
  where r.organization_id = q.organization_id and r.status = 'active' and r.user_id <> new.sender_id
  union
  select p.user_id, q.organization_id, 'legal.message',
    jsonb_build_object('request_id', q.id, 'subject', q.subject), 'legal-msg:' || new.id
  from public.professionals p
  where p.id = q.professional_id and p.user_id <> new.sender_id
  on conflict (user_id, dedupe_key) do nothing;
  return null;
end;
$$;
create trigger legal_request_messages_notify after insert on public.legal_request_messages
  for each row execute function private.legal_message_notify();

revoke all on function private.in_user_country(uuid), private.my_professional_id(),
  private.can_use_legal_request(uuid), private.notify_compliance_due(uuid),
  private.legal_message_notify() from public, anon;
grant execute on function private.in_user_country(uuid), private.my_professional_id(),
  private.can_use_legal_request(uuid) to authenticated;
revoke all on function public.sync_compliance(uuid), public.set_compliance_due(uuid, date),
  public.complete_compliance(uuid, uuid, boolean), public.open_legal_request(uuid, text, text, text),
  public.set_legal_request_status(uuid, text), public.list_legal_requests(uuid) from public, anon;
grant execute on function public.sync_compliance(uuid), public.set_compliance_due(uuid, date),
  public.complete_compliance(uuid, uuid, boolean), public.open_legal_request(uuid, text, text, text),
  public.set_legal_request_status(uuid, text), public.list_legal_requests(uuid) to authenticated;
