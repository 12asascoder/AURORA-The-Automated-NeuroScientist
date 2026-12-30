import type { Metadata } from 'next';
import { Abril_Fatface, Hanken_Grotesk, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';
import Footer from '@/components/site/Footer';
import './globals.css';

const sans = Hanken_Grotesk({ subsets: ['latin'], variable: '--sans' });
const serif = Newsreader({ subsets: ['latin'], weight: ['300'], variable: '--serif' });
const fat = Abril_Fatface({ subsets: ['latin'], weight: '400', variable: '--fat' });

export const metadata: Metadata = {
  title: { default: 'AURORA: read a brain recording, and see why', template: '%s | AURORA' },
  description: 'AURORA decodes brain states from EEG, tests what it finds and shows the evidence. It runs in your browser, with no account or API key.',
};

const THEME = `document.documentElement.dataset.theme=(()=>{try{return localStorage.getItem('aurora-theme')}catch{}})()==='dark'?'dark':'light'`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${sans.variable} ${serif.variable} ${fat.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {children}
        <Footer />
      </body>
    </html>
  );
}
