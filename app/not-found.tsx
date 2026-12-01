import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-sm text-slate-500 max-w-sm">
        Não encontramos o endereço solicitado no BordoLive. Volte para a página
        inicial ou abra o radar de demonstração.
      </p>
      <div className="flex items-center gap-2">
        <Button asChild>
          <Link href="/">Ir para o BordoLive</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/t/demo">Ver demonstração</Link>
        </Button>
      </div>
    </div>
  );
}
