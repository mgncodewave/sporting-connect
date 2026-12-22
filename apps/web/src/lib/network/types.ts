/** Row shapes of the S6 database functions (the Supabase client is not generated from the schema). */
export type OrgType = 'club' | 'association' | 'league' | 'federation';

export interface DirectoryRow {
  id: string;
  name: string;
  short_name: string | null;
  type: OrgType;
  country_code: string;
  country_name: string;
  city: string | null;
  disciplines: string[];
}

export interface ProfileRow {
  id: string;
  name: string;
  short_name: string | null;
  type: OrgType;
  country_name: string;
  city: string | null;
  description: string | null;
  founded_on: string | null;
  email: string | null;
  phone: string | null;
  disciplines: string[];
}

export interface ConnectionRow {
  id: string;
  other_org_id: string;
  other_name: string;
  status: 'pending' | 'accepted' | 'declined';
  outgoing: boolean;
  message: string | null;
  created_at: string;
}

export interface FeedRow {
  id: string;
  organization_id: string;
  org_name: string;
  post_type: string;
  title: string;
  body: string;
  discipline_code: string | null;
  expires_on: string;
  created_at: string;
}
