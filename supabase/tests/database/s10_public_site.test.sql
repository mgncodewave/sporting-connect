-- Site vitrine : formules publiques, disciplines pour les visiteurs, messages de contact.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a1000000-0000-0000-0000-0000000000a1', 'alice10@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('d1000000-0000-0000-0000-0000000000d1', 'staff10@test.local', now(), '{"first_name":"Staff"}', 'authenticated', 'authenticated');
insert into private.platform_admins (user_id) values ('d1000000-0000-0000-0000-0000000000d1');
create function pg_temp.as_user(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;

-- ===== Visiteurs =====
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select string_agg(code, ',') from public.list_public_plans()), 'decouverte,essentiel,pro,reseau',
  'visitors see the public plans in order');
select is((select count(*)::int from public.list_public_plans() where price_monthly is not null), 0,
  'no price is shown before one is set');
select ok((select count(*) from public.disciplines) > 0, 'visitors can read the disciplines list');
select throws_ok($$ select * from public.contact_messages $$, '42501', null, 'visitors cannot read contact messages');
select throws_ok($$ insert into public.contact_messages (name, email, message) values ('Spam', 'a@b.co', 'xxxxxxxxxxxx') $$,
  '42501', null, 'visitors cannot write contact messages directly');
select throws_ok($$ select public.submit_contact_message('Spam', 'a@b.co', null, 'xxxxxxxxxxxx') $$, '42501', null,
  'visitors cannot call the submit function (server only, after rate limiting)');
reset role;

-- ===== Serveur (clé secrète) =====
set local role service_role;
select lives_ok($$ select public.submit_contact_message('  Awa Test ', ' AWA@Example.org ', ' ', 'Bonjour, une démo ?') $$,
  'the server records a contact message');
reset role;
select is((select email || '|' || coalesce(organization, '-') from public.contact_messages), 'awa@example.org|-',
  'e-mail is normalised and an empty organization is stored as null');
select throws_ok($$ select public.submit_contact_message('A', 'nope', null, 'court') $$, '23514', null,
  'the database rejects invalid messages');

-- ===== Back-office =====
set local role authenticated;
select pg_temp.as_user('a1000000-0000-0000-0000-0000000000a1');
select throws_ok($$ select * from public.admin_contact_messages() $$, '42501', null, 'a regular user cannot read messages');
select pg_temp.as_user('d1000000-0000-0000-0000-0000000000d1', 'aal1');
select throws_ok($$ select * from public.admin_contact_messages() $$, '42501', null, 'a platform admin needs 2FA');
select pg_temp.as_user('d1000000-0000-0000-0000-0000000000d1');
select is((select name from public.admin_contact_messages()), 'Awa Test', 'a platform admin with 2FA reads messages');
select lives_ok($$ select public.admin_handle_contact_message((select id from public.admin_contact_messages())) $$,
  'a platform admin marks a message handled');

select * from finish();
rollback;
