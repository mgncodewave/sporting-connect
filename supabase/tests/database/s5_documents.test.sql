-- S5 : documents, versions, confidentialité, partage, alertes d'expiration. Réf. : M07-01 à M07-07, M10-01.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('a0000000-0000-0000-0000-00000000000a', 'alice@test.local', now(), '{"first_name":"Alice"}', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-00000000000b', 'bruno@test.local', now(), '{"first_name":"Bruno"}', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-00000000000c', 'coach@test.local', now(), '{"first_name":"Carl"}', 'authenticated', 'authenticated'),
  ('d0000000-0000-0000-0000-00000000000d', 'secr@test.local', now(), '{"first_name":"Dina"}', 'authenticated', 'authenticated'),
  ('e0000000-0000-0000-0000-00000000000e', 'player@test.local', now(), '{"first_name":"Eli"}', 'authenticated', 'authenticated');

create temp table ctx (k text primary key, v text) on commit drop;
grant all on ctx to authenticated, anon;
create function pg_temp.as_user(uid text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ctx where k = $1 $$;
grant execute on function pg_temp.id(text) to authenticated;
create function pg_temp.add_doc(title text, conf text, expires date default null, member uuid default null) returns uuid
language plpgsql as $$
declare d uuid;
begin
  insert into public.documents (organization_id, title, confidentiality, expires_on, member_id, uploaded_by)
  values (pg_temp.id('org'), title, conf, expires, member, 'd0000000-0000-0000-0000-00000000000d') returning id into d;
  insert into public.document_versions (organization_id, document_id, storage_path, original_name, mime_type, size_bytes, checksum, created_by)
  values (pg_temp.id('org'), d, pg_temp.id('org') || '/' || d || '/' || gen_random_uuid() || '.pdf', title || '.pdf',
    'application/pdf', 1000, repeat('a', 64), 'd0000000-0000-0000-0000-00000000000d');
  return d;
end;
$$;
grant execute on function pg_temp.add_doc(text, text, date, uuid) to authenticated;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into ctx values ('org', public.create_organization('club', 'AS Tests', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);
insert into ctx select 'm3', public.create_member(pg_temp.id('org'), '{"first_name":"Eli","last_name":"Obiang"}');
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
insert into ctx values ('org_b', public.create_organization('club', 'FC Autre', 'GA', 'fr-GA', 'Africa/Libreville', 'XAF', array['football'])::text);

reset role;
insert into public.user_organization_roles (user_id, organization_id, role_id, status)
select u, pg_temp.id('org'), (select id from public.roles where code = r and organization_id is null), 'active'
from (values ('c0000000-0000-0000-0000-00000000000c'::uuid, 'coach'), ('d0000000-0000-0000-0000-00000000000d'::uuid, 'secretary'),
             ('e0000000-0000-0000-0000-00000000000e'::uuid, 'member')) v(u, r);
update public.members set user_id = 'e0000000-0000-0000-0000-00000000000e' where id = pg_temp.id('m3');
set local role authenticated;

-- ===== M07-01 / M07-03 / M07-04 Dépôt, métadonnées, versions (secrétaire : documents.write) =====
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d', 'aal1');
insert into public.document_folders (organization_id, name, category) values (pg_temp.id('org'), 'Assurances', 'insurance');
select is((select count(*)::int from public.document_folders), 1, 'a secretary creates a folder');
insert into ctx select 'statuts', pg_temp.add_doc('Statuts', 'members');
insert into ctx select 'pv', pg_temp.add_doc('PV AG', 'staff');
insert into ctx select 'contrat', pg_temp.add_doc('Contrat sponsor', 'restricted');
insert into ctx select 'certif', pg_temp.add_doc('Certificat médical', 'restricted', null, pg_temp.id('m3'));
insert into ctx select 'assurance', pg_temp.add_doc('Assurance', 'staff', current_date + 10);
select ok((select current_version_id is not null from public.documents where id = pg_temp.id('pv')), 'the first version becomes current');
insert into public.document_versions (organization_id, document_id, storage_path, original_name, mime_type, size_bytes, checksum, created_by)
values (pg_temp.id('org'), pg_temp.id('pv'), pg_temp.id('org') || '/v2.pdf', 'pv-v2.pdf', 'application/pdf', 900, repeat('b', 64), 'd0000000-0000-0000-0000-00000000000d');
select is((select v.version_no from public.documents d join public.document_versions v on v.id = d.current_version_id
  where d.id = pg_temp.id('pv')), 2, 'a new version is numbered and becomes current');
select throws_ok($$ insert into public.document_versions (organization_id, document_id, storage_path, original_name, mime_type, size_bytes, checksum, scan_status, created_by)
  values (pg_temp.id('org'), pg_temp.id('pv'), pg_temp.id('org') || '/x.pdf', 'x.pdf', 'application/pdf', 9, repeat('c', 64), 'clean', 'd0000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'the client cannot mark a file as scanned');
select throws_ok($$ insert into public.document_versions (organization_id, document_id, storage_path, original_name, mime_type, size_bytes, checksum, created_by)
  values (pg_temp.id('org'), pg_temp.id('pv'), pg_temp.id('org_b') || '/x.pdf', 'x.pdf', 'application/pdf', 9, repeat('c', 64), 'd0000000-0000-0000-0000-00000000000d') $$,
  '23514', null, 'a file is stored under its own organization only');
select throws_ok($$ update public.document_versions set checksum = repeat('d', 64) $$, '42501', null, 'a version cannot be altered');

-- ===== M07-07 Alerte d'expiration =====
select is((select count(*)::int from public.notifications where type = 'document.expiring'), 1,
  'an expiry within 30 days notifies the document manager');
update public.documents set title = 'Assurance 2026', expires_on = expires_on where id = pg_temp.id('assurance');
select is((select count(*)::int from public.notifications where type = 'document.expiring'), 1, 'the alert is not sent twice');

-- ===== M07-05 Partage =====
insert into public.document_shares (organization_id, document_id, token_hash, expires_at, created_by)
values (pg_temp.id('org'), pg_temp.id('contrat'), encode(extensions.digest(repeat('1', 64), 'sha256'), 'hex'), now() + interval '2 days', 'd0000000-0000-0000-0000-00000000000d');
select throws_ok($$ insert into public.document_shares (organization_id, document_id, token_hash, expires_at, created_by)
  values (pg_temp.id('org'), pg_temp.id('contrat'), repeat('e', 64), now() + interval '60 days', 'd0000000-0000-0000-0000-00000000000d') $$,
  '23514', null, 'a share link expires within 30 days');
insert into public.document_shares (organization_id, document_id, role_id, created_by)
values (pg_temp.id('org'), pg_temp.id('contrat'), (select id from public.roles where code = 'coach' and organization_id is null), 'd0000000-0000-0000-0000-00000000000d');

-- ===== Validation : un fichier non validé reste bloqué =====
reset role;
insert into storage.objects (bucket_id, name)
select 'documents', storage_path from public.document_versions where document_id = pg_temp.id('contrat');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.resolve_document_share(repeat('1', 64))), 0, 'a link to a file not yet approved opens nothing');
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'documents'), 0, 'a file not yet approved is blocked for readers');
select throws_ok($$ select public.review_document_version((select id from public.document_versions where document_id = (select v::uuid from ctx where k = 'contrat')), true) $$,
  '42501', null, 'a coach cannot approve a file');
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'documents'), 1, 'a manager can open a pending file to check it');
select public.review_document_version((select id from public.document_versions where document_id = pg_temp.id('contrat')), true);
select throws_ok($$ select public.review_document_version((select id from public.document_versions where document_id = (select v::uuid from ctx where k = 'contrat')), false) $$,
  '23514', null, 'a version is reviewed once');

