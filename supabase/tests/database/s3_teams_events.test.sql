-- S3 : saisons, équipes, calendrier, convocations, présences. Réf. : M04-01 à M04-06.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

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

-- Rôles du staff (attribués directement pour le test) et compte relié au membre m3.
reset role;
insert into public.user_organization_roles (user_id, organization_id, role_id, status)
select u, pg_temp.id('org'), (select id from public.roles where code = r and organization_id is null), 'active'
from (values ('c0000000-0000-0000-0000-00000000000c'::uuid, 'coach'), ('d0000000-0000-0000-0000-00000000000d'::uuid, 'treasurer'),
             ('e0000000-0000-0000-0000-00000000000e'::uuid, 'member')) v(u, r);
update public.members set user_id = 'e0000000-0000-0000-0000-00000000000e' where id = pg_temp.id('m3');
set local role authenticated;

-- ===== M04-01 Saisons =====
insert into public.seasons (organization_id, label, starts_on, ends_on) values (pg_temp.id('org'), '2026-2027', '2026-09-01', '2027-06-30');
insert into public.seasons (organization_id, label, starts_on, ends_on) values (pg_temp.id('org'), '2027-2028', '2027-09-01', '2028-06-30');
insert into ctx select 's1', id from public.seasons where label = '2026-2027';
select public.set_current_season(pg_temp.id('s1'));
select public.set_current_season((select id from public.seasons where label = '2027-2028'));
select is((select label from public.seasons where is_current), '2027-2028', 'switching the current season keeps a single one');

-- ===== M04-02 / M04-03 Équipes =====
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
insert into public.teams (organization_id, season_id, discipline_id, name, category)
values (pg_temp.id('org'), pg_temp.id('s1'), (select id from public.disciplines where code = 'football'), 'U17 A', 'U17');
insert into ctx select 'team', id from public.teams;
select is((select count(*)::int from public.teams), 1, 'a coach (teams.write) creates a team');
insert into public.team_members (organization_id, team_id, member_id, role, jersey_number)
select pg_temp.id('org'), pg_temp.id('team'), m, r, n
from (values (pg_temp.id('m1'), 'captain', 10), (pg_temp.id('m2'), 'player', 7), (pg_temp.id('m3'), 'player', 9)) v(m, r, n);
select is((select count(*)::int from public.team_members), 3, 'members are assigned with a role');
select throws_ok($$ insert into public.team_members (organization_id, team_id, member_id)
  values (pg_temp.id('org'), pg_temp.id('team'), pg_temp.id('m1')) $$, '23505', null, 'a member is only once in an active roster');
select throws_ok($$ select public.set_current_season(pg_temp.id('s1')) $$, '42501', null, 'a coach cannot change the current season');

-- ===== M04-04 Calendrier (série matérialisée) =====
insert into public.events (organization_id, team_id, series_id, type, title, starts_at, ends_at, recurrence_rule, created_by)
select pg_temp.id('org'), pg_temp.id('team'), '11111111-1111-1111-1111-111111111111', 'training', 'Entraînement U17',
  d, d + interval '90 minutes', 'FREQ=WEEKLY;BYDAY=TU', 'c0000000-0000-0000-0000-00000000000c'
from generate_series(timestamptz '2026-09-01 17:00+01', timestamptz '2026-09-29 17:00+01', interval '7 days') d;
insert into ctx select 'ev', id from public.events order by starts_at limit 1;
select is((select count(*)::int from public.events where series_id = '11111111-1111-1111-1111-111111111111'), 5, 'a weekly series is stored session by session');
select throws_ok($$ insert into public.events (organization_id, title, starts_at, ends_at, created_by)
  values (pg_temp.id('org'), 'Retour', now(), now() - interval '1 hour', 'c0000000-0000-0000-0000-00000000000c') $$,
  '23514', null, 'an event cannot end before it starts');
update public.events set status = 'cancelled' where id = (select id from public.events order by starts_at desc limit 1);
select is((select count(*)::int from public.events where status = 'cancelled'), 1, 'one session can be cancelled alone');

-- ===== M04-05 Convocation et M04-06 présence =====
select is(public.convene_team(pg_temp.id('ev')), 3, 'convening a session invites the active roster');
select is(public.convene_team(pg_temp.id('ev')), 0, 'convening twice adds nobody');
update public.event_attendances set response = 'yes', attended = true where member_id = pg_temp.id('m1');
select ok((select noted_at is not null and noted_by = 'c0000000-0000-0000-0000-00000000000c' from public.event_attendances
  where member_id = pg_temp.id('m1')), 'attendance records who noted it and when');

-- Le joueur relié à un compte répond lui-même, mais ne pointe pas sa présence.
select pg_temp.as_user('e0000000-0000-0000-0000-00000000000e', 'aal1');
update public.event_attendances set response = 'maybe';
select is((select count(*)::int from public.event_attendances where response = 'maybe'), 1, 'a player can change only his own answer');
select is((select response from public.event_attendances where member_id = pg_temp.id('m3')), 'maybe', 'a player answers his own convocation');
select throws_ok($$ update public.event_attendances set attended = true $$, '42501', null, 'a player cannot mark his own attendance');
select is((select count(*)::int from public.events), 5, 'the calendar is visible to every member');

-- Trésorier : consultation seulement.
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d', 'aal1');
select is((select count(*)::int from public.team_members), 3, 'treasurer (teams.read) sees rosters');
select throws_ok($$ insert into public.teams (organization_id, season_id, discipline_id, name, category)
  values (pg_temp.id('org'), pg_temp.id('s1'), (select id from public.disciplines where code = 'football'), 'U15', 'U15') $$,
  '42501', null, 'treasurer cannot create a team');

-- ===== Isolation : Bruno, autre club =====
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
insert into ctx values ('org_b', public.create_organization('club', 'FC Autre', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
select is((select count(*)::int from public.events) + (select count(*)::int from public.teams)
  + (select count(*)::int from public.event_attendances), 0, 'outsider sees no team, event or attendance');
insert into public.seasons (organization_id, label, starts_on, ends_on) values (pg_temp.id('org_b'), '2026-2027', '2026-09-01', '2027-06-30');
insert into public.teams (organization_id, season_id, discipline_id, name, category)
select pg_temp.id('org_b'), id, (select id from public.disciplines where code = 'football'), 'Seniors', 'Seniors' from public.seasons;
select throws_ok($$ insert into public.team_members (organization_id, team_id, member_id)
  select pg_temp.id('org_b'), id, pg_temp.id('m1') from public.teams $$,
  '23503', null, 'a member of another organization cannot join a team');
select throws_ok($$ select public.convene_team(pg_temp.id('ev')) $$, '42501', null, 'outsider cannot convene another club');

select * from finish();
rollback;
