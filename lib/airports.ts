import airportsData from '@/data/airports.json';
import { resolverCoordenadaCidadeLocal } from './cidades';
import type { Aeroporto, ConfiguracoesApp } from './types';

const airportsList = airportsData as Aeroporto[];

const byIata = new Map<string, Aeroporto>();
const byIcao = new Map<string, Aeroporto>();

for (const airport of airportsList) {
  byIata.set(airport.iata.toUpperCase(), airport);
  byIcao.set(airport.icao.toUpperCase(), airport);
}

export const AEROPORTO_PADRAO: Aeroporto = byIata.get('GRU')!;

const GRUPOS_BASE_METRO: string[][] = [
  ['GRU', 'CGH', 'VCP'], // Grande São Paulo / Campinas
  ['GIG', 'SDU'],        // Rio de Janeiro
  ['CNF', 'PLU'],        // Belo Horizonte
];

/**
 * Retorna todos os aeroportos considerados "base" para o tripulante
 * (inclui aeroportos da mesma região metropolitana, como GRU/CGH/VCP em SP ou GIG/SDU no RJ).
 */
export function getAeroportosDaBase(baseIata?: string | null): string[] {
  const baseUpper = (baseIata || 'GRU').trim().toUpperCase();
  const grupo = GRUPOS_BASE_METRO.find((g) => g.includes(baseUpper));
  return grupo ? [...grupo] : [baseUpper];
}

/**
 * Constrói o local "Em casa" personalizado de cada tripulante.
 * Quando o tripulante configura cidade/coordenadas de residência, usa esses dados;
 * caso contrário, utiliza a cidade do aeroporto base cadastrado.
 */
export function criarLocalCasa(
  config: Partial<ConfiguracoesApp> | undefined,
  base: Aeroporto = AEROPORTO_PADRAO
): Aeroporto {
  const cidadeInformada = config?.cidadeCasa?.trim() || '';
  const cidade = cidadeInformada || base.cidade;
  const estado = cidadeInformada
    ? config?.estadoCasa?.trim() || undefined
    : base.estado;

  const coordInformada =
    typeof config?.latCasa === 'number' &&
    Number.isFinite(config.latCasa) &&
    typeof config?.lngCasa === 'number' &&
    Number.isFinite(config.lngCasa)
      ? { lat: config.latCasa, lng: config.lngCasa }
      : null;

  // Se lat/lng não foram salvos explicitamente, resolve pela cidade configurada
  // (para nunca cair sobre a pista do aeroporto base!)
  const coordResolvida =
    coordInformada ??
    resolverCoordenadaCidadeLocal(cidade, estado) ?? {
      lat: base.lat,
      lng: base.lng,
    };

  return {
    iata: 'CASA',
    icao: 'CASA',
    nome: `Em casa · ${cidade}`,
    cidade,
    estado,
    pais: base.pais,
    lat: coordResolvida.lat,
    lng: coordResolvida.lng,
    tz: base.tz,
  };
}

/**
 * Formata "Cidade/UF" (ex.: "Vitória/ES", "Guarulhos/SP", "Lisboa/PT").
 */
export function formatarCidadeEstado(aeroporto?: Aeroporto | null): string {
  if (!aeroporto) return '';
  return aeroporto.estado
    ? `${aeroporto.cidade}/${aeroporto.estado}`
    : aeroporto.cidade;
}

/**
 * Formata sigla + cidade/estado (ex.: "VIX · Vitória/ES").
 */
export function formatarSiglaLocal(codigo?: string | null): string {
  if (!codigo) return '---';
  const ap = getAeroporto(codigo);
  if (!ap) return codigo.toUpperCase();
  return `${ap.iata} (${formatarCidadeEstado(ap)})`;
}

export function getAeroporto(codigo?: string | null): Aeroporto | null {
  if (!codigo) return null;
  const clean = codigo.trim().toUpperCase();
  return byIata.get(clean) ?? byIcao.get(clean) ?? null;
}

export function listarAeroportos(): Aeroporto[] {
  return airportsList;
}

export function buscarAeroportos(termo: string, limite = 10): Aeroporto[] {
  const q = termo.trim().toLowerCase();
  if (!q) return airportsList.slice(0, limite);
  return airportsList
    .filter(
      (a) =>
        a.iata.toLowerCase().includes(q) ||
        a.icao.toLowerCase().includes(q) ||
        a.cidade.toLowerCase().includes(q) ||
        a.nome.toLowerCase().includes(q) ||
        a.pais.toLowerCase().includes(q)
    )
    .slice(0, limite);
}
