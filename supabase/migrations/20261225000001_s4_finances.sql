-- =============================================================================
-- Sprint S4 — Finances : comptes, catégories, écritures, cotisations, paiements, reçus
-- Exigences : M06-01 à M06-05, M06-07. Modèle : docs/03_modele_donnees_uml.md (D4).
-- Écarts documentés : catégories système identifiées par un code (libellé traduit, exportable) ;
-- écritures en ajout seul (correction par contre-passation, reversal_of) ; payments.organization_id
-- pour la RLS ; une seule devise par organisation en V1 (multi-devises : M06-11, V2).
-- =============================================================================

alter table public.organizations add column receipt_seq integer not null default 0 check (receipt_seq >= 0);

-- ---------------------------------------------------------------------------
-- financial_accounts (M06-01)
-- ---------------------------------------------------------------------------
create table public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  type text not null check (type in ('cash', 'bank', 'mobile_money', 'other')),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  opening_balance numeric(14, 2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, name)
);
create trigger financial_accounts_updated_at before update on public.financial_accounts
  for each row execute function private.set_updated_at();

-- V1 : la devise du compte est celle de l'organisation, jamais celle envoyée par le client.
create function private.account_currency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select currency_code into new.currency_code from public.organizations where id = new.organization_id;
  return new;
end;
$$;
create trigger financial_accounts_currency before insert on public.financial_accounts
  for each row execute function private.account_currency();

-- ---------------------------------------------------------------------------
-- transaction_categories (M06-02) : système (organization_id null, code traduit) ou propres au club
-- ---------------------------------------------------------------------------
create table public.transaction_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete cascade,
  code text unique check (code ~ '^[a-z_]{2,40}$'),
  name text check (char_length(btrim(name)) between 2 and 80),
  direction text not null check (direction in ('income', 'expense')),
  created_at timestamptz not null default now(),
  check ((organization_id is null) = (code is not null)),
  check (code is not null or name is not null),
  unique (organization_id, name)
);
create index transaction_categories_org_idx on public.transaction_categories (organization_id);

insert into public.transaction_categories (code, direction) values
  ('fees', 'income'), ('donations', 'income'), ('grants', 'income'), ('sponsorship', 'income'),
  ('ticketing', 'income'), ('other_income', 'income'),
  ('equipment', 'expense'), ('travel', 'expense'), ('licenses', 'expense'), ('facilities', 'expense'),
  ('staff', 'expense'), ('bank_fees', 'expense'), ('other_expense', 'expense');

-- ---------------------------------------------------------------------------
-- transactions (M06-02) : ajout seul
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  account_id uuid not null,
  category_id uuid not null references public.transaction_categories (id),
  season_id uuid,
  direction text not null check (direction in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount > 0 and amount < 1000000000000),
  occurred_on date not null,
  counterparty text check (char_length(counterparty) <= 120),
  description text check (char_length(description) <= 300),
  reversal_of uuid unique,
  receipt_document_id uuid, -- FK vers documents ajoutée en S5
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (account_id, organization_id) references public.financial_accounts (id, organization_id),
  foreign key (season_id, organization_id) references public.seasons (id, organization_id) on delete set null (season_id),
  foreign key (reversal_of, organization_id) references public.transactions (id, organization_id)
);
create index transactions_org_date_idx on public.transactions (organization_id, occurred_on desc);
create index transactions_account_idx on public.transactions (account_id);
create index transactions_category_idx on public.transactions (category_id);
create index transactions_season_idx on public.transactions (season_id);
create index transactions_created_by_idx on public.transactions (created_by);

-- Contrôle d'intégrité : catégorie visible par l'organisation et de même sens ; contre-passation
-- = même compte, catégorie et montant, sens opposé, une seule fois (unique), jamais d'une contre-passation.
create function private.transaction_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.transaction_categories;
  o public.transactions;
