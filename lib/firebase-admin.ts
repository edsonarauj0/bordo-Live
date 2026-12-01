import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { DEMO_UID_PADRAO, PERFIL_DEMO_PADRAO } from './demo-data';
import type {
  ConfiguracoesApp,
  Convite,
  EstiloAvatar,
  EventoEscala,
  ImportacaoHistorico,
  ModoPublicacao,
  PerfilTripulante,
} from './types';
import {
  calcularMudancasImportacao,
  CONFIG_PADRAO,
  getMesReferencia,
  isSlugValido,
  normalizarSlug,
} from './status';

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

let adminApp: App | null = null;

export function getAdminApp(): App | null {
  if (!isFirebaseAdminConfigured()) return null;
  if (adminApp) return adminApp;

  if (getApps().length > 0) {
    adminApp = getApps()[0]!;
    return adminApp;
  }

  const privateKey = process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n');

  adminApp = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID!,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
      privateKey,
    }),
    storageBucket:
      process.env.FIREBASE_STORAGE_BUCKET ||
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });

  return adminApp;
}

export function getAdminDb(): Firestore | null {
  const app = getAdminApp();
  if (!app) return null;
  const databaseId =
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim();
  return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
}

export function isFirestoreNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  const msg = String((err as { message?: unknown }).message ?? '');
  return code === 5 || msg.includes('5 NOT_FOUND');
}

export type UserAuthResult =
  | { ok: true; demo: boolean; uid: string; token?: DecodedIdToken }
  | { ok: false; status: number; error: string };

/**
 * Valida o token Bearer do Firebase Auth para qualquer tripulante autenticado no BordoLive.
 * Em modo demonstração local (sem Firebase Admin configurado), permite testes locais.
 */
export async function verifyUserRequest(
  request: Request
): Promise<UserAuthResult> {
  if (!isFirebaseAdminConfigured()) {
    const demoUid =
      request.headers.get('x-demo-uid')?.trim() || DEMO_UID_PADRAO;
    return { ok: true, demo: true, uid: demoUid };
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Token de autenticação ausente.' };
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return { ok: false, status: 401, error: 'Token inválido.' };
  }

  try {
    const app = getAdminApp()!;
    const decoded = await getAuth(app).verifyIdToken(idToken);
    return { ok: true, demo: false, uid: decoded.uid, token: decoded };
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Sessão expirada ou token inválido. Faça login novamente.',
    };
  }
}

export class SlugIndisponivelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SlugIndisponivelError';
  }
}

function sugerirSlugBase(nomeOuEmail?: string | null, uid?: string): string {
  const origem =
    nomeOuEmail?.trim() ||
    (uid ? `tripulante-${uid.slice(0, 6)}` : 'tripulante');
  const semDominio = origem.includes('@') ? origem.split('@')[0]! : origem;
  const norm = normalizarSlug(semDominio);
  if (norm.length >= 3 && isSlugValido(norm)) return norm;
  const fallback = normalizarSlug(`${norm || 'crew'}-${(uid || 'live').slice(0, 4)}`);
  return fallback.length >= 3 ? fallback : `crew-${Date.now().toString(36).slice(-4)}`;
}

export async function obterPerfilPorUid(
  uid: string
): Promise<PerfilTripulante | null> {
  const db = getAdminDb();
  if (!db) {
    return uid === DEMO_UID_PADRAO ? PERFIL_DEMO_PADRAO : null;
  }

  try {
    const snap = await db.doc(`tripulantes/${uid}`).get();
    if (!snap.exists) return null;
    return {
      ...CONFIG_PADRAO,
      ...(snap.data() as Partial<PerfilTripulante>),
      uid,
    };
  } catch {
    return null;
  }
}

export async function obterPerfilPorSlug(
  slug: string
): Promise<PerfilTripulante | null> {
  const limpo = normalizarSlug(slug);
  if (!limpo) return null;

  // Radar interativo de demonstração do BordoLive sempre disponível em /t/demo
  if (limpo === PERFIL_DEMO_PADRAO.slug) {
    return PERFIL_DEMO_PADRAO;
  }

  const db = getAdminDb();
  if (!db) {
    return null;
  }

  try {
    const slugSnap = await db.doc(`slugs/${limpo}`).get();
    if (!slugSnap.exists) return null;
    const uid = (slugSnap.data() as { uid?: string })?.uid;
    if (!uid) return null;
    return await obterPerfilPorUid(uid);
  } catch {
    return null;
  }
}

