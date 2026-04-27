import type {Metadata} from 'next';
import './globals.css';
import { SessionProvider } from '@/lib/SessionContext';

export const metadata: Metadata = {
  title: 'Spirelight Audience App',
  description: 'Founders Fusion Interactive App',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body className="bg-white text-slate-900 antialiased" suppressHydrationWarning>
        <SessionProvider>
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
