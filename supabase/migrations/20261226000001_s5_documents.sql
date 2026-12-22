-- =============================================================================
-- Sprint S5 — Documents (dossiers, versions, partage, expirations) et notifications in-app
-- Exigences : M07-01 à M07-07, M10-01 (in-app). Modèle : docs/03_modele_donnees_uml.md (D5).
-- Écarts documentés (ADR 007) : tags en text[] (au lieu de document_tags/links) ; partage par lien
-- stocké sous forme d'empreinte du jeton (jamais le jeton) ; statut d'analyse antivirus par version ;
-- notifications dédoublonnées par dedupe_key.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Stockage : bucket privé, 10 Mo, types en liste blanche (le contenu réel est revérifié par le serveur).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/csv',
  'application/msword', 'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

create function private.try_uuid(v text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return v::uuid;
exception when others then
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- document_folders (M07-02)
-- ---------------------------------------------------------------------------
create table public.document_folders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  parent_id uuid,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  category text not null default 'other'
    check (category in ('statutes', 'minutes', 'finance', 'licenses', 'insurance', 'other')),
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  unique nulls not distinct (organization_id, parent_id, name),
  foreign key (parent_id, organization_id) references public.document_folders (id, organization_id) on delete cascade
);
create index document_folders_parent_idx on public.document_folders (parent_id);

-- ---------------------------------------------------------------------------
-- documents (M07-01, M07-03)
-- ---------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  folder_id uuid,
  member_id uuid,
  title text not null check (char_length(btrim(title)) between 2 and 150),
  doc_type text not null default 'other' check (doc_type in ('statutes', 'minutes', 'financial', 'receipt',
    'license', 'insurance', 'certificate', 'id_document', 'other')),
  -- members : tous les membres ; staff : documents.read ; restricted : documents.write + rôles partagés.
  confidentiality text not null default 'staff' check (confidentiality in ('members', 'staff', 'restricted')),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  expires_on date,
  current_version_id uuid,
  uploaded_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (folder_id, organization_id) references public.document_folders (id, organization_id) on delete set null (folder_id),
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade
);
create index documents_org_idx on public.documents (organization_id, updated_at desc);
create index documents_folder_idx on public.documents (folder_id);
create index documents_member_idx on public.documents (member_id);
create index documents_expires_idx on public.documents (expires_on) where expires_on is not null;
create index documents_tags_idx on public.documents using gin (tags);
create index documents_uploaded_by_idx on public.documents (uploaded_by);
create trigger documents_updated_at before update on public.documents
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- document_versions (M07-04) : ajout seul, empreinte SHA-256, statut d'analyse
-- ---------------------------------------------------------------------------
create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  document_id uuid not null,
  version_no integer not null,
  storage_path text not null unique check (char_length(storage_path) <= 300),
  original_name text not null check (char_length(original_name) between 1 and 200),
  mime_type text not null check (char_length(mime_type) <= 120),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  checksum text not null check (checksum ~ '^[0-9a-f]{64}$'),
  -- pending : bloqué jusqu'à validation par un gestionnaire (ou un antivirus plus tard) ; infected : bloqué définitivement.
  scan_status text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (document_id, version_no),
  foreign key (document_id, organization_id) references public.documents (id, organization_id) on delete cascade
);
create index document_versions_org_idx on public.document_versions (organization_id);
create index document_versions_created_by_idx on public.document_versions (created_by);
create index document_versions_reviewed_by_idx on public.document_versions (reviewed_by);

alter table public.documents add constraint documents_current_version_fk
  foreign key (current_version_id) references public.document_versions (id) on delete set null;
create index documents_current_version_idx on public.documents (current_version_id);

