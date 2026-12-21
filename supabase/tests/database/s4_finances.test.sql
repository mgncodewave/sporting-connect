-- S4 : comptes, écritures, cotisations, paiements, reçus. Réf. : M06-01 à M06-05, M06-07.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a0000000-0000-0000-0000-00000000000a', 'alice@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-00000000000b', 'bruno@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-00000000000c', 'coach@test.local', now(), '{"first_name":"Carl"}', 'authenticated', 'authenticated'),
  ('d0000000-0000-0000-0000-00000000000d', 'treso@test.local', now(), '{"first_name":"Dina"}', 'authenticated', 'authenticated'),
  ('e0000000-0000-0000-0000-00000000000e', 'player@test.local', now(), '{"first_name":"Eli"}', 'authenticated', 'authenticated');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated;
create function pg_temp.as_user(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.id(text) to authenticated;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into ctx values ('org', public.create_organization('club', 'AS Tests', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
insert into ctx select 'm1', public.create_member(pg_temp.id('org'), '{"first_name":"Awa","last_name":"Ndong"}');
insert into ctx select 'm2', public.create_member(pg_temp.id('org'), '{"first_name":"Paul","last_name":"Mba"}');
insert into ctx select 'm3', public.create_member(pg_temp.id('org'), '{"first_name":"Eli","last_name":"Obiang"}');
insert into public.seasons (organization_id, label, starts_on, ends_on) values (pg_temp.id('org'), '2026-2027', '2026-09-01', '2027-06-30');
insert into ctx select 's1', id from public.seasons;

-- Autre club (Bruno) pour l'isolation.
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
insert into ctx values ('org_b', public.create_organization('club', 'FC Autre', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
insert into public.financial_accounts (organization_id, name, type) values (pg_temp.id('org_b'), 'Caisse B', 'cash');
insert into ctx select 'acc_b', id from public.financial_accounts;

reset role;
insert into public.user_organization_roles (user_id, organization_id, role_id, status)
select u, pg_temp.id('org'), (select id from public.roles where code = r and organization_id is null), 'active'
from (values ('c0000000-0000-0000-0000-00000000000c'::uuid, 'coach'), ('d0000000-0000-0000-0000-00000000000d'::uuid, 'treasurer'),
             ('e0000000-0000-0000-0000-00000000000e'::uuid, 'member')) v(u, r);
update public.members set user_id = 'e0000000-0000-0000-0000-00000000000e' where id = pg_temp.id('m3');
set local role authenticated;

-- ===== M06-01 Comptes =====
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d', 'aal1');
insert into public.financial_accounts (organization_id, name, type, currency_code, opening_balance)
values (pg_temp.id('org'), 'Caisse', 'cash', 'EUR', 50000);
insert into ctx select 'acc', id from public.financial_accounts where name = 'Caisse';
select is((select currency_code from public.financial_accounts where id = pg_temp.id('acc')), 'XAF',
  'an account always takes the organization currency');
select is((select count(*)::int from public.financial_accounts), 1, 'treasurer sees only the accounts of his club');
select throws_ok($$ delete from public.financial_accounts $$, '42501', null, 'an account cannot be deleted');

-- ===== M06-02 Écritures =====
insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, created_by)
values (pg_temp.id('org'), pg_temp.id('acc'), (select id from public.transaction_categories where code = 'equipment'),
  'expense', 15000, '2026-09-10', 'd0000000-0000-0000-0000-00000000000d');
insert into ctx select 'tx', id from public.transactions;
select is((select balance from public.account_balances where id = pg_temp.id('acc')), 35000.00::numeric, 'balance = opening balance - expense');
select throws_ok($$ insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, created_by)
  values (pg_temp.id('org'), pg_temp.id('acc'), (select id from public.transaction_categories where code = 'equipment'),
  'income', 100, '2026-09-10', 'd0000000-0000-0000-0000-00000000000d') $$, '23514', null, 'a category keeps its direction');
select throws_ok($$ update public.transactions set amount = 1 $$, '42501', null, 'an entry cannot be modified');
select throws_ok($$ delete from public.transactions $$, '42501', null, 'an entry cannot be deleted');
select throws_ok($$ insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, created_by)
  values (pg_temp.id('org'), pg_temp.id('acc'), (select id from public.transaction_categories where code = 'equipment'),
  'expense', 10, '2026-09-10', 'a0000000-0000-0000-0000-00000000000a') $$, '42501', null, 'an entry is signed by its real author');
select throws_ok($$ insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, created_by)
  values (pg_temp.id('org'), pg_temp.id('acc_b'), (select id from public.transaction_categories where code = 'equipment'),
  'expense', 10, '2026-09-10', 'd0000000-0000-0000-0000-00000000000d') $$, '23503', null, 'an entry cannot use the account of another club');
insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, reversal_of, created_by)
values (pg_temp.id('org'), pg_temp.id('acc'), (select id from public.transaction_categories where code = 'equipment'),
  'income', 15000, '2026-09-11', pg_temp.id('tx'), 'd0000000-0000-0000-0000-00000000000d');
