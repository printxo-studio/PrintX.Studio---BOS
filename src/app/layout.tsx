import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import { AppShell } from '@/components/layout/AppShell';
import { ThemeProvider } from '@/components/layout/ThemeProvider';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'LAYERS 3D — Business Operating System (BOS)',
  description: 'Enterprise ERP, MES & TQM Platform for 3D Printing & Additive Manufacturing',
  icons: {
    icon: [
      { url: '/favicon.ico?v=4', sizes: 'any' },
      { url: '/logo-icon.png?v=4', type: 'image/png' },
    ],
    shortcut: '/favicon.ico?v=4',
    apple: '/logo-icon.png?v=4',
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('layers3d_theme');
    var mode = t === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', mode);
    var raw = localStorage.getItem('layers3d_appearance_v1');
    if (raw) {
      var ap = JSON.parse(raw);
      var root = document.documentElement;
      if (ap && /^#[0-9a-fA-F]{6}$/.test(ap.accentColor || '')) {
        root.style.setProperty('--accent-red', ap.accentColor);
        root.style.setProperty('--border-focus', ap.accentColor);
      }
      var bg = mode === 'dark' ? ap.bgColorDark : ap.bgColorLight;
      if (bg && /^#[0-9a-fA-F]{6}$/.test(bg)) {
        var defBg = mode === 'dark' ? '#0D0D0F' : '#EFEFF2';
        if (bg.toUpperCase() !== defBg) {
          root.style.setProperty('--bg-primary', bg);
        }
      }
    }
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico?v=4" sizes="any" />
        <link rel="icon" type="image/png" href="/logo-icon.png?v=4" />
        <link rel="shortcut icon" href="/favicon.ico?v=4" />
        <link rel="apple-touch-icon" href="/logo-icon.png?v=4" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
