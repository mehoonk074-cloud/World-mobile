import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'World Mobile Exchange — Stock & P/L Ledger',
  description:
    'Multi-partner mobile inventory, sales ledger, expense tracker, and profit/loss workspace for Bilal, Usama, and Rana.',
  openGraph: {
    title: 'World Mobile Exchange — Stock & P/L Ledger',
    description:
      'Multi-partner mobile inventory, sales ledger, expense tracker, and profit/loss workspace.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'World Mobile Exchange — Stock & P/L Ledger',
    description:
      'Multi-partner mobile inventory, sales ledger, expense tracker, and profit/loss workspace.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
