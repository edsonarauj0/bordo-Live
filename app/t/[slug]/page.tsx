import type { Metadata } from 'next';
import { PublicTracker } from '@/components/public-tracker';
import { obterPerfilPorSlug } from '@/lib/firebase-admin';

interface RadarPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: RadarPageProps): Promise<Metadata> {
  const { slug } = await params;
  const perfil = await obterPerfilPorSlug(slug);
  if (!perfil) {
    return {
      title: 'Radar — BordoLive',
      description:
        'Acompanhe escalas e localização de tripulantes em tempo real no BordoLive.',
    };
  }

  return {
    title: `Onde está ${perfil.nomeExibicao}? — BordoLive`,
    description: `Acompanhe em tempo real os voos, pernoites e folgas de ${perfil.nomeExibicao} no BordoLive.`,
  };
}

export default async function TripulanteRadarPage({ params }: RadarPageProps) {
  const { slug } = await params;
  return <PublicTracker slug={slug} />;
}
