-- Données de référence V1 (paramètres pays = données, jamais du code).
insert into public.countries (code, name, currency_code, default_locale, timezone, phone_prefix)
values ('GA', 'Gabon', 'XAF', 'fr-GA', 'Africa/Libreville', '+241')
on conflict (code) do nothing;

-- Rôles système (docs/09_fiche_securite.md §6.1). Permissions : <module>.<read|write>.
insert into public.roles (organization_id, code, name, is_system, permissions) values
  (null, 'org_admin', 'Administrateur', true, '["organization.read","organization.write","roles.read","roles.write","members.read","members.write","teams.read","teams.write","finance.read","finance.write","documents.read","documents.write","network.read","network.write","legal.read","legal.write","stats.read","audit.read"]'),
  (null, 'treasurer', 'Trésorier', true, '["organization.read","members.read","teams.read","finance.read","finance.write","documents.read","legal.read","stats.read"]'),
  (null, 'secretary', 'Secrétaire', true, '["organization.read","members.read","members.write","teams.read","teams.write","finance.read","documents.read","documents.write","network.read","network.write","legal.read","legal.write","stats.read"]'),
  (null, 'coach', 'Entraîneur', true, '["organization.read","members.read","teams.read","teams.write","documents.read"]'),
  (null, 'member', 'Membre', true, '["organization.read","teams.read","network.read","legal.read"]')
on conflict do nothing;

-- Disciplines (référentiel extensible, M02-05).
insert into public.disciplines (code, name, category, is_team_sport) values
  ('football', 'Football', 'collectif', true),
  ('basketball', 'Basketball', 'collectif', true),
  ('handball', 'Handball', 'collectif', true),
  ('volleyball', 'Volley-ball', 'collectif', true),
  ('rugby', 'Rugby', 'collectif', true),
  ('athletics', 'Athlétisme', 'individuel', false),
  ('swimming', 'Natation', 'individuel', false),
  ('boxing', 'Boxe', 'combat', false),
  ('judo', 'Judo', 'combat', false),
  ('taekwondo', 'Taekwondo', 'combat', false),
  ('karate', 'Karaté', 'combat', false),
  ('tennis', 'Tennis', 'raquette', false),
  ('table_tennis', 'Tennis de table', 'raquette', false),
  ('cycling', 'Cyclisme', 'individuel', false),
  ('chess', 'Échecs', 'esprit', false)
on conflict (code) do nothing;

-- Pack pays V1 (squelette ; contenu juridique en S7).
insert into public.country_packs (country_id, version, legal_pack_ref)
select id, '1.0', 'legal/ga/v1' from public.countries where code = 'GA'
on conflict (country_id, version) do nothing;