select is((select balance from public.account_balances where id = pg_temp.id('acc')), 50000.00::numeric, 'a reversal cancels the entry');
select throws_ok($$ insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, reversal_of, created_by)
  values (pg_temp.id('org'), pg_temp.id('acc'), (select id from public.transaction_categories where code = 'equipment'),
  'income', 15000, '2026-09-11', pg_temp.id('tx'), 'd0000000-0000-0000-0000-00000000000d') $$, '23505', null, 'an entry is reversed only once');

-- ===== M06-03 Cotisations =====
insert into public.fee_plans (organization_id, season_id, name, amount, due_date)
values (pg_temp.id('org'), pg_temp.id('s1'), 'Cotisation annuelle', 25000, '2026-10-31');
insert into ctx select 'plan', id from public.fee_plans;
select is(public.generate_member_fees(pg_temp.id('plan')), 3, 'fees are generated for every active member');
select is(public.generate_member_fees(pg_temp.id('plan')), 0, 'generating twice adds nobody');
insert into ctx select 'fee', id from public.member_fees where member_id = pg_temp.id('m1');
select throws_ok($$ update public.member_fees set amount_paid = 25000 $$, '42501', null, 'the paid amount is never written directly');
update public.member_fees set status = 'paid' where id = pg_temp.id('fee');
select is((select status from public.member_fees where id = pg_temp.id('fee')), 'pending', 'a fee cannot be marked paid without a payment');

-- ===== M06-04 / M06-05 Encaissement =====
insert into ctx select 'pay1', public.record_payment(pg_temp.id('fee'), pg_temp.id('acc'), 10000, 'mobile_money', '2026-09-15', 'AM-123');
select is((select status || ':' || amount_paid from public.member_fees where id = pg_temp.id('fee')), 'partial:10000.00', 'a partial payment updates the fee');
insert into ctx select 'pay2', public.record_payment(pg_temp.id('fee'), pg_temp.id('acc'), 15000, 'cash', '2026-09-20');
select is((select status from public.member_fees where id = pg_temp.id('fee')), 'paid', 'the balance completes the fee');
select is((select string_agg(receipt_number, ',' order by receipt_number) from public.payments), 'R2026-00001,R2026-00002',
  'receipts are numbered in sequence');
select is((select balance from public.account_balances where id = pg_temp.id('acc')), 75000.00::numeric, 'payments are booked as income on the account');
select throws_ok($$ select public.record_payment(pg_temp.id('fee'), pg_temp.id('acc'), 1, 'cash', '2026-09-20') $$,
  '22023', null, 'a payment cannot exceed the amount due');
select throws_ok($$ insert into public.transactions (organization_id, account_id, category_id, direction, amount, occurred_on, reversal_of, created_by)
  select organization_id, account_id, category_id, 'expense', amount, '2026-09-21', id, 'd0000000-0000-0000-0000-00000000000d'
  from public.transactions where id = (select transaction_id from public.payments where id = pg_temp.id('pay2')) $$,
  '23514', null, 'a fee payment entry cannot be reversed alone');

-- Coach : aucun accès aux finances.
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c', 'aal1');
select is((select count(*)::int from public.transactions) + (select count(*)::int from public.member_fees), 0, 'a coach sees no finance data');
select throws_ok($$ select public.record_payment((select v::uuid from ctx where k = 'fee'), (select v::uuid from ctx where k = 'acc'), 1, 'cash', '2026-09-20') $$,
  '42501', null, 'a coach cannot record a payment');

-- Membre relié à un compte : ses propres cotisations seulement.
select pg_temp.as_user('e0000000-0000-0000-0000-00000000000e', 'aal1');
select is((select count(*)::int from public.member_fees), 1, 'a member sees only his own fee');

select * from finish();
rollback;
