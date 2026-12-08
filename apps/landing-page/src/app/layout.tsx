import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { LANDING_ORIGIN } from '../lib/config';
import { MEDIA } from '../lib/media';
import {
  SITE_DESCRIPTION,
  SEO_KEYWORDS,
  SITE_NAME,
  jsonLdScriptContent,
} from '../lib/seo';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  weight: ['400', '500', '600', '700'],
});

const site = new URL(LANDING_ORIGIN);
const logoUrl = new URL(MEDIA.logo, site);

export const viewport: Viewport = {
  themeColor: '#111111',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: site,
  title: {
    default: `${SITE_NAME} — Creator & Brand Management Platform`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [...SEO_KEYWORDS],
  authors: [{ name: SITE_NAME, url: LANDING_ORIGIN }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'business',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  alternates: { canonical: '/' },
  manifest: '/site.webmanifest',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    apple: [{ url: MEDIA.logo, type: 'image/jpeg' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: site,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Creator & Brand Management Platform`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: logoUrl,
        width: 512,
        height: 512,
        alt: `${SITE_NAME} logo`,
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} — Creator & Brand Management Platform`,
    description: SITE_DESCRIPTION,
    images: [logoUrl.toString()],
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: 'default',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} scroll-smooth`}>
      <body className={`${inter.className} bg-[#fafafa] text-[#171717] antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScriptContent() }}
        />
        {children}
      </body>
    </html>
  );
}
