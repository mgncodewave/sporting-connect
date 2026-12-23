// Legal pages content. Facts that only the publisher can give stay as [À COMPLÉTER]: never invent them.
// shortcut: French only and not tied to a country's law yet; move into the country "legal pack" when the export starts.

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDoc {
  updated: string; // ISO date
  sections: LegalSection[];
}

const TODO = '[À COMPLÉTER]';

export const LEGAL_NOTICE: LegalDoc = {
  updated: '2026-12-23',
  sections: [
    {
      heading: 'Éditeur du site',
      paragraphs: [
        `Raison sociale : ${TODO}. Forme juridique et capital : ${TODO}.`,
        `Numéro d'immatriculation (RCCM) : ${TODO}. Numéro d'identification fiscale : ${TODO}.`,
        `Siège social : ${TODO}. Téléphone : ${TODO}.`,
        'Contact : par le formulaire de la page Contact.',
      ],
    },
    { heading: 'Directeur de la publication', paragraphs: [`${TODO} (nom et qualité).`] },
    {
      heading: 'Hébergement',
      paragraphs: [
        `Site et application : Cloudflare, Inc. (Cloudflare Workers). Adresse : ${TODO}.`,
        `Base de données, authentification et stockage des fichiers : Supabase, Inc. Région d'hébergement : ${TODO}.`,
      ],
    },
    {
      heading: 'Propriété intellectuelle',
      paragraphs: [
        "La marque Sporting Connect, son logo, les textes et l'interface du site sont protégés. Toute reproduction sans autorisation écrite de l'éditeur est interdite.",
        'Les contenus déposés par les organisations (documents, logos, annonces) restent la propriété de leurs auteurs.',
      ],
    },
    {
      heading: 'Données personnelles et cookies',
      paragraphs: ['Voir la politique de confidentialité, accessible depuis le pied de page.'],
    },
  ],
};

export const PRIVACY_POLICY: LegalDoc = {
  updated: '2026-12-23',
  sections: [
    {
      heading: 'Responsable du traitement',
      paragraphs: [
        `L'éditeur du site (voir les mentions légales) : ${TODO}. Délégué ou référent à la protection des données : ${TODO}.`,
        "Pour les données des membres d'une organisation (club, association, ligue, fédération), l'organisation est responsable de leur collecte ; Sporting Connect agit pour son compte.",
      ],
    },
    {
      heading: 'Données traitées',
      paragraphs: [
        'Compte : nom, prénom, adresse e-mail, mot de passe (jamais stocké en clair, géré par le fournisseur d’authentification), facteur de double authentification.',
        "Organisations et membres : identité, date de naissance, coordonnées, licence, tuteur et accord écrit pour les mineurs, équipes et présences, saisis par l'organisation.",
        'Finances : cotisations, paiements, reçus et écritures comptables des organisations.',
        'Documents déposés, messages et annonces du réseau, demandes juridiques.',
        'Formulaire de contact : nom, e-mail, organisation (facultatif) et message.',
        "Données techniques : journal d'audit des actions sensibles ; adresse IP et e-mail transformés en empreinte irréversible pour limiter les abus, effacés automatiquement quelques minutes plus tard.",
      ],
    },
    {
      heading: 'Finalités',
      paragraphs: [
        'Fournir le service (gestion des adhésions, finances, documents, réseau, assistance juridique), sécuriser les comptes, répondre aux messages, produire des statistiques anonymes (groupes de 5 personnes au moins).',
        `Bases légales : exécution du contrat, obligations légales de l'organisation, consentement (mesure d'audience, statistiques), intérêt légitime (sécurité). Texte de loi applicable : ${TODO}.`,
      ],
    },
    {
      heading: 'Cookies et mesure d’audience',
      paragraphs: [
        'Cookies nécessaires : cookies de session de la connexion (sécurisés, inaccessibles aux scripts). Ils ne demandent pas de consentement.',
        'Votre choix de confidentialité est enregistré dans votre navigateur.',
        "Mesure d'audience : Cloudflare Web Analytics, sans cookie ni suivi d'un site à l'autre, chargée uniquement si vous l'acceptez. Vous pouvez changer d'avis à tout moment avec le lien « Gérer les cookies » du pied de page.",
      ],
    },
    {
      heading: 'Durées de conservation',
      paragraphs: [
        'Messages de contact : un an après leur traitement, puis suppression automatique.',
        `Comptes, données des organisations et pièces comptables : ${TODO}.`,
      ],
    },
    {
      heading: 'Destinataires et sous-traitants',
      paragraphs: [
        "Les membres habilités de chaque organisation, selon leur rôle. Aucune donnée n'est vendue.",
        `Sous-traitants : Supabase (base de données, authentification, fichiers), Cloudflare (hébergement, mesure d'audience). Transferts hors du pays de l'utilisateur et garanties : ${TODO}.`,
      ],
    },
    {
      heading: 'Sécurité',
      paragraphs: [
        "Connexions chiffrées (HTTPS), cloisonnement des données de chaque organisation au niveau de la base, double authentification obligatoire pour les administrateurs, journal d'audit.",
      ],
    },
    {
      heading: 'Vos droits',
      paragraphs: [
        "Accès, rectification, export et effacement de vos données depuis Mon compte, rubrique Mes données, ou par le formulaire de contact. Pour les données gérées par une organisation, adressez-vous d'abord à elle.",
        `Vous pouvez aussi saisir l'autorité de protection des données compétente : ${TODO}.`,
      ],
    },
  ],
};

