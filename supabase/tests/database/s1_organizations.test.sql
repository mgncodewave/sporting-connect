-- S1 : création d'organisation, invitations, rôles, anti-escalade, 2FA des administrateurs.
-- Réf. : M01-03, M01-04, M01-05, M02-01 ; docs/09_fiche_securite.md §6.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a0000000-0000-0000-0000-00000000000a', 'alice@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-00000000000b', 'bruno@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-00000000000c', 'carol@test.local', now(), '{"first_name":"Carol"}', 'authenticated', 'authenticated'),
  ('d0000000-0000-0000-0000-00000000000d', 'dave@test.local', now(), '{"first_name":"Dave"}', 'authenticated', 'authenticated');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated;

create function pg_temp.as_user(uid text, aal text default 'aal1') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;

set local role authenticated;

-- ===== Alice crée son club (aal1 suffit pour créer) =====
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into ctx values ('org_a', public.create_organization('club', 'AS Tests', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF',
  array['football', 'basketball'], 'AST')::text);
select is((select count(*)::int from public.organizations), 1, 'creator sees her new organization');
select is((select count(*)::int from public.organization_disciplines), 2, 'disciplines are attached');
select is((select count(*)::int from public.user_organization_roles), 1, 'creator gets a membership');
select throws_ok($$ select public.create_organization('club', 'XX', 'GA', 'fr', 'Africa/Libreville', 'XAF', array['quidditch']) $$,
  '22023', null, 'unknown discipline is rejected');
select throws_ok($$ select public.create_organization('club', 'XX', 'ZZ', 'fr', 'Africa/Libreville', 'XAF') $$,
  '22023', null, 'unknown country is rejected');

-- 2FA obligatoire pour les administrateurs : sans aal2, aucun droit d'administration.
select throws_ok($$ select * from public.list_org_members((select v::uuid from ctx where k = 'org_a')) $$,
  '42501', null, 'admin without 2FA (aal1) cannot use admin permissions');
update public.organizations set short_name = 'NOPE' where id = (select v::uuid from ctx where k = 'org_a');
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a', 'aal2');
select is((select short_name from public.organizations), 'AST', 'aal1 update was silently denied');
select is((select count(*)::int from public.list_org_members((select v::uuid from ctx where k = 'org_a'))), 1,
  'admin with 2FA (aal2) can list members');

-- ===== Invitations =====
insert into ctx select 'tok_carol', public.create_invitation((select v::uuid from ctx where k = 'org_a'),
  (select id from public.roles where code = 'treasurer' and organization_id is null), 'Carol@Test.local');
select matches((select v from ctx where k = 'tok_carol'), '^[0-9a-f]{64}$', 'invitation returns a 256-bit token once');
select throws_ok($$ select token_hash from public.invitations $$, '42501', null, 'token hash is never readable');
select is((select count(*)::int from public.invitations), 1, 'admin sees pending invitation');

-- Bruno (étranger à l'organisation) ne voit ni ne crée d'invitation.
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b', 'aal2');
select is((select count(*)::int from public.invitations), 0, 'outsider sees no invitation');
select throws_ok($$ select public.create_invitation((select v::uuid from ctx where k = 'org_a'),
  (select id from public.roles where code = 'member' and organization_id is null), 'x@test.local') $$,
  '42501', null, 'outsider cannot invite into another organization');

-- Dave ne peut pas utiliser le lien destiné à Carol.
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select is((select status from public.get_invitation((select v from ctx where k = 'tok_carol'))), 'wrong_account',
  'preview flags another account');
select throws_ok($$ select public.accept_invitation((select v from ctx where k = 'tok_carol')) $$,
  '42501', null, 'invitation cannot be accepted by another account');

-- Carol accepte ; le rejeu échoue.
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select is((select public.accept_invitation((select v from ctx where k = 'tok_carol'))::text),
  (select v from ctx where k = 'org_a'), 'invitee accepts and joins');
select throws_ok($$ select public.accept_invitation((select v from ctx where k = 'tok_carol')) $$,
  '22023', null, 'invitation cannot be replayed');
select throws_ok($$ select public.create_invitation((select v::uuid from ctx where k = 'org_a'),
  (select id from public.roles where code = 'member' and organization_id is null), 'x@test.local') $$,
  '42501', null, 'treasurer (no members.write) cannot invite');

-- ===== Anti-escalade =====
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a', 'aal2');
select lives_ok($$ select public.set_member_role((select v::uuid from ctx where k = 'org_a'),
  'c0000000-0000-0000-0000-00000000000c', (select id from public.roles where code = 'secretary' and organization_id is null)) $$,
  'admin changes Carol to secretary');
select throws_ok($$ select public.set_member_role((select v::uuid from ctx where k = 'org_a'),
  'a0000000-0000-0000-0000-00000000000a', (select id from public.roles where code = 'member' and organization_id is null)) $$,
  '42501', null, 'nobody changes their own role (last admin stays)');
select throws_ok($$ insert into public.roles (organization_id, code, name, permissions)
  values ((select v::uuid from ctx where k = 'org_a'), 'bad', 'Bad', '["superuser.all"]') $$,
  '42501', null, 'custom role with a permission outside the catalog is rejected');

select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select throws_ok($$ select public.create_invitation((select v::uuid from ctx where k = 'org_a'),
  (select id from public.roles where code = 'org_admin' and organization_id is null), 'dave@test.local') $$,
  '42501', null, 'secretary cannot invite an administrator');
select throws_ok($$ insert into public.roles (organization_id, code, name, permissions)
  values ((select v::uuid from ctx where k = 'org_a'), 'boss', 'Boss', '["roles.write"]') $$,
  '42501', null, 'secretary cannot create roles');
insert into ctx select 'tok_dave', public.create_invitation((select v::uuid from ctx where k = 'org_a'),
  (select id from public.roles where code = 'member' and organization_id is null), 'dave@test.local');

-- Invitation expirée.
reset role;
update public.invitations set expires_at = now() - interval '1 minute' where email = 'dave@test.local';
set local role authenticated;
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select throws_ok($$ select public.accept_invitation((select v from ctx where k = 'tok_dave')) $$,
  '22023', null, 'expired invitation is rejected');

-- Retrait d'un membre : il perd l'accès.
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a', 'aal2');
select public.remove_member((select v::uuid from ctx where k = 'org_a'), 'c0000000-0000-0000-0000-00000000000c');
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from public.organizations), 0, 'removed member loses access');

reset role;
select is((select count(*)::int from public.audit_logs where action in
  ('organization.create', 'invitation.create', 'invitation.accept', 'member.role_change', 'member.remove')
  and organization_id = (select v::uuid from ctx where k = 'org_a')), 6,
  'sensitive actions are audited');

select * from finish();
rollback;