begin
  select * into c from public.transaction_categories where id = new.category_id;
  if c.organization_id is distinct from null and c.organization_id <> new.organization_id
     or (new.reversal_of is null and c.direction <> new.direction) then
    raise exception 'invalid category' using errcode = '23514', constraint = 'transactions_category';
  end if;
  if new.reversal_of is not null then
    select * into o from public.transactions where id = new.reversal_of and organization_id = new.organization_id;
    if not found or o.reversal_of is not null or o.direction = new.direction
       or o.amount <> new.amount or o.account_id <> new.account_id or o.category_id <> new.category_id then
      raise exception 'invalid reversal' using errcode = '23514', constraint = 'transactions_reversal';
    end if;
    -- Une écriture d'encaissement de cotisation ne se contre-passe pas seule (le reçu resterait valide).
    if exists (select 1 from public.payments where transaction_id = new.reversal_of) then
      raise exception 'payment entry' using errcode = '23514', constraint = 'transactions_reversal';
    end if;
  end if;
  return new;
end;
$$;
create trigger transactions_guard before insert on public.transactions
  for each row execute function private.transaction_guard();

-- ---------------------------------------------------------------------------
-- fee_plans, member_fees (M06-03, M06-04)
-- ---------------------------------------------------------------------------
create table public.fee_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  season_id uuid not null,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  amount numeric(14, 2) not null check (amount > 0 and amount < 1000000000000),
  category text check (char_length(category) <= 50),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, season_id, name),
  foreign key (season_id, organization_id) references public.seasons (id, organization_id) on delete cascade
);
create index fee_plans_season_idx on public.fee_plans (season_id);
create trigger fee_plans_updated_at before update on public.fee_plans
  for each row execute function private.set_updated_at();

create table public.member_fees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_id uuid not null,
  fee_plan_id uuid not null,
  amount_due numeric(14, 2) not null check (amount_due > 0),
  amount_paid numeric(14, 2) not null default 0 check (amount_paid >= 0),
  status text not null default 'pending' check (status in ('pending', 'partial', 'paid', 'cancelled')),
  due_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (amount_paid <= amount_due),
  unique (id, organization_id),
  unique (fee_plan_id, member_id),
  foreign key (member_id, organization_id) references public.members (id, organization_id) on delete cascade,
  foreign key (fee_plan_id, organization_id) references public.fee_plans (id, organization_id) on delete cascade
);
create index member_fees_org_status_idx on public.member_fees (organization_id, status, due_date);
create index member_fees_member_idx on public.member_fees (member_id);
create trigger member_fees_updated_at before update on public.member_fees
  for each row execute function private.set_updated_at();

-- Le statut découle des montants (sauf annulation) : impossible de marquer « payé » sans paiement.
create function private.member_fee_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'cancelled' then
    if new.amount_paid > 0 then
      raise exception 'paid fee cannot be cancelled' using errcode = '23514', constraint = 'member_fees_cancel';
    end if;
    return new;
  end if;
  new.status := case when new.amount_paid = 0 then 'pending'
                     when new.amount_paid < new.amount_due then 'partial' else 'paid' end;
  return new;
end;
$$;
create trigger member_fees_status before insert or update on public.member_fees
  for each row execute function private.member_fee_status();

-- ---------------------------------------------------------------------------
-- payments (M06-04, M06-05) : créés uniquement par record_payment
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_fee_id uuid not null,
  transaction_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  method text not null check (method in ('cash', 'bank_transfer', 'mobile_money', 'card', 'cheque', 'other')),
  provider_ref text check (char_length(provider_ref) <= 80),
  paid_at timestamptz not null,
  receipt_number text not null,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (organization_id, receipt_number),
  foreign key (member_fee_id, organization_id) references public.member_fees (id, organization_id),
  foreign key (transaction_id, organization_id) references public.transactions (id, organization_id)
);
create index payments_member_fee_idx on public.payments (member_fee_id);
create index payments_transaction_idx on public.payments (transaction_id);
create index payments_created_by_idx on public.payments (created_by);

revoke all on function private.account_currency(), private.transaction_guard(), private.member_fee_status()
  from public, anon;

