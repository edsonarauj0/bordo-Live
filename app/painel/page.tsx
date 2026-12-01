import type { Metadata } from 'next';
import { PainelTripulante } from '@/components/painel-tripulante';

export const metadata: Metadata = {
  title: 'Painel do Tripulante — BordoLive',
  description:
    'Importe sua escala em PDF, gerencie convites e configure seu radar pessoal no BordoLive.',
};

export default function PainelPage() {
  return <PainelTripulante />;
}
