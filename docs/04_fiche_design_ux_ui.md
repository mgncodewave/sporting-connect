<!-- Converti depuis 04_Fiche_design_UX_UI_Sporting_Connect.docx — version 1.0 — source de vérité : ce fichier .md -->

> _[Figure 1 : voir le .docx original]_

Fiche design UX/UI

Charte, design system et spécifications d'interface

Gérer • Connecter • Développer

| Projet | Version | Date | Auteur |
|---|---|---|---|
| Sporting Connect | v1.0 | 14 décembre 2026 | Richard Ngoubadjambo |

Sommaire

## 1. Analyse de l'identité fournie

La planche de marque, le logo et les favicons remis constituent la base de ce document. Ils sont conservés tels quels ; la fiche en déduit un design system complet et directement exploitable.

> _[Figure 2 : voir le .docx original]_

Figure 1 — Planche de marque Sporting Connect (document source)

### 1.1 Lecture de la marque

| Élément | Constat | Conséquence pour l'interface |
|---|---|---|
| Nom et signature | « Sporting Connect — Gérer • Connecter • Développer » | Trois verbes qui structurent la navigation et le ton (organiser, relier, faire grandir) |
| Symbole | Athlète en mouvement, trajectoires bleues et orange, pixels carrés (numérique) | Énergie, dynamisme, lien sport/technologie ; les pixels peuvent servir d'ornement |
| Couleurs | Bleu marine dominant, orange d'accent, bleu sport secondaire | Interface sobre et fiable (marine), actions et temps forts en orange |
| Typographie | Montserrat, graisses fortes | Titres affirmés, lisibilité confirmée en tailles courantes |
| Valeurs | Collaboration, fiabilité, performance, innovation | Interface claire, rassurante, orientée résultats |
| Modules | Clubs, compétitions, finances, archives, réseau, juridique, statistiques | Sept entrées de navigation principales, icônes dédiées |

### 1.2 Logo et favicons

> _[Figure 3 : voir le .docx original]_

Figure 2 — Logo principal et déclinaisons d'icônes (document source)

| Usage | Version | Règles |
|---|---|---|
| En-tête du site et de l'application (fond clair) | Logo horizontal couleur | Hauteur 32 à 40 px ; zone de protection égale à la hauteur du « S » |
| Fond marine / pied de page | Version blanche | Utiliser la version monochrome blanche ; jamais de dégradé sur le texte |
| Barre latérale réduite, mobile | Icône carrée sans texte | Dimensions minimales 24 px |
| Favicon navigateur | Icône carrée fond marine | Exports 16, 32, 48, 180, 192 et 512 px |
| Icône d'application | Carré arrondi marine | Marges de 12 % ; format maskable pour Android |
| Photo de profil réseaux | Icône ronde avec anneau orange | Cercle de 400 px |

#### Interdits

