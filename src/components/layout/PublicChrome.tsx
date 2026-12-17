'use client';

import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import WhatsAppButton from './WhatsAppButton';

export default function PublicChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // El admin y los enlaces que abre un cliente (firma, formularios) van sin el menú de la web.
  const isAdmin = /^\/(admin|firma|formularios)(\/|$)/.test(pathname ?? '');

  if (isAdmin) return <>{children}</>;

  return (
    <>
      <Navbar />
      <main className="min-h-screen">{children}</main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
