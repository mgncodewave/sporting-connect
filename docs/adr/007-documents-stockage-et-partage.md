# ADR 007 — Documents : stockage privé, versions et partage par lien

Date : 22/12/2026 — Statut : accepté — Exigences : M07-01 à M07-07, M10-01 (in-app).

## Contexte

Les clubs archivent des pièces sensibles (statuts, PV, certificats médicaux, pièces d'identité). La fiche sécurité §9 impose : type vérifié par signature, nom de stockage aléatoire, chemin cloisonné par organisation, bucket privé, URL signées courtes, liens de partage à jeton aléatoire avec expiration obligatoire, révocables et journalisés, empreinte par version.

## Décision

- **Stockage** : bucket Supabase `documents` privé (10 Mo, types en liste blanche). Chemin `<organisation>/<document>/<uuid>.<ext>`. L'écriture exige `documents.write` sur l'organisation du chemin ; la lecture d'un objet n'est permise que si la ligne `document_versions` correspondante est lisible (la RLS des documents s'applique donc aux fichiers).
- **Contrôle du fichier côté serveur** : type déterminé par le contenu (signatures PDF, JPEG, PNG, WebP, conteneurs Office, CSV UTF-8), métadonnées EXIF/XMP/IPTC et textes PNG retirés des images, empreinte SHA-256 enregistrée. Sans dépendance.
- **Versions en ajout seul** : numéro calculé par la base, la dernière version devient courante ; aucune modification ni suppression de version (suppression du document entier seulement).
- **Confidentialité** : `members` (tous les membres), `staff` (`documents.read`), `restricted` (`documents.write` + rôles avec qui le document est partagé). Le membre concerné voit toujours ses propres documents.
- **Partage par lien** : jeton de 256 bits affiché une seule fois ; seule son empreinte SHA-256 est stockée ; expiration obligatoire (30 jours max.), révocation, accès journalisé dans `audit_logs`. La validation se fait en base (`resolve_document_share`) ; ensuite seulement, le serveur signe le fichier 5 minutes avec la clé secrète (variable serveur optionnelle `SUPABASE_SECRET_KEY` ; sans elle, les liens sont désactivés).
- **Tags** : colonne `text[]` (10 max., index GIN) au lieu des tables `document_tags`/`document_links` du modèle : plus simple, suffisant pour la recherche M07-06.
- **Alertes d'expiration (M07-07)** : notification in-app aux gestionnaires (`documents.write`) dès qu'une échéance tombe dans les 30 jours, à l'enregistrement puis chaque jour (pg_cron), dédoublonnée par document et date.

## Conséquences

- **Validation avant accès (décision de Richard, 22/12/2026)** : toute version déposée est `pending` et reste bloquée (téléchargement, partage, lien) jusqu'à ce qu'un gestionnaire (`documents.write`) l'ouvre pour la vérifier puis la valide ou la bloque (`review_document_version`, journalisé). Un lien temporaire sert la dernière version validée. Un antivirus pourra plus tard faire cette validation automatiquement.
- E-mail et SMS des notifications : après le choix du fournisseur (pas de domaine pour l'instant).
- Reçus de paiement : toujours générés à la demande (ADR 006) ; `transactions.receipt_document_id` est relié aux documents pour un archivage ultérieur.