/**
 * Obtém o perfil do tripulante ou cria um novo automaticamente no primeiro login,
 * reservando um slug único na coleção `slugs/{slug}`.
 */
export async function obterOuCriarPerfilTripulante(
  uid: string,
  dadosIniciais?: {
    nomeExibicao?: string | null;
    email?: string | null;
    slug?: string;
    baseIata?: string;
    cargo?: string;
    companhia?: string;
    estiloAvatar?: EstiloAvatar;
  }
): Promise<PerfilTripulante> {
  const db = getAdminDb();
  if (!db) {
    return {
      ...PERFIL_DEMO_PADRAO,
      uid,
      ...(dadosIniciais?.nomeExibicao
        ? { nomeExibicao: dadosIniciais.nomeExibicao }
        : {}),
      ...(dadosIniciais?.slug ? { slug: normalizarSlug(dadosIniciais.slug) } : {}),
    };
  }

  const existente = await obterPerfilPorUid(uid);
  if (existente) return existente;

  const nome =
    dadosIniciais?.nomeExibicao?.trim() ||
    dadosIniciais?.email?.split('@')[0]?.trim() ||
    'Tripulante';

  const baseCandidate = dadosIniciais?.slug
    ? normalizarSlug(dadosIniciais.slug)
    : sugerirSlugBase(nome || dadosIniciais?.email, uid);

  const agoraIso = new Date().toISOString();

  // Tenta reservar o slug desejado ou acrescenta sufixo numérico até encontrar livre
  for (let tentativa = 0; tentativa < 15; tentativa++) {
    const candidate =
      tentativa === 0
        ? baseCandidate
        : `${baseCandidate.slice(0, 26)}-${tentativa + 1}`;
    if (!isSlugValido(candidate)) continue;

    try {
      const criado = await db.runTransaction(async (tx) => {
        const userRef = db.doc(`tripulantes/${uid}`);
        const userSnap = await tx.get(userRef);
        if (userSnap.exists) {
          return {
            ...CONFIG_PADRAO,
            ...(userSnap.data() as Partial<PerfilTripulante>),
            uid,
          };
        }

        const slugRef = db.doc(`slugs/${candidate}`);
        const slugSnap = await tx.get(slugRef);
        if (slugSnap.exists) {
          throw new SlugIndisponivelError('slug-ocupado');
        }

        const novoPerfil: PerfilTripulante = {
          ...CONFIG_PADRAO,
          uid,
          slug: candidate,
          nomeExibicao: nome,
          cargo: dadosIniciais?.cargo?.trim() || 'Comissário(a) de Bordo',
          companhia: dadosIniciais?.companhia?.trim() || '',
          baseIata: (dadosIniciais?.baseIata || 'GRU').trim().toUpperCase(),
          estiloAvatar: dadosIniciais?.estiloAvatar || 'comissario',
          mesAtivo: getMesReferencia(),
          criadoEm: agoraIso,
          atualizadoEm: agoraIso,
        };

        tx.set(userRef, novoPerfil);
        tx.set(slugRef, { uid, atualizadoEm: agoraIso });
        return novoPerfil;
      });

      return criado;
    } catch (err) {
      if (err instanceof SlugIndisponivelError) {
        if (dadosIniciais?.slug && tentativa === 0) {
          throw new SlugIndisponivelError(
            `O link "/t/${candidate}" já está em uso por outro tripulante.`
          );
        }
        continue;
      }
      throw err;
    }
  }

  throw new Error('Não foi possível gerar um link único para sua conta.');
}

/**
 * Atualiza o perfil/configurações do tripulante, garantindo unicidade de slug em transação.
 */
