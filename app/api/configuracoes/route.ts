import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  atualizarPerfilTripulante,
  isFirebaseAdminConfigured,
  obterOuCriarPerfilTripulante,
  obterPerfilPorSlug,
  SlugIndisponivelError,
  verifyUserRequest,
} from '@/lib/firebase-admin';
import { PERFIL_DEMO_PADRAO } from '@/lib/demo-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ConfigSchema = z.object({
  nomeExibicao: z.string().trim().min(2).max(60).optional(),
  slug: z.string().trim().min(3).max(32).optional(),
  cargo: z.string().trim().max(60).optional(),
  companhia: z.string().trim().max(40).optional(),
  baseIata: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  cidadeCasa: z.string().trim().max(60).optional(),
  estadoCasa: z.string().trim().max(12).optional(),
  latCasa: z.number().min(-90).max(90).nullable().optional(),
  lngCasa: z.number().min(-180).max(180).nullable().optional(),
  estiloAvatar: z.enum(['comissario', 'comissaria', 'barba', 'aviao']).optional(),
  mesAtivo: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  modoPrivacidade: z.boolean().optional(),
  atrasoPrivacidadeMinutos: z.number().int().min(0).max(240).optional(),
  tempoDeslocamentoMinutos: z.number().int().min(0).max(480).optional(),
  exigirConvite: z.boolean().optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug')?.trim();

  if (slug) {
    const perfil = await obterPerfilPorSlug(slug);
    if (!perfil) {
      return NextResponse.json(
        { error: 'Tripulante não encontrado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      {
        config: perfil,
        firebaseConfigurado: isFirebaseAdminConfigured(),
        claudeConfigurado: Boolean(process.env.ANTHROPIC_API_KEY),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const auth = await verifyUserRequest(request);
  const config = auth.ok
    ? await obterOuCriarPerfilTripulante(auth.uid, {
        nomeExibicao: auth.token?.name ?? null,
        email: auth.token?.email ?? null,
      })
    : PERFIL_DEMO_PADRAO;

  return NextResponse.json(
    {
      config,
      firebaseConfigurado: isFirebaseAdminConfigured(),
      claudeConfigurado: Boolean(process.env.ANTHROPIC_API_KEY),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PUT(request: Request) {
  const auth = await verifyUserRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const parsed = ConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Configurações inválidas.', detalhes: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const perfil = await atualizarPerfilTripulante(auth.uid, parsed.data);
    return NextResponse.json({ ok: true, demo: auth.demo, config: perfil });
  } catch (err) {
    if (err instanceof SlugIndisponivelError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    const message =
      err instanceof Error ? err.message : 'Erro ao salvar configurações.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
