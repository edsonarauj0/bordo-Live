type CidadeCoord = {
  cidade: string;
  estado?: string;
  lat: number;
  lng: number;
};

/**
 * Principais cidades de residência de tripulantes no Brasil (centro urbano, não aeroporto),
 * usadas para posicionar "Em casa" (Folga e HSB) com privacidade e precisão instantânea.
 */
const CIDADES_CONHECIDAS: CidadeCoord[] = [
  // Baixada Santista & Litoral SP
  { cidade: 'sao vicente', estado: 'SP', lat: -23.961, lng: -46.3946 },
  { cidade: 'santos', estado: 'SP', lat: -23.9608, lng: -46.3336 },
  { cidade: 'praia grande', estado: 'SP', lat: -24.0058, lng: -46.4028 },
  { cidade: 'guaruja', estado: 'SP', lat: -23.9931, lng: -46.2564 },
  { cidade: 'cubatao', estado: 'SP', lat: -23.8953, lng: -46.4253 },
  { cidade: 'bertioga', estado: 'SP', lat: -23.8543, lng: -46.1387 },
  { cidade: 'mongagua', estado: 'SP', lat: -24.0931, lng: -46.6208 },
  { cidade: 'itanhaem', estado: 'SP', lat: -24.1831, lng: -46.7889 },

  // Grande São Paulo & Interior SP
  { cidade: 'sao paulo', estado: 'SP', lat: -23.5505, lng: -46.6333 },
  { cidade: 'guarulhos', estado: 'SP', lat: -23.4538, lng: -46.5333 },
  { cidade: 'santo andre', estado: 'SP', lat: -23.6639, lng: -46.5383 },
  { cidade: 'sao bernardo do campo', estado: 'SP', lat: -23.6914, lng: -46.5646 },
  { cidade: 'sao caetano do sul', estado: 'SP', lat: -23.6229, lng: -46.5548 },
  { cidade: 'diadema', estado: 'SP', lat: -23.6861, lng: -46.6228 },
  { cidade: 'osasco', estado: 'SP', lat: -23.5325, lng: -46.7917 },
  { cidade: 'barueri', estado: 'SP', lat: -23.5112, lng: -46.8761 },
  { cidade: 'alphaville', estado: 'SP', lat: -23.497, lng: -46.849 },
  { cidade: 'cotia', estado: 'SP', lat: -23.6039, lng: -46.9189 },
  { cidade: 'taboao da serra', estado: 'SP', lat: -23.6094, lng: -46.7583 },
  { cidade: 'mogi das cruzes', estado: 'SP', lat: -23.5228, lng: -46.1883 },
  { cidade: 'suzano', estado: 'SP', lat: -23.5425, lng: -46.3108 },
  { cidade: 'atibaia', estado: 'SP', lat: -23.1171, lng: -46.5563 },
  { cidade: 'jundiai', estado: 'SP', lat: -23.1857, lng: -46.8978 },
  { cidade: 'campinas', estado: 'SP', lat: -22.9056, lng: -47.0608 },
  { cidade: 'indaiatuba', estado: 'SP', lat: -23.0903, lng: -47.2181 },
  { cidade: 'valinhos', estado: 'SP', lat: -22.9706, lng: -46.9958 },
  { cidade: 'vinhedo', estado: 'SP', lat: -23.0297, lng: -46.9753 },
  { cidade: 'sorocaba', estado: 'SP', lat: -23.5015, lng: -47.4526 },
  { cidade: 'sao jose dos campos', estado: 'SP', lat: -23.2237, lng: -45.9009 },
  { cidade: 'taubate', estado: 'SP', lat: -23.0205, lng: -45.5563 },
  { cidade: 'ribeirao preto', estado: 'SP', lat: -21.1775, lng: -47.8103 },
  { cidade: 'sao jose do rio preto', estado: 'SP', lat: -20.8197, lng: -49.3794 },
  { cidade: 'bauru', estado: 'SP', lat: -22.3145, lng: -49.0587 },
  { cidade: 'piracicaba', estado: 'SP', lat: -22.7253, lng: -47.6492 },

  // Rio de Janeiro
  { cidade: 'rio de janeiro', estado: 'RJ', lat: -22.9068, lng: -43.1729 },
  { cidade: 'niteroi', estado: 'RJ', lat: -22.8833, lng: -43.1036 },
  { cidade: 'sao goncalo', estado: 'RJ', lat: -22.8268, lng: -43.0539 },
  { cidade: 'duque de caxias', estado: 'RJ', lat: -22.7858, lng: -43.3117 },
  { cidade: 'nova iguacu', estado: 'RJ', lat: -22.7556, lng: -43.4603 },
  { cidade: 'petropolis', estado: 'RJ', lat: -22.505, lng: -43.1786 },

  // Minas Gerais
  { cidade: 'belo horizonte', estado: 'MG', lat: -19.9167, lng: -43.9345 },
  { cidade: 'contagem', estado: 'MG', lat: -19.9317, lng: -44.0536 },
  { cidade: 'betim', estado: 'MG', lat: -19.9678, lng: -44.1983 },
  { cidade: 'lagoa santa', estado: 'MG', lat: -19.6272, lng: -43.8897 },
  { cidade: 'nova lima', estado: 'MG', lat: -19.9858, lng: -43.8469 },
  { cidade: 'uberlandia', estado: 'MG', lat: -18.9186, lng: -48.2772 },
  { cidade: 'juiz de fora', estado: 'MG', lat: -21.7642, lng: -43.3503 },

  // Demais Capitais e Polos
  { cidade: 'brasilia', estado: 'DF', lat: -15.7939, lng: -47.8828 },
  { cidade: 'curitiba', estado: 'PR', lat: -25.4284, lng: -49.2733 },
  { cidade: 'sao jose dos pinhais', estado: 'PR', lat: -25.5347, lng: -49.2064 },
  { cidade: 'londrina', estado: 'PR', lat: -23.3045, lng: -51.1696 },
  { cidade: 'maringa', estado: 'PR', lat: -23.4205, lng: -51.9333 },
  { cidade: 'porto alegre', estado: 'RS', lat: -30.0346, lng: -51.2177 },
  { cidade: 'canoas', estado: 'RS', lat: -29.9178, lng: -51.1836 },
  { cidade: 'florianopolis', estado: 'SC', lat: -27.5954, lng: -48.548 },
  { cidade: 'sao jose', estado: 'SC', lat: -27.6136, lng: -48.6366 },
  { cidade: 'joinville', estado: 'SC', lat: -26.3045, lng: -48.8487 },
  { cidade: 'blumenau', estado: 'SC', lat: -26.9194, lng: -49.0661 },
  { cidade: 'navegantes', estado: 'SC', lat: -26.8986, lng: -48.6542 },
  { cidade: 'balneario camboriu', estado: 'SC', lat: -26.9906, lng: -48.6348 },
  { cidade: 'vitoria', estado: 'ES', lat: -20.3155, lng: -40.3128 },
  { cidade: 'vila velha', estado: 'ES', lat: -20.3297, lng: -40.2925 },
  { cidade: 'serra', estado: 'ES', lat: -20.1286, lng: -40.3078 },
  { cidade: 'salvador', estado: 'BA', lat: -12.9714, lng: -38.5014 },
  { cidade: 'lauro de freitas', estado: 'BA', lat: -12.8944, lng: -38.3272 },
  { cidade: 'recife', estado: 'PE', lat: -8.0476, lng: -34.877 },
  { cidade: 'olinda', estado: 'PE', lat: -8.0089, lng: -34.8553 },
  { cidade: 'jaboatao dos guararapes', estado: 'PE', lat: -8.1128, lng: -35.0147 },
  { cidade: 'fortaleza', estado: 'CE', lat: -3.7319, lng: -38.5267 },
  { cidade: 'natal', estado: 'RN', lat: -5.7945, lng: -35.211 },
  { cidade: 'maceio', estado: 'AL', lat: -9.6658, lng: -35.7353 },
  { cidade: 'joao pessoa', estado: 'PB', lat: -7.1195, lng: -34.845 },
  { cidade: 'aracaju', estado: 'SE', lat: -10.9472, lng: -37.0731 },
  { cidade: 'goiania', estado: 'GO', lat: -16.6869, lng: -49.2648 },
  { cidade: 'cuiaba', estado: 'MT', lat: -15.601, lng: -56.0974 },
  { cidade: 'campo grande', estado: 'MS', lat: -20.4697, lng: -54.6201 },
  { cidade: 'belem', estado: 'PA', lat: -1.4558, lng: -48.4902 },
  { cidade: 'manaus', estado: 'AM', lat: -3.119, lng: -60.0217 },
  { cidade: 'sao luis', estado: 'MA', lat: -2.5307, lng: -44.3068 },
  { cidade: 'teresina', estado: 'PI', lat: -5.0892, lng: -42.8016 },
  { cidade: 'palmas', estado: 'TO', lat: -10.2491, lng: -48.3243 },
];