export async function atualizarPerfilTripulante(
  uid: string,
  patch: Partial<ConfiguracoesApp>
): Promise<PerfilTripulante> {
  const db = getAdminDb();
  if (!db) {
    return {
      ...PERFIL_DEMO_PADRAO,
      ...patch,
      uid,
      atualizadoEm: new Date().toISOString(),
    };
  }

  // Garante que o perfil exista antes de atualizar
  await obterOuCriarPerfilTripulante(uid);

  const agoraIso = new Date().toISOString();

  return await db.runTransaction(async (tx) => {
    const userRef = db.doc(`tripulantes/${uid}`);
    const userSnap = await tx.get(userRef);
    const atual = {
      ...CONFIG_PADRAO,
      ...(userSnap.data() as Partial<PerfilTripulante>),
      uid,
    };

    let slugFinal = atual.slug;
    if (patch.slug !== undefined) {
      const desejado = normalizarSlug(patch.slug);
      if (!isSlugValido(desejado)) {
        throw new SlugIndisponivelError(
          'Link inválido. Use 3 a 32 caracteres (letras, números e hífen) e evite palavras reservadas.'
        );
      }

      if (desejado !== atual.slug) {
        const novoSlugRef = db.doc(`slugs/${desejado}`);
        const novoSlugSnap = await tx.get(novoSlugRef);
        if (novoSlugSnap.exists && novoSlugSnap.data()?.uid !== uid) {
          throw new SlugIndisponivelError(
            `O link "/t/${desejado}" já está em uso por outro tripulante.`
          );
        }

        if (atual.slug) {
          const antigoSlugRef = db.doc(`slugs/${atual.slug}`);
          const antigoSlugSnap = await tx.get(antigoSlugRef);
          if (antigoSlugSnap.exists && antigoSlugSnap.data()?.uid === uid) {
            tx.delete(antigoSlugRef);
          }
        }

        tx.set(novoSlugRef, { uid, atualizadoEm: agoraIso });
        slugFinal = desejado;
      }
    }

    const limpo = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined)
    );

    const proximo: PerfilTripulante = {
      ...atual,
      ...limpo,
      uid,
      slug: slugFinal,
      atualizadoEm: agoraIso,
    };

    tx.set(userRef, proximo, { merge: true });
    return proximo;
  }).then(async (proximo) => {
    // Se esta conta é a proprietária dos links legados (/?convite=...), mantém o slug sincronizado
    try {
      const cfgLegadaRef = db.doc('configuracoes/app');
      const cfgLegadaSnap = await cfgLegadaRef.get();
      if (
        cfgLegadaSnap.exists &&
        cfgLegadaSnap.data()?.legadoOwnerUid === uid &&
        cfgLegadaSnap.data()?.legadoOwnerSlug !== proximo.slug
      ) {
        await cfgLegadaRef.set(
          { legadoOwnerSlug: proximo.slug },
          { merge: true }
        );
      }
    } catch {
      // Ignora erro se documento legado não existir
    }
    return proximo;
  });
}

export type ResultadoMigracaoLegado = {
  migrado: boolean;
  jaMigrado: boolean;
  convitesCopiados: number;
  mesesCopiados: number;
  eventosCopiados: number;
  importacoesCopiadas: number;
};

/**
 * Copia de forma idempotente e não-destrutiva todos os dados legados da versão single-user
 * (`convites/*`, `escalas/*`, `importacoes/*` e `configuracoes/app`) para `tripulantes/{uid}`.
 * Nunca apaga os documentos originais e preserva exatamente os códigos e IDs de convite.
 */
