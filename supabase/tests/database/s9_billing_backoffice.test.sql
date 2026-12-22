-- S9 : formules et limites, administration de la plateforme (2FA), effacement, modération, limitation partagée.
-- Réf. : M12, back-office, M11 (droits des personnes).
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a9000000-0000-0000-0000-00000000000a', 'alice9@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b9000000-0000-0000-0000-00000000000b', 'bruno9@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c9000000-0000-0000-0000-00000000000c', 'carl9@test.local', now(), '{"first_name":"Carl"}', 'authenticated', 'authenticated'),
  ('d9000000-0000-0000-0000-00000000000d', 'staff9@test.local', now(), '{"first_name":"Staff"}', 'authenticated', 'authenticated');
insert into private.platform_admins (user_id) values ('d9000000-0000-0000-0000-00000000000d');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated, anon;
create function pg_temp.as_user(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.id(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('a9000000-0000-0000-0000-00000000000a');
insert into ctx values ('a', public.create_organization('club', 'AS Alpha9', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
select pg_temp.as_user('b9000000-0000-0000-0000-00000000000b');
insert into ctx values ('b', public.create_organization('club', 'FC Bravo9', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
reset role;
insert into ctx select 'pro', id from public.plans where code = 'pro';
insert into public.members (organization_id, member_number, first_name, last_name, status, user_id)
values (pg_temp.id('a'), 'M00001', 'Carl', 'Neuf', 'active', 'c9000000-0000-0000-0000-00000000000c');
insert into public.members (organization_id, member_number, first_name, last_name, status)
select pg_temp.id('a'), 'M0000' || i, 'P' || i, 'N' || i, 'active' from generate_series(2, 3) i;
insert into public.privacy_requests (user_id, kind, message) values ('c9000000-0000-0000-0000-00000000000c', 'erasure', 'Merci');
insert into ctx select 'req', id from public.privacy_requests where user_id = 'c9000000-0000-0000-0000-00000000000c';
set local role authenticated;

-- ===== Formules et abonnements =====
select pg_temp.as_user('a9000000-0000-0000-0000-00000000000a');
select is((select p.code from public.subscriptions s join public.plans p on p.id = s.plan_id
  where s.organization_id = pg_temp.id('a')), 'decouverte', 'a new organization starts on the default plan');
select is((select count(*)::int from public.plans), 4, 'the four public plans are readable');
select is((select count(*)::int from public.subscriptions where organization_id = pg_temp.id('b')), 0,
  'another organization''s subscription is invisible');
select throws_ok($$update public.plans set price_monthly = 0$$, '42501', null, 'a club cannot change plan prices');
select throws_ok($$insert into public.subscriptions (organization_id, plan_id) values (pg_temp.id('a'), pg_temp.id('pro'))$$,
  '42501', null, 'a club cannot give itself a plan');
select throws_ok($$select public.admin_set_subscription(pg_temp.id('a'), pg_temp.id('pro'), 'monthly')$$,
  '42501', null, 'a club admin is not a platform admin');
select is((public.org_usage(pg_temp.id('a')) ->> 'members')::int, 3, 'usage counts active members');

-- ===== Administration de la plateforme : 2FA obligatoire =====
select pg_temp.as_user('d9000000-0000-0000-0000-00000000000d', 'aal1');
select is(public.am_i_platform_admin(), false, 'a platform admin without 2FA has no rights');
select throws_ok($$select * from public.admin_privacy_requests()$$, '42501', null, 'no back-office access without 2FA');
select pg_temp.as_user('d9000000-0000-0000-0000-00000000000d');
select is(public.am_i_platform_admin(), true, 'a platform admin with 2FA is recognised');

-- Limites : la formule Pro limitée à 3 membres bloque le 4e.
select lives_ok($$select public.admin_set_plan_terms(pg_temp.id('pro'), null, null, null, 3, 100)$$,
  'the platform admin sets the plan limits');
select lives_ok($$select public.admin_set_subscription(pg_temp.id('a'), pg_temp.id('pro'), 'yearly')$$,
  'the platform admin changes the organization''s plan');
select is((select count(*)::int from public.subscriptions where organization_id = pg_temp.id('a') and status <> 'canceled'), 1,
  'only one live subscription per organization');
select pg_temp.as_user('a9000000-0000-0000-0000-00000000000a');
select throws_ok($$select public.create_member(pg_temp.id('a'), '{"first_name":"Quatre","last_name":"Membre"}'::jsonb)$$,
  '54000', null, 'the plan member limit is enforced by the database');

-- ===== Facturation : prix serveur, paiement idempotent =====
select throws_ok($$select public.request_plan_change(pg_temp.id('a'), pg_temp.id('pro'), 'monthly')$$,
  '22023', null, 'no invoice while the plan price is not set');
select pg_temp.as_user('d9000000-0000-0000-0000-00000000000d');
select public.admin_set_plan_terms(pg_temp.id('pro'), 25000, 250000, 'XAF', 3, 100);
select pg_temp.as_user('a9000000-0000-0000-0000-00000000000a');
insert into ctx values ('inv', public.request_plan_change(pg_temp.id('a'), pg_temp.id('pro'), 'yearly')::text);
select is((select amount from public.platform_invoices where id = pg_temp.id('inv')), 250000.00::numeric,
  'the invoice amount comes from the plan, not from the client');
select throws_ok($$select public.record_platform_payment(pg_temp.id('inv'), 'mobile_money', 'X1', 250000)$$,
  '42501', null, 'a client can never record a payment');
reset role;
select is(public.record_platform_payment(pg_temp.id('inv'), 'mobile_money', 'AM-1', 250000), 'paid',
  'the signed webhook records the payment');
select is(public.record_platform_payment(pg_temp.id('inv'), 'mobile_money', 'AM-1', 250000), 'duplicate',
  'a replayed webhook changes nothing');
select is((select billing_cycle from public.subscriptions where organization_id = pg_temp.id('a') and status = 'active'),
  'yearly', 'the paid plan is activated');
set local role authenticated;

-- ===== Effacement (droit des personnes) =====
select pg_temp.as_user('d9000000-0000-0000-0000-00000000000d');
select is((select email from public.admin_privacy_requests() where id = pg_temp.id('req')), 'carl9@test.local',
  'the platform admin sees the open erasure request');
select lives_ok($$select public.admin_resolve_privacy_request(pg_temp.id('req'), true, 'Fait')$$, 'the request is processed');
reset role;
select is((select first_name from public.profiles where user_id = 'c9000000-0000-0000-0000-00000000000c'), '—',
  'the profile is anonymised');
select is((select count(*)::int from public.members where user_id = 'c9000000-0000-0000-0000-00000000000c'), 0,
  'member records are unlinked from the account');
select is((select status from public.privacy_requests where id = pg_temp.id('req')), 'done', 'the request is closed');
set local role authenticated;

-- ===== Expert : seulement ses demandes =====
select pg_temp.as_user('b9000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.my_expert_requests()), 0, 'a non-expert sees no expert request');

-- ===== Limitation partagée : serveur uniquement =====
select throws_ok($$select public.hit_rate_limit('login:x', 5, 60)$$, '42501', null,
  'clients cannot call the shared rate limiter');
reset role;
select is((select bool_or(public.hit_rate_limit('t9:key', 2, 60)) from generate_series(1, 3)), true,
  'the third hit within the window is limited');

select * from finish();
rollback;