export const TERMS: LegalDoc = {
  updated: '2026-12-23',
  sections: [
    {
      heading: 'Objet',
      paragraphs: [
        "Ces conditions encadrent l'utilisation de Sporting Connect, plateforme de gestion des clubs, associations, ligues et fédérations sportives. Créer un compte vaut acceptation.",
      ],
    },
    {
      heading: 'Compte et sécurité',
      paragraphs: [
        "Vous fournissez des informations exactes et gardez vos identifiants confidentiels. Les administrateurs d'organisation activent la double authentification.",
        'Signalez sans délai toute utilisation non autorisée de votre compte.',
      ],
    },
    {
      heading: 'Responsabilités des organisations',
      paragraphs: [
        "L'organisation garantit qu'elle a le droit de traiter les données de ses membres, recueille l'accord écrit des tuteurs pour les mineurs et attribue les rôles avec soin.",
        'Elle reste responsable des contenus et documents qu’elle dépose.',
      ],
    },
    {
      heading: 'Usages interdits',
      paragraphs: [
        'Contenus illicites, haineux ou trompeurs ; collecte de données d’autres organisations ; tentative de contourner la sécurité ; envoi de messages non sollicités.',
      ],
    },
    {
      heading: 'Formules et paiement',
      paragraphs: [
        `Les formules et leurs prix sont présentés sur la page Tarifs. Conditions de paiement, de renouvellement et de remboursement : ${TODO}.`,
      ],
    },
    {
      heading: 'Disponibilité',
      paragraphs: [
        `Le service est fourni avec soin mais sans garantie d'absence d'interruption. Engagements de disponibilité et de sauvegarde : ${TODO}.`,
      ],
    },
    {
      heading: 'Suspension et résiliation',
      paragraphs: [
        'Un compte qui enfreint ces conditions peut être suspendu. Vous pouvez demander la suppression de vos données à tout moment depuis Mon compte, rubrique Mes données, après les avoir exportées si vous le souhaitez.',
      ],
    },
    {
      heading: 'Modification des conditions',
      paragraphs: ['Les utilisateurs sont informés de toute modification importante avant son entrée en vigueur.'],
    },
    {
      heading: 'Droit applicable',
      paragraphs: [`Droit applicable et juridiction compétente : ${TODO}.`],
    },
  ],
};
