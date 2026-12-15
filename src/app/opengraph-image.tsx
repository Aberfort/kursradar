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
              width: 56,
              height: 56,
              borderRadius: 16,
              backgroundColor: '#C8F169',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#0E1A16',
              fontSize: 28,
              fontWeight: 900,
            }}
          >
            ₴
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
            Київ • Львів • Полтава — USD, EUR, PLN, GBP, CHF (Роздріб та Опт)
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
          <span>Ліцензовані НФУ • Індекс довіри • Геопошук</span>
          <span style={{ color: '#FFFFFF', fontWeight: 700 }}>Оновлення кожні 30 хв</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
