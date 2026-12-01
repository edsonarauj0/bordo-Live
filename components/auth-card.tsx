'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  LogIn,
  Plane,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { AeroportoCombobox } from '@/components/aeroporto-combobox';
import { Caricatura } from '@/components/mapa/Caricatura';
import {
  getFirebaseAuth,
  googleProvider,
  isFirebaseClientConfigured,
} from '@/lib/firebase';
import {
  autenticarContaDemo,
  criarContaDemo,
  definirSessaoDemo,
} from '@/lib/local-store';
import { DEMO_UID_PADRAO } from '@/lib/demo-data';
import { isSlugValido, normalizarSlug } from '@/lib/status';
import type { EstiloAvatar } from '@/lib/types';

const AVATARES: Array<{ id: EstiloAvatar; label: string }> = [
  { id: 'comissaria', label: 'Comissária' },
  { id: 'comissario', label: 'Comissário' },
  { id: 'barba', label: 'Com barba' },
  { id: 'aviao', label: 'Iniciais' },
];

interface AuthCardProps {
  modoInicial?: 'entrar' | 'cadastro';
  onSuccess?: () => void;
}

export function AuthCard({
  modoInicial = 'entrar',
  onSuccess,
}: AuthCardProps) {
  const router = useRouter();
  const firebaseAtivo = isFirebaseClientConfigured();

  const [aba, setAba] = useState<'entrar' | 'cadastro'>(modoInicial);
  const [carregando, setCarregando] = useState(false);

  // Login
  const [emailLogin, setEmailLogin] = useState('');
  const [senhaLogin, setSenhaLogin] = useState('');

  // Cadastro
  const [nome, setNome] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditadoManual, setSlugEditadoManual] = useState(false);
  const [baseIata, setBaseIata] = useState('GRU');
  const [cargo, setCargo] = useState('Comissário(a) de Bordo');
  const [companhia, setCompanhia] = useState('');
  const [estiloAvatar, setEstiloAvatar] = useState<EstiloAvatar>('comissaria');
  const [emailCadastro, setEmailCadastro] = useState('');
  const [senhaCadastro, setSenhaCadastro] = useState('');

  useEffect(() => {
    setAba(modoInicial);
  }, [modoInicial]);

  useEffect(() => {
    if (!slugEditadoManual) {
      setSlug(normalizarSlug(nome));
    }
  }, [nome, slugEditadoManual]);

  const concluirAcesso = () => {
    if (onSuccess) {
      onSuccess();
    } else {
      router.push('/painel');
    }
  };

  const handleLoginGoogle = async () => {
    if (!firebaseAtivo) {
      definirSessaoDemo(DEMO_UID_PADRAO);
      toast.success('Entrou na conta de demonstração (Marina Costa)!');
      concluirAcesso();
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) return;
    setCarregando(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const token = await cred.user.getIdToken();
      await fetch('/api/conta', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Bem-vindo(a) ao BordoLive!');
      concluirAcesso();
    } catch {
      toast.error('Não foi possível entrar com o Google.');
    } finally {
      setCarregando(false);
    }
  };

  const handleLoginEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarregando(true);
    try {
      if (!firebaseAtivo) {
        const res = autenticarContaDemo(emailLogin, senhaLogin);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Bem-vindo(a), ${res.conta.perfil.nomeExibicao}!`);
        concluirAcesso();
        return;
      }

      const auth = getFirebaseAuth();
      if (!auth) return;
      const cred = await signInWithEmailAndPassword(
        auth,
        emailLogin.trim(),
        senhaLogin
      );
      const token = await cred.user.getIdToken();
      await fetch('/api/conta', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Login efetuado com sucesso!');
      concluirAcesso();
    } catch {
      toast.error('E-mail ou senha inválidos.');
    } finally {
      setCarregando(false);
    }
  };

  const handleCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = nome.trim();
    const slugLimpo = normalizarSlug(slug || nomeLimpo);
    const baseLimpa = baseIata.trim().toUpperCase();

    if (nomeLimpo.length < 2) {
      toast.error('Informe seu nome de exibição.');
      return;
    }
    if (!isSlugValido(slugLimpo)) {
      toast.error(
        'Escolha um link válido (3 a 32 caracteres: letras, números e hífen).'
      );
      return;
    }
    if (!/^[A-Z]{3}$/.test(baseLimpa)) {
      toast.error('Informe um aeroporto base IATA válido (3 letras, ex.: GRU).');
      return;
    }
    if (senhaCadastro.length < 6) {
      toast.error('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    setCarregando(true);
    try {
      if (!firebaseAtivo) {
        const res = criarContaDemo({
          nomeExibicao: nomeLimpo,
          email: emailCadastro,
          senha: senhaCadastro,
          slug: slugLimpo,
          baseIata: baseLimpa,
          cargo,
          companhia,
          estiloAvatar,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(
          `Conta criada! Seu radar está em /t/${res.conta.perfil.slug}`
        );
        concluirAcesso();
        return;
      }

      const auth = getFirebaseAuth();
      if (!auth) return;
      const cred = await createUserWithEmailAndPassword(
        auth,
        emailCadastro.trim(),
        senhaCadastro
      );
      await updateProfile(cred.user, { displayName: nomeLimpo });
      const token = await cred.user.getIdToken();

      const resPerfil = await fetch('/api/conta', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nomeExibicao: nomeLimpo,
          slug: slugLimpo,
          baseIata: baseLimpa,
          cargo: cargo.trim() || 'Comissário(a) de Bordo',
          companhia: companhia.trim(),
          estiloAvatar,
        }),
      });

      const data = (await resPerfil.json()) as {
        error?: string;
        perfil?: { slug: string };
      };
      if (!resPerfil.ok) {
        toast.warning(
          data.error ||
            'Conta criada! Ajuste seu link personalizado nas configurações do painel.'
        );
      } else {
        toast.success(
          `Conta criada! Seu radar está pronto em /t/${data.perfil?.slug ?? slugLimpo}`
        );
      }
      concluirAcesso();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        toast.error('Este e-mail já está cadastrado. Tente fazer login.');
      } else if (code === 'auth/weak-password') {
        toast.error('Senha muito fraca. Use pelo menos 6 caracteres.');
      } else if (code === 'auth/invalid-email') {
        toast.error('Informe um e-mail válido.');
      } else {
        toast.error('Não foi possível criar a conta. Tente novamente.');
      }
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-sky-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950">
      <Card className="w-full max-w-lg shadow-xl">
        <CardHeader className="text-center space-y-2 pb-4">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 mx-auto"
          >
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-md">
              <Plane className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">BordoLive</span>
          </Link>
          <CardTitle className="text-lg">
            {aba === 'entrar'
              ? 'Acesse seu painel de tripulante'
              : 'Crie seu radar gratuito no BordoLive'}
          </CardTitle>
          <CardDescription>
            Importe sua escala em PDF e compartilhe sua rotina de voos em tempo
            real com família e amigos.
          </CardDescription>
          {!firebaseAtivo && (
            <div className="pt-1">
              <Badge variant="secondary" className="text-[11px]">
                <Sparkles className="w-3 h-3 text-sky-500" />
                Modo Demonstração Local (contas salvas no navegador)
              </Badge>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <Tabs
            value={aba}
            onValueChange={(v) => setAba(v as 'entrar' | 'cadastro')}
          >
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="entrar">
                <LogIn className="w-3.5 h-3.5" /> Entrar
              </TabsTrigger>
              <TabsTrigger value="cadastro">
                <UserPlus className="w-3.5 h-3.5" /> Criar conta
              </TabsTrigger>
            </TabsList>

            {/* ABA LOGIN */}
            <TabsContent value="entrar" className="space-y-3.5 pt-2">
              <Button
                type="button"
                onClick={handleLoginGoogle}
                disabled={carregando}
                className="w-full"
              >
                {firebaseAtivo
                  ? 'Continuar com Google'
                  : 'Entrar na conta demo (Marina Costa)'}
              </Button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-white dark:bg-slate-900 px-2 text-slate-400">
                    ou com e-mail e senha
                  </span>
                </div>
              </div>

              <form onSubmit={handleLoginEmail} className="space-y-2.5">
                <Input
                  type="email"
                  placeholder={
                    firebaseAtivo
                      ? 'Seu e-mail'
                      : 'E-mail (demo: demo@bordolive.app)'
                  }
                  value={emailLogin}
                  onChange={(e) => setEmailLogin(e.target.value)}
                  required
                />
                <Input
                  type="password"
                  placeholder={
                    firebaseAtivo ? 'Sua senha' : 'Senha (demo: demo123)'
                  }
                  value={senhaLogin}
                  onChange={(e) => setSenhaLogin(e.target.value)}
                  required
                />
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full"
                  disabled={carregando}
                >
                  {carregando ? 'Entrando...' : 'Entrar'}
                </Button>
              </form>
            </TabsContent>

            {/* ABA CADASTRO */}
            <TabsContent value="cadastro" className="space-y-3.5 pt-2">
              {firebaseAtivo && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleLoginGoogle}
                    disabled={carregando}
                    className="w-full"
                  >
                    Criar conta rapidamente com Google
                  </Button>
                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-slate-200 dark:border-slate-800" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="bg-white dark:bg-slate-900 px-2 text-slate-400">
                        ou preencha seus dados
                      </span>
                    </div>
                  </div>
                </>
              )}

              <form onSubmit={handleCadastro} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Nome exibido no radar *
                    </label>
                    <Input
                      placeholder="Ex.: Ana Paula"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Seu link público *
                    </label>
                    <div className="mt-1 flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-sky-500">
                      <span className="px-2.5 text-xs text-slate-400 bg-slate-50 dark:bg-slate-900 h-9 flex items-center border-r border-slate-200 dark:border-slate-800 font-mono">
                        /t/
                      </span>
                      <input
                        value={slug}
                        onChange={(e) => {
                          setSlugEditadoManual(true);
                          setSlug(
                            e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, '')
                          );
                        }}
                        placeholder="ana-paula"
                        required
                        className="h-9 w-full px-2.5 text-sm font-mono bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Base (IATA) *
                    </label>
                    <AeroportoCombobox
                      value={baseIata}
                      onValueChange={setBaseIata}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Função
                    </label>
                    <Select value={cargo} onValueChange={setCargo}>
                      <SelectTrigger className="mt-1 text-xs">
                        <SelectValue placeholder="Selecione sua função" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Comissário de Bordo">
                          Comissário de Bordo
                        </SelectItem>
                        <SelectItem value="Comissária de Bordo">
                          Comissária de Bordo
                        </SelectItem>
                        <SelectItem value="Comissário(a) de Bordo">
                          Comissário(a) de Bordo
                        </SelectItem>
                        <SelectItem value="Chefe de Cabine">
                          Chefe de Cabine
                        </SelectItem>
                        <SelectItem value="Piloto / Comandante">
                          Piloto / Comandante
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Companhia (opc.)
                    </label>
                    <Input
                      placeholder="LATAM, Azul, GOL..."
                      value={companhia}
                      onChange={(e) => setCompanhia(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1.5">
                    Avatar no mapa
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {AVATARES.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setEstiloAvatar(av.id)}
                        className={`flex flex-col items-center p-1.5 rounded-xl border transition-all ${
                          estiloAvatar === av.id
                            ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 ring-1 ring-sky-500'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <Caricatura
                          estado="folga"
                          nome={nome || 'BL'}
                          estiloAvatar={av.id}
                          compacto
                        />
                        <span className="text-[10px] font-medium mt-0.5">
                          {av.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      E-mail *
                    </label>
                    <Input
                      type="email"
                      placeholder="voce@exemplo.com"
                      value={emailCadastro}
                      onChange={(e) => setEmailCadastro(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500">
                      Senha (mín. 6 caracteres) *
                    </label>
                    <Input
                      type="password"
                      placeholder="••••••"
                      minLength={6}
                      value={senhaCadastro}
                      onChange={(e) => setSenhaCadastro(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={carregando}
                >
                  <UserPlus className="w-4 h-4" />
                  {carregando ? 'Criando sua conta...' : 'Criar minha conta no BordoLive'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/">
                <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao início
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/t/demo">Ver radar demo</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
