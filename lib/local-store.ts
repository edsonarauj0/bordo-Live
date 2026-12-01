import { resolverCoordenadaCidadeLocal } from './cidades';
import {
  CONTA_DEMO_PADRAO,
  CONVITES_DEMO,
  DEMO_UID_PADRAO,
  PERFIL_DEMO_PADRAO,
  gerarEscalaDemo,
} from './demo-data';
import {
  getMesReferencia,
  isSlugValido,
  mesclarEventosDeMeses,
  normalizarSlug,
} from './status';
import type {
  ConfiguracoesApp,
  ContaDemo,
  Convite,
  EstiloAvatar,
  EventoEscala,
  ImportacaoHistorico,
  PerfilTripulante,
} from './types';

const KEYS = {
  contas: 'bordolive_demo_contas_v1',
  sessaoUid: 'bordolive_demo_sessao_uid_v1',
  eventosPorMes: (uid: string) => `bordolive_demo_eventos_${uid}_v1`,
  convites: (uid: string) => `bordolive_demo_convites_${uid}_v1`,
  importacoes: (uid: string) => `bordolive_demo_importacoes_${uid}_v1`,
  conviteAceito: (slug: string) =>
    `bordolive_convite_${slug.toLowerCase()}_v1`,
  tema: 'bordolive_theme',
};

function agruparPorMes(eventos: EventoEscala[]): Record<string, EventoEscala[]> {
  const mapa: Record<string, EventoEscala[]> = {};
  for (const ev of eventos) {
    const mes = getMesReferencia(new Date(ev.inicioUtc));
    if (!mapa[mes]) mapa[mes] = [];
    mapa[mes]!.push(ev);
  }
  return mapa;
}

export function lerTema(): 'dark' | 'light' | null {
  if (typeof window === 'undefined') return null;
  const saved = window.localStorage.getItem(KEYS.tema);
  return saved === 'dark' || saved === 'light' ? saved : null;
}

export function salvarTema(tema: 'dark' | 'light'): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.tema, tema);
}

// ============================================================================
// Contas locais (Modo Demo multiusuário)
// ============================================================================

