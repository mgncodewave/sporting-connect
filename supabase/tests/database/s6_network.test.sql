-- S6 : annuaire, profil, mises en relation, messagerie sans fuite, annonces. Réf. : M08-01 à M08-04.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a0000000-0000-0000-0000-00000000000a', 'alice@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-00000000000b', 'bruno@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-00000000000c', 'carl@test.local', now(), '{"first_name":"Carl"}', 'authenticated', 'authenticated'),
  ('d0000000-0000-0000-0000-00000000000d', 'dave@test.local', now(), '{"first_name":"Dave"}', 'authenticated', 'authenticated');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated, anon;
create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into ctx values ('a', public.create_organization('club', 'AS Alpha', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
update public.organizations set visibility = 'network', email = 'contact@alpha.test' where id = pg_temp.id('a');
insert into public.organization_profiles (organization_id, city, description) values (pg_temp.id('a'), 'Port-Gentil', 'Club de quartier');
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
insert into ctx values ('b', public.create_organization('club', 'FC Bravo', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['basketball'])::text);
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
insert into ctx values ('c', public.create_organization('association', 'Charlie Sport', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
reset role;
insert into public.user_organization_roles (user_id, organization_id, role_id, status)
values ('c0000000-0000-0000-0000-00000000000c', pg_temp.id('a'), (select id from public.roles where code = 'member' and organization_id is null), 'active');
set local role authenticated;

-- ===== M08-01 / M08-02 Annuaire et profil =====
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
select is((select string_agg(name, ',' order by name) from public.search_directory()), 'AS Alpha',
  'the directory lists organizations visible to the network only');
select is((select count(*)::int from public.search_directory(p_discipline => 'football', p_city => 'port-gentil')), 1,
  'the directory filters by discipline and city');
select is((select email from public.get_org_profile(pg_temp.id('a'))), null, 'contacts stay hidden unless shown');
select is((select count(*)::int from public.organizations where id = pg_temp.id('a')), 0,
  'the organization row itself stays private to its members');
select is((select count(*)::int from public.get_org_profile(pg_temp.id('c'))), 0, 'a private organization has no profile');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.search_directory()), 0, 'visitors do not see network-only organizations');
reset role;
update public.organizations set visibility = 'public' where id = pg_temp.id('a');
set local role anon;
select is((select string_agg(name, ',') from public.search_directory()), 'AS Alpha', 'visitors see public organizations');
reset role;
set local role authenticated;

-- ===== M08-03 Mise en relation =====
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
insert into ctx select 'conn', public.request_connection(pg_temp.id('b'), pg_temp.id('a'), 'Match amical ?');
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select throws_ok($$ select public.request_connection(pg_temp.id('a'), pg_temp.id('b')) $$, '42501', null,
  'a member without network.write cannot request a connection');
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.notifications where type = 'network.connection_requested'), 1,
  'the target organization is notified');
reset role;
update public.organizations set visibility = 'network' where id = pg_temp.id('b');
set local role authenticated;
select throws_ok($$ select public.request_connection(pg_temp.id('a'), pg_temp.id('b')) $$, '23505', null,
  'one connection per pair, in either direction');
select throws_ok($$ insert into public.org_messages (connection_id, sender_org_id, sender_user_id, body)
  values (pg_temp.id('conn'), pg_temp.id('a'), 'a0000000-0000-0000-0000-00000000000a', 'Bonjour') $$,
  '42501', null, 'no message before the connection is accepted');
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
select throws_ok($$ select public.respond_connection(pg_temp.id('conn'), true) $$, '42501', null,
  'the requester cannot accept its own request');
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select public.respond_connection(pg_temp.id('conn'), true);
insert into public.org_messages (connection_id, sender_org_id, sender_user_id, body)
values (pg_temp.id('conn'), pg_temp.id('a'), 'a0000000-0000-0000-0000-00000000000a', 'Avec plaisir, samedi ?');
select is((select other_name from public.list_connections(pg_temp.id('a'))), 'FC Bravo',
  'each side sees the other party, even a private one');

-- ===== Messagerie sans fuite =====
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.org_messages), 1, 'the other organization reads the message');
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from public.org_messages), 0, 'a member without network.write reads no message');
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select is((select count(*)::int from public.org_messages) + (select count(*)::int from public.org_connections), 0,
  'a third organization sees neither the connection nor its messages');
select throws_ok($$ insert into public.org_messages (connection_id, sender_org_id, sender_user_id, body)
  values (pg_temp.id('conn'), pg_temp.id('c'), 'd0000000-0000-0000-0000-00000000000d', 'Intrus') $$,
  '42501', null, 'a third organization cannot post into a conversation');

-- ===== M08-04 Annonces et signalement =====
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into public.network_posts (organization_id, author_id, post_type, title, body, expires_on)
values (pg_temp.id('a'), 'a0000000-0000-0000-0000-00000000000a', 'friendly', 'Match amical U17', 'Samedi matin', current_date + 10);
select throws_ok($$ insert into public.network_posts (organization_id, author_id, post_type, title, body, expires_on)
  values (pg_temp.id('a'), 'a0000000-0000-0000-0000-00000000000a', 'players', 'Longue annonce', 'Texte', current_date + 120) $$,
  '23514', null, 'an announcement lasts 90 days at most');
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select public.report_network_post((select id from public.list_network_posts()), 'Contenu trompeur');
select is((select count(*)::int from public.list_network_posts()), 0, 'a reported announcement is hidden until moderation');

select * from finish();
rollback;