-- Numéro de version calculé par la base ; le fichier doit être rangé sous le dossier de l'organisation.
create function private.document_version_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.storage_path not like new.organization_id::text || '/%' or new.storage_path like '%..%' then
    raise exception 'invalid storage path' using errcode = '23514', constraint = 'document_versions_path';
  end if;
  perform 1 from public.documents where id = new.document_id for update;
  select coalesce(max(version_no), 0) + 1 into new.version_no
  from public.document_versions where document_id = new.document_id;
  return new;
end;
$$;
create trigger document_versions_before before insert on public.document_versions
  for each row execute function private.document_version_before();

create function private.document_version_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.documents set current_version_id = new.id where id = new.document_id;
  return null;
end;
$$;
create trigger document_versions_after after insert on public.document_versions
  for each row execute function private.document_version_after();

-- ---------------------------------------------------------------------------
-- document_shares (M07-05) : partage à un rôle, ou lien temporaire (empreinte du jeton seulement)
-- ---------------------------------------------------------------------------
create table public.document_shares (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  document_id uuid not null,
  role_id uuid references public.roles (id) on delete cascade,
  token_hash text unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  check ((role_id is null) <> (token_hash is null)),
  check (token_hash is null or (expires_at is not null and expires_at <= created_at + interval '30 days')),
  unique nulls not distinct (document_id, role_id, token_hash),
  foreign key (document_id, organization_id) references public.documents (id, organization_id) on delete cascade
);
create index document_shares_document_idx on public.document_shares (document_id);
create index document_shares_role_idx on public.document_shares (role_id);
create index document_shares_org_idx on public.document_shares (organization_id);
create index document_shares_created_by_idx on public.document_shares (created_by);

-- Qui peut lire un document (M07-03 confidentialité, M07-05 partage par rôle).
create function private.can_read_document(p_org uuid, p_doc uuid, p_conf text, p_type text, p_member uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (p_member is not null and private.is_own_member(p_member))
    or (private.is_org_member(p_org) and (
      p_conf = 'members'
      or (p_conf = 'staff' and private.has_permission(p_org, 'documents.read'))
      or private.has_permission(p_org, 'documents.write')
      or (p_type = 'receipt' and private.has_permission(p_org, 'finance.read'))
      or exists (
        select 1 from public.document_shares s
        join public.user_organization_roles r on r.role_id = s.role_id
        where s.document_id = p_doc and s.revoked_at is null
          and r.user_id = (select auth.uid()) and r.organization_id = p_org and r.status = 'active')));
$$;

-- ---------------------------------------------------------------------------
-- notifications (M10-01, canal in-app ; e-mail après choix du fournisseur SMTP)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  type text not null check (type ~ '^[a-z]+(\.[a-z_]+)+$'),
  payload jsonb not null default '{}'::jsonb,
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'sms')),
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_org_idx on public.notifications (organization_id);

