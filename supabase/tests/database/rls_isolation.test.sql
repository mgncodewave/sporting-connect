-- Isolation multi-organisations (docs/09_fiche_securite.md §6, §18 ; DoD S0).
-- Utilisateur A (admin de l'org A) ne doit rien voir ni modifier de l'org B, et réciproquement.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Garde-fou global : RLS activée et forcée sur toutes les tables du schéma public.
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity)),
  0, 'RLS enabled and forced on every public table');

-- Jeu de données (en tant que propriétaire, hors RLS)
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values ('11111111-1111-1111-1111-111111111111', 'a@test.local', '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
       ('22222222-2222-2222-2222-222222222222', 'b@test.local', '{"first_name":"Bruno"}', 'authenticated', 'authenticated');

insert into public.organizations (id, type, name, country_id, currency_code, locale, timezone, status)
select v.id, 'club', v.name, c.id, c.currency_code, c.default_locale, c.timezone, 'active'
from (values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'Club A'),
             ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'Club B')) v(id, name)
cross join public.countries c where c.code = 'GA';

insert into public.user_organization_roles (user_id, organization_id, role_id)
select u, o, (select id from public.roles where code = 'org_admin' and organization_id is null)
from (values ('11111111-1111-1111-1111-111111111111'::uuid, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid),
             ('22222222-2222-2222-2222-222222222222'::uuid, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid)) m(u, o);

select is((select count(*)::int from public.profiles where user_id in
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')), 2,
  'profiles are created by the signup trigger');

-- ===== Anonyme =====
set local role anon;
select is((select count(*)::int from public.countries), 1, 'anon can read active countries');
select throws_ok($$ select count(*) from public.organizations $$, '42501', null, 'anon cannot read organizations');
select throws_ok($$ select count(*) from public.profiles $$, '42501', null, 'anon cannot read profiles');

-- ===== Utilisateur A =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select results_eq($$ select name from public.organizations $$, $$ values ('Club A'::text) $$,
  'A sees only organization A');
select is((select count(*)::int from public.profiles), 1, 'A sees only own profile');
select is((select count(*)::int from public.user_organization_roles), 1, 'A sees only memberships of org A');

update public.organizations set name = 'Hacked' where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
update public.organizations set short_name = 'CA' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
update public.profiles set first_name = 'Hacked' where user_id = '22222222-2222-2222-2222-222222222222';

select throws_ok($$ insert into public.organizations (type, name, country_id, currency_code, locale)
  select 'club', 'Rogue', id, 'XAF', 'fr' from public.countries limit 1 $$,
  '42501', null, 'A cannot create an organization directly (S1: dedicated flow)');
select throws_ok($$ insert into public.user_organization_roles (user_id, organization_id, role_id)
  select '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', id from public.roles where code = 'org_admin' $$,
  '42501', null, 'A cannot add herself to organization B');
select throws_ok($$ select public.log_audit_event('org.read', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') $$,
  '42501', null, 'A cannot write audit events for organization B');
select lives_ok($$ select public.log_audit_event('org.update', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') $$,
  'A can log an audit event for her organization');

-- ===== Utilisateur B =====
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select count(*)::int from public.audit_logs), 0, 'B cannot read audit logs of organization A');
select throws_ok($$ delete from public.organizations $$, '42501', null, 'B cannot delete organizations');

-- ===== Vérification hors RLS =====
reset role;
select is((select name from public.organizations where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'Club B',
  'organization B was not modified by A');
select is((select first_name from public.profiles where user_id = '22222222-2222-2222-2222-222222222222'), 'Bruno',
  'profile of B was not modified by A');

select * from finish();
rollback;