-- Soldes (M06-01, M06-07) : la RLS des tables sous-jacentes s'applique (security_invoker).
create view public.account_balances with (security_invoker = true) as
select a.id, a.organization_id, a.name, a.type, a.currency_code, a.is_active, a.opening_balance,
  a.opening_balance + coalesce(sum(case t.direction when 'income' then t.amount else -t.amount end), 0) as balance
from public.financial_accounts a
left join public.transactions t on t.account_id = a.id
group by a.id;

-- ---------------------------------------------------------------------------
-- RLS : finance.read pour consulter, finance.write pour écrire ; un membre relié à un compte
-- voit ses propres cotisations et paiements.
-- ---------------------------------------------------------------------------
alter table public.financial_accounts enable row level security;
alter table public.financial_accounts force row level security;
alter table public.transaction_categories enable row level security;
alter table public.transaction_categories force row level security;
alter table public.transactions enable row level security;
alter table public.transactions force row level security;
alter table public.fee_plans enable row level security;
alter table public.fee_plans force row level security;
alter table public.member_fees enable row level security;
alter table public.member_fees force row level security;
alter table public.payments enable row level security;
alter table public.payments force row level security;

revoke all on public.financial_accounts, public.transaction_categories, public.transactions, public.fee_plans,
  public.member_fees, public.payments, public.account_balances from anon, authenticated;

grant select on public.account_balances to authenticated;

grant select, insert on public.financial_accounts to authenticated;
grant update (name, is_active) on public.financial_accounts to authenticated;
create policy accounts_select on public.financial_accounts for select to authenticated
  using (private.has_permission(organization_id, 'finance.read'));
create policy accounts_insert on public.financial_accounts for insert to authenticated
  with check (private.has_permission(organization_id, 'finance.write'));
create policy accounts_update on public.financial_accounts for update to authenticated
  using (private.has_permission(organization_id, 'finance.write'))
  with check (private.has_permission(organization_id, 'finance.write'));
-- Pas de DELETE : un compte avec des écritures se désactive (is_active).

grant select, insert, delete on public.transaction_categories to authenticated;
create policy categories_select on public.transaction_categories for select to authenticated
  using (organization_id is null or private.has_permission(organization_id, 'finance.read'));
create policy categories_insert on public.transaction_categories for insert to authenticated
  with check (organization_id is not null and private.has_permission(organization_id, 'finance.write'));
create policy categories_delete on public.transaction_categories for delete to authenticated
  using (organization_id is not null and private.has_permission(organization_id, 'finance.write'));

-- Écritures : ni UPDATE ni DELETE (intégrité) ; correction par contre-passation.
grant select, insert on public.transactions to authenticated;
create policy transactions_select on public.transactions for select to authenticated
  using (private.has_permission(organization_id, 'finance.read'));
create policy transactions_insert on public.transactions for insert to authenticated
  with check (private.has_permission(organization_id, 'finance.write') and created_by = (select auth.uid()));

grant select, insert, delete on public.fee_plans to authenticated;
grant update (name, amount, category, due_date) on public.fee_plans to authenticated;
create policy fee_plans_select on public.fee_plans for select to authenticated
  using (private.has_permission(organization_id, 'finance.read'));
create policy fee_plans_insert on public.fee_plans for insert to authenticated
  with check (private.has_permission(organization_id, 'finance.write'));
create policy fee_plans_update on public.fee_plans for update to authenticated
  using (private.has_permission(organization_id, 'finance.write'))
  with check (private.has_permission(organization_id, 'finance.write'));
create policy fee_plans_delete on public.fee_plans for delete to authenticated
  using (private.has_permission(organization_id, 'finance.write')
    and not exists (select 1 from public.member_fees f where f.fee_plan_id = fee_plans.id and f.amount_paid > 0));

-- amount_paid n'est jamais écrit par le client : seulement par record_payment.
grant select on public.member_fees to authenticated;
grant insert (organization_id, member_id, fee_plan_id, amount_due, due_date) on public.member_fees to authenticated;
grant update (amount_due, due_date, status) on public.member_fees to authenticated;
create policy member_fees_select on public.member_fees for select to authenticated
  using (private.has_permission(organization_id, 'finance.read') or private.is_own_member(member_id));
