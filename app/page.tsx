import { redirect } from 'next/navigation';
import { LandingPage } from '@/components/landing-page';
import {
  isFirebaseAdminConfigured,
  resolverConviteGlobal,
} from '@/lib/firebase-admin';

interface HomePageProps {
  searchParams: Promise<{ convite?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { convite } = await searchParams;
  const codigo = convite?.trim().toUpperCase();

  // Compatibilidade com links antigos já enviados no WhatsApp (/?convite=CODIGO)
  if (codigo) {
    if (!isFirebaseAdminConfigured()) {
      redirect(`/t/demo?convite=${encodeURIComponent(codigo)}`);
    }

    const resolvido = await resolverConviteGlobal(codigo);
    if (resolvido.slug) {
      redirect(`/t/${resolvido.slug}?convite=${encodeURIComponent(codigo)}`);
    }
  }

  return <LandingPage />;
}