export async function migrarDadosLegadosParaTripulante(
  uid: string,
  opcoes?: { forcar?: boolean }
): Promise<ResultadoMigracaoLegado> {
  const db = getAdminDb();
  if (!db) {
    return {
      migrado: false,
      jaMigrado: false,
      convitesCopiados: 0,
      mesesCopiados: 0,
      eventosCopiados: 0,
      importacoesCopiadas: 0,
    };
  }

  const userRef = db.doc(`tripulantes/${uid}`);
  const userSnap = await userRef.get();
  const dadosUser = userSnap.exists ? userSnap.data() : null;

  if (!opcoes?.forcar && dadosUser?.legadoMigrado === true) {
    return {
      migrado: false,
      jaMigrado: true,
      convitesCopiados: 0,
      mesesCopiados: 0,
      eventosCopiados: 0,
      importacoesCopiadas: 0,
    };
  }

  let convitesCopiados = 0;
  let mesesCopiados = 0;
  let eventosCopiados = 0;
  let importacoesCopiadas = 0;

  try {
    // 1. Convites legados (/convites/* -> /tripulantes/{uid}/convites/*)
    const convitesLegadosSnap = await db.collection('convites').get();
    if (!convitesLegadosSnap.empty) {
      const destConvites = db.collection(`tripulantes/${uid}/convites`);
      const docs = convitesLegadosSnap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = db.batch();
        for (const d of docs.slice(i, i + 400)) {
          batch.set(destConvites.doc(d.id), d.data(), { merge: true });
          convitesCopiados++;
        }
        await batch.commit();
      }
    }

    // 2. Escalas legadas (/escalas/{mes}/eventos/* -> /tripulantes/{uid}/escalas/{mes}/eventos/*)
    const escalasLegadasRefs = await db.collection('escalas').listDocuments();
    for (const mesRef of escalasLegadasRefs) {
      const mesId = mesRef.id;
      const mesSnap = await mesRef.get();
      const eventosSnap = await mesRef.collection('eventos').get();

      if (!mesSnap.exists && eventosSnap.empty) continue;

      if (mesSnap.exists) {
        await db
          .doc(`tripulantes/${uid}/escalas/${mesId}`)
          .set(mesSnap.data() ?? { mes: mesId }, { merge: true });
      } else {
        await db
          .doc(`tripulantes/${uid}/escalas/${mesId}`)
          .set({ mes: mesId, totalEventos: eventosSnap.size }, { merge: true });
      }
      mesesCopiados++;

      const evDocs = eventosSnap.docs;
      const destEventos = db.collection(
        `tripulantes/${uid}/escalas/${mesId}/eventos`
      );
      for (let i = 0; i < evDocs.length; i += 400) {
        const batch = db.batch();
        for (const d of evDocs.slice(i, i + 400)) {
          batch.set(destEventos.doc(d.id), d.data(), { merge: true });
          eventosCopiados++;
        }
        await batch.commit();
      }
    }

    // 3. Histórico de importações legado (/importacoes/* -> /tripulantes/{uid}/importacoes/*)
    const importacoesLegadasSnap = await db.collection('importacoes').get();
    if (!importacoesLegadasSnap.empty) {
      const destImp = db.collection(`tripulantes/${uid}/importacoes`);
      const impDocs = importacoesLegadasSnap.docs;
      for (let i = 0; i < impDocs.length; i += 400) {
        const batch = db.batch();
        for (const d of impDocs.slice(i, i + 400)) {
          batch.set(destImp.doc(d.id), d.data(), { merge: true });
          importacoesCopiadas++;
        }
        await batch.commit();
      }
    }

    // 4. Configurações legadas (/configuracoes/app)
    const cfgLegadaRef = db.doc('configuracoes/app');
    const cfgLegadaSnap = await cfgLegadaRef.get();
    const cfgLegada = cfgLegadaSnap.exists
      ? (cfgLegadaSnap.data() as Record<string, unknown>)
      : null;

    const patchPerfil: Record<string, unknown> = {
      legadoMigrado: true,
      atualizadoEm: new Date().toISOString(),
    };

    if (cfgLegada) {
      if (typeof cfgLegada.baseIata === 'string' && !dadosUser?.baseIata) {
        patchPerfil.baseIata = cfgLegada.baseIata;
      }
      if (typeof cfgLegada.mesAtivo === 'string') {
        patchPerfil.mesAtivo = cfgLegada.mesAtivo;
      }
      if (typeof cfgLegada.atrasoPrivacidadeMinutos === 'number') {
        patchPerfil.atrasoPrivacidadeMinutos = cfgLegada.atrasoPrivacidadeMinutos;
      }
      if (typeof cfgLegada.exigirConvite === 'boolean') {
        patchPerfil.exigirConvite = cfgLegada.exigirConvite;
      }
      if (typeof cfgLegada.modoPrivacidade === 'boolean') {
        patchPerfil.modoPrivacidade = cfgLegada.modoPrivacidade;
      }
      if (
        typeof cfgLegada.nomePiloto === 'string' &&
        cfgLegada.nomePiloto.trim() &&
        (!dadosUser?.nomeExibicao ||
          dadosUser.nomeExibicao === 'Tripulante' ||
          String(dadosUser.nomeExibicao).includes('.'))
      ) {
        patchPerfil.nomeExibicao = cfgLegada.nomePiloto.trim();
      }
    }

    await userRef.set(patchPerfil, { merge: true });

    const perfilFinal = await obterPerfilPorUid(uid);
    if (
      perfilFinal &&
      (convitesCopiados > 0 || mesesCopiados > 0 || cfgLegadaSnap.exists)
    ) {
      await cfgLegadaRef.set(
        {
          legadoOwnerUid: uid,
          legadoOwnerSlug: perfilFinal.slug,
        },
        { merge: true }
      );
    }

    return {
      migrado: true,
      jaMigrado: false,
      convitesCopiados,
      mesesCopiados,
      eventosCopiados,
      importacoesCopiadas,
    };
  } catch (err) {
    if (isFirestoreNotFoundError(err)) {
      return {
        migrado: false,
        jaMigrado: false,
        convitesCopiados: 0,
        mesesCopiados: 0,
        eventosCopiados: 0,
        importacoesCopiadas: 0,
      };
    }
    throw err;
  }
}

