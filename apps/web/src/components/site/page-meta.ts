import type { Metadata } from 'next';

const OG_IMAGE = {
  url: '/brand/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Sporting Connect — Gérer, Connecter, Développer : la plateforme des clubs, associations, ligues et fédérations sportives.',
};

/** Social preview defaults (Next.js replaces a parent's openGraph object instead of merging it). */
export const SOCIAL: Pick<Metadata, 'openGraph' | 'twitter'> = {
  openGraph: { type: 'website', locale: 'fr_FR', siteName: 'Sporting Connect', images: [OG_IMAGE] },
  twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
};

/** Metadata of a public page: title, description, canonical URL and the same texts for social previews. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...SOCIAL.openGraph, title, description, url: path },
    twitter: { ...SOCIAL.twitter, title, description },
  };
}
