-- Contrôles de catalogue (tests V1, phase 5) : RLS partout, et liste fermée des fonctions ouvertes aux visiteurs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity)), 0,
  'every public table has RLS enabled and forced');

select is((select coalesce(string_agg(tablename || '.' || policyname, ',' order by tablename, policyname), '')
  from pg_policies where schemaname = 'public' and (qual = 'true' or with_check = 'true')),
  'disciplines.disciplines_select,disciplines.disciplines_select_anon',
  'using (true) only on read-only reference data');

select is((select string_agg(p.proname, ',' order by p.proname) from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
    and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype and p.prosecdef),
  'get_org_profile,list_public_plans,resolve_document_share,search_directory',
  'visitors can only call the public directory, plans and share-link functions');

select * from finish();
rollback;
