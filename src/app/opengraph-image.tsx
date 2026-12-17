import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'КурсРадар — Найближчі обмінники та чесний курс валют України';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0E1A16',
          padding: '64px 72px',
          color: '#F6F5F0',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              backgroundColor: '#13241E',
              border: '1.5px solid rgba(200, 241, 105, 0.36)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="46" height="46" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="14" stroke="#C8F169" strokeOpacity="0.32" strokeWidth="1.8" />
              <circle cx="20" cy="20" r="8.5" stroke="#C8F169" strokeOpacity="0.6" strokeWidth="1.8" />
              <path d="M20 6V11.5M20 28.5V34M6 20H11.5M28.5 20H34" stroke="#C8F169" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M20 20L29.5 10.5" stroke="#C8F169" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="20" cy="20" r="3.2" fill="#C8F169" />
              <circle cx="29.5" cy="10.5" r="2.4" fill="#FFFFFF" />
            </svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em' }}>
              КурсРадар
            </span>
            <span style={{ fontSize: 16, color: '#9BA8A2' }}>kursradar.com.ua</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              fontSize: 60,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              maxWidth: 980,
            }}
          >
            Найближчі обмінники з чесним курсом валют на карті
          </div>
          <div style={{ fontSize: 24, color: '#C8F169', fontWeight: 600 }}>
            20 міст України — USD, EUR, PLN, GBP, CHF (Роздріб та Опт)
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.14)',
            paddingTop: 24,
            fontSize: 18,
            color: '#9BA8A2',
          }}
        >
          <span>Реєстр ПОВ НБУ • Індекс актуальності • Геопошук</span>
          <span style={{ color: '#FFFFFF', fontWeight: 700 }}>Оновлення кожні 30 хв</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
