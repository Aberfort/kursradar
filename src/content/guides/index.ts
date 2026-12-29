import type { FullGuide, GuideCardMeta } from './types';
import { guideBankChyObminnyk } from './bank-chy-obminnyk';
import { guideDeMinyatyZlotyi } from './de-vygidnishe-minyaty-zlotyi';
import { guideKrosKurs } from './kros-kurs-valyut-yak-pratsiuye';
import { guideLimityNbu } from './limity-nbu-na-kupivliu-valyuty';
import { guideOptovyiKurs } from './optovyi-kurs-valyut';
import { guidePerevirkaKupyur } from './perevirka-spravzhnosti-kupyur';
import { guideRizniKursy } from './chomu-rizni-kursy-nbu-bankiv-obminnykiv';
import { guideShahraystvo } from './shahraystvo-v-obminnykakh';
import { guideVyvezenniaValyuty } from './vyvezennia-valyuty-za-kordon';

export * from './types';

/**
 * Повноцінні авторські гайди, що рендеряться на /guides/[slug].
 */
export const DYNAMIC_GUIDES: FullGuide[] = [
  guideShahraystvo,
  guideBankChyObminnyk,
  guideOptovyiKurs,
  guideDeMinyatyZlotyi,
  guidePerevirkaKupyur,
  guideKrosKurs,
  guideLimityNbu,
  guideVyvezenniaValyuty,
  guideRizniKursy,
];

/**
 * Наявні флагманські гайди на власних URL (/old-dollars, /border-exchange),
 * які відображаються у загальному каталозі /guides без 301-редиректів.
 */
export const STANDALONE_GUIDES: GuideCardMeta[] = [
  {
    slug: 'old-dollars',
    href: '/old-dollars',
    isStandalone: true,
    category: 'rules',
    title: 'Де обміняти старі долари (1996–2006) та зношені купюри',
    shortDescription:
      'Правила НБУ щодо «білих» і пошкоджених банкнот USD, чому касири інколи відмовляють і в яких відділеннях їх приймають без зайвих комісій.',
    readingMinutes: 5,
    updatedAt: '2026-12-20',
    badge: 'Живі каси',
  },
  {
    slug: 'border-exchange',
    href: '/border-exchange',
    isStandalone: true,
    category: 'travel',
    title: 'Обмін валют перед кордоном з Польщею та ЄС (PLN, EUR)',
    shortDescription:
      'Актуальні курси польського злотого та євро у Львові, Луцьку, Ужгороді й Чернівцях — чому вигідніше міняти до КПП, а не на самому кордоні.',
    readingMinutes: 4,
    updatedAt: '2026-12-20',
    badge: 'PLN / EUR',
  },
];

export function getAllGuides(): GuideCardMeta[] {
  return [...DYNAMIC_GUIDES, ...STANDALONE_GUIDES];
}

export function getDynamicGuides(): FullGuide[] {
  return DYNAMIC_GUIDES;
}

export function getGuideBySlug(slug: string): FullGuide | null {
  return DYNAMIC_GUIDES.find((g) => g.slug === slug) ?? null;
}
