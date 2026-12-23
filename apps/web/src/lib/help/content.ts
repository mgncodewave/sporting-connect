// In-app help, one section per module. Describe only what the app really does (checked against the code).
// shortcut: French only, like the legal pages; move to the i18n dictionaries when the English UI ships.

export interface HelpTask {
  title: string;
  steps: string[];
}

export interface HelpSection {
  id: HelpId;
  title: string;
  summary: string;
  tasks: HelpTask[];
  /** Who can act, by built-in role. */
  who: string;
  faq: { q: string; a: string }[];
}

export const HELP_IDS = [
  'overview',
  'members',
  'teams',
  'calendar',
  'documents',
  'network',
  'legal',
  'finance',
  'stats',
  'settings',
  'account',
] as const;
export type HelpId = (typeof HELP_IDS)[number];

/** Help section matching an app path, e.g. /app/<org>/finance/fees -> finance. */
export function helpIdForPath(pathname: string): HelpId {
  if (pathname.startsWith('/app/account')) return 'account';
  const segment = pathname.split('/')[3] ?? '';
  if (segment === 'notifications' || segment === 'help') return 'overview';
  return (HELP_IDS as readonly string[]).includes(segment) ? (segment as HelpId) : 'overview';
}

export const HELP: HelpSection[] = [
  {
    id: 'overview',
    title: "Vue d'ensemble",
    summary:
      'Le tableau de bord résume la vie de votre organisation : nouveaux membres des 6 derniers mois, prochains rendez-vous et derniers inscrits.',
    tasks: [
      {
        title: "Changer d'organisation",
        steps: [
          "Cliquez sur le nom de l'organisation, en haut à gauche.",
          'Choisissez une autre organisation, ou « Toutes mes organisations » pour en créer une nouvelle.',
        ],
      },
      {
        title: 'Lire ses notifications',
        steps: [
          'Cliquez sur la cloche, en haut à droite : le nombre affiché correspond aux notifications non lues.',
          'Suivez le lien de la notification (document qui expire, échéance juridique, demande de mise en relation…).',
          'Cliquez sur « Tout marquer comme lu » une fois traitées.',
        ],
      },
    ],
    who: 'Toute personne membre de l’organisation voit le tableau de bord et ses propres notifications.',
    faq: [
      {
        q: 'Pourquoi certains menus sont-ils en lecture seule ?',
        a: 'Ce que vous pouvez faire dépend de votre rôle. Demandez à un administrateur de changer votre rôle dans Paramètres.',
      },
    ],
  },
  {
    id: 'members',
    title: 'Membres',
    summary:
      'Le fichier des membres : athlètes, entraîneurs, dirigeants, bénévoles et supporters, avec leurs tuteurs pour les mineurs.',
    tasks: [
      {
        title: 'Ajouter un membre',
        steps: [
          'Ouvrez Membres, puis « Ajouter un membre ».',
          'Renseignez au minimum le prénom et le nom, puis le type et le statut.',
          'Pour un mineur, ajoutez au moins un tuteur légal et cochez son accord écrit.',
          'Cliquez sur « Enregistrer ».',
        ],
      },
      {
        title: 'Importer un fichier Excel',
        steps: [
          'Dans Membres, cliquez sur « Importer », puis « Télécharger le modèle Excel ».',
          'Remplissez le modèle (2 000 lignes et 2 Mo au maximum), en gardant la première ligne d’en-têtes.',
          'Déposez le fichier et cliquez sur « Vérifier le fichier » : les lignes en erreur sont listées avec leur motif.',
          'Cliquez sur « Importer les lignes valides », puis corrigez et réimportez les lignes en erreur.',
        ],
      },
      {
        title: 'Rechercher et exporter',
        steps: [
          'Tapez un nom, un e-mail ou un téléphone dans la recherche, et filtrez par statut si besoin.',
          'Cliquez sur « Exporter CSV » ou « Exporter Excel » pour télécharger la liste.',
        ],
      },
    ],
    who: 'Administrateur et Secrétaire ajoutent, modifient et suppriment. Trésorier et Entraîneur consultent.',
    faq: [
      {
        q: 'Le site refuse mon membre : « Ce membre existe déjà ».',
        a: 'Un membre avec le même e-mail, ou le même nom et la même date de naissance, est déjà enregistré. Cherchez-le dans la liste.',
      },
      {
        q: 'Que signifie « Fiche complète à … % » ?',
        a: 'La part des informations utiles renseignées (date de naissance, genre, téléphone, e-mail, adresse, photo). La page Statistiques > Qualité des données liste les fiches à compléter.',
      },
    ],
  },
  {
    id: 'teams',
    title: 'Équipes et saisons',
    summary: 'Organisez vos membres en équipes, saison par saison.',
    tasks: [
      {
        title: 'Créer une saison',
        steps: [
          'Ouvrez Équipes, puis la partie Saisons.',
          'Donnez un nom (ex. 2026-2027), une date de début et une date de fin, puis « Créer la saison ».',
          'Cliquez sur « Définir comme courante » pour en faire la saison affichée par défaut.',
        ],
      },
      {
        title: 'Créer une équipe et son effectif',
        steps: [
          'Dans Équipes, choisissez la saison, puis renseignez le nom et la catégorie (ex. U17, Seniors).',
          'Cliquez sur « Créer l’équipe », puis ouvrez-la.',
          'Ajoutez des membres avec leur rôle (joueur, capitaine, coach) et leur numéro de maillot.',
        ],
      },
    ],
    who: 'Administrateur, Secrétaire et Entraîneur gèrent les équipes. Les autres rôles consultent.',
    faq: [
      {
        q: 'Je ne peux pas créer d’équipe.',
        a: 'Créez d’abord une saison : chaque équipe appartient à une saison.',
      },
    ],
  },
  {
    id: 'calendar',
    title: 'Calendrier',
    summary: 'Planifiez entraînements, matchs et réunions, convoquez les équipes et notez les présences.',
    tasks: [
      {
        title: 'Planifier une séance',
        steps: [
          'Ouvrez Calendrier, puis « Nouvelle séance ».',
          'Choisissez le type, l’équipe (ou toute l’organisation), le lieu, la date, l’heure et la durée.',
          'Pour une séance régulière, choisissez « Répéter chaque » et une date de fin (100 séances au maximum).',
          'Cliquez sur « Enregistrer ».',
        ],
      },
      {
        title: 'Convoquer et faire l’appel',
        steps: [
          'Ouvrez la séance, puis « Convoquer l’équipe » (la séance doit être rattachée à une équipe).',
          'Partagez la convocation sur WhatsApp si besoin.',
          'Le jour J, cochez les présents sur la feuille de présence, puis « Enregistrer la feuille ». Vous pouvez aussi l’imprimer.',
        ],
      },
    ],
    who: 'Administrateur, Secrétaire et Entraîneur planifient et font l’appel. Les autres rôles consultent.',
    faq: [
      {
        q: 'Comment annuler une séance ?',
        a: 'Ouvrez-la et cliquez sur « Annuler cette séance ». Elle reste visible comme annulée.',
      },
    ],
  },
  {
    id: 'documents',
    title: 'Documents',
    summary:
      'Archivez statuts, licences, certificats et justificatifs, avec versions, dates d’expiration et partage contrôlé.',
    tasks: [
      {
        title: 'Déposer un document',
        steps: [
          'Ouvrez Documents, puis « Déposer un document ».',
          'Choisissez le fichier (PDF, image, Word, Excel ou CSV, 10 Mo au maximum), un titre, un dossier et la confidentialité.',
          'Ajoutez si besoin une date d’expiration : vous serez prévenu avant l’échéance.',
          'Le fichier reste bloqué jusqu’à sa validation par un gestionnaire (« Valider » sur la page du document).',
        ],
      },
      {
        title: 'Partager un document',
        steps: [
          'Ouvrez le document, partie Partage.',
          'Partagez-le avec un rôle de l’organisation, ou créez un lien temporaire valable 1 à 30 jours.',
          'Copiez le lien tout de suite : il ne sera plus affiché. Vous pouvez le révoquer à tout moment.',
        ],
      },
      {
        title: 'Mettre à jour un document',
        steps: [
          'Ouvrez le document et cliquez sur « Déposer une nouvelle version ». Les anciennes versions restent consultables.',
        ],
      },
    ],
    who: 'Administrateur et Secrétaire déposent, valident, partagent et suppriment. Les autres rôles autorisés consultent.',
    faq: [
      {
        q: 'Mon fichier est refusé.',
        a: 'Seuls les PDF, images, Word, Excel et CSV de 10 Mo au maximum sont acceptés, et le contenu doit correspondre à l’extension.',
      },
    ],
  },
  {
    id: 'network',
    title: 'Réseau',
    summary: 'Trouvez d’autres organisations, entrez en relation avec elles et publiez des annonces.',
    tasks: [
      {
        title: 'Trouver une organisation et la contacter',
        steps: [
          'Dans Réseau, filtrez l’annuaire par pays, ville, discipline ou type.',
          'Ouvrez une fiche et cliquez sur « Demander une mise en relation », avec un message facultatif.',
          'Quand l’autre organisation accepte, ouvrez la conversation depuis « Mises en relation ».',
        ],
      },
      {
        title: 'Publier une annonce',
        steps: [
          'Ouvrez Annonces, puis « Publier une annonce » (recherche de joueurs, match amical, bénévoles, matériel…).',
          'Indiquez un titre, un texte et une date de fin de visibilité (90 jours au maximum).',
        ],
      },
      {
        title: 'Soigner votre profil',
        steps: [
          'Ouvrez « Notre profil » : rédigez une présentation et choisissez d’afficher ou non votre e-mail et votre téléphone.',
        ],
      },
    ],
    who: 'Administrateur et Secrétaire agissent au nom de l’organisation. Seuls les administrateurs modifient le profil. Les autres rôles autorisés consultent.',
    faq: [
      {
        q: 'Une annonce me semble abusive.',
        a: 'Cliquez sur « Signaler » et indiquez le motif : elle est masquée en attendant la modération.',
      },
    ],
  },
  {
    id: 'legal',
    title: 'Juridique',
    summary:
      'Une bibliothèque juridique adaptée à votre pays, des modèles à compléter, le suivi de vos obligations et des demandes de conseil à des experts.',
    tasks: [
      {
        title: 'Compléter un modèle',
        steps: [
          'Ouvrez Modèles, choisissez un document et cliquez sur « Compléter le modèle ».',
          'Remplissez les champs et vérifiez l’aperçu : ces informations restent dans votre navigateur.',
          'Cliquez sur « Imprimer ou enregistrer en PDF ».',
        ],
      },
      {
        title: 'Suivre vos obligations',
        steps: [
          'Ouvrez Conformité : la liste dépend de votre type d’organisation.',
          'Fixez une échéance : vous serez prévenu à l’approche de la date.',
          'Marquez l’obligation comme faite, en joignant un document de preuve, ou « Non concerné ».',
        ],
      },
      {
        title: 'Demander un conseil',
        steps: [
          'Ouvrez Demandes de conseil, puis « Nouvelle demande ».',
          'Indiquez l’objet, votre question et la priorité, puis envoyez : un expert partenaire la prend en charge.',
          'Échangez ensuite par messages sur la page de la demande, puis clôturez-la.',
        ],
      },
    ],
    who: 'Administrateur et Secrétaire agissent au nom de l’organisation. Les autres rôles autorisés consultent.',
    faq: [
      {
        q: 'La bibliothèque remplace-t-elle un avocat ?',
        a: 'Non : ces contenus sont une information générale, pas un conseil personnalisé.',
      },
    ],
  },
  {
    id: 'finance',
    title: 'Finances',
    summary: 'Tenez la trésorerie, les cotisations, le budget et le rapport financier de la saison.',
    tasks: [
      {
        title: 'Créer vos comptes',
        steps: [
          'Ouvrez Finances, partie Comptes.',
          'Ajoutez chaque compte (caisse, banque, Mobile Money…) avec son solde initial.',
        ],
      },
      {
        title: 'Enregistrer une recette ou une dépense',
        steps: [
          'Ouvrez le Journal des écritures, puis « Nouvelle écriture ».',
          'Choisissez le sens, le compte, la catégorie, le montant, la date et le libellé.',
          'Une écriture ne se modifie pas : en cas d’erreur, cliquez sur « Contre-passer », puis saisissez la bonne.',
        ],
      },
      {
        title: 'Gérer les cotisations',
        steps: [
          'Dans Cotisations, créez un plan : nom, montant, catégorie de membres et échéance.',
          'Cliquez sur « Générer les cotisations » pour créer la cotisation de chaque membre concerné.',
          'Ouvrez une cotisation pour « Encaisser » un paiement (total ou partiel) : un reçu est produit.',
          'Pour un retard, cliquez sur « Relancer sur WhatsApp » : le message est prérempli.',
        ],
      },
      {
        title: 'Budget et rapport',
        steps: [
          'Dans Budget, créez le budget de la saison, ajoutez les lignes prévues, puis « Adopter le budget » (il ne se modifie plus ensuite, le suivi du réalisé continue).',
          'Le Rapport financier se télécharge en Excel ou s’imprime en PDF.',
        ],
      },
    ],
    who: 'Administrateur et Trésorier saisissent et encaissent. Le Secrétaire consulte.',
    faq: [
      {
        q: 'Pourquoi ne puis-je pas créer de budget ?',
        a: 'Le budget est rattaché à une saison : créez-la d’abord dans Équipes.',
      },
    ],
  },
  {
    id: 'stats',
    title: 'Statistiques',
    summary:
      'Les chiffres clés : membres actifs, licences valides, assiduité, cotisations encaissées et répartitions par genre, âge, type et statut.',
    tasks: [
      {
        title: 'Lire les statistiques',
        steps: [
          'Ouvrez Statistiques et choisissez la saison à afficher.',
          'Les groupes de moins de 5 personnes affichent « < 5 », pour qu’aucun membre ne puisse être reconnu.',
        ],
      },
      {
        title: 'Améliorer la qualité des fiches',
        steps: [
          'Cliquez sur « Améliorer les fiches » : les fiches actives les moins complètes s’affichent en premier, avec ce qui manque.',
        ],
      },
    ],
    who: 'Administrateur, Trésorier et Secrétaire consultent les statistiques.',
    faq: [
      {
        q: 'Pourquoi un chiffre affiche « < 5 » ?',
        a: 'Pour protéger la vie privée : un groupe trop petit permettrait de reconnaître une personne.',
      },
    ],
  },
  {
    id: 'settings',
    title: 'Paramètres et abonnement',
    summary: 'Les informations de l’organisation, l’équipe de gestion, les rôles et l’abonnement.',
    tasks: [
      {
        title: 'Inviter un dirigeant',
        steps: [
          'Ouvrez Paramètres, partie Invitations.',
          'Saisissez l’e-mail de la personne et son rôle, puis « Créer le lien d’invitation ».',
          'Copiez le lien ou partagez-le sur WhatsApp. Il est valable 7 jours, une seule fois, et uniquement pour cette adresse e-mail.',
        ],
      },
      {
        title: 'Créer un rôle sur mesure',
        steps: [
          'Dans Rôles et permissions, donnez un nom au rôle et cochez ses permissions, puis « Créer le rôle ».',
          'Les rôles prédéfinis (Administrateur, Trésorier, Secrétaire, Entraîneur, Membre) ne se modifient pas.',
        ],
      },
      {
        title: 'Changer de formule',
        steps: [
          'Ouvrez Paramètres > Abonnement : vous y voyez votre formule, son utilisation et vos factures.',
          'Cliquez sur « Choisir cette formule » sur la formule voulue.',
        ],
      },
    ],
    who: 'Seuls les administrateurs modifient l’organisation, les invitations et les rôles.',
    faq: [
      {
        q: 'Une invitation a expiré.',
        a: 'Révoquez-la si besoin, puis créez un nouveau lien pour la même adresse e-mail.',
      },
    ],
  },
  {
    id: 'account',
    title: 'Mon compte',
    summary: 'Votre mot de passe, la double authentification et vos données personnelles.',
    tasks: [
      {
        title: 'Changer de mot de passe',
        steps: [
          'Ouvrez Mon compte, puis « Changer le mot de passe ».',
          'Saisissez deux fois le nouveau mot de passe. Le bouton « Afficher » permet de vérifier ce que vous tapez.',
        ],
      },
      {
        title: 'Activer la double authentification',
        steps: [
          'Scannez le QR code avec une application d’authentification (Google Authenticator, Microsoft Authenticator…).',
          'Saisissez le code à 6 chiffres affiché. Elle est obligatoire pour les administrateurs.',
        ],
      },
      {
        title: 'Gérer mes données',
        steps: [
          'Dans Mes données, gérez vos consentements et téléchargez une copie de vos données (fichier JSON).',
          'Vous pouvez aussi demander l’effacement : l’équipe Sporting Connect vous répondra.',
        ],
      },
    ],
    who: 'Chaque personne gère son propre compte.',
    faq: [
      {
        q: 'Je n’ai pas reçu le code par e-mail.',
        a: 'Vérifiez le dossier Spam, attendez une minute, puis demandez un nouveau code. Le code est valable 10 minutes.',
      },
    ],
  },
];
