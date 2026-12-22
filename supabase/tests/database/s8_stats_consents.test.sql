-- S8 : consentements, statistiques masquées, agrégats anonymisés, droits des personnes, budgets.
-- Réf. : M11-01, M11-04, M11-05, M06-06.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a8000000-0000-0000-0000-00000000000a', 'alice8@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b8000000-0000-0000-0000-00000000000b', 'bruno8@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c8000000-0000-0000-0000-00000000000c', 'carl8@test.local', now(), '{"first_name":"Carl"}', 'authenticated', 'authenticated');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated, anon;
create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('a8000000-0000-0000-0000-00000000000a');
insert into ctx values ('a', public.create_organization('club', 'AS Alpha8', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
select pg_temp.as_user('b8000000-0000-0000-0000-00000000000b');
insert into ctx values ('b', public.create_organization('club', 'FC Bravo8', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
reset role;

-- Club A : 6 femmes et 3 hommes actifs ; Carl est le membre M00001 (relié à son compte, simple membre).
insert into public.members (organization_id, member_number, first_name, last_name, gender, birth_date, status, user_id)
select pg_temp.id('a'), 'M' || lpad(i::text, 5, '0'), 'P' || i, 'N' || i,
  case when i <= 6 then 'female' else 'male' end, date '2000-01-01', 'active',
  case when i = 1 then 'c8000000-0000-0000-0000-00000000000c'::uuid end
from generate_series(1, 9) i;
insert into ctx select 'carl', id from public.members where organization_id = pg_temp.id('a') and member_number = 'M00001';
insert into ctx select 'm2', id from public.members where organization_id = pg_temp.id('a') and member_number = 'M00002';
insert into public.members (organization_id, member_number, first_name, last_name, status)
values (pg_temp.id('b'), 'M00001', 'Zed', 'Bravo', 'active');
insert into ctx select 'zed', id from public.members where organization_id = pg_temp.id('b');
insert into public.user_organization_roles (user_id, organization_id, role_id, status)
values ('c8000000-0000-0000-0000-00000000000c', pg_temp.id('a'), (select id from public.roles where code = 'member' and organization_id is null), 'active');
set local role authenticated;

-- ===== M11-04 Consentements =====
select pg_temp.as_user('c8000000-0000-0000-0000-00000000000c');
select lives_ok($$select public.set_consent(pg_temp.id('carl'), 'data_valorisation', true, '2026-12')$$,
  'a person gives consent from their own account');
select is((select source from public.data_consents where member_id = pg_temp.id('carl')), 'self', 'recorded as given by the person');
select throws_ok($$select public.set_consent(pg_temp.id('m2'), 'data_valorisation', true, '2026-12')$$,
  '42501', null, 'a plain member cannot consent for someone else');
select throws_ok($$insert into public.data_consents (organization_id, member_id, purpose, policy_version, source)
  values (pg_temp.id('a'), pg_temp.id('m2'), 'communications', '1', 'self')$$, '42501', null, 'no direct insert of a consent');
select pg_temp.as_user('a8000000-0000-0000-0000-00000000000a');
select lives_ok($$select public.set_consent(pg_temp.id('m2'), 'data_valorisation', true, '2026-12')$$,
  'a manager records a written consent');
select is((select source from public.data_consents where member_id = pg_temp.id('m2')), 'written', 'recorded as a written consent');
select public.set_consent(pg_temp.id('m2'), 'data_valorisation', true, '2026-12');
select is((select count(*)::int from public.data_consents where member_id = pg_temp.id('m2')), 1, 'granting twice keeps one active consent');
select public.set_consent(pg_temp.id('m2'), 'data_valorisation', false, '2026-12');
select is((select count(*)::int from public.data_consents where member_id = pg_temp.id('m2') and revoked_at is not null), 1,
  'revoking keeps the history (revoked_at, no deletion)');
select is((select count(*)::int from public.audit_logs where action in ('consent.granted', 'consent.revoked')
  and organization_id = pg_temp.id('a')), 3, 'each consent change is audited');
select throws_ok($$delete from public.data_consents$$, '42501', null, 'consents can never be deleted');
select pg_temp.as_user('b8000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.data_consents where organization_id = pg_temp.id('a')), 0,
  'another organization never sees the consents');
select throws_ok($$select public.set_consent(pg_temp.id('carl'), 'communications', true, '2026-12')$$,
  '42501', null, 'another organization cannot record a consent');

-- ===== M11-01 / M11-05 Statistiques masquées =====
select pg_temp.as_user('a8000000-0000-0000-0000-00000000000a');
select is((select (b->>'n')::int from jsonb_array_elements(public.org_stats(pg_temp.id('a'))->'breakdown') b
  where b->>'dim' = 'gender' and b->>'key' = 'female'), 6, 'groups of 5 or more are shown');
select ok((select b ? 'n' and b->'n' = 'null'::jsonb from jsonb_array_elements(public.org_stats(pg_temp.id('a'))->'breakdown') b
  where b->>'dim' = 'gender' and b->>'key' = 'male'), 'groups under 5 are masked');
select pg_temp.as_user('c8000000-0000-0000-0000-00000000000c');
select throws_ok($$select public.org_stats(pg_temp.id('a'))$$, '42501', null, 'stats need stats.read');
select pg_temp.as_user('b8000000-0000-0000-0000-00000000000b');
select throws_ok($$select public.org_stats(pg_temp.id('a'))$$, '42501', null, 'another organization cannot read the stats');

-- ===== M11-05 Agrégats anonymisés : consentement + seuil =====
reset role;
insert into public.data_consents (organization_id, member_id, purpose, policy_version, source)
select organization_id, id, 'data_valorisation', '2026-12', 'written' from public.members
where organization_id = pg_temp.id('a') and member_number in ('M00003', 'M00004', 'M00005', 'M00006', 'M00007');
select private.compute_analytics();
select is((select value::int from public.analytics_snapshots where organization_id = pg_temp.id('a')
  and metric_key = 'members.by_gender' and dimensions = '{"gender":"female"}'), 5,
  'only consenting people are counted (5 women: m2 revoked, Carl and 3, 4, 5, 6)');
select is((select count(*)::int from public.analytics_snapshots where organization_id = pg_temp.id('a')
  and dimensions = '{"gender":"male"}'), 0, 'a group under 5 is never stored');
set local role authenticated;
select pg_temp.as_user('a8000000-0000-0000-0000-00000000000a');
select throws_ok($$select count(*) from public.analytics_snapshots$$, '42501', null, 'no client reads the analytical store');

-- ===== Droits des personnes =====
select pg_temp.as_user('c8000000-0000-0000-0000-00000000000c');
select is(jsonb_array_length(public.my_data_export()->'member_records'), 1, 'the export holds my own member record only');
select isnt(public.request_erasure('Merci'), null, 'a person can ask for erasure');
select is(public.request_erasure('Encore'), null, 'only one open erasure request at a time');

-- ===== M06-06 Budget =====
select pg_temp.as_user('a8000000-0000-0000-0000-00000000000a');
reset role;
insert into public.seasons (organization_id, label, starts_on, ends_on, is_current)
values (pg_temp.id('a'), '2026-2027', date '2026-09-01', date '2027-06-30', true) on conflict do nothing;
insert into ctx select 'season', id from public.seasons where organization_id = pg_temp.id('a') and label = '2026-2027';
set local role authenticated;
insert into public.budgets (organization_id, season_id, name) values (pg_temp.id('a'), pg_temp.id('season'), 'Budget 2026-2027');
insert into ctx select 'budget', id from public.budgets where organization_id = pg_temp.id('a');
insert into public.budget_lines (organization_id, budget_id, category_id, planned_amount)
values (pg_temp.id('a'), pg_temp.id('budget'), (select id from public.transaction_categories where code = 'fees'), 500000);
select public.approve_budget(pg_temp.id('budget'));
update public.budget_lines set planned_amount = 1 where budget_id = pg_temp.id('budget');
select is((select planned_amount from public.budget_lines where budget_id = pg_temp.id('budget')), 500000.00,
  'an approved budget is locked');
select pg_temp.as_user('b8000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.budgets where organization_id = pg_temp.id('a')), 0,
  'another organization never sees the budget');

select * from finish();
rollback;
