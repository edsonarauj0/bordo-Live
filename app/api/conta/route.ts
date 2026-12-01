import { NextResponse } from 'next/server';
import { z } from 'zod';
import { geocodificarCidadeServer } from '@/lib/cidades';
import {
  atualizarPerfilTripulante,
  isFirebaseAdminConfigured,
  migrarDadosLegadosParaTripulante,
  obterOuCriarPerfilTripulante,
  obterPerfilPorUid,
  SlugIndisponivelError,
  verifyUserRequest,
} from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EstiloAvatarSchema = z.enum([
  'comissario',
  'comissaria',
  'barba',
  'aviao',
]);

const PerfilUpdateSchema = z.object({
  nomeExibicao: z.string().trim().min(2).max(60).optional(),
  slug: z.string().trim().min(3).max(32).optional(),
  cargo: z.string().trim().max(60).optional(),
  companhia: z.string().trim().max(40).optional(),
  baseIata: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Informe um código IATA de 3 letras (ex.: GRU)')
    .optional(),
  cidadeCasa: z.string().trim().max(60).optional(),
  estadoCasa: z.string().trim().max(12).optional(),
  latCasa: z.number().min(-90).max(90).nullable().optional(),
  lngCasa: z.number().min(-180).max(180).nullable().optional(),
  estiloAvatar: EstiloAvatarSchema.optional(),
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
  const auth = await verifyUserRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    let perfil = await obterOuCriarPerfilTripulante(auth.uid, {
      nomeExibicao: auth.token?.name ?? null,
      email: auth.token?.email ?? null,
    });

    // Conta administradora original: migra automaticamente convites, escalas e histórico legados
    let migracao = null;
    if (!auth.demo && auth.token?.admin === true) {
      migracao = await migrarDadosLegadosParaTripulante(auth.uid);
      if (migracao.migrado) {
        perfil = (await obterPerfilPorUid(auth.uid)) ?? perfil;
      }
    }

    return NextResponse.json(
      {
        perfil,
        migracao,
        demo: auth.demo,
        firebaseConfigurado: isFirebaseAdminConfigured(),
        claudeConfigurado: Boolean(process.env.ANTHROPIC_API_KEY),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao carregar conta.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await verifyUserRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = PerfilUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Dados do perfil inválidos.', detalhes: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const perfil = await obterOuCriarPerfilTripulante(auth.uid, {
      nomeExibicao: parsed.data.nomeExibicao ?? auth.token?.name ?? null,
      email: auth.token?.email ?? null,
      slug: parsed.data.slug,
      baseIata: parsed.data.baseIata,
      cargo: parsed.data.cargo,
      companhia: parsed.data.companhia,
      estiloAvatar: parsed.data.estiloAvatar,
    });

    // Se já existia e o usuário enviou ajustes no cadastro, aplica atualização
    const atualizado =
      Object.keys(parsed.data).length > 0 && !auth.demo
        ? await atualizarPerfilTripulante(auth.uid, parsed.data)
        : perfil;

    return NextResponse.json(
      { ok: true, demo: auth.demo, perfil: atualizado },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SlugIndisponivelError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    const message =
      err instanceof Error ? err.message : 'Erro ao configurar perfil.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const auth = await verifyUserRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = PerfilUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Configurações inválidas.', detalhes: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const dados = { ...parsed.data };

    // Sempre que o tripulante informar/alterar a cidade de casa sem coordenadas explícitas,
    // resolve automaticamente as coordenadas do centro da cidade (evitando cair no aeroporto base).
    if (dados.cidadeCasa !== undefined && dados.latCasa === undefined && dados.lngCasa === undefined) {
      if (dados.cidadeCasa.trim()) {
        const coords = await geocodificarCidadeServer(
          dados.cidadeCasa,
          dados.estadoCasa
        );
        if (coords) {
          dados.latCasa = coords.lat;
          dados.lngCasa = coords.lng;
        } else {
          dados.latCasa = null;
          dados.lngCasa = null;
        }
      } else {
        dados.latCasa = null;
        dados.lngCasa = null;
      }
    }

    const perfil = await atualizarPerfilTripulante(auth.uid, dados);
    return NextResponse.json({ ok: true, demo: auth.demo, perfil });
  } catch (err) {
    if (err instanceof SlugIndisponivelError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    const message =
      err instanceof Error ? err.message : 'Erro ao atualizar perfil.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