export function listarContasDemo(): ContaDemo[] {
  if (typeof window === 'undefined') return [CONTA_DEMO_PADRAO];
  try {
    const raw = window.localStorage.getItem(KEYS.contas);
    if (!raw) {
      window.localStorage.setItem(
        KEYS.contas,
        JSON.stringify([CONTA_DEMO_PADRAO])
      );
      return [CONTA_DEMO_PADRAO];
    }
    const parsed = JSON.parse(raw) as ContaDemo[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return [CONTA_DEMO_PADRAO];
  } catch {
    return [CONTA_DEMO_PADRAO];
  }
}

function salvarContasDemo(contas: ContaDemo[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.contas, JSON.stringify(contas));
}

export function obterContaDemoPorUid(uid: string): ContaDemo | null {
  return listarContasDemo().find((c) => c.uid === uid) ?? null;
}

export function obterContaDemoPorSlug(slug: string): ContaDemo | null {
  const alvo = slug.trim().toLowerCase();
  return (
    listarContasDemo().find((c) => c.perfil.slug.toLowerCase() === alvo) ?? null
  );
}

export function obterSessaoDemo(): ContaDemo | null {
  if (typeof window === 'undefined') return CONTA_DEMO_PADRAO;
  const uid = window.localStorage.getItem(KEYS.sessaoUid);
  if (!uid) return null;
  return obterContaDemoPorUid(uid);
}

export function definirSessaoDemo(uid: string | null): void {
  if (typeof window === 'undefined') return;
  if (!uid) {
    window.localStorage.removeItem(KEYS.sessaoUid);
  } else {
    window.localStorage.setItem(KEYS.sessaoUid, uid);
  }
}

export function criarContaDemo(dados: {
  nomeExibicao: string;
  email: string;
  senha: string;
  slug?: string;
  baseIata?: string;
  cargo?: string;
  companhia?: string;
  estiloAvatar?: EstiloAvatar;
}): { ok: true; conta: ContaDemo } | { ok: false; error: string } {
  const contas = listarContasDemo();
  const emailNorm = dados.email.trim().toLowerCase();
  if (contas.some((c) => c.email.toLowerCase() === emailNorm)) {
    return { ok: false, error: 'Já existe uma conta cadastrada com este e-mail.' };
  }

  let slugBase = normalizarSlug(dados.slug || dados.nomeExibicao || 'tripulante');
  if (slugBase.length < 3) slugBase = `${slugBase || 'crew'}-live`;
  let slugFinal = slugBase;
  let sufixo = 2;
  while (
    !isSlugValido(slugFinal) ||
    contas.some((c) => c.perfil.slug.toLowerCase() === slugFinal)
  ) {
    slugFinal = `${slugBase.slice(0, 26)}-${sufixo++}`;
  }

  const agoraIso = new Date().toISOString();
  const uid = `demo-${Date.now()}`;
  const perfil: PerfilTripulante = {
    uid,
    slug: slugFinal,
    nomeExibicao: dados.nomeExibicao.trim(),
    cargo: dados.cargo?.trim() || 'Comissário(a) de Bordo',
    companhia: dados.companhia?.trim() || '',
    baseIata: (dados.baseIata || 'GRU').trim().toUpperCase(),
    cidadeCasa: '',
    estadoCasa: '',
    latCasa: null,
    lngCasa: null,
    estiloAvatar: dados.estiloAvatar || 'comissario',
    mesAtivo: getMesReferencia(),
    modoPrivacidade: true,
    atrasoPrivacidadeMinutos: 0,
    exigirConvite: false,
    criadoEm: agoraIso,
    atualizadoEm: agoraIso,
  };

  const conta: ContaDemo = {
    uid,
    email: emailNorm,
    senha: dados.senha,
    perfil,
  };

  salvarContasDemo([conta, ...contas]);
  definirSessaoDemo(uid);
  return { ok: true, conta };
}

export function autenticarContaDemo(
  email: string,
  senha: string
): { ok: true; conta: ContaDemo } | { ok: false; error: string } {
  const emailNorm = email.trim().toLowerCase();
  const found = listarContasDemo().find(
    (c) => c.email.toLowerCase() === emailNorm && c.senha === senha
  );
  if (!found) {
    return { ok: false, error: 'E-mail ou senha inválidos.' };
  }
  definirSessaoDemo(found.uid);
  return { ok: true, conta: found };
}

export function atualizarPerfilDemo(
  uid: string,
  patch: Partial<ConfiguracoesApp>
): { ok: true; perfil: PerfilTripulante } | { ok: false; error: string } {
  const contas = listarContasDemo();
  const idx = contas.findIndex((c) => c.uid === uid);
  if (idx === -1) return { ok: false, error: 'Conta não encontrada.' };

  const atual = contas[idx]!;
  let novoSlug = atual.perfil.slug;
  if (patch.slug !== undefined) {
    const candidate = normalizarSlug(patch.slug);
    if (!isSlugValido(candidate)) {
      return {
        ok: false,
        error:
          'Link personalizado inválido. Use 3 a 32 caracteres (letras, números e hífen).',
      };
    }
    const emUso = contas.some(
      (c) => c.uid !== uid && c.perfil.slug.toLowerCase() === candidate
    );
    if (emUso) {
      return {
        ok: false,
        error: 'Este link personalizado já está sendo usado por outro tripulante.',
      };
    }
    novoSlug = candidate;
  }

  let latCasaFinal =
    patch.latCasa !== undefined ? patch.latCasa : atual.perfil.latCasa;
  let lngCasaFinal =
    patch.lngCasa !== undefined ? patch.lngCasa : atual.perfil.lngCasa;

  if (
    patch.cidadeCasa !== undefined &&
    patch.latCasa === undefined &&
    patch.lngCasa === undefined
  ) {
    const coord = resolverCoordenadaCidadeLocal(
      patch.cidadeCasa,
      patch.estadoCasa ?? atual.perfil.estadoCasa
    );
    latCasaFinal = coord?.lat ?? null;
    lngCasaFinal = coord?.lng ?? null;
  }

  const perfilAtualizado: PerfilTripulante = {
    ...atual.perfil,
    ...patch,
    uid,
    slug: novoSlug,
    latCasa: latCasaFinal,
    lngCasa: lngCasaFinal,
    atualizadoEm: new Date().toISOString(),
  };

  contas[idx] = { ...atual, perfil: perfilAtualizado };
  salvarContasDemo(contas);
  return { ok: true, perfil: perfilAtualizado };
}

// ============================================================================
// Escalas, convites e histórico por UID (Modo Demo)
// ============================================================================

export function lerEventosPorMesDemo(
  uid: string = DEMO_UID_PADRAO
): Record<string, EventoEscala[]> {
  if (typeof window === 'undefined') {
    return uid === DEMO_UID_PADRAO ? agruparPorMes(gerarEscalaDemo()) : {};
  }
  try {
    const rawMapa = window.localStorage.getItem(KEYS.eventosPorMes(uid));
    if (rawMapa) {
      const parsed = JSON.parse(rawMapa) as Record<string, EventoEscala[]>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
    return uid === DEMO_UID_PADRAO ? agruparPorMes(gerarEscalaDemo()) : {};
  } catch {
    return uid === DEMO_UID_PADRAO ? agruparPorMes(gerarEscalaDemo()) : {};
  }
}

export function lerEventosMesDemo(
  mes: string,
  uid: string = DEMO_UID_PADRAO
): EventoEscala[] {
  const mapa = lerEventosPorMesDemo(uid);
  return mapa[mes] ?? [];
}

export function salvarEventosMesDemo(
  mes: string,
  eventos: EventoEscala[],
  uid: string = DEMO_UID_PADRAO
): Record<string, EventoEscala[]> {
  const atual = lerEventosPorMesDemo(uid);
  const proximo: Record<string, EventoEscala[]> = {
    ...atual,
    [mes]: eventos,
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(KEYS.eventosPorMes(uid), JSON.stringify(proximo));
  }
  return proximo;
}

export function lerEventosDemo(uid: string = DEMO_UID_PADRAO): EventoEscala[] {
  return mesclarEventosDeMeses(lerEventosPorMesDemo(uid)).eventos;
}

export function lerConfigDemo(uid: string = DEMO_UID_PADRAO): PerfilTripulante {
  return obterContaDemoPorUid(uid)?.perfil ?? PERFIL_DEMO_PADRAO;
}

export function salvarConfigDemo(
  config: ConfiguracoesApp,
  uid: string = config.uid || DEMO_UID_PADRAO
): void {
  atualizarPerfilDemo(uid, config);
}

export function lerConvitesDemo(uid: string = DEMO_UID_PADRAO): Convite[] {
  if (typeof window === 'undefined') {
    return uid === DEMO_UID_PADRAO ? CONVITES_DEMO : [];
  }
  try {
    const raw = window.localStorage.getItem(KEYS.convites(uid));
    if (!raw) return uid === DEMO_UID_PADRAO ? CONVITES_DEMO : [];
    const parsed = JSON.parse(raw) as Convite[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return uid === DEMO_UID_PADRAO ? CONVITES_DEMO : [];
  }
}

export function salvarConvitesDemo(
  convites: Convite[],
  uid: string = DEMO_UID_PADRAO
): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.convites(uid), JSON.stringify(convites));
}

export function lerConviteAceito(slug: string = 'demo'): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(KEYS.conviteAceito(slug));
}

export function salvarConviteAceito(codigo: string, slug: string = 'demo'): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.conviteAceito(slug), codigo);
}

export function limparConviteAceito(slug: string = 'demo'): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEYS.conviteAceito(slug));
}

export function lerImportacoesDemo(
  uid: string = DEMO_UID_PADRAO
): ImportacaoHistorico[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEYS.importacoes(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ImportacaoHistorico[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function salvarImportacaoDemo(
  item: ImportacaoHistorico,
  uid: string = DEMO_UID_PADRAO
): ImportacaoHistorico[] {
  const atual = lerImportacoesDemo(uid);
  const next = [item, ...atual].slice(0, 30);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(KEYS.importacoes(uid), JSON.stringify(next));
  }
  return next;
}
