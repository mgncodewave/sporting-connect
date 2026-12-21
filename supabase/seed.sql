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
