export type ArticleCategory = 'market' | 'nbu' | 'tips' | 'partners';
export type ArticleStatus = 'draft' | 'pending_review' | 'published' | 'rejected';

export const ARTICLE_CATEGORIES: Record<ArticleCategory, string> = {
  market: 'Аналітика ринку',
  nbu: 'Рішення НБУ',
  tips: 'Поради щодо обміну',
  partners: 'Новини партнерів',
};
