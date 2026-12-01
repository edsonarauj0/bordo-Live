import { NextResponse } from 'next/server';
import {
  isFirebaseAdminConfigured,
  obterPerfilPorSlug,
} from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const perfil = await obterPerfilPorSlug(slug);

  if (!perfil) {
    return NextResponse.json(
      {
        error: 'Tripulante não encontrado.',
        firebaseConfigurado: isFirebaseAdminConfigured(),
      },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      perfil,
      firebaseConfigurado: isFirebaseAdminConfigured(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
