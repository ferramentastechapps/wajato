export interface Company {
  id: string;
  name: string;
  segment?: string | null;
  description: string;
  productsServices: string;
  faq?: string | null;
  policies?: string | null;
  contactInfo?: string | null;
  toneOfVoice?: string | null;
  aiInstructions?: string | null;
  isDefault: boolean;
  _count?: {
    campaigns: number;
    contacts: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CompanyUser {
  id: string;
  username: string;
  email?: string | null;
  name?: string | null;
  role: string;
}
