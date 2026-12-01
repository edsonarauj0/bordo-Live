import { NextResponse } from 'next/server';
import {
  getAdminDb,
  isFirebaseAdminConfigured,
  obterOwnerLegadoServer,
  obterPerfilPorSlug,
  verifyUserRequest,
} from '@/lib/firebase-admin';
import type { Convite, EventoEscala } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function validarConviteParaUid(
  uid: string,
  codigo: string
): Promise<boolean> {
  const db = getAdminDb();
  if (!db) return false;
  const code = codigo.trim().toUpperCase();
  if (!code) return false;

  const snap = await db
    .collection(`tripulantes/${uid}/convites`)
    .where('codigo', '==', code)
    .where('ativo', '==', true)
    .limit(1)
    .get();

  let docSnap = snap.empty ? null : snap.docs[0]!;

  if (!docSnap) {
    const ownerLegado = await obterOwnerLegadoServer();
    if (!ownerLegado.uid || ownerLegado.uid === uid) {
      const legacySnap = await db
        .collection('convites')
        .where('codigo', '==', code)
        .where('ativo', '==', true)
        .limit(1)
        .get();
      if (!legacySnap.empty) docSnap = legacySnap.docs[0]!;
    }
  }

  if (!docSnap) return false;
  const convite = docSnap.data() as Convite;
  if (convite.expiraEm && new Date(convite.expiraEm).getTime() < Date.now()) {
    return false;
  }
  return true;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const mesesParam = searchParams.get('meses') ?? '';
  const conviteParam = searchParams.get('convite')?.trim().toUpperCase() ?? '';

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { eventosPorMes: {}, demo: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const perfil = await obterPerfilPorSlug(slug);
  if (!perfil) {
    return NextResponse.json(
      { error: 'Tripulante não encontrado.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Se o radar exige convite, verifica se é o próprio dono autenticado ou se o convite é válido
  if (perfil.exigirConvite) {
    let autorizado = false;
    const authHeader = request.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const auth = await verifyUserRequest(request);
      if (auth.ok && auth.uid === perfil.uid) {
        autorizado = true;
      }
    }

    if (!autorizado && conviteParam) {
      autorizado = await validarConviteParaUid(perfil.uid, conviteParam);
    }

    if (!autorizado) {
      return NextResponse.json(
        { error: 'Convite válido necessário para acessar esta escala.' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  const meses = mesesParam
    .split(',')
    .map((m) => m.trim())
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .slice(0, 6);

  if (meses.length === 0) {
    return NextResponse.json(
      { eventosPorMes: {} },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const db = getAdminDb()!;
  const ownerLegado = await obterOwnerLegadoServer();
  const ehOwnerLegado = ownerLegado.uid === perfil.uid;

  const eventosPorMes: Record<string, EventoEscala[]> = {};

  await Promise.all(
    meses.map(async (mes) => {
      try {
        const snap = await db
          .collection(`tripulantes/${perfil.uid}/escalas/${mes}/eventos`)
          .orderBy('inicioUtc', 'asc')
          .get();

        if (!snap.empty) {
          eventosPorMes[mes] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<EventoEscala, 'id'>),
          }));
          return;
        }

        // Fallback seguro para coleção legada raiz se o dono ainda tiver dados lá
        if (ehOwnerLegado) {
          const legacySnap = await db
            .collection(`escalas/${mes}/eventos`)
            .orderBy('inicioUtc', 'asc')
            .get();
          eventosPorMes[mes] = legacySnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<EventoEscala, 'id'>),
          }));
          return;
        }

        eventosPorMes[mes] = [];
      } catch {
        eventosPorMes[mes] = [];
      }
    })
  );

  return NextResponse.json(
    { eventosPorMes },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