export async function obterOwnerLegadoServer(): Promise<{
  uid: string | null;
  slug: string | null;
}> {
  const db = getAdminDb();
  if (!db) return { uid: null, slug: null };
  try {
    const snap = await db.doc('configuracoes/app').get();
    if (!snap.exists) return { uid: null, slug: null };
    const data = snap.data() as {
      legadoOwnerUid?: string;
      legadoOwnerSlug?: string;
    };
    return {
      uid: data.legadoOwnerUid ?? null,
      slug: data.legadoOwnerSlug ?? null,
    };
  } catch {
    return { uid: null, slug: null };
  }
}

/**
 * Resolve um código de convite globalmente (usado para links antigos `/?convite=CODIGO`
 * já compartilhados no WhatsApp com família e amigos).
 */
export async function resolverConviteGlobal(codigo: string): Promise<{
  valido: boolean;
  expirado?: boolean;
  rotulo: string | null;
  slug: string | null;
  uid: string | null;
}> {
  const code = codigo.trim().toUpperCase();
  if (!code) {
    return { valido: false, rotulo: null, slug: null, uid: null };
  }

  const db = getAdminDb();
  if (!db) {
    return { valido: false, rotulo: null, slug: 'demo', uid: DEMO_UID_PADRAO };
  }

  const validarDoc = (convite: Convite) => {
    if (!convite.ativo) return { ok: false, expirado: false };
    if (convite.expiraEm && new Date(convite.expiraEm).getTime() < Date.now()) {
      return { ok: false, expirado: true };
    }
    return { ok: true, expirado: false };
  };

  try {
    // 1. Verifica primeiro no proprietário legado registrado em configuracoes/app
    const ownerLegado = await obterOwnerLegadoServer();
    if (ownerLegado.uid) {
      const snapOwner = await db
        .collection(`tripulantes/${ownerLegado.uid}/convites`)
        .where('codigo', '==', code)
        .limit(1)
        .get();
      if (!snapOwner.empty) {
        const conv = snapOwner.docs[0]!.data() as Convite;
        const check = validarDoc(conv);
        const perfilOwner = await obterPerfilPorUid(ownerLegado.uid);
        return {
          valido: check.ok,
          expirado: check.expirado,
          rotulo: check.ok ? conv.rotulo : null,
          slug: perfilOwner?.slug ?? ownerLegado.slug,
          uid: ownerLegado.uid,
        };
      }
    }

    // 2. Busca entre os tripulantes cadastrados (sem depender de índice collectionGroup)
    const tripulantesSnap = await db.collection('tripulantes').get();
    for (const tripDoc of tripulantesSnap.docs) {
      if (tripDoc.id === ownerLegado.uid) continue;
      const snapConv = await tripDoc.ref
        .collection('convites')
        .where('codigo', '==', code)
        .limit(1)
        .get();
      if (!snapConv.empty) {
        const conv = snapConv.docs[0]!.data() as Convite;
        const check = validarDoc(conv);
        const perfil = tripDoc.data() as Partial<PerfilTripulante>;
        return {
          valido: check.ok,
          expirado: check.expirado,
          rotulo: check.ok ? conv.rotulo : null,
          slug: perfil.slug ?? null,
          uid: tripDoc.id,
        };
      }
    }

    // 3. Fallback: coleção legada raiz `/convites` (caso ainda não tenha sido migrada)
    const legacySnap = await db
      .collection('convites')
      .where('codigo', '==', code)
      .limit(1)
      .get();
    if (!legacySnap.empty) {
      const conv = legacySnap.docs[0]!.data() as Convite;
      const check = validarDoc(conv);
      return {
        valido: check.ok,
        expirado: check.expirado,
        rotulo: check.ok ? conv.rotulo : null,
        slug: ownerLegado.slug,
        uid: ownerLegado.uid,
      };
    }

    return { valido: false, rotulo: null, slug: null, uid: null };
  } catch {
    return { valido: false, rotulo: null, slug: null, uid: null };
  }
}