create policy member_fees_insert on public.member_fees for insert to authenticated
  with check (private.has_permission(organization_id, 'finance.write'));
create policy member_fees_update on public.member_fees for update to authenticated
  using (private.has_permission(organization_id, 'finance.write'))
  with check (private.has_permission(organization_id, 'finance.write'));

grant select on public.payments to authenticated;
create policy payments_select on public.payments for select to authenticated
  using (private.has_permission(organization_id, 'finance.read')
    or exists (select 1 from public.member_fees f where f.id = member_fee_id and private.is_own_member(f.member_id)));

-- ---------------------------------------------------------------------------
-- Fonctions métier
-- ---------------------------------------------------------------------------

-- M06-03 : appels de cotisation pour les membres actifs (ou l'effectif actif d'une équipe). Idempotent.
create function public.generate_member_fees(p_fee_plan_id uuid, p_team_id uuid default null) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  p public.fee_plans;
  v_count integer;
begin
  select * into p from public.fee_plans where id = p_fee_plan_id;
  if not found or not private.has_permission(p.organization_id, 'finance.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.member_fees (organization_id, member_id, fee_plan_id, amount_due, due_date)
  select p.organization_id, m.id, p.id, p.amount, coalesce(p.due_date, current_date)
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

-- M06-04 / M06-05 : encaissement atomique (paiement + écriture de recette + n° de reçu + statut).
-- security definer : seul chemin d'écriture de payments et de amount_paid ; droits vérifiés ici.
create function public.record_payment(p_member_fee_id uuid, p_account_id uuid, p_amount numeric,
  p_method text, p_paid_on date, p_provider_ref text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  f public.member_fees;
  v_plan public.fee_plans;
  v_member text;
  v_seq integer;
  v_tx uuid;
  v_id uuid;
begin
  select * into f from public.member_fees where id = p_member_fee_id for update;
  if not found or not private.has_permission(f.organization_id, 'finance.write') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if f.status = 'cancelled' or p_amount is null or p_amount <= 0 or p_amount > f.amount_due - f.amount_paid
     or scale(p_amount) > 2 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
  if p_paid_on is null or p_paid_on > current_date + 1 then
    raise exception 'invalid date' using errcode = '22023';
  end if;
  if not exists (select 1 from public.financial_accounts
                 where id = p_account_id and organization_id = f.organization_id and is_active) then
    raise exception 'invalid account' using errcode = '22023';
  end if;

  select * into v_plan from public.fee_plans where id = f.fee_plan_id;
  select last_name || ' ' || first_name into v_member from public.members where id = f.member_id;

  insert into public.transactions (organization_id, account_id, category_id, season_id, direction, amount,
    occurred_on, counterparty, description, created_by)
  values (f.organization_id, p_account_id,
    (select id from public.transaction_categories where code = 'fees'), v_plan.season_id, 'income', p_amount,
    p_paid_on, left(v_member, 120), left(v_plan.name, 300), uid)
  returning id into v_tx;

  update public.organizations set receipt_seq = receipt_seq + 1 where id = f.organization_id
    returning receipt_seq into v_seq;

  insert into public.payments (organization_id, member_fee_id, transaction_id, amount, method, provider_ref,
    paid_at, receipt_number, created_by)
  values (f.organization_id, f.id, v_tx, p_amount, p_method, nullif(btrim(p_provider_ref), ''),
    p_paid_on::timestamptz, 'R' || to_char(p_paid_on, 'YYYY') || '-' || lpad(v_seq::text, 5, '0'), uid)
  returning id into v_id;

  update public.member_fees set amount_paid = amount_paid + p_amount where id = f.id;

  perform public.log_audit_event('payment.recorded', f.organization_id, 'payment', v_id,
    jsonb_build_object('method', p_method));
  return v_id;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.generate_member_fees(uuid, uuid)',
    'public.record_payment(uuid, uuid, numeric, text, date, text)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