- Déformer, pivoter ou recolorer le logo ; ajouter des ombres ; placer le logo couleur sur fond orange ou photo chargée.
- Réduire le logo horizontal sous 24 px de haut (passer à l'icône).

## 2. Principes UX

| Principe | Application |
|---|---|
| Clarté avant tout | Un écran = une tâche principale ; une seule action primaire (orange) visible |
| Pensé pour des bénévoles | Vocabulaire simple, aucune notion technique, assistance contextuelle et exemples dans les champs |
| Rapidité | Parcours courts, valeurs par défaut intelligentes, import en masse, recherche globale (Ctrl+K) |
| Confiance | Confirmations explicites pour les actions sensibles, historique visible, messages de sécurité discrets |
| Mobile-first, faible débit | Écrans légers, listes paginées, images compressées, états de chargement par squelettes |
| Inclusif | Accessibilité WCAG 2.1 AA, langage clair, textes lisibles, icônes accompagnées de libellés |
| Neutre par pays | Aucune référence nationale fixe ; devise, date et langue pilotées par les paramètres de l'organisation |

## 3. Personas

| Persona | Profil | Besoins | Frustrations actuelles |
|---|---|---|---|
| Marie, trésorière d'association (38 ans) | Bénévole, usage du téléphone et d'Excel | Suivre cotisations et dépenses, produire un rapport pour l'AG | Cahiers papier, relances manuelles, justificatifs perdus |
| Patrick, président de club (52 ans) | Dirigeant expérimenté, peu à l'aise avec l'informatique | Vue d'ensemble, obligations légales, mise en relation | Peur de manquer une obligation, documents dispersés |
| Samuel, entraîneur (29 ans) | Très mobile, utilise WhatsApp | Convocations, présences, liste des joueurs | Informations éparpillées, relances individuelles |
| Dr Okoye, responsable de ligue (45 ans) | Cadre d'une ligue régionale | Données consolidées de ses clubs, affiliations | Données incomparables, retards de transmission |
| Léa, parent de joueur (34 ans) | Mobile, paiement par Mobile Money | Payer, recevoir un reçu, voir le planning | Manque d'information, paiements sans reçu |

## 4. Architecture de l'information

### 4.1 Navigation principale de l'application

| Entrée | Sous-sections | Icône suggérée |
|---|---|---|
| Tableau de bord | Vue d'ensemble, tâches à faire, alertes | layout-dashboard |
| Clubs et membres | Membres, licences, équipes, saisons, événements | users |
| Compétitions | Compétitions, calendrier, classements (V2) | trophy |
| Finances | Synthèse, transactions, cotisations, budgets, rapports | calculator |
| Documents | Dossiers, expirations, modèles | folder-archive |
| Réseau | Annuaire, annonces, messages, connexions | network |
| Assistance juridique | Ressources, modèles, conformité, demandes | scale |
| Statistiques | Indicateurs, qualité des données, exports | bar-chart-3 |
| Paramètres | Organisation, rôles, abonnement, consentements | settings |

### 4.2 Plan du site public

- Accueil • Fonctionnalités • Tarifs • Ressources (blog, guides) • À propos • Contact • Connexion • Inscription • Annuaire public • Mentions légales et confidentialité.

### 4.3 Parcours clés

| Parcours | Étapes |
|---|---|
| Premier démarrage | Inscription → vérification → type d'organisation → identité → discipline et pays → invitation de l'équipe → tableau de bord avec liste « Pour bien démarrer » |
| Ajouter des membres | Membres → Ajouter ou Importer → modèle CSV → contrôle des erreurs → validation → récapitulatif |
| Encaisser une cotisation | Finances → Cotisations → membre → Enregistrer un paiement → reçu généré et envoyé |
| Trouver un modèle juridique | Assistance juridique → catégorie → modèle → personnalisation guidée → document enregistré en archive |
| Contacter un club | Réseau → annuaire → filtres → profil → Demander une mise en relation → messagerie |

## 5. Design system

### 5.1 Couleurs de marque

| Teinte | Nom / code | Usage | Contraste |
|---|---|---|---|
|  | Bleu Marine #0B2D6B | Couleur dominante : en-têtes, barre latérale, titres, liens forts | 13:1 avec le blanc — AAA |
|  | Orange Énergie #FF7A00 | Actions primaires, accents, indicateurs de progression | 2,6:1 avec le blanc — texte marine dessus (5:1) |
|  | Bleu Sport #0096FF | Éléments interactifs secondaires, graphiques, infobulles | 3,1:1 — réservé aux grands éléments |
|  | Gris Clair #F4F7FB | Fonds d'application et de sections | Fond uniquement |
|  | Vert Succès #28A745 | Statuts positifs, validations, croissance | 3,1:1 — réservé aux icônes et fonds |

Règle d'accessibilité : le texte blanc ne doit pas être posé sur l'orange ni sur le bleu sport ; utiliser le texte marine sur orange (bouton primaire) ou les variantes sombres ci-dessous pour du texte coloré.

### 5.2 Palette étendue (jetons)

| Teinte | Nom / code | Usage | Contraste |
|---|---|---|---|
|  | Marine 900 (#071D45) #071D45 | Survol de la barre latérale, fonds sombres | Texte blanc 16:1 |
|  | Marine 500 (#1E4FA3) #1E4FA3 | Liens, éléments sélectionnés, bordures actives | 6,7:1 avec le blanc |
|  | Marine 100 (#E8EEF9) #E8EEF9 | Fond de ligne sélectionnée, badges info | Texte marine 11:1 |
|  | Orange 600 (#E56700) #E56700 | Survol et état pressé du bouton primaire | Texte marine 4:1 (grandes tailles) |
|  | Orange texte (#B45309) #B45309 | Texte et icônes orange sur fond clair | 5:1 avec le blanc |
|  | Orange 100 (#FFEBD6) #FFEBD6 | Fond d'alerte douce, badges d'attention | Texte #B45309 4,4:1 (gras) |
|  | Bleu lien (#0066CC) #0066CC | Liens dans les textes | 5,5:1 avec le blanc |
|  | Vert texte (#1E7E34) #1E7E34 | Texte de succès sur fond clair | 5,1:1 avec le blanc |
|  | Vert 100 (#DFF5E5) #DFF5E5 | Fond de badge succès | Texte vert 4,5:1 |
|  | Rouge erreur (#DC2626) #DC2626 | Bordure d'erreur, icônes de danger | 4,8:1 avec le blanc |
|  | Rouge 100 (#FEE2E2) #FEE2E2 | Fond de message d'erreur | Texte #B91C1C 5,9:1 |
|  | Ambre alerte (#F59E0B) #F59E0B | Icônes d'avertissement | Texte #92400E sur fond ambre clair |
|  | Gris 900 (#111827) #111827 | Texte principal | 16:1 |
|  | Gris 500 (#6B7280) #6B7280 | Texte secondaire | 4,8:1 |
|  | Gris 300 (#D1D5DB) #D1D5DB | Bordures, séparateurs | Éléments non textuels |
|  | Blanc (#FFFFFF) #FFFFFF | Cartes et surfaces | — |

Les rapports de contraste sont des valeurs calculées à partir de la formule WCAG ; ils seront revérifiés dans Figma avant livraison.

### 5.3 Typographie

| Rôle | Police | Taille / interligne | Graisse |
|---|---|---|---|
| Display (site public) | Montserrat | 48 / 56 (mobile 32 / 40) | 800 |
| Titre 1 | Montserrat | 32 / 40 (mobile 26 / 34) | 700 |
| Titre 2 | Montserrat | 24 / 32 | 700 |
| Titre 3 | Montserrat | 20 / 28 | 600 |
| Titre 4 (cartes) | Montserrat | 16 / 24 | 600 |
| Corps | Inter (secours : système) | 16 / 24 (application 14 / 20 en tableau) | 400 |
| Corps petit / légendes | Inter | 13 / 18 | 400 – 500 |
| Boutons et étiquettes | Montserrat | 14 / 20, capitale initiale | 600 |
| Chiffres clés (KPI) | Montserrat | 32 / 36, chiffres tabulaires | 700 |

Montserrat est la police principale définie par la marque. Inter est proposée pour les textes longs et les tableaux denses (meilleure lisibilité en petite taille) ; les deux sont libres de droits et auto-hébergeables.

### 5.4 Grille, espacement, formes

| Jeton | Valeur |
|---|---|
| Échelle d'espacement (base 4) | 4 – 8 – 12 – 16 – 24 – 32 – 48 – 64 px |
| Grille bureau | 12 colonnes, gouttière 24 px, largeur de contenu max 1280 px ; barre latérale 256 px (72 px réduite) |
| Grille tablette | 8 colonnes, gouttière 16 px |
| Grille mobile | 4 colonnes, marges 16 px |
| Points de rupture | Mobile < 640 • Tablette 640–1023 • Bureau ≥ 1024 • Large ≥ 1440 |
| Rayons | Petit 6 px (champs, badges) • Moyen 12 px (cartes, boutons) • Grand 20 px (modales) • Rond 999 px |
| Ombres | Niveau 1 : 0 1 2 rgba(11,45,107,.08) • Niveau 2 : 0 4 12 rgba(11,45,107,.10) • Niveau 3 : 0 12 32 rgba(11,45,107,.16) |
| Bordures | 1 px, gris 300 ; focus : 2 px bleu sport avec décalage de 2 px |
| Mouvement | 150 ms (survols), 250 ms (panneaux) ; courbe ease-out ; respect de « réduire les animations » |

### 5.5 Iconographie et visuels

- Jeu d'icônes Lucide (trait 1,75 px, coins arrondis), cohérent avec le style de la planche ; taille 20 px dans l'interface, 24 px en navigation.
- Motif décoratif : trajectoires courbes et petits carrés (issus du logo) en en-têtes et pages vides.
- Photographie : silhouettes bleutées d'athlètes en action, sports variés, représentation locale et inclusive.
- Illustrations d'états vides : formes simples marine/orange sur fond gris clair.

## 6. Bibliothèque de composants

| Composant | Variantes et règles |
|---|---|
| Bouton primaire | Fond orange, texte marine, hauteur 44 px, rayon 12 ; survol orange 600 ; désactivé gris 200 |
| Bouton secondaire | Contour marine 1,5 px, texte marine ; fond marine 100 au survol |
| Bouton tertiaire / lien | Texte bleu lien, soulignement au survol |
| Bouton destructif | Fond rouge, confirmation obligatoire par modale |
| Champ de saisie | Hauteur 44 px, libellé au-dessus, aide en dessous, états : défaut, focus, erreur, succès, désactivé |
| Sélecteurs | Liste déroulante avec recherche, cases à cocher, boutons radio, interrupteur |
| Carte | Fond blanc, bordure gris 200, rayon 12, ombre niveau 1 ; carte KPI avec icône et variation |
| Tableau | En-tête gris clair, lignes 52 px, tri, filtres, sélection multiple, actions en ligne, pagination, version carte sur mobile |
| Badges de statut | Actif (vert), En attente (orange), Suspendu (gris), En retard (rouge), Brouillon (bleu) |
| Navigation | Barre latérale marine (bureau), barre inférieure à 5 entrées (mobile), fil d'Ariane, onglets |
| Fenêtres | Modale (confirmation, formulaire court), panneau latéral (détail), toast (retour d'action) |
| Graphiques | Barres, lignes, anneaux ; palette marine, bleu sport, orange, vert ; étiquettes directes ; alternatives textuelles |
| Téléversement | Zone de dépôt, barre de progression, aperçu, validation de type et taille |
| Assistants (wizards) | Étapes numérotées, sauvegarde automatique, retour possible |
| États vides | Illustration, phrase d'explication, action principale |
| Chargement | Squelettes pour listes et cartes ; indicateurs circulaires pour actions courtes |
| Erreurs | Message en langage clair, cause, action de correction ; pas de codes techniques visibles |

## 7. Inventaire des écrans

Les maquettes HTML et Figma couvrent l'ensemble des écrans ci-dessous (voir livrable 05).

| N° | Écran | Contenu principal | Version |
|---|---|---|---|
| P1 | Accueil public | Héros (« Gérez, organisez et développez votre organisation sportive »), modules, valeurs, témoignages, appel à l'action | V1 |
| P2 | Tarifs | Quatre formules, tableau comparatif, questions fréquentes | V1 |
| P3 | Annuaire public | Recherche et cartes d'organisations | V1 |
| A1 | Connexion | E-mail ou téléphone, mot de passe, 2FA, lien d'oubli | V1 |
| A2 | Inscription | Création de compte, choix du pays et de la langue | V1 |
| A3 | Création de l'organisation (wizard) | 5 étapes avec progression | V1 |
| D1 | Tableau de bord | KPI, tâches, alertes d'expiration, activité, raccourcis | V1 |
| M1 | Liste des membres | Tableau filtrable, import/export, actions groupées | V1 |
| M2 | Fiche membre | Identité, licences, équipes, cotisations, documents, consentements | V1 |
| M3 | Formulaire membre / import | Saisie par sections, import CSV avec contrôle d'erreurs | V1 |
| E1 | Équipes et saisons | Cartes d'équipes, effectifs, saison courante | V1 |
| E2 | Calendrier et événements | Vue mois/semaine, convocations, présences | V1 |
| C1 | Compétitions | Liste, classement, calendrier des rencontres, saisie des résultats | V2 |
| F1 | Synthèse financière | Trésorerie, recettes/dépenses, impayés, graphiques | V1 |
| F2 | Transactions | Tableau, ajout d'une écriture, justificatif | V1 |
| F3 | Cotisations | Suivi par membre, relances, paiement, reçu | V1 |
| F4 | Budget et rapport annuel | Budget par catégorie, écarts, export | V1 |
| DOC1 | Documents | Dossiers, aperçu, versions, expirations, partage | V1 |
| R1 | Annuaire du réseau | Filtres, cartes, demande de mise en relation | V1 |
| R2 | Annonces et messagerie | Fil d'annonces, conversations | V1 |
| J1 | Assistance juridique | Bibliothèque, modèles, checklist de conformité, demande d'expert | V1 |
| S1 | Statistiques | Indicateurs d'organisation, qualité des données | V1 |
| S2 | Tableau institutionnel | Indicateurs agrégés par discipline et région | V2 |
| AB1 | Abonnement | Plan actuel, consommation, factures, changement de formule | V1 |
| PAR1 | Paramètres | Organisation, rôles et permissions, confidentialité et consentements, langue et pays | V1 |
| ADM1 | Back-office | Organisations, plans, packs pays, experts, support, audit | V1 |

### 7.1 Spécifications détaillées d'écrans clés

#### Tableau de bord (D1)

- Bandeau de bienvenue avec nom de l'organisation, saison courante et bouton « Ajouter un membre ».
- Quatre cartes KPI : membres actifs, cotisations encaissées, impayés, documents à renouveler.
- Bloc « À faire » : tâches priorisées (conformité, cotisations en retard, licences expirantes).
- Graphique recettes/dépenses sur 6 mois et répartition des membres par catégorie.
- Activité récente et raccourcis vers les 4 actions fréquentes.

#### Liste des membres (M1)

- Barre de recherche, filtres (statut, catégorie, équipe, licence), vues enregistrées.
- Tableau : photo, nom, catégorie, équipe, licence (badge), cotisation (badge), actions.
- Actions groupées : message, export, changement de statut ; version carte sur mobile.

#### Fiche membre (M2)

- En-tête : photo, nom, statut, actions rapides ; onglets : Profil, Sport, Cotisations, Documents, Historique.
- Indicateur de complétude de la fiche avec suggestions pour la compléter.

#### Assistance juridique (J1)

- Barre « Que cherchez-vous ? » avec catégories (création, assemblées, contrats, assurances, données personnelles).
- Checklist de conformité avec échéances et statuts ; bouton « Demander un expert ».
- Bandeau d'avertissement : information générale, non substitutive d'un conseil juridique.

## 8. Responsive et mobile

| Élément | Bureau | Mobile |
|---|---|---|
| Navigation | Barre latérale fixe | Barre inférieure (Accueil, Membres, Finances, Documents, Plus) |
| Tableaux | Colonnes complètes | Cartes empilées avec 3 informations clés |
| Formulaires | 2 colonnes | 1 colonne, boutons pleine largeur |
| Graphiques | Côte à côte | Empilés, légende sous le graphique |
| Actions principales | En-tête de page | Bouton flottant ou barre fixe en bas |
| Recherche globale | Barre haute (Ctrl+K) | Icône avec plein écran |

## 9. Accessibilité

- Conformité WCAG 2.1 AA : contrastes vérifiés, focus visible, ordre de tabulation logique, cibles tactiles ≥ 44 px.
- Libellés associés à chaque champ, messages d'erreur liés par aria-describedby, annonces par régions live pour les toasts.
- Information jamais portée par la couleur seule : badges avec texte et icône.
- Graphiques accompagnés d'un tableau de données alternatif.
- Prise en charge du zoom 200 %, du mode contraste élevé et de la réduction des animations.

## 10. Ton éditorial

| Contexte | Exemple |
|---|---|
| Accueil | « Gérez, organisez et développez votre organisation sportive. » |
| Action | « Ajouter un membre », « Enregistrer un paiement » (verbes concrets) |
| Succès | « Paiement enregistré. Le reçu a été envoyé à Léa. » |
| Erreur | « Le numéro de téléphone semble incomplet. Vérifiez qu'il compte 9 chiffres. » (adapté au pays) |
| Vide | « Aucun document pour le moment. Déposez vos statuts pour commencer. » |
| Juridique | « Ces informations sont générales. Pour un avis adapté à votre situation, consultez un expert. » |

Ton : professionnel, chaleureux, direct ; vouvoiement ; phrases courtes ; pas de jargon.

## 11. Transmission vers Figma

### 11.1 Structure du fichier

| Page Figma | Contenu |
|---|---|
| 00 Couverture | Titre, version, statut |
| 01 Fondations | Couleurs, typographie, grille, espacements, rayons, ombres, icônes |
| 02 Composants | Boutons, champs, cartes, tableaux, badges, navigation, modales, graphiques (avec variantes) |
| 03 Public | Accueil, tarifs, annuaire public (bureau et mobile) |
| 04 Authentification | Connexion, inscription, wizard |
| 05 Application | Tableau de bord, membres, équipes, finances, documents, réseau, juridique, statistiques, abonnement, paramètres |
| 06 Back-office | Écrans d'administration |
| 07 Prototype | Parcours liés (premier démarrage, cotisation) |

### 11.2 Conventions

- Cadres : Bureau 1440 × 1024, Tablette 834 × 1112, Mobile 390 × 844.
- Auto-layout partout ; composants avec variantes (taille, état, type) et propriétés booléennes.
- Variables Figma pour couleurs, espacements, rayons ; modes Clair et Sombre (préparé, non livré en V1).
- Nommage : Page / Section / Composant / Variante ; calques en français.

### 11.3 Import des maquettes HTML dans Figma

- Ouvrir le fichier 05_Maquette_Sporting_Connect.html dans le navigateur (Chrome).
- Dans Figma, installer le plugin communautaire html.to.design (ou « Anima »).
- Importer chaque écran : le plugin crée des calques éditables à partir de la page affichée (largeur 1440 ou 390).
- Importer sporting-connect-tokens.json avec le plugin Tokens Studio pour créer couleurs, typographies et espacements.
- Convertir les groupes répétés en composants et appliquer l'auto-layout.
Le fichier de jetons (couleurs, typographie, espacements, rayons) est fourni avec la maquette.

## 12. Critères de validation du design

- Tous les écrans de l'inventaire existent en versions bureau et mobile.
- Chaque composant est défini avec ses états (défaut, survol, focus, actif, désactivé, erreur).
- Contrastes vérifiés dans Figma, aucun texte blanc sur orange.
- Test d'utilisabilité avec 5 dirigeants : création d'organisation et import de membres réussis sans aide en moins de 20 minutes.
- Cohérence avec la planche de marque validée par le commanditaire.

## Mise à jour v1.1 (21/12/2026) — style « cartes flottantes » (ADR 002)

Source de vérité technique : `packages/ui/src/tokens.css`.

| Jeton | Valeur | Usage |
|---|---|---|
| `radius-xl` | 28 px | cartes |
| `radius-2xl` | 36 px | cartes « héros » |
| `shadow-float` | ombre marine douce + liseré clair | cartes et barres flottantes |
| `canvas-gradient` | dégradé blanc → `#F4F7FB` → `navy-100` | fond d'application |
| `orange-text` | `#B45309` | orange en texte sur blanc (5,0:1) |
| `orange-strong` | `#9A4A08` | texte sur `orange-100` (5,4:1) |
| `success-strong` | `#186A2C` | texte sur `success-100` (5,8:1) |
| `error-strong` | `#B91C1C` | texte sur `error-100` (5,3:1) |
| `muted-strong` | `#4B5563` | texte secondaire sur fond `canvas` (7,0:1) |

Règles : navigation principale en pills (pill active `navy-900`, texte blanc) ; bouton primaire orange + texte `navy-900` ; `#FF7A00` n'est jamais utilisé comme couleur de texte (2,6:1 sur blanc) ; `#6B7280` uniquement sur fond blanc.