export async function getEventoServer(
  uid: string,
  eventoId: string,
  mes?: string | null
): Promise<{ evento: EventoEscala; mes: string } | null> {
  const db = getAdminDb();
  if (!db) return null;

  const perfil = await obterPerfilPorUid(uid);
  const targetMonth = mes || perfil?.mesAtivo || getMesReferencia();
  const direct = await db
    .doc(`tripulantes/${uid}/escalas/${targetMonth}/eventos/${eventoId}`)
    .get();

  if (direct.exists) {
    return {
      evento: { id: direct.id, ...(direct.data() as Omit<EventoEscala, 'id'>) },
      mes: targetMonth,
    };
  }

  // Fallback: busca nos meses disponíveis desse tripulante
  const escalasSnap = await db
    .collection(`tripulantes/${uid}/escalas`)
    .listDocuments();
  for (const escalaDoc of escalasSnap) {
    if (escalaDoc.id === targetMonth) continue;
    const candidate = await escalaDoc.collection('eventos').doc(eventoId).get();
    if (candidate.exists) {
      return {
        evento: {
          id: candidate.id,
          ...(candidate.data() as Omit<EventoEscala, 'id'>),
        },
        mes: escalaDoc.id,
      };
    }
  }

  return null;
}

export async function atualizarIcao24NoFirestore(
  uid: string,
  mes: string,
  eventoId: string,
  icao24: string,
  callsign?: string
): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  await db
    .doc(`tripulantes/${uid}/escalas/${mes}/eventos/${eventoId}`)
    .set(
      {
        icao24: icao24.toLowerCase(),
        ...(callsign ? { callsign } : {}),
      },
      { merge: true }
    );
}

