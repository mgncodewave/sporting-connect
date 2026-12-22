-- Contenu juridique de DÉMONSTRATION — local et CI uniquement, jamais en staging ni en production.
-- Aucun texte n'est un contenu juridique réel : le pack Gabon sera fourni et validé par un juriste partenaire.
insert into public.legal_resources (country_id, category, title, summary, body, language, reviewed_at, status)
select c.id, v.category::public.legal_category, v.title, v.summary,
  '[À COMPLÉTER — à valider par un juriste]' || chr(10) || 'Texte de démonstration sans valeur juridique.',
  'fr', current_date, 'published'
from public.countries c,
  (values ('creation', '[DÉMO] Créer une association sportive', 'Étapes de création (démonstration).'),
          ('assemblies', '[DÉMO] Tenir une assemblée générale', 'Convocation, quorum, procès-verbal (démonstration).')) as v (category, title, summary)
where c.code = 'GA'
  and not exists (select 1 from public.legal_resources r where r.title = v.title);

insert into public.legal_templates (country_id, category, name, template_body, variables, language, version, status)
select c.id, 'assemblies', '[DÉMO] Procès-verbal d''assemblée générale',
  'PROCÈS-VERBAL DE L''ASSEMBLÉE GÉNÉRALE' || chr(10) || chr(10) ||
  'Organisation : {{organization_name}}' || chr(10) || 'Date : {{meeting_date}}' || chr(10) ||
  'Président de séance : {{chair_name}}' || chr(10) || chr(10) ||
  '[À COMPLÉTER — à valider par un juriste]',
  '[{"key":"organization_name","label":"Nom de l''organisation"},{"key":"meeting_date","label":"Date de l''assemblée"},{"key":"chair_name","label":"Président de séance"}]',
  'fr', '0.1-demo', 'published'
from public.countries c
where c.code = 'GA'
  and not exists (select 1 from public.legal_templates t where t.name = '[DÉMO] Procès-verbal d''assemblée générale');

insert into public.compliance_requirements (country_id, org_type, title, description, frequency, status)
select c.id, v.org_type::public.organization_type, v.title, '[À COMPLÉTER — à valider par un juriste]', v.frequency, 'published'
from public.countries c,
  (values ('club', '[DÉMO] Assemblée générale annuelle', 'yearly'),
          ('association', '[DÉMO] Assemblée générale annuelle', 'yearly'),
          ('club', '[DÉMO] Déclaration de l''organisation', 'once')) as v (org_type, title, frequency)
where c.code = 'GA'
  and not exists (select 1 from public.compliance_requirements r where r.title = v.title and r.org_type::text = v.org_type);