function normalizarTextoCidade(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Busca instantânea local (sem rede) das coordenadas do centro de uma cidade conhecida.
 */
export function resolverCoordenadaCidadeLocal(
  cidade?: string | null,
  estado?: string | null
): { lat: number; lng: number } | null {
  if (!cidade?.trim()) return null;
  const alvoCidade = normalizarTextoCidade(cidade);
  const alvoEstado = estado?.trim().toUpperCase() || '';

  if (alvoEstado) {
    const exata = CIDADES_CONHECIDAS.find(
      (c) => c.cidade === alvoCidade && c.estado === alvoEstado
    );
    if (exata) return { lat: exata.lat, lng: exata.lng };
  }

  const porCidade = CIDADES_CONHECIDAS.find((c) => c.cidade === alvoCidade);
  if (porCidade) return { lat: porCidade.lat, lng: porCidade.lng };

  return null;
}

/**
 * Resolve coordenadas da cidade no servidor: usa primeiro o dicionário instantâneo local
 * e faz fallback gratuito via OpenStreetMap Nominatim para qualquer outra cidade.
 */
export async function geocodificarCidadeServer(
  cidade: string,
  estado?: string | null
): Promise<{ lat: number; lng: number } | null> {
  const local = resolverCoordenadaCidadeLocal(cidade, estado);
  if (local) return local;

  const query = [cidade.trim(), estado?.trim(), 'Brasil']
    .filter(Boolean)
    .join(', ');

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'bordolive/1.0 (https://bordolive.app)',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    const first = data[0];
    if (!first?.lat || !first?.lon) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}
