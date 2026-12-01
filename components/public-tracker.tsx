'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { fromZonedTime } from 'date-fns-tz';
import {
  ArrowLeft,
  Clock,
  Moon,
  Plane,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { StatusCard } from '@/components/status-card';
import { ProximosDias } from '@/components/proximos-dias';
import { ResumoMesCard } from '@/components/resumo-mes';
import { ConviteGate } from '@/components/convite-gate';
import { ConfettiCasa } from '@/components/confetti-casa';
import {
  getFirebaseAuth,
  getFirebaseDb,
  isFirebaseClientConfigured,
} from '@/lib/firebase';
import {
  lerConviteAceito,
  lerConvitesDemo,
  lerEventosPorMesDemo,
  lerTema,
  limparConviteAceito,
  obterContaDemoPorSlug,
  obterSessaoDemo,
  salvarConviteAceito,
  salvarTema,
} from '@/lib/local-store';
import {
  CONFIG_PADRAO,
  calcularResumoMes,
  estaNaJanelaOpenSky,
  getMesesJanela,
  getMesReferencia,
  getStatus,
  mesclarEventosDeMeses,
  selecionarMesResumo,
} from '@/lib/status';
import type {
  EventoEscala,
  PerfilTripulante,
  PosicaoAoVivo,
} from '@/lib/types';

// Carrega MapLibre exclusivamente no cliente (ssr: false)
const Mapa = dynamic(() => import('@/components/mapa/Mapa'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[340px] sm:h-[440px] md:h-[580px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-sm text-slate-500">
      Carregando mapa interativo...
    </div>
  ),
});

type CenarioDemo =
  | 'tempo-real'
  | 'deslocamento'
  | 'voo-estimado'
  | 'ao-vivo-sim'
  | 'em-solo'
  | 'pernoite'
  | 'folga'
  | 'sobreaviso-hsb'
  | 'sobreaviso-asb'
  | 'treinamento'
  | 'vazio'
  | 'data-manual';

function mascararDataHoraSim(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 12);
  let out = '';
  if (digitos.length > 0) out += digitos.slice(0, 2);
  if (digitos.length > 2) out += '/' + digitos.slice(2, 4);
  if (digitos.length > 4) out += '/' + digitos.slice(4, 8);
  if (digitos.length > 8) out += ' ' + digitos.slice(8, 10);
  if (digitos.length > 10) out += ':' + digitos.slice(10, 12);
  return out;
}

function parseDataHoraBrt(val: string): Date | null {
  const m = val
    .trim()
    .match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, min] = m;
  const isoLocal = `${yyyy}-${mm}-${dd}T${hh}:${min}:00`;
  const dt = fromZonedTime(isoLocal, 'America/Sao_Paulo');
  return Number.isNaN(dt.getTime()) ? null : dt;
}

interface PublicTrackerProps {
  slug: string;
}

