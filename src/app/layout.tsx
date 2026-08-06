import type { Metadata, Viewport } from 'next'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'

import './globals.css'

export const metadata: Metadata = {
  title: 'portless dashboard',
  description: 'Live view of every URL configured with portless.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Tints mobile browser chrome to match whichever theme is active.
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
    { media: '(prefers-color-scheme: light)', color: '#f5f5f5' },
  ],
}

/**
 * Applies the stored theme before first paint so a light-theme user never sees
 * a dark flash. Kept inline and tiny on purpose.
 */
const THEME_SCRIPT = `
try {
  var stored = localStorage.getItem('portless-theme');
  var light = stored ? stored === 'light' : !window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (light) document.documentElement.classList.add('light');
} catch (e) {}
`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
