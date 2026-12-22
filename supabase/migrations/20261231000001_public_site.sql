-- =============================================================================
-- Site vitrine public : formules affichées aux visiteurs, référentiel des disciplines lisible
-- pour le filtre de l'annuaire public, messages du formulaire de contact (lus au back-office).
-- L'annuaire public réutilise search_directory (S6) : seules les organisations « publiques » y figurent.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Page Tarifs : champs publics des formules. Prix null = « Tarif à venir » (jamais de prix inventé).
-- ---------------------------------------------------------------------------
create function public.list_public_plans()
returns table (code text, price_monthly numeric, price_yearly numeric, currency_code text, members_max integer)
language sql stable security definer set search_path = '' as $$
  select p.code, p.price_monthly, p.price_yearly, p.currency_code,
    (select f.limit_value from public.plan_features f where f.plan_id = p.id and f.feature_key = 'members.max')
  from public.plans p
  where p.is_public
  order by p.sort_order, p.code;
$$;

-- ---------------------------------------------------------------------------
-- Disciplines : référentiel sans donnée personnelle, lisible des visiteurs (filtre de l'annuaire).
-- ---------------------------------------------------------------------------
grant select on public.disciplines to anon;
create policy disciplines_select_anon on public.disciplines for select to anon using (true);

-- ---------------------------------------------------------------------------
-- Messages de contact : écrits par le serveur (clé secrète, après limitation des envois),
-- lus et traités par les administrateurs de la plateforme. Aucun accès direct des clients.
-- ---------------------------------------------------------------------------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) between 6 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  organization text check (organization is null or char_length(organization) between 2 and 150),
  message text not null check (char_length(message) between 10 and 2000),
  handled_at timestamptz,
  handled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);
create index contact_messages_handled_by_idx on public.contact_messages (handled_by);
alter table public.contact_messages enable row level security;
alter table public.contact_messages force row level security;
revoke all on public.contact_messages from anon, authenticated;
-- Pas de policy : toute lecture ou écriture passe par les fonctions ci-dessous.

create function public.submit_contact_message(p_name text, p_email text, p_organization text, p_message text)
returns void
language sql security definer set search_path = '' as $$
  insert into public.contact_messages (name, email, organization, message)
  values (btrim(p_name), lower(btrim(p_email)), nullif(btrim(p_organization), ''), btrim(p_message));
$$;

create function public.admin_contact_messages()
returns table (id uuid, name text, email text, organization text, message text, created_at timestamptz,
  handled_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
    select m.id, m.name, m.email, m.organization, m.message, m.created_at, m.handled_at
    from public.contact_messages m
    order by (m.handled_at is not null), m.created_at desc
    limit 200;
end;
$$;

create function public.admin_handle_contact_message(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_platform_admin();
begin
  update public.contact_messages set handled_at = now(), handled_by = uid where id = p_id and handled_at is null;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
end;
$$;

-- Minimisation : un message traité est supprimé après un an.
select cron.schedule('purge-contact-messages', '0 3 * * *',
  $$delete from public.contact_messages where handled_at < now() - interval '1 year'$$);

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------
revoke all on function public.list_public_plans(), public.submit_contact_message(text, text, text, text),
  public.admin_contact_messages(), public.admin_handle_contact_message(uuid)
  from public, anon, authenticated;
grant execute on function public.list_public_plans() to anon, authenticated;
grant execute on function public.admin_contact_messages(), public.admin_handle_contact_message(uuid) to authenticated;
grant execute on function public.submit_contact_message(text, text, text, text) to service_role;