-- M07-07 : alerte aux gestionnaires de documents quand une échéance tombe dans les 30 jours. Idempotent.
create function private.notify_expiring_documents(p_document_id uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  insert into public.notifications (user_id, organization_id, type, payload, dedupe_key)
  select r.user_id, d.organization_id, 'document.expiring',
    jsonb_build_object('document_id', d.id, 'title', d.title, 'expires_on', d.expires_on),
    'doc-expiring:' || d.id || ':' || d.expires_on
  from public.documents d
  join public.user_organization_roles r on r.organization_id = d.organization_id and r.status = 'active'
  join public.roles ro on ro.id = r.role_id and ro.permissions ? 'documents.write'
  where d.expires_on is not null and d.expires_on <= current_date + 30
    and d.expires_on >= current_date - 1
    and (p_document_id is null or d.id = p_document_id)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function private.documents_expiry_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify_expiring_documents(new.id);
  return null;
end;
$$;
create trigger documents_expiry after insert or update of expires_on on public.documents
  for each row when (new.expires_on is not null) execute function private.documents_expiry_trigger();

-- Échéances qui entrent dans la fenêtre de 30 jours : passage quotidien.
create extension if not exists pg_cron;
select cron.schedule('notify-expiring-documents', '0 5 * * *', 'select private.notify_expiring_documents()');

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.document_folders enable row level security;
alter table public.document_folders force row level security;
alter table public.documents enable row level security;
alter table public.documents force row level security;
alter table public.document_versions enable row level security;
alter table public.document_versions force row level security;
alter table public.document_shares enable row level security;
alter table public.document_shares force row level security;
alter table public.notifications enable row level security;
alter table public.notifications force row level security;

revoke all on public.document_folders, public.documents, public.document_versions, public.document_shares,
  public.notifications from anon, authenticated;

grant select, insert, delete on public.document_folders to authenticated;
grant update (name, category) on public.document_folders to authenticated;
create policy folders_select on public.document_folders for select to authenticated
  using (private.is_org_member(organization_id));
create policy folders_insert on public.document_folders for insert to authenticated
  with check (private.has_permission(organization_id, 'documents.write'));
create policy folders_update on public.document_folders for update to authenticated
  using (private.has_permission(organization_id, 'documents.write'))
  with check (private.has_permission(organization_id, 'documents.write'));
create policy folders_delete on public.document_folders for delete to authenticated
  using (private.has_permission(organization_id, 'documents.write'));

grant select, delete on public.documents to authenticated;
grant insert (organization_id, folder_id, member_id, title, doc_type, confidentiality, tags, expires_on, uploaded_by)
  on public.documents to authenticated;
grant update (folder_id, title, doc_type, confidentiality, tags, expires_on) on public.documents to authenticated;
create policy documents_select on public.documents for select to authenticated
  using (private.can_read_document(organization_id, id, confidentiality, doc_type, member_id));
create policy documents_insert on public.documents for insert to authenticated
  with check (private.has_permission(organization_id, 'documents.write') and uploaded_by = (select auth.uid())
    and doc_type <> 'receipt');
create policy documents_update on public.documents for update to authenticated
  using (private.has_permission(organization_id, 'documents.write') and doc_type <> 'receipt')
  with check (private.has_permission(organization_id, 'documents.write') and doc_type <> 'receipt');
create policy documents_delete on public.documents for delete to authenticated
  using (private.has_permission(organization_id, 'documents.write') and doc_type <> 'receipt');

grant select on public.document_versions to authenticated;
grant insert (organization_id, document_id, storage_path, original_name, mime_type, size_bytes, checksum, created_by)
  on public.document_versions to authenticated;
create policy versions_select on public.document_versions for select to authenticated
  using (exists (select 1 from public.documents d where d.id = document_id));
create policy versions_insert on public.document_versions for insert to authenticated
  with check (private.has_permission(organization_id, 'documents.write') and created_by = (select auth.uid())
    and exists (select 1 from public.documents d where d.id = document_id and d.doc_type <> 'receipt'));

grant select, insert on public.document_shares to authenticated;
grant update (revoked_at) on public.document_shares to authenticated;
create policy shares_select on public.document_shares for select to authenticated
  using (private.has_permission(organization_id, 'documents.write'));
create policy shares_insert on public.document_shares for insert to authenticated
  with check (private.has_permission(organization_id, 'documents.write') and created_by = (select auth.uid())
    and revoked_at is null);
create policy shares_update on public.document_shares for update to authenticated
  using (private.has_permission(organization_id, 'documents.write'))
  with check (private.has_permission(organization_id, 'documents.write'));

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Objets du bucket : dépôt sous le dossier de l'organisation (documents.write) ; lecture seulement si la version correspondante est lisible (RLS ci-dessus).
create policy documents_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents'
    and private.has_permission(private.try_uuid((storage.foldername(name))[1]), 'documents.write'));
create policy documents_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents'
    and private.has_permission(private.try_uuid((storage.foldername(name))[1]), 'documents.write'));
create policy documents_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (
    select 1 from public.document_versions v
    where v.storage_path = name
      -- Fichier non validé : seuls les gestionnaires l'ouvrent, pour le vérifier.
      and (v.scan_status = 'clean'
        or (v.scan_status = 'pending' and private.has_permission(v.organization_id, 'documents.write')))));

