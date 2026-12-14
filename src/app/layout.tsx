import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Cormorant_Garamond } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'vietnamese'],
  weight: ['600', '700'],
  variable: '--font-serif-display',
  display: 'swap',
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans-vi',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Ma Sói 1 Đêm — One Night Ultimate Werewolf',
  description:
    'Trò chơi suy luận ẩn vai trực tuyến thời gian thực Ma Sói 1 Đêm bằng tiếng Việt. Hỗ trợ chơi đa phòng trên điện thoại & máy tính.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#09090B',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${cormorant.variable} ${beVietnam.variable} dark`}>
      <body
        suppressHydrationWarning
        className="min-h-dvh overflow-x-hidden bg-[#09090B] text-amber-50 antialiased selection:bg-amber-500/30 selection:text-amber-100"
      >
        {children}
      </body>
    </html>
  );
}
