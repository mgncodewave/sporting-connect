-- S7 : pack pays, conformité, demandes d'expert. Réf. : M09-01 à M09-04, M09-07.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a1000000-0000-0000-0000-00000000000a', 'alice7@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b1000000-0000-0000-0000-00000000000b', 'bruno7@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c1000000-0000-0000-0000-00000000000c', 'carl7@test.local', now(), '{"first_name":"Carl"}', 'authenticated', 'authenticated'),
  ('e1000000-0000-0000-0000-00000000000e', 'expert7@test.local', now(), '{"first_name":"Eva"}', 'authenticated', 'authenticated'),
  ('f1000000-0000-0000-0000-00000000000f', 'expert8@test.local', now(), '{"first_name":"Fred"}', 'authenticated', 'authenticated');

-- Deux pays de test : le pack de l'un ne doit jamais apparaître pour l'autre.
insert into public.countries (code, name, currency_code, default_locale, timezone, phone_prefix)
values ('ZZ', 'Pays test', 'XAF', 'fr', 'Africa/Libreville', '+999') on conflict (code) do nothing;

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated, anon;
create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

insert into public.legal_resources (country_id, category, title, summary, body, language, reviewed_at, status) values
  ((select id from public.countries where code = 'GA'), 'statutes', 'Res GA', 'Résumé', 'Texte', 'fr', current_date, 'published'),
  ((select id from public.countries where code = 'GA'), 'statutes', 'Brouillon GA', 'Résumé', 'Texte', 'fr', current_date, 'draft'),
  ((select id from public.countries where code = 'ZZ'), 'statutes', 'Res ZZ', 'Résumé', 'Texte', 'fr', current_date, 'published');
insert into public.compliance_requirements (country_id, org_type, title, description, frequency, status) values
  ((select id from public.countries where code = 'GA'), 'club', 'AG annuelle test', 'Tenir l''AG', 'yearly', 'published'),
  ((select id from public.countries where code = 'GA'), 'club', 'Déclaration test', 'Déclarer', 'once', 'published'),
  ((select id from public.countries where code = 'GA'), 'federation', 'Fédé test', 'Autre type', 'once', 'published');
insert into public.professionals (user_id, country_id, specialty, status, approved_at) values
  ('e1000000-0000-0000-0000-00000000000e', (select id from public.countries where code = 'GA'), 'Droit du sport', 'approved', now()),
  ('f1000000-0000-0000-0000-00000000000f', (select id from public.countries where code = 'GA'), 'Droit fiscal', 'approved', now());

set local role authenticated;
select pg_temp.as_user('a1000000-0000-0000-0000-00000000000a');
insert into ctx values ('a', public.create_organization('club', 'AS Alpha7', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
select pg_temp.as_user('b1000000-0000-0000-0000-00000000000b');
insert into ctx values ('b', public.create_organization('club', 'FC Bravo7', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
reset role;
insert into public.user_organization_roles (user_id, organization_id, role_id, status)
values ('c1000000-0000-0000-0000-00000000000c', pg_temp.id('a'), (select id from public.roles where code = 'member' and organization_id is null), 'active');
set local role authenticated;

-- ===== M09-01 / M09-07 Pack pays =====
select pg_temp.as_user('a1000000-0000-0000-0000-00000000000a');
select is((select string_agg(title, ',') from public.legal_resources where title like 'Res %' or title like 'Brouillon%'),
  'Res GA', 'an organization reads the published pack of its own country only');
select throws_ok($$insert into public.legal_resources (country_id, category, title, summary, body, language, reviewed_at, status)
  values ((select id from public.countries where code = 'GA'), 'other', 'Faux', 'x x x', 'x x x', 'fr', current_date, 'published')$$,
  '42501', null, 'no client can publish legal content');
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select count(*) from public.legal_resources$$, '42501', null, 'visitors cannot read the legal pack');
reset role;
set local role authenticated;

-- ===== M09-03 Conformité =====
select pg_temp.as_user('a1000000-0000-0000-0000-00000000000a');
select is(public.sync_compliance(pg_temp.id('a')), 2, 'the checklist takes the obligations of the country and organization type');
select is(public.sync_compliance(pg_temp.id('a')), 0, 'syncing twice adds nothing');
insert into ctx select 'ag', id from public.organization_compliance
  where organization_id = pg_temp.id('a') and requirement_id = (select id from public.compliance_requirements where title = 'AG annuelle test');
select lives_ok($$select public.set_compliance_due(pg_temp.id('ag'), current_date + 10)$$, 'a manager sets a due date');
select is((select count(*)::int from public.notifications where type = 'compliance.due' and organization_id = pg_temp.id('a')), 1,
  'a due date within 30 days notifies the legal manager');
select pg_temp.as_user('c1000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from public.organization_compliance where organization_id = pg_temp.id('a')), 2, 'members see the checklist');
select throws_ok($$select public.complete_compliance(pg_temp.id('ag'))$$, '42501', null, 'a plain member cannot validate an obligation');
select pg_temp.as_user('b1000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.organization_compliance where organization_id = pg_temp.id('a')), 0,
  'another organization never sees the checklist');
select pg_temp.as_user('a1000000-0000-0000-0000-00000000000a');
select public.complete_compliance(pg_temp.id('ag'));
select is((select due_on from public.organization_compliance
  where organization_id = pg_temp.id('a') and status = 'todo'
    and requirement_id = (select id from public.compliance_requirements where title = 'AG annuelle test')),
  (current_date + 10 + interval '1 year')::date, 'a yearly obligation comes back one year later');

-- ===== M09-04 Demandes de conseil =====
insert into ctx values ('q', public.open_legal_request(pg_temp.id('a'), 'Contrat entraîneur', 'Quelle durée maximale pour un CDD ?')::text);
select is((select assigned from public.list_legal_requests(pg_temp.id('a'))), false, 'a new request waits for assignment');
select pg_temp.as_user('c1000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from public.legal_requests), 0, 'plain members do not see legal requests');
select pg_temp.as_user('e1000000-0000-0000-0000-00000000000e');
select is((select count(*)::int from public.legal_requests), 0, 'an expert does not see unassigned requests');
reset role;
update public.legal_requests set professional_id = (select id from public.professionals where user_id = 'e1000000-0000-0000-0000-00000000000e')
where id = pg_temp.id('q');
set local role authenticated;
select pg_temp.as_user('e1000000-0000-0000-0000-00000000000e');
insert into public.legal_request_messages (legal_request_id, body) values (pg_temp.id('q'), 'Bonjour, voici ma réponse.');
select lives_ok($$select public.set_legal_request_status(pg_temp.id('q'), 'answered')$$, 'the assigned expert answers');
select pg_temp.as_user('f1000000-0000-0000-0000-00000000000f');
select is((select count(*)::int from public.legal_request_messages where legal_request_id = pg_temp.id('q')), 0,
  'another expert reads nothing of the exchange');
select pg_temp.as_user('a1000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.notifications where type = 'legal.message' and payload->>'request_id' = pg_temp.id('q')::text), 1,
  'the organization is notified of the expert reply');
select public.set_legal_request_status(pg_temp.id('q'), 'closed');
select throws_ok($$insert into public.legal_request_messages (legal_request_id, body) values (pg_temp.id('q'), 'Encore ?')$$,
  '42501', null, 'a closed request takes no more messages');

select * from finish();
rollback;
