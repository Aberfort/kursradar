import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0E1A16',
          borderRadius: 7,
        }}
      >
        <svg width="26" height="26" viewBox="0 0 40 40" fill="none">
          <circle cx="20" cy="20" r="15" stroke="#C8F169" strokeOpacity="0.35" strokeWidth="2.4" />
          <circle cx="20" cy="20" r="9" stroke="#C8F169" strokeOpacity="0.65" strokeWidth="2.4" />
          <path d="M20 20L30 10" stroke="#C8F169" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="20" cy="20" r="4" fill="#C8F169" />
          <circle cx="30" cy="10" r="3" fill="#FFFFFF" />
        </svg>
      </div>
    ),
    {
      width: 32,
      height: 32,
      headers: {
        'Cache-Control': 'public, max-age=604800, immutable',
      },
    }
  );
}
