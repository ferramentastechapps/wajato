export interface ChatbotConfigOverrides {
  aiEnabled?: boolean;
  aiContext?: string;
  geminiApiKey?: string | null;
  businessHoursOnly?: boolean;
  startHour?: number;
  endHour?: number;
}

export function makeChatbotConfig(overrides: ChatbotConfigOverrides = {}) {
  return {
    id: 'global',
    companyId: null,
    aiEnabled: false,
    aiContext: '',
    flowScript: null,
    trialPanelConfig: null,
    agentMedia: null,
    ownerAlertPhone: null,
    aiModel: null,
    geminiApiKey: null,
    businessHoursOnly: false,
    startHour: 8,
    endHour: 18,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export interface ChatbotRuleOverrides {
  id: string;
  trigger: string;
  matchType?: string;
  response: string;
  imageUrl?: string | null;
}

export function makeChatbotRule(overrides: ChatbotRuleOverrides) {
  return {
    matchType: 'EXACT',
    imageUrl: null,
    isActive: true,
    priority: 0,
    category: null,
    action: 'REPLY',
    autoTags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}
