-- Défaut D-01 (tests V1) : les fonctions réseau réservées aux comptes connectés restaient exécutables par
-- « anon » (droit par défaut du schéma public). Elles refusaient déjà l'appel (require_user / RLS),
-- on retire le droit lui-même : défense en profondeur.
revoke execute on function public.request_connection(uuid, uuid, text), public.respond_connection(uuid, boolean),
  public.list_connections(uuid), public.list_network_posts(text, text, integer), public.report_network_post(uuid, text)
  from anon;
