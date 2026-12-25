export type GuideCategory = 'safety' | 'strategy' | 'rules' | 'travel';

export const GUIDE_CATEGORY_LABELS: Record<GuideCategory, string> = {
  safety: 'Безпека та перевірка',
  strategy: 'Вигода і курси',
  rules: 'Правила НБУ',
  travel: 'Поїздки та кордон',
};

export interface GuideTable {
  headers: string[];
  rows: string[][];
}

export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: {
    title: string;
    body: string;
    tone?: 'accent' | 'danger' | 'neutral';
  };
  table?: GuideTable;
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface GuideRelatedLink {
  href: string;
  label: string;
  description: string;
}

export interface GuideCardMeta {
  slug: string;
  href: string;
  isStandalone?: boolean;
  category: GuideCategory;
  title: string;
  shortDescription: string;
  readingMinutes: number;
  updatedAt: string;
  badge?: string;
}

export interface FullGuide extends GuideCardMeta {
  isStandalone?: false;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
  tldr: string;
  liveWidget?: 'bank-vs-exchanger' | 'nbu-registry-stats';
  sections: GuideSection[];
  faq: GuideFaqItem[];
  relatedLinks: GuideRelatedLink[];
}