export async function publicarEscalaNoFirestore(params: {
  uid: string;
  mes: string;
  modo: ModoPublicacao;
  ativarMes: boolean;
  eventos: EventoEscala[];
  tripulante?: string | null;
  formato?: string;
  nomeArquivo?: string;
  publicadoPor?: string | null;
}): Promise<{
  demo: boolean;
  totalPublicado: number;
  passadosPreservados: number;
  futurosSubstituidos: number;
  mesAtivado: boolean;
  mesAtivoAtual: string | null;
  importacao: ImportacaoHistorico;
}> {
  const {
    uid,
    mes,
    modo,
    ativarMes,
    eventos,
    tripulante,
    formato = 'crewtopia',
    nomeArquivo = 'Escala manual',
    publicadoPor = null,
  } = params;

  const agora = new Date();
  const mesAtual = getMesReferencia(agora);
  const totalVoos = eventos.filter((e) => e.tipo === 'voo' && !e.cancelado).length;

  if (!isFirebaseAdminConfigured()) {
    const mesAtivadoDemo = ativarMes && mes <= mesAtual;
    const importacao: ImportacaoHistorico = {
      id: `imp-${Date.now()}`,
      criadoEm: agora.toISOString(),
      mes,
      nomeArquivo,
      formato,
      modo,
      tripulante: tripulante ?? null,
      totalEventos: eventos.length,
      totalVoos,
      passadosPreservados: 0,
      futurosSubstituidos: 0,
      publicadoPor,
    };
    return {
      demo: true,
      totalPublicado: eventos.length,
      passadosPreservados: 0,
      futurosSubstituidos: 0,
      mesAtivado: mesAtivadoDemo,
      mesAtivoAtual: mesAtivadoDemo ? mes : mesAtual,
      importacao,
    };
  }

  const db = getAdminDb()!;
  await obterOuCriarPerfilTripulante(uid, { email: publicadoPor });

  const colRef = db.collection(`tripulantes/${uid}/escalas/${mes}/eventos`);

  const existentesSnap = await colRef.get();
  const existentes: EventoEscala[] = existentesSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<EventoEscala, 'id'>),
  }));

  const {
    idsParaRemover,
    eventosParaGravar,
    eventosFinais,
    passadosPreservados,
    futurosSubstituidos,
  } = calcularMudancasImportacao(existentes, eventos, modo, agora);

  const chunkSize = 400;

  for (let i = 0; i < idsParaRemover.length; i += chunkSize) {
    const batch = db.batch();
    for (const id of idsParaRemover.slice(i, i + chunkSize)) {
      batch.delete(colRef.doc(id));
    }
    await batch.commit();
  }

  for (let i = 0; i < eventosParaGravar.length; i += chunkSize) {
    const chunk = eventosParaGravar.slice(i, i + chunkSize);
    const batch = db.batch();
    for (const ev of chunk) {
      const docRef = colRef.doc(ev.id);
      const cleanData = Object.fromEntries(
        Object.entries(ev).filter(([, v]) => v !== undefined)
      );
      batch.set(docRef, cleanData, { merge: modo === 'complementar' });
    }
    await batch.commit();
  }

  await db.doc(`tripulantes/${uid}/escalas/${mes}`).set(
    {
      mes,
      totalEventos: eventosFinais.length,
      ...(tripulante ? { tripulante } : {}),
      ...(formato ? { formato } : {}),
      atualizadoEm: agora.toISOString(),
    },
    { merge: true }
  );

  let mesAtivado = false;
  let mesAtivoAtual: string | null = null;
  if (ativarMes) {
    let deveAtivar = true;
    if (mes > mesAtual) {
      const atualSnap = await db
        .collection(`tripulantes/${uid}/escalas/${mesAtual}/eventos`)
        .limit(1)
        .get();
      if (!atualSnap.empty) {
        deveAtivar = false;
        mesAtivoAtual = mesAtual;
        await db.doc(`tripulantes/${uid}`).set(
          {
            mesAtivo: mesAtual,
            atualizadoEm: agora.toISOString(),
          },
          { merge: true }
        );
      }
    }

    if (deveAtivar) {
      await db.doc(`tripulantes/${uid}`).set(
        {
          mesAtivo: mes,
          atualizadoEm: agora.toISOString(),
        },
        { merge: true }
      );
      mesAtivado = true;
      mesAtivoAtual = mes;
    }
  }

  const registroSemId: Omit<ImportacaoHistorico, 'id'> = {
    criadoEm: agora.toISOString(),
    mes,
    nomeArquivo,
    formato,
    modo,
    tripulante: tripulante ?? null,
    totalEventos: eventosFinais.length,
    totalVoos: eventosFinais.filter((e) => e.tipo === 'voo' && !e.cancelado)
      .length,
    passadosPreservados,
    futurosSubstituidos,
    publicadoPor,
  };

  const impDoc = await db
    .collection(`tripulantes/${uid}/importacoes`)
    .add(registroSemId);

  return {
    demo: false,
    totalPublicado: eventosParaGravar.length,
    passadosPreservados,
    futurosSubstituidos,
    mesAtivado,
    mesAtivoAtual,
    importacao: { id: impDoc.id, ...registroSemId },
  };
}

/**
 * Arquiva o PDF original no Firebase Storage pelo servidor (Admin SDK),
 * isolado por UID do tripulante.
 */
export async function salvarPdfNoStorageServer(params: {
  uid: string;
  mes: string;
  buffer: Buffer;
  nomeOriginal?: string;
}): Promise<{ salvo: boolean; caminho?: string; erro?: string }> {
  const app = getAdminApp();
  const bucketName =
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!app || !bucketName) {
    return { salvo: false, erro: 'Storage bucket não configurado.' };
  }

  try {
    const bucket = getStorage(app).bucket(bucketName);
    const safeName = (params.nomeOriginal || 'escala.pdf').replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    );
    const caminho = `tripulantes/${params.uid}/escalas/${params.mes}/${Date.now()}-${safeName}`;
    const fileRef = bucket.file(caminho);

    await fileRef.save(params.buffer, {
      contentType: 'application/pdf',
      resumable: false,
      metadata: {
        metadata: {
          uid: params.uid,
          mes: params.mes,
          origem: 'bordolive-painel',
        },
      },
    });

    return { salvo: true, caminho };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { salvo: false, erro: msg };
  }
}
