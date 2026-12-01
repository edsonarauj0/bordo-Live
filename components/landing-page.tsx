'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ArrowRight,
  FileUp,
  Globe2,
  Lock,
  Moon,
  Plane,
  Radio,
  Search,
  Share2,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Caricatura } from '@/components/mapa/Caricatura';
import { getFirebaseAuth, isFirebaseClientConfigured } from '@/lib/firebase';
import { lerTema, obterSessaoDemo, salvarTema } from '@/lib/local-store';
import { normalizarSlug } from '@/lib/status';

export function LandingPage() {
  const router = useRouter();
  const firebaseAtivo = isFirebaseClientConfigured();

  const [darkMode, setDarkMode] = useState(false);
  const [slugBusca, setSlugBusca] = useState('');
  const [logado, setLogado] = useState(false);

  useEffect(() => {
    const saved = lerTema();
    const prefersDark =
      saved === 'dark' ||
      (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle('dark', prefersDark);
  }, []);

  useEffect(() => {
    if (!firebaseAtivo) {
      setLogado(Boolean(obterSessaoDemo()));
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (u) => {
      setLogado(Boolean(u));
    });
    return () => unsub();
  }, [firebaseAtivo]);

  const alternarTema = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      salvarTema(next ? 'dark' : 'light');
      return next;
    });
  };

  const abrirRadar = (e: React.FormEvent) => {
    e.preventDefault();
    const limpo = normalizarSlug(
      slugBusca.replace(/^.*\/t\//i, '').trim()
    );
    if (!limpo) return;
    router.push(`/t/${limpo}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-50/70 via-white to-slate-50 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <Plane className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight block leading-none">
                BordoLive
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Radar de escala para tripulantes
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={alternarTema}
              title={darkMode ? 'Tema claro' : 'Tema escuro'}
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>

            {logado ? (
              <Button size="sm" asChild>
                <Link href="/painel">
                  Meu Painel <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/entrar">Entrar</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/entrar?modo=cadastro">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Criar conta</span>
                    <span className="sm:hidden">Criar</span>
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge variant="secondary" className="px-3 py-1 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-sky-500" />
              Feito para comissários de bordo, chefes de cabine e pilotos
            </Badge>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
              Sua escala de voo ao vivo para quem você ama.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              No <strong>BordoLive</strong>, você cria sua conta, envia o PDF da
              sua escala mensal e compartilha um link exclusivo com família e
              amigos — mostrando em tempo real onde você está voando,
              pernoitando ou de folga, com total privacidade.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" asChild>
                <Link href={logado ? '/painel' : '/entrar?modo=cadastro'}>
                  <UserPlus className="w-4 h-4" />
                  {logado ? 'Ir para meu painel' : 'Criar meu radar grátis'}
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/t/demo">
                  <Globe2 className="w-4 h-4 text-sky-600" />
                  Ver radar de demonstração
                </Link>
              </Button>
            </div>

            {/* Busca rápida por apelido / link */}
            <form
              onSubmit={abrirRadar}
              className="pt-4 max-w-md space-y-2"
            >
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                Quer acompanhar um tripulante? Digite o apelido do link:
              </label>
              <div className="flex gap-2">
                <div className="flex-1 flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-sky-500">
                  <span className="px-3 text-xs text-slate-400 bg-slate-50 dark:bg-slate-900 h-10 flex items-center border-r border-slate-200 dark:border-slate-800 font-mono">
                    /t/
                  </span>
                  <Input
                    value={slugBusca}
                    onChange={(e) => setSlugBusca(e.target.value)}
                    placeholder="ex.: demo ou marina-costa"
                    className="border-0 focus-visible:ring-0 h-10 font-mono text-sm"
                  />
                </div>
                <Button type="submit" variant="secondary" className="h-10 px-4">
                  <Search className="w-4 h-4" /> Abrir
                </Button>
              </div>
            </form>
          </div>

          {/* Cartão visual de prévia */}
          <div className="lg:col-span-5">
            <Card className="overflow-hidden border-sky-200/70 dark:border-sky-900/50 shadow-xl bg-white/90 dark:bg-slate-900/90">
              <CardHeader className="bg-gradient-to-r from-sky-600 to-indigo-700 text-white pb-5">
                <div className="flex items-center justify-between">
                  <Badge className="bg-white/20 text-white border-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                    Ao vivo · ADS-B
                  </Badge>
                  <span className="text-xs font-mono opacity-90">
                    /t/demo
                  </span>
                </div>
                <CardTitle className="text-white text-xl pt-2">
                  Onde está Marina Costa?
                </CardTitle>
                <CardDescription className="text-sky-100">
                  Comissária de Bordo · GRU → LIS · LA8084
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 flex flex-col items-center gap-5">
                <div className="flex items-center justify-center gap-4 py-2">
                  <Caricatura
                    estado="voo"
                    nome="Marina"
                    numeroVoo="LA8084"
                    fonte="ao-vivo"
                    estiloAvatar="comissaria"
                  />
                  <Caricatura
                    estado="folga"
                    nome="Carlos"
                    estiloAvatar="comissario"
                  />
                </div>

                <div className="w-full grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                    <div className="text-slate-500">Origem</div>
                    <div className="font-bold text-sm mt-0.5">GRU</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-2.5">
                    <div className="text-emerald-700 dark:text-emerald-400">
                      Altitude
                    </div>
                    <div className="font-bold text-sm mt-0.5">37.000 ft</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                    <div className="text-slate-500">Destino</div>
                    <div className="font-bold text-sm mt-0.5">LIS</div>
                  </div>
                </div>

                <Button variant="outline" className="w-full" asChild>
                  <Link href="/t/demo">
                    Explorar mapa interativo de demonstração
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Como funciona */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card>
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-2">
                  <FileUp className="w-5 h-5" />
                </div>
                <CardTitle className="text-base">
                  1. Importe sua escala em segundos
                </CardTitle>
                <CardDescription>
                  Envie o PDF do Crewtopia ou de outras companhias. Voos,
                  pernoites, sobreavisos e folgas são identificados
                  automaticamente e revisáveis antes de publicar.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                  <Radio className="w-5 h-5" />
                </div>
                <CardTitle className="text-base">
                  2. Posição ao vivo no mapa
                </CardTitle>
                <CardDescription>
                  Durante os voos, o BordoLive combina a escala com telemetria
                  ADS-B ao vivo (altitude, velocidade e rumo) e faz fallback
                  automático para o arco de rota sobre o oceano.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-2">
                  <Lock className="w-5 h-5" />
                </div>
                <CardTitle className="text-base">
                  3. Privacidade sob seu controle
                </CardTitle>
                <CardDescription>
                  Nunca exibe nome de hotel, permite adicionar atraso opcional
                  na localização e criar links de convite revogáveis para
                  compartilhar apenas com quem você quiser.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Plane className="w-3.5 h-3.5 text-sky-600" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              BordoLive
            </span>
            <span>· Radar de escala para tripulantes</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/t/demo" className="hover:text-sky-600 transition-colors">
              Demonstração
            </Link>
            <Link href="/entrar" className="hover:text-sky-600 transition-colors">
              Entrar
            </Link>
            <Link
              href="/entrar?modo=cadastro"
              className="hover:text-sky-600 transition-colors flex items-center gap-1"
            >
              <Share2 className="w-3 h-3" /> Criar meu radar
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