-- ===== M07-03 Confidentialité =====
select pg_temp.as_user('e0000000-0000-0000-0000-00000000000e', 'aal1');
select is((select string_agg(title, ',' order by title) from public.documents), 'Certificat médical,Statuts',
  'a member sees documents for all members and his own');
select is((select count(*)::int from public.notifications), 0, 'notifications are private to their recipient');
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c', 'aal1');
select is((select string_agg(title, ',' order by title) from public.documents), 'Assurance 2026,Contrat sponsor,PV AG,Statuts',
  'a coach sees staff documents and those shared with his role');
select is((select count(*)::int from storage.objects where bucket_id = 'documents'), 1, 'an approved file is open to its readers');
select is((select count(*)::int from public.document_versions where document_id = (select v::uuid from ctx where k = 'certif')), 0,
  'files of a hidden document are hidden too');
select throws_ok($$ insert into public.documents (organization_id, title, uploaded_by) values ((select v::uuid from ctx where k = 'org'), 'X', 'c0000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'a coach (documents.read) cannot upload');
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.documents), 0, 'another club sees nothing');

-- ===== Lien temporaire (anonyme) =====
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select title from public.resolve_document_share(repeat('1', 64))), 'Contrat sponsor', 'a valid link opens the document');
select is((select count(*)::int from public.resolve_document_share(repeat('2', 64))), 0, 'an unknown token opens nothing');
reset role;
update public.document_shares set revoked_at = now() where token_hash is not null;
set local role anon;
select is((select count(*)::int from public.resolve_document_share(repeat('1', 64))), 0, 'a revoked link opens nothing');
reset role;
select is((select count(*)::int from public.audit_logs where action = 'document.share_access' and organization_id = pg_temp.id('org')), 2, 'every link opening is logged, even when the file is blocked');
select is((select count(*)::int from storage.buckets where id = 'documents' and not public), 1, 'the documents bucket is private');

select * from finish();
rollback;