export function PublicTracker({ slug }: PublicTrackerProps) {
  const firebaseAtivo = isFirebaseClientConfigured();
  const slugLimpo = slug.trim().toLowerCase();
  const isRadarDemo = slugLimpo === 'demo';
  const modoLocal = !firebaseAtivo || isRadarDemo;

  const [eventosPorMes, setEventosPorMes] = useState<
    Record<string, EventoEscala[]>
  >({});
  const [mesResumoManual, setMesResumoManual] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<PerfilTripulante | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [perfilCarregado, setPerfilCarregado] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [agora, setAgora] = useState<Date>(() => new Date());
  const [posicaoAoVivo, setPosicaoAoVivo] = useState<PosicaoAoVivo | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [conviteAutorizado, setConviteAutorizado] = useState(false);
  const [validandoConvite, setValidandoConvite] = useState(true);
  const [usuarioLogadoUid, setUsuarioLogadoUid] = useState<string | null>(null);
  const [authVerificado, setAuthVerificado] = useState(!firebaseAtivo);
  const [modoSimulador, setModoSimulador] = useState(false);
  const [cenarioDemo, setCenarioDemo] = useState<CenarioDemo>('tempo-real');
  const [dataSimInput, setDataSimInput] = useState('07/11/2026 14:00');

  // Verifica se o visitante é um tripulante logado (se for o dono do radar, dispensa convite)
  useEffect(() => {
    if (!firebaseAtivo) {
      const sessao = obterSessaoDemo();
      setUsuarioLogadoUid(sessao?.uid ?? null);
      setAuthVerificado(true);
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthVerificado(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUsuarioLogadoUid(u?.uid ?? null);
      setAuthVerificado(true);
    });
    return () => unsub();
  }, [firebaseAtivo]);

  // Tema escuro + detecção de ?simular=1 na URL
  useEffect(() => {
    const saved = lerTema();
    const prefersDark =
      saved === 'dark' ||
      (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle('dark', prefersDark);

    const params = new URLSearchParams(window.location.search);
    if (params.get('simular') === '1' || params.get('simular') === 'true') {
      setModoSimulador(true);
    }
  }, []);

  const alternarTema = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      salvarTema(next ? 'dark' : 'light');
      return next;
    });
  };

  // Carrega o perfil do tripulante pelo slug
  useEffect(() => {
    setNaoEncontrado(false);
    setPerfilCarregado(false);
    setCarregando(true);

    if (modoLocal) {
      const conta = obterContaDemoPorSlug(slugLimpo);
      if (!conta) {
        setPerfil(null);
        setNaoEncontrado(true);
        setPerfilCarregado(true);
        setCarregando(false);
        return;
      }
      setPerfil(conta.perfil);
      setEventosPorMes(lerEventosPorMesDemo(conta.uid));
      setPerfilCarregado(true);
      setCarregando(false);
      return;
    }

    let cancelado = false;
    let unsubPerfil: (() => void) | null = null;

    fetch(`/api/tripulantes/${encodeURIComponent(slugLimpo)}`, {
      cache: 'no-store',
    })
      .then(async (r) => {
        if (!r.ok) return null;
        const data = (await r.json()) as { perfil?: PerfilTripulante };
        return data.perfil ?? null;
      })
      .then((found) => {
        if (cancelado) return;
        if (!found) {
          setPerfil(null);
          setNaoEncontrado(true);
          setPerfilCarregado(true);
          setCarregando(false);
          return;
        }

        setPerfil({ ...CONFIG_PADRAO, ...found, uid: found.uid });
        setPerfilCarregado(true);

        const db = getFirebaseDb();
        if (db) {
          unsubPerfil = onSnapshot(
            doc(db, 'tripulantes', found.uid),
            (snap) => {
              if (snap.exists()) {
                setPerfil({
                  ...CONFIG_PADRAO,
                  ...(snap.data() as Partial<PerfilTripulante>),
                  uid: found.uid,
                });
              }
            },
            () => {}
          );
        }
      })
      .catch(() => {
        if (!cancelado) {
          setNaoEncontrado(true);
          setPerfilCarregado(true);
          setCarregando(false);
        }
      });

    return () => {
      cancelado = true;
      if (unsubPerfil) unsubPerfil();
    };
  }, [modoLocal, slugLimpo]);

  // Verifica e REVALIDA convite via query string (?convite=CODIGO) ou localStorage no servidor
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('convite')?.trim().toUpperCase();
    const saved = lerConviteAceito(slugLimpo)?.trim().toUpperCase() || null;
    const codigoParaValidar = codeParam || saved;

    if (!codigoParaValidar) {
      setConviteAutorizado(false);
      setValidandoConvite(false);
      return;
    }

    if (modoLocal) {
      const conta = obterContaDemoPorSlug(slugLimpo);
      const lista = conta ? lerConvitesDemo(conta.uid) : [];
      const valido = lista.some(
        (c) => c.codigo.toUpperCase() === codigoParaValidar && c.ativo
      );
      if (valido) {
        salvarConviteAceito(codigoParaValidar, slugLimpo);
        setConviteAutorizado(true);
      } else {
        limparConviteAceito(slugLimpo);
        setConviteAutorizado(false);
      }
      setValidandoConvite(false);
      return;
    }

    let cancelado = false;
    const validar = async (codigo: string) => {
      try {
        const res = await fetch(
          `/api/convites?slug=${encodeURIComponent(slugLimpo)}&code=${encodeURIComponent(codigo)}`,
          { cache: 'no-store' }
        );
        const data = (await res.json()) as { valido?: boolean };
        if (cancelado) return;
        if (data.valido) {
          salvarConviteAceito(codigo, slugLimpo);
          setConviteAutorizado(true);
        } else {
          limparConviteAceito(slugLimpo);
          setConviteAutorizado(false);
        }
      } catch {
        if (!cancelado) setConviteAutorizado(false);
      } finally {
        if (!cancelado) setValidandoConvite(false);
      }
    };

    void validar(codigoParaValidar);
    return () => {
      cancelado = true;
    };
  }, [modoLocal, slugLimpo]);

  const config = useMemo(
    () => perfil ?? { ...CONFIG_PADRAO, uid: 'none', slug: slugLimpo },
    [perfil, slugLimpo]
  );
  const ehDono = Boolean(perfil && usuarioLogadoUid === perfil.uid);
  const acessoLiberado =
    !config.exigirConvite || conviteAutorizado || ehDono;

  const dataReferenciaJanela = useMemo(() => {
    const simuladorAtivo = modoLocal || modoSimulador;
    if (simuladorAtivo && cenarioDemo === 'data-manual') {
      const parsed = parseDataHoraBrt(dataSimInput);
      if (parsed) return parsed;
    }
    return agora;
  }, [modoLocal, modoSimulador, cenarioDemo, dataSimInput, agora]);

  const mesesJanelaKey = useMemo(
    () => getMesesJanela(dataReferenciaJanela, config.mesAtivo).join(','),
    [dataReferenciaJanela, config.mesAtivo]
  );

  // Carrega a janela de meses da escala do tripulante:
  // 1) via API do servidor (/api/tripulantes/[slug]/escala) — garante leitura imediata mesmo se regras cliente ainda estiverem sendo atualizadas;
  // 2) via Firestore onSnapshot em tempo real como complemento.
  useEffect(() => {
    if (modoLocal || !perfilCarregado || !authVerificado || !perfil) return;
    if (!acessoLiberado) return;

    const mesesJanela = mesesJanelaKey.split(',').filter(Boolean);
    if (mesesJanela.length === 0) return;

    let cancelado = false;

    const carregarViaServidor = async () => {
      try {
        const qs = new URLSearchParams({ meses: mesesJanela.join(',') });
        const conviteSalvo = lerConviteAceito(perfil.slug);
        if (conviteSalvo) qs.set('convite', conviteSalvo);

        const headers: Record<string, string> = {};
        const auth = getFirebaseAuth();
        if (auth?.currentUser) {
          const token = await auth.currentUser.getIdToken();
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch(
          `/api/tripulantes/${encodeURIComponent(perfil.slug)}/escala?${qs.toString()}`,
          { headers, cache: 'no-store' }
        );
        if (!res.ok || cancelado) return;
        const data = (await res.json()) as {
          eventosPorMes?: Record<string, EventoEscala[]>;
        };
        if (cancelado || !data.eventosPorMes) return;
        setEventosPorMes(data.eventosPorMes);
      } catch {
        // Fallback coberto pelo onSnapshot
      } finally {
        if (!cancelado) setCarregando(false);
      }
    };

    void carregarViaServidor();

    const db = getFirebaseDb();
    if (!db) {
      return () => {
        cancelado = true;
      };
    }

    const unsubs = mesesJanela.map((mes) => {
      const q = query(
        collection(db, 'tripulantes', perfil.uid, 'escalas', mes, 'eventos'),
        orderBy('inicioUtc', 'asc')
      );

      return onSnapshot(
        q,
        (snap) => {
          if (cancelado) return;
          const lista: EventoEscala[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<EventoEscala, 'id'>),
          }));
          setEventosPorMes((prev) => ({ ...prev, [mes]: lista }));
          setCarregando(false);
        },
        () => {
          // Se as regras do cliente ainda não estiverem publicadas, mantém os dados carregados pelo servidor
          if (!cancelado) setCarregando(false);
        }
      );
    });

    return () => {
      cancelado = true;
      for (const unsub of unsubs) unsub();
    };
  }, [
    modoLocal,
    perfilCarregado,
    authVerificado,
    perfil,
    acessoLiberado,
    mesesJanelaKey,
  ]);

  const { eventos, mesPorEventoId } = useMemo(
    () => mesclarEventosDeMeses(eventosPorMes),
    [eventosPorMes]
  );

  // Atualiza posição estimada no arco a cada 30 segundos
  useEffect(() => {
    const id = setInterval(() => {
      setAgora(new Date());
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  // Simulador de estados (Modo Demo ou ?simular=1)
  const { eventosAtivos, agoraSimulado } = useMemo(() => {
    const simuladorAtivo = modoLocal || modoSimulador;
    if (!simuladorAtivo || cenarioDemo === 'tempo-real') {
      return { eventosAtivos: eventos, agoraSimulado: agora };
    }

    if (cenarioDemo === 'vazio') {
      return { eventosAtivos: [], agoraSimulado: agora };
    }

    if (cenarioDemo === 'data-manual') {
      const parsed = parseDataHoraBrt(dataSimInput);
      return { eventosAtivos: eventos, agoraSimulado: parsed ?? agora };
    }

    if (cenarioDemo === 'em-solo') {
      const voosReais = eventos.filter((e) => !e.cancelado && e.tipo === 'voo');
      for (let i = 0; i < voosReais.length - 1; i++) {
        const v1 = voosReais[i]!;
        const v2 = voosReais[i + 1]!;
        const fim1 = new Date(v1.fimUtc).getTime();
        const ini2 = new Date(v2.inicioUtc).getTime();
        const gapHoras = (ini2 - fim1) / 3_600_000;
        if (gapHoras > 0.25 && gapHoras < 6) {
          const meio = new Date(fim1 + Math.round((ini2 - fim1) * 0.5));
          return { eventosAtivos: eventos, agoraSimulado: meio };
        }
      }

      const vooAnteriorSim: EventoEscala = {
        id: 'sim-em-solo-anterior',
        tipo: 'voo',
        origem: config.baseIata || 'GRU',
        destino: 'GYN',
        inicioUtc: new Date(agora.getTime() - 2 * 3_600_000).toISOString(),
        fimUtc: new Date(agora.getTime() - 30 * 60_000).toISOString(),
        numeroVoo: 'LA3266',
      };
      const vooProximoSim: EventoEscala = {
        id: 'sim-em-solo-proximo',
        tipo: 'voo',
        origem: 'GYN',
        destino: config.baseIata || 'GRU',
        inicioUtc: new Date(agora.getTime() + 45 * 60_000).toISOString(),
        fimUtc: new Date(agora.getTime() + 2.5 * 3_600_000).toISOString(),
        numeroVoo: 'LA3267',
      };
      return {
        eventosAtivos: [vooAnteriorSim, vooProximoSim],
        agoraSimulado: agora,
      };
    }

    if (cenarioDemo === 'deslocamento') {
      const minutosJanela = config.tempoDeslocamentoMinutos || 120;
      const vooBaseSim: EventoEscala = {
        id: 'sim-primeiro-voo',
        tipo: 'voo',
        origem: config.baseIata || 'GRU',
        destino: 'LIS',
        inicioUtc: new Date(
          agora.getTime() + Math.round(minutosJanela * 0.55) * 60_000
        ).toISOString(),
        fimUtc: new Date(
          agora.getTime() + (minutosJanela + 540) * 60_000
        ).toISOString(),
        numeroVoo: 'LA8084',
      };
      return {
        eventosAtivos: [vooBaseSim],
        agoraSimulado: agora,
      };
    }

    if (cenarioDemo === 'sobreaviso-hsb' || cenarioDemo === 'sobreaviso-asb') {
      const codigoAlvo = cenarioDemo === 'sobreaviso-hsb' ? 'HSB' : 'ASB';
      const eventoRealStandby = eventos.find(
        (e) =>
          !e.cancelado &&
          e.tipo === 'sobreaviso' &&
          (e.codigoAtividade?.toUpperCase() || 'ASB') === codigoAlvo
      );
      if (eventoRealStandby) {
        const ini = new Date(eventoRealStandby.inicioUtc).getTime();
        const fim = new Date(eventoRealStandby.fimUtc).getTime();
        const meio = new Date(ini + Math.round((fim - ini) * 0.45));
        return { eventosAtivos: eventos, agoraSimulado: meio };
      }

      const inicioSim = new Date(agora.getTime() - 2 * 3_600_000).toISOString();
      const fimSim = new Date(agora.getTime() + 3 * 3_600_000).toISOString();
      const sinteticoStandby: EventoEscala = {
        id: `sim-sobreaviso-${codigoAlvo.toLowerCase()}`,
        tipo: 'sobreaviso',
        codigoAtividade: codigoAlvo,
        origem: config.baseIata || 'GRU',
        destino: config.baseIata || 'GRU',
        inicioUtc: inicioSim,
        fimUtc: fimSim,
      };
      return {
        eventosAtivos: [sinteticoStandby, ...eventos],
        agoraSimulado: agora,
      };
    }

    const tipoAlvo: EventoEscala['tipo'] =
      cenarioDemo === 'voo-estimado' || cenarioDemo === 'ao-vivo-sim'
        ? 'voo'
        : cenarioDemo;

    const eventoReal = eventos.find((e) => !e.cancelado && e.tipo === tipoAlvo);
    if (eventoReal) {
      const ini = new Date(eventoReal.inicioUtc).getTime();
      const fim = new Date(eventoReal.fimUtc).getTime();
      const meio = new Date(ini + Math.round((fim - ini) * 0.45));
      return { eventosAtivos: eventos, agoraSimulado: meio };
    }

    const inicioSim = new Date(agora.getTime() - 2 * 3_600_000).toISOString();
    const fimSim = new Date(agora.getTime() + 3 * 3_600_000).toISOString();
    const sintetico: EventoEscala =
      tipoAlvo === 'voo'
        ? {
            id: 'sim-voo',
            tipo: 'voo',
            origem: config.baseIata || 'GRU',
            destino: 'BEL',
            inicioUtc: inicioSim,
            fimUtc: fimSim,
            numeroVoo: 'LA3576',
            callsign: 'TAM3576',
          }
        : tipoAlvo === 'pernoite'
          ? {
              id: 'sim-pernoite',
              tipo: 'pernoite',
              origem: 'BEL',
              destino: 'BEL',
              inicioUtc: inicioSim,
              fimUtc: fimSim,
            }
          : {
              id: `sim-${tipoAlvo}`,
              tipo: tipoAlvo,
              origem: config.baseIata || 'GRU',
              destino: config.baseIata || 'GRU',
              inicioUtc: inicioSim,
              fimUtc: fimSim,
            };

    return { eventosAtivos: [sintetico, ...eventos], agoraSimulado: agora };
  }, [
    modoLocal,
    modoSimulador,
    cenarioDemo,
    dataSimInput,
    eventos,
    agora,
    config.baseIata,
    config.tempoDeslocamentoMinutos,
  ]);

  const configStatus = useMemo(() => {
    if (cenarioDemo === 'deslocamento' && !(config.tempoDeslocamentoMinutos ?? 0)) {
      return { ...config, tempoDeslocamentoMinutos: 120 };
    }
    return config;
  }, [config, cenarioDemo]);

  const status = useMemo(
    () => getStatus(eventosAtivos, agoraSimulado, configStatus),
    [eventosAtivos, agoraSimulado, configStatus]
  );

  const mesesDisponiveis = useMemo(
    () =>
      Object.entries(eventosPorMes)
        .filter(([, lista]) => lista.length > 0)
        .map(([mes]) => mes)
        .sort(),
    [eventosPorMes]
  );

  const mesResumoPadrao = useMemo(
    () => selecionarMesResumo(mesesDisponiveis, agoraSimulado, config.mesAtivo),
    [mesesDisponiveis, agoraSimulado, config.mesAtivo]
  );

  useEffect(() => {
    setMesResumoManual(null);
  }, [mesResumoPadrao]);

  const mesResumoExibido =
    mesResumoManual && mesesDisponiveis.includes(mesResumoManual)
      ? mesResumoManual
      : mesResumoPadrao;

  const resumoMes = useMemo(() => {
    const simuladorAtivo = modoLocal || modoSimulador;
    if (simuladorAtivo && cenarioDemo === 'vazio') {
      return calcularResumoMes([]);
    }
    return calcularResumoMes(eventosPorMes[mesResumoExibido] ?? []);
  }, [
    modoLocal,
    modoSimulador,
    cenarioDemo,
    eventosPorMes,
    mesResumoExibido,
  ]);

  // Consulta /api/posicao/[id] a cada 60 segundos quando há voo dentro da janela
  const consultarPosicaoAoVivo = useCallback(async () => {
    if (
      (modoLocal || modoSimulador) &&
      cenarioDemo === 'ao-vivo-sim' &&
      status.estado === 'voo'
    ) {
      setPosicaoAoVivo({
        fonte: 'ao-vivo',
        provedor: 'adsb.lol',
        lng: status.coordenada[0],
        lat: status.coordenada[1],
        altitude: 11277,
        velocidadeMs: 245,
        rumo: status.rumo,
        noSolo: false,
        icao24: 'e48c55',
        callsign: status.eventoAtual?.callsign || 'TAM3576',
        aeronaveTipo: 'A320',
        matricula: 'PR-MYP',
        atualizadoEm: new Date().toISOString(),
      });
      return;
    }

    if (modoSimulador && cenarioDemo !== 'tempo-real') {
      setPosicaoAoVivo({ fonte: 'estimada', motivo: 'simulacao' });
      return;
    }

    const ev = status.eventoAtual;
    if (!ev || ev.tipo !== 'voo' || !estaNaJanelaOpenSky(ev, agoraSimulado)) {
      setPosicaoAoVivo(null);
      return;
    }

    try {
      const mesDoEvento =
        mesPorEventoId[ev.id] ?? getMesReferencia(new Date(ev.inicioUtc));
      const qs = new URLSearchParams({
        mes: mesDoEvento,
        slug: config.slug,
      });
      if (perfil?.uid) qs.set('uid', perfil.uid);
      if (modoLocal) {
        qs.set('inicioUtc', ev.inicioUtc);
        qs.set('fimUtc', ev.fimUtc);
        if (ev.origem) qs.set('origem', ev.origem);
        if (ev.destino) qs.set('destino', ev.destino);
        if (ev.numeroVoo) qs.set('numeroVoo', ev.numeroVoo);
        if (ev.icao24) qs.set('icao24', ev.icao24);
        if (ev.callsign) qs.set('callsign', ev.callsign);
      }

      const res = await fetch(
        `/api/posicao/${encodeURIComponent(ev.id)}?${qs.toString()}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as PosicaoAoVivo;
      setPosicaoAoVivo(data);
    } catch {
      setPosicaoAoVivo({ fonte: 'estimada', motivo: 'erro-cliente' });
    }
  }, [
    modoLocal,
    modoSimulador,
    cenarioDemo,
    status.estado,
    status.eventoAtual,
    status.coordenada,
    status.rumo,
    agoraSimulado,
    mesPorEventoId,
    config.slug,
    perfil?.uid,
  ]);

  useEffect(() => {
    consultarPosicaoAoVivo();
    const timer = setInterval(consultarPosicaoAoVivo, 60_000);
    return () => clearInterval(timer);
  }, [consultarPosicaoAoVivo]);

  if (!perfilCarregado || validandoConvite || !authVerificado) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Carregando radar no BordoLive...
      </div>
    );
  }

  if (naoEncontrado || !perfil) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-sky-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950">
        <Card className="w-full max-w-md text-center shadow-lg">
          <CardHeader className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-sky-600 text-white flex items-center justify-center mx-auto shadow-md">
              <Plane className="w-6 h-6" />
            </div>
            <CardTitle>Radar não encontrado</CardTitle>
            <CardDescription>
              Não encontramos nenhum tripulante cadastrado no endereço{' '}
              <code className="font-mono">/t/{slugLimpo}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button variant="outline" asChild>
              <Link href="/">
                <ArrowLeft className="w-4 h-4" /> Voltar ao BordoLive
              </Link>
            </Button>
            <Button asChild>
              <Link href="/t/demo">Ver radar demo</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!acessoLiberado) {
    return (
      <ConviteGate
        slug={perfil.slug}
        nomeExibicao={perfil.nomeExibicao}
        onValidado={(codigo) => {
          salvarConviteAceito(codigo, perfil.slug);
          setConviteAutorizado(true);
        }}
      />
    );
  }

  const estaEmCasaDeFolga =
    !carregando &&
    status.estado === 'folga' &&
    status.aeroportoAtual?.iata === 'CASA';

  const subtituloPerfil = [perfil.cargo, perfil.companhia]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="min-h-screen flex flex-col">
      <ConfettiCasa ativo={estaEmCasaDeFolga} />

      {/* Cabeçalho */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <Link
              href="/"
              title="Início BordoLive"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm shrink-0 hover:bg-sky-700 transition-colors"
            >
              <Plane className="w-4 h-4 sm:w-5 sm:h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-bold text-sm sm:text-lg leading-tight truncate">
                  Onde está {perfil.nomeExibicao}?
                </h1>
                <Badge
                  variant="secondary"
                  className="hidden md:inline-flex text-[10px] font-semibold"
                >
                  BordoLive
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                {subtituloPerfil ||
                  'Acompanhamento de escala e localização em tempo real'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {modoLocal && (
              <Badge variant="secondary" className="hidden md:inline-flex">
                <Sparkles className="w-3 h-3 text-sky-500" />
                Modo Demo
              </Badge>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 sm:h-9 sm:w-9"
              onClick={() => {
                setAgora(new Date());
                consultarPosicaoAoVivo();
              }}
              title="Atualizar posição agora"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 sm:h-9 sm:w-9"
              onClick={alternarTema}
              title={darkMode ? 'Tema claro' : 'Tema escuro'}
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>
            {ehDono || usuarioLogadoUid ? (
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 sm:px-3"
                asChild
              >
                <Link href="/painel">
                  <Settings className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Meu painel</span>
                </Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 sm:px-3"
                asChild
              >
                <Link href="/entrar?modo=cadastro">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Criar meu radar</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-3.5 sm:py-5 space-y-3.5 sm:space-y-5 pb-8">
        {/* Barra do Simulador (em Modo Demo ou quando acessado por ?simular=1) */}
        {(modoLocal || modoSimulador) && (
          <Alert>
            <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-sky-600" />
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <AlertTitle className="text-xs sm:text-sm">
                    {isRadarDemo
                      ? 'Radar de demonstração interativo do BordoLive'
                      : firebaseAtivo
                        ? 'Modo Simulador (somente visível com ?simular=1)'
                        : 'Visualizando em modo demonstração local'}
                  </AlertTitle>
                  <AlertDescription>
                    Clique em um estado para pré-visualizar o avatar e o card ou
                    digite qualquer data/hora (BRT) da escala real.
                  </AlertDescription>
                </div>
                {modoSimulador && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs self-start sm:self-center"
                    onClick={() => {
                      setModoSimulador(false);
                      setCenarioDemo('tempo-real');
                      window.history.replaceState({}, '', `/t/${perfil.slug}`);
                    }}
                  >
                    Sair do simulador
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['tempo-real', 'Tempo real'],
                    ['folga', 'Em casa (Folga)'],
                    ['deslocamento', 'Trajeto p/ base'],
                    ['sobreaviso-hsb', 'HSB (Em casa)'],
                    ['sobreaviso-asb', 'ASB (Aeroporto)'],
                    ['voo-estimado', 'Voo (Estimado)'],
                    ['ao-vivo-sim', 'Voo (Ao vivo)'],
                    ['em-solo', 'Em solo'],
                    ['pernoite', 'Pernoite'],
                    ['treinamento', 'Simulador'],
                    ['vazio', 'Sem escala'],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    size="sm"
                    variant={cenarioDemo === key ? 'default' : 'outline'}
                    onClick={() => setCenarioDemo(key)}
                    className="h-7 px-2.5 text-xs"
                  >
                    {label}
                  </Button>
                ))}

                <div className="flex items-center gap-1.5 ml-auto">
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={dataSimInput}
                    maxLength={16}
                    placeholder="dd/mm/aaaa HH:mm"
                    onChange={(e) => {
                      setDataSimInput(mascararDataHoraSim(e.target.value));
                      setCenarioDemo('data-manual');
                    }}
                    className="h-7 w-36 text-xs font-mono px-2"
                  />
                  <Button
                    size="sm"
                    variant={
                      cenarioDemo === 'data-manual' ? 'default' : 'outline'
                    }
                    onClick={() => setCenarioDemo('data-manual')}
                    className="h-7 px-2.5 text-xs"
                  >
                    Ir
                  </Button>
                </div>
              </div>
            </div>
          </Alert>
        )}

        {carregando ? (
          <div className="h-96 flex items-center justify-center text-sm text-slate-500">
            Sincronizando escala...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-start">
            {/* Mapa principal */}
            <div className="lg:col-span-8 space-y-3.5 sm:space-y-5">
              <Mapa
                status={status}
                posicaoAoVivo={posicaoAoVivo}
                nomeExibicao={perfil.nomeExibicao}
                estiloAvatar={perfil.estiloAvatar}
                darkMode={darkMode}
              />

              <div className="hidden lg:block">
                <ResumoMesCard
                  resumo={resumoMes}
                  mesAtivo={mesResumoExibido}
                  mesesDisponiveis={mesesDisponiveis}
                  onSelecionarMes={setMesResumoManual}
                />
              </div>
            </div>

            {/* Coluna lateral: status atual + próximos dias */}
            <div className="lg:col-span-4 space-y-3.5 sm:space-y-5">
              <StatusCard
                status={status}
                posicaoAoVivo={posicaoAoVivo}
                config={configStatus}
              />
              <ProximosDias
                eventos={eventosAtivos}
                agora={agoraSimulado}
                baseIata={perfil.baseIata}
              />
              <div className="lg:hidden">
                <ResumoMesCard
                  resumo={resumoMes}
                  mesAtivo={mesResumoExibido}
                  mesesDisponiveis={mesesDisponiveis}
                  onSelecionarMes={setMesResumoManual}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
