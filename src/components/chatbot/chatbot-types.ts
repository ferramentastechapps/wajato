export interface ChatbotRule {
  id: string;
  trigger: string;
  matchType: 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX';
  response: string;
  imageUrl?: string | null;
  isActive: boolean;
  priority: number;
  category?: string | null;
  action: 'REPLY' | 'TAG_AND_REPLY' | 'OPTOUT_AND_REPLY' | 'TAG_ONLY';
  autoTags: string[];
  updatedAt: string;
}

export interface ChatbotLog {
  id: string;
  phone: string;
  messageIn: string;
  messageOut: string;
  source: 'RULE' | 'AI';
  createdAt: string;
}

export interface ChatbotConfig {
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