-- ---------------------------------------------------------------------------
-- Fonctions métier
-- ---------------------------------------------------------------------------

-- M07-05 : lien temporaire. Le jeton n'est jamais stocké ; seul son empreinte l'est. Accès journalisé.
create function public.resolve_document_share(p_token text)
returns table (storage_path text, original_name text, mime_type text, title text)
language plpgsql security definer set search_path = '' as $$
declare
  s public.document_shares;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  select * into s from public.document_shares
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and revoked_at is null and expires_at > now();
  if not found then
    return;
  end if;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (s.organization_id, (select auth.uid()), 'document.share_access', 'document', s.document_id);
  return query
    select v.storage_path, v.original_name, v.mime_type, d.title
    from public.documents d join public.document_versions v on v.document_id = d.id
    where d.id = s.document_id and v.scan_status = 'clean'
    order by v.version_no desc
    limit 1;
end;
$$;

-- Validation d'une version (M07, fiche sécurité §9) : un gestionnaire la libère ou la bloque. Journalisé.
create function public.review_document_version(p_version_id uuid, p_clean boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v public.document_versions;
begin
  select * into v from public.document_versions where id = p_version_id;
  if not found or p_clean is null or not private.has_permission(v.organization_id, 'documents.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v.scan_status <> 'pending' then
    raise exception 'already reviewed' using errcode = '23514', constraint = 'document_versions_review';
  end if;
  update public.document_versions
  set scan_status = case when p_clean then 'clean' else 'infected' end, reviewed_by = uid, reviewed_at = now()
  where id = p_version_id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
  values (v.organization_id, uid, case when p_clean then 'document.approved' else 'document.blocked' end,
    'document_version', v.id);
end;
$$;
revoke all on function public.review_document_version(uuid, boolean) from public, anon;
grant execute on function public.review_document_version(uuid, boolean) to authenticated;

-- Reçus : générés à la demande (S4). Le lien transactions.receipt_document_id est prêt pour un archivage ultérieur.
alter table public.transactions add constraint transactions_receipt_document_fk
  foreign key (receipt_document_id, organization_id) references public.documents (id, organization_id) on delete set null (receipt_document_id);
create index transactions_receipt_document_idx on public.transactions (receipt_document_id);

revoke all on function private.try_uuid(text), private.document_version_before(), private.document_version_after(),
  private.can_read_document(uuid, uuid, text, text, uuid), private.notify_expiring_documents(uuid),
  private.documents_expiry_trigger() from public, anon;
grant execute on function private.try_uuid(text), private.can_read_document(uuid, uuid, text, text, uuid)
  to authenticated;

revoke all on function public.resolve_document_share(text) from public;
grant execute on function public.resolve_document_share(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Correctif S4 : l'échéance par défaut suit le fuseau de l'organisation (current_date est en UTC,
-- ce qui marquait « en retard » une cotisation générée juste après minuit heure locale).
-- ---------------------------------------------------------------------------
create or replace function public.generate_member_fees(p_fee_plan_id uuid, p_team_id uuid default null) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  p public.fee_plans;
  v_today date;
  v_count integer;
begin
  select * into p from public.fee_plans where id = p_fee_plan_id;
  if not found or not private.has_permission(p.organization_id, 'finance.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = p.organization_id;
  insert into public.member_fees (organization_id, member_id, fee_plan_id, amount_due, due_date)
  select p.organization_id, m.id, p.id, p.amount, coalesce(p.due_date, v_today)
  from public.members m
  where m.organization_id = p.organization_id and m.status = 'active'
    and (p_team_id is null or exists (
      select 1 from public.team_members tm
      where tm.team_id = p_team_id and tm.member_id = m.id and tm.left_on is null))
  on conflict (fee_plan_id, member_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
