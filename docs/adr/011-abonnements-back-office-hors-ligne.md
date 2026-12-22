# ADR 011 — Abonnements, back-office de la plateforme et mode hors ligne

Date : 2026-12-22 — Statut : accepté — Sprint S9 (M12, back-office, PWA)

## Contexte

La V1 doit vendre des formules (Découverte, Essentiel, Pro, Réseau/Institutions), administrer la plateforme (effacements, modération, experts juridiques, pack pays) et rester utilisable avec une connexion instable.

## Décision

- **Formules en données** : `plans` et `plan_features` (`members.max`, `storage.mb`). Prix et limites vides tant qu'ils ne sont pas fixés (aucun prix inventé ; vide = « tarif à venir » ou illimité). Les limites sont appliquées par des déclencheurs en base (ajout ou réactivation de membre, dépôt de fichier), pas par l'interface.
- **Abonnement** : chaque organisation reçoit la formule par défaut à sa création ; un seul abonnement vivant par organisation. Un changement de formule émet une facture dont le montant vient de la base. Le paiement n'est enregistré que par le webhook signé (HMAC, clé serveur) via `record_platform_payment`, idempotent par référence de transaction et exigeant le montant exact ; il active alors la formule.
- **Agrégateur Mobile Money** : non choisi. Le webhook utilise un format générique signé (`x-sc-signature`) à adapter au fournisseur retenu ; l'initiation du paiement (appel serveur à l'agrégateur) sera ajoutée à ce moment.
- **Back-office** : administrateurs de la plateforme dans `private.platform_admins` (ajout en SQL uniquement), droits effectifs seulement avec une session 2FA (`aal2`). Chaque action passe par une fonction qui revérifie ce droit et journalise.
- **Effacement** : accepter anonymise le profil, détache les fiches de membre, retire rôles et consentements. Les écritures comptables et journaux sont conservés (obligations légales) ; le compte d'authentification n'est pas supprimé.
- **Limitation des tentatives** : compteur partagé en base (`hit_rate_limit`, appelable par la clé serveur uniquement), clés hachées (aucun e-mail ni IP stocké), repli en mémoire si la base est injoignable.
- **Hors ligne** : PWA installable ; le service worker garde la dernière version des pages Membres, fiche membre, Calendrier et tableau de bord, et les sert sans réseau. Le cache est vidé à chaque passage sur la page de connexion (déconnexion), pour qu'un appareil partagé ne montre rien à la personne suivante.

## Conséquences

- Hors ligne, seules les pages déjà ouvertes en chargement complet sont lisibles ; les modifications demandent une connexion (pas de file d'attente de synchronisation en V1).
- Donner les droits d'administrateur plateforme reste une opération SQL tracée dans les migrations ou le tableau de bord Supabase.
