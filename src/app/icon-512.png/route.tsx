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
          borderRadius: 112,
        }}
      >
        <svg width="384" height="384" viewBox="0 0 40 40" fill="none">
          <circle cx="20" cy="20" r="15" stroke="#C8F169" strokeOpacity="0.32" strokeWidth="2" />
          <circle cx="20" cy="20" r="9" stroke="#C8F169" strokeOpacity="0.6" strokeWidth="2" />
          <path d="M20 20L30 10" stroke="#C8F169" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="20" cy="20" r="3.6" fill="#C8F169" />
          <circle cx="30" cy="10" r="2.6" fill="#FFFFFF" />
        </svg>
      </div>
    ),
    { width: 512, height: 512 }
  );
}
