-- S2 : membres, tuteurs des mineurs, import, isolation entre organisations.
-- Réf. : M03-01 à M03-05 ; docs/09_fiche_securite.md §6.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a0000000-0000-0000-0000-00000000000a', 'alice@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-00000000000b', 'bruno@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated;

create function pg_temp.as_user(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.org(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.org(text) to authenticated;

set local role authenticated;

-- ===== Alice (admin, 2FA) crée son club et ses membres =====
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into ctx values ('org_a', public.create_organization('club', 'AS Tests', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF',
  array['football'])::text);

insert into ctx select 'm_adult', public.create_member(pg_temp.org('org_a'),
  '{"first_name":"Awa","last_name":"Ndong","birth_date":"1990-04-12","email":"Awa@Test.local","phone":"+24106000001"}');
select is((select member_number from public.members where id = (select v::uuid from ctx where k = 'm_adult')), 'M00001',
  'member numbers are sequential per organization');
select is((select email from public.members), 'awa@test.local', 'email is stored lower-cased');
select is((select count(*)::int from public.audit_logs where action = 'member.create'), 1, 'creation is audited');

-- Mineurs (M03-04)
select throws_ok(format($$ select public.create_member(%L, '{"first_name":"Léo","last_name":"Ndong","birth_date":"%s"}') $$,
  pg_temp.org('org_a'), current_date - interval '10 years'),
  '23514', null, 'a minor without guardian is rejected');
insert into ctx select 'm_minor', public.create_member(pg_temp.org('org_a'), jsonb_build_object(
  'first_name', 'Léo', 'last_name', 'Ndong', 'birth_date', current_date - interval '10 years',
  'guardians', jsonb_build_array(jsonb_build_object('full_name', 'Awa Ndong', 'relationship', 'mère',
    'phone', '+24106000001', 'consent', true))));
select is((select count(*)::int from public.member_guardians where consent_given_at is not null), 1,
  'guardian and parental consent are stored');
select throws_ok($$ delete from public.member_guardians $$, '23514', null, 'the last guardian of a minor cannot be removed');
select throws_ok($$ update public.members set birth_date = current_date - interval '12 years'
  where id = (select v::uuid from ctx where k = 'm_adult') $$,
  '23514', null, 'turning a member into a minor requires a guardian');

-- Doublons et champs protégés
select throws_ok($$ select public.create_member(pg_temp.org('org_a'), '{"first_name":"X","last_name":"Y","email":"awa@test.local"}') $$,
  '23505', null, 'duplicate email is rejected');
select throws_ok($$ insert into public.members (organization_id, member_number, first_name, last_name)
  values (pg_temp.org('org_a'), 'M09999', 'X', 'Y') $$, '42501', null, 'direct insert is not allowed');
select throws_ok($$ update public.members set member_number = 'M09999' $$, '42501', null, 'member number is read-only');

-- ===== Import (M03-05) : une ligne en erreur n'empêche pas les autres =====
insert into ctx select 'import', public.import_members(pg_temp.org('org_a'), 'membres.xlsx', jsonb_build_array(
  jsonb_build_object('line', 2, 'first_name', 'Paul', 'last_name', 'Mba', 'email', 'paul@test.local'),
  jsonb_build_object('line', 3, 'first_name', 'Dup', 'last_name', 'Lic', 'email', 'AWA@test.local'),
  jsonb_build_object('line', 4, 'first_name', 'Zoé', 'last_name', 'Obiang', 'birth_date', current_date - interval '8 years'),
  jsonb_build_object('line', 5, 'first_name', 'Tel', 'last_name', 'Faux', 'phone', '06 00'),
  jsonb_build_object('line', 6, 'first_name', 'Date', 'last_name', 'Faux', 'birth_date', '31/02/2000')
))::text;
select is((select (v::jsonb ->> 'inserted')::int from ctx where k = 'import'), 1, 'valid rows are imported');
select is((select v::jsonb -> 'errors' from ctx where k = 'import'), '[
  {"row": 3, "code": "duplicate", "field": "email"},
  {"row": 4, "code": "guardian_required", "field": "guardian"},
  {"row": 5, "code": "invalid", "field": "phone"},
  {"row": 6, "code": "invalid", "field": null}]'::jsonb, 'each rejected row is reported with its line and cause');
select is((select error_rows from public.import_jobs), 4, 'import job keeps the report');
select ok((select errors::text !~* 'awa|zo|paul' from public.import_jobs), 'import report holds no personal data');
select throws_ok($$ select public.import_members(pg_temp.org('org_a'), 'x', (select jsonb_agg('{}'::jsonb) from generate_series(1, 2001))) $$,
  '54000', null, 'imports are capped at 2000 rows');

-- 2FA : sans aal2, pas d'écriture
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a', 'aal1');
select throws_ok($$ select public.create_member(pg_temp.org('org_a'), '{"first_name":"X","last_name":"Y"}') $$,
  '42501', null, 'admin without 2FA cannot create members');

-- ===== Bruno (autre club) : isolation =====
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
insert into ctx values ('org_b', public.create_organization('club', 'FC Autre', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF')::text);
select is((select count(*)::int from public.members), 0, 'outsider sees no member of another organization');
select is((select count(*)::int from public.member_guardians), 0, 'outsider sees no guardian of another organization');
select is((select count(*)::int from public.import_jobs), 0, 'outsider sees no import of another organization');
select throws_ok($$ select public.create_member(pg_temp.org('org_a'), '{"first_name":"X","last_name":"Y"}') $$,
  '42501', null, 'outsider cannot add a member to another organization');
select throws_ok($$ select public.import_members(pg_temp.org('org_a'), 'x', '[]') $$,
  '42501', null, 'outsider cannot import into another organization');
select throws_ok($$ insert into public.member_guardians (organization_id, member_id, full_name, relationship, phone)
  values (pg_temp.org('org_b'), (select v::uuid from ctx where k = 'm_minor'), 'Pirate', 'oncle', '+24106000002') $$,
  '23503', null, 'a guardian cannot be attached to a member of another organization');
update public.members set first_name = 'Pirate';
delete from public.members;

select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.members where first_name = 'Pirate'), 0, 'outsider update was denied');
select is((select count(*)::int from public.members), 3, 'outsider delete was denied');

select * from finish();
rollback;
