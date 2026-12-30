import { Poppins } from "next/font/google";
import "./globals.css";
import Header from "@/app/components/header";
import Footer from "@/app/components/footer";

const poppins = Poppins({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-poppins',
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900']
});

import { origin } from '@/lib/seo.mjs';

export const metadata = {
  metadataBase: new URL(origin),
  title: { default: 'Which AI', template: '%s | Which AI' },
  description: 'Find AI tools by task, platform, pricing and integrations.',
  authors: [{ name: 'Muhammad Tabarak', url: 'https://www.sheikhtabarak.me' }],
  creator: 'Muhammad Tabarak',
  publisher: 'SMT Digital Tech',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  appleWebApp: {
    title: 'Which AI',
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={poppins.variable} suppressHydrationWarning>
      <body id="page-top" className="font-poppins antialiased" suppressHydrationWarning>
        <div className="h-full w-full fixed top-0 left-0 -z-10 bg-slate-950"></div>
        <Header />
        <main className="min-h-screen">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
