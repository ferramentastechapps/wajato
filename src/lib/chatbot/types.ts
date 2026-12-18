export interface ChatbotMediaAttachment {
  mediaType: 'image' | 'audio' | 'video' | 'sticker' | 'document';
  mimeType: string;
  base64?: string;
  mediaUrl?: string;
  fileName?: string;
  caption?: string;
  seconds?: number;
}

export interface ChatbotRuleLike {
  id?: string;
  trigger: string;
  matchType: string;
  response?: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
  priority?: number;
  category?: string | null;
  action?: string | null;
  autoTags?: string[];
}

export interface ContactRecordLike {
  id?: string;
  name?: string | null;
  companyId?: string | null;
  optOut?: boolean | null;
  chatbotPausedUntil?: Date | string | null;
  tags?: string[] | null;
}

export interface CompanyRecordLike {
  id?: string;
  name: string;
  segment?: string | null;
  description?: string | null;
  productsServices?: string | null;
  policies?: string | null;
  faq?: string | null;
  contactInfo?: string | null;
  toneOfVoice?: string | null;
  aiInstructions?: string | null;
}

export interface ChatbotConfigRecordLike {
  id?: string;
  companyId?: string | null;
  aiEnabled: boolean;
  aiContext: string;
  flowScript?: string | null;
  trialPanelConfig?: string | null;
  agentMedia?: string | null;
  ownerAlertPhone?: string | null;
  aiModel?: string | null;
  geminiApiKey?: string | null;
  businessHoursOnly: boolean;
  startHour: number;
  endHour: number;
}
