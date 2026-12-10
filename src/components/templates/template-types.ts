export interface TemplateBodyVariantMedia {
  text: string;
  imageUrl: string | null;
}

export interface Template {
  id: string;
  name: string;
  body: string;
  bodyVariants: string[];
  bodyVariantsMedia: TemplateBodyVariantMedia[];
  imageUrl: string | null;
  enableHook: boolean;
  hookMessage: string | null;
  hookVariants: string[];
  hookMode: 'ON_REPLY' | 'DELAY';
  hookDelay: number;
  createdAt: string;
}
