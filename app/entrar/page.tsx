import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth-card';

export const metadata: Metadata = {
  title: 'Entrar ou Criar Conta — BordoLive',
  description:
    'Crie sua conta de tripulante no BordoLive e compartilhe sua escala ao vivo com família e amigos.',
};

interface EntrarPageProps {
  searchParams: Promise<{ modo?: string }>;
}

export default async function EntrarPage({ searchParams }: EntrarPageProps) {
  const { modo } = await searchParams;
  const modoInicial = modo === 'cadastro' ? 'cadastro' : 'entrar';
  return <AuthCard modoInicial={modoInicial} />;
}
