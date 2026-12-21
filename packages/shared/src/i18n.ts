export const locales = ['fr', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'fr';

const fr = {
  'app.tagline': 'Gérer • Connecter • Développer',
  'nav.overview': "Vue d'ensemble",
  'nav.members': 'Membres',
  'nav.teams': 'Équipes',
  'nav.finance': 'Finances',
  'nav.documents': 'Documents',
  'auth.signIn': 'Se connecter',
  'auth.signUp': 'Créer un compte',
  'auth.signOut': 'Se déconnecter',
  'auth.email': 'Adresse e-mail',
  'auth.password': 'Mot de passe',
  'auth.firstName': 'Prénom',
  'auth.lastName': 'Nom',
  'auth.otp': 'Code de vérification',
  'auth.verify': 'Vérifier mon e-mail',
  'auth.otpSent': 'Nous avons envoyé un code à 6 chiffres à votre adresse e-mail. Il expire dans 10 minutes.',
  'auth.noAccount': 'Pas encore de compte ?',
  'auth.hasAccount': 'Déjà inscrit ?',
  'auth.passwordHint': '12 caractères minimum, avec une majuscule, une minuscule et un chiffre.',
  'error.invalidCredentials': 'E-mail ou mot de passe incorrect.',
  'error.generic': 'Une erreur est survenue. Réessayez dans un instant.',
  'error.invalidOtp': 'Code invalide ou expiré.',
  'error.rateLimited': 'Trop de tentatives. Patientez quelques minutes.',
  'error.offline': 'Vous êtes hors ligne. Vérifiez votre connexion.',
  'password.tooShort': 'Le mot de passe doit contenir au moins 12 caractères.',
  'password.tooLong': 'Le mot de passe est trop long.',
  'password.lower': 'Ajoutez au moins une minuscule.',
  'password.upper': 'Ajoutez au moins une majuscule.',
  'password.digit': 'Ajoutez au moins un chiffre.',
  'password.required': 'Saisissez votre mot de passe.',
  'name.required': 'Ce champ est obligatoire.',
  'name.tooLong': 'Ce champ est trop long.',
  'otp.format': 'Le code contient 6 chiffres.',
  'email.invalid': 'Adresse e-mail invalide.',
  'dashboard.welcome': 'Bonjour',
  'dashboard.empty': "Vous n'appartenez encore à aucune organisation.",
  'dashboard.emptyHint': "La création d'organisation arrive au sprint S1.",
} as const;

export type MessageKey = keyof typeof fr;

const en: Record<MessageKey, string> = {
  'app.tagline': 'Manage • Connect • Grow',
  'nav.overview': 'Overview',
  'nav.members': 'Members',
  'nav.teams': 'Teams',
  'nav.finance': 'Finance',
  'nav.documents': 'Documents',
  'auth.signIn': 'Sign in',
  'auth.signUp': 'Create an account',
  'auth.signOut': 'Sign out',
  'auth.email': 'Email address',
  'auth.password': 'Password',
  'auth.firstName': 'First name',
  'auth.lastName': 'Last name',
  'auth.otp': 'Verification code',
  'auth.verify': 'Verify my email',
  'auth.otpSent': 'We sent a 6-digit code to your email. It expires in 10 minutes.',
  'auth.noAccount': 'No account yet?',
  'auth.hasAccount': 'Already registered?',
  'auth.passwordHint': 'At least 12 characters, with an uppercase letter, a lowercase letter and a digit.',
  'error.invalidCredentials': 'Incorrect email or password.',
  'error.generic': 'Something went wrong. Please try again.',
  'error.invalidOtp': 'Invalid or expired code.',
  'error.rateLimited': 'Too many attempts. Please wait a few minutes.',
  'error.offline': 'You are offline. Check your connection.',
  'password.tooShort': 'Password must be at least 12 characters.',
  'password.tooLong': 'Password is too long.',
  'password.lower': 'Add at least one lowercase letter.',
  'password.upper': 'Add at least one uppercase letter.',
  'password.digit': 'Add at least one digit.',
  'password.required': 'Enter your password.',
  'name.required': 'This field is required.',
  'name.tooLong': 'This field is too long.',
  'otp.format': 'The code has 6 digits.',
  'email.invalid': 'Invalid email address.',
  'dashboard.welcome': 'Hello',
  'dashboard.empty': "You don't belong to any organization yet.",
  'dashboard.emptyHint': 'Organization creation arrives in sprint S1.',
};

const dictionaries: Record<Locale, Record<MessageKey, string>> = { fr, en };

export function isMessageKey(key: string): key is MessageKey {
  return key in fr;
}

/** Translate a key; unknown keys (e.g. raw zod messages) fall back to a generic error. */
export function t(key: string, locale: Locale = defaultLocale): string {
  const dict = dictionaries[locale];
  return isMessageKey(key) ? dict[key] : dict['error.generic'];
}
