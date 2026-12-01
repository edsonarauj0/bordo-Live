'use client';

import React, { useId } from 'react';
import type { EstadoStatus, EstiloAvatar, FontePosicao } from '@/lib/types';

interface CaricaturaProps {
  estado: EstadoStatus;
  nome?: string;
  rumo?: number;
  fonte?: FontePosicao;
  numeroVoo?: string;
  subtitulo?: string;
  estiloAvatar?: EstiloAvatar;
  compacto?: boolean;
}

const LABELS: Record<EstadoStatus, string> = {
  voo: 'Em voo',
  pernoite: 'Pernoite',
  'em-solo': 'Em solo',
  deslocamento: 'A caminho',
  folga: 'De folga',
  sobreaviso: 'Sobreaviso',
  treinamento: 'Treinamento',
  'sem-escala': 'Sem escala',
};

function obterIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'BL';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ''}${partes[partes.length - 1]![0] ?? ''}`.toUpperCase();
}

/**
 * Avatar ilustrado configurável do tripulante no BordoLive
 * com estilos (comissario, comissaria, barba, aviao) e poses dinâmicas
 * para voo, pernoite, em solo, folga, sobreaviso e treinamento.
 */
export function Caricatura({
  estado,
  nome = 'Tripulante',
  rumo = 45,
  fonte = 'estimada',
  numeroVoo,
  subtitulo,
  estiloAvatar = 'comissario',
  compacto = false,
}: CaricaturaProps) {
  const uid = useId().replace(/:/g, '');
  const isLive = estado === 'voo' && fonte === 'ao-vivo';
  const isVoo = estado === 'voo';
  const flipPlane = isVoo && rumo > 180 && rumo < 360;
  const iniciais = obterIniciais(nome);

  const strokeColor = isLive
    ? '#10B981'
    : estado === 'voo'
      ? '#1E3A8A'
      : estado === 'deslocamento'
        ? '#0891B2'
        : estado === 'pernoite'
          ? '#4F46E5'
          : estado === 'em-solo'
            ? '#0284C7'
            : estado === 'folga'
              ? '#10B981'
              : estado === 'sobreaviso'
                ? '#F59E0B'
                : '#64748B';

  const clipId = `badgeClip-${uid}`;
  const fadeLeftId = `crewFadeLeft-${uid}`;
  const fadeRightId = `crewFadeRight-${uid}`;
  const emblemGradId = `crewEmblem-${uid}`;

  return (
    <div className="relative flex flex-col items-center select-none group">
      {isVoo && !compacto && (
        <span
          className={`absolute top-2 w-16 h-16 rounded-full animate-ping opacity-25 pointer-events-none ${
            isLive ? 'bg-emerald-400' : 'bg-sky-400'
          }`}
        />
      )}

      <div
        className={`relative transition-transform duration-300 ${
          compacto
            ? ''
            : 'group-hover:scale-105 scale-90 sm:scale-100 drop-shadow-[0_6px_12px_rgba(15,23,42,0.35)]'
        }`}
      >
        <svg
          viewBox="0 0 180 150"
          className={
            compacto
              ? 'w-16 h-14 overflow-visible'
              : isVoo
                ? 'w-26 h-22 sm:w-28 sm:h-24 overflow-visible'
                : 'w-18 h-18 sm:w-20 sm:h-20 overflow-visible'
          }
          aria-label={`Avatar de ${nome}`}
        >
          <defs>
            <linearGradient id={fadeLeftId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2D1B13" />
              <stop offset="62%" stopColor="#7E5E4B" />
              <stop offset="100%" stopColor="#F5CBB0" />
            </linearGradient>
            <linearGradient id={fadeRightId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2D1B13" />
              <stop offset="62%" stopColor="#7E5E4B" />
              <stop offset="100%" stopColor="#F5CBB0" />
            </linearGradient>
            <linearGradient id={emblemGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
            <clipPath id={clipId}>
              <circle cx="90" cy="68" r="56" />
            </clipPath>
          </defs>

          <circle
            cx="90"
            cy="68"
            r="56"
            fill={estiloAvatar === 'aviao' ? `url(#${emblemGradId})` : '#FFFFFF'}
            stroke={strokeColor}
            strokeWidth="4"
          />

          <g clipPath={`url(#${clipId})`}>
            {estiloAvatar === 'aviao' ? (
              <g>
                <circle
                  cx="90"
                  cy="68"
                  r="42"
                  fill="none"
                  stroke="#BAE6FD"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  opacity="0.55"
                />
                <text
                  x="90"
                  y="78"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="34"
                  fontWeight="800"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  letterSpacing="1"
                >
                  {iniciais}
                </text>
              </g>
            ) : (
              <>
                {/* Tronco / Roupa conforme o estado e estilo */}
                {estado === 'folga' ? (
                  <g>
                    <path
                      d="M44 128 C46 98, 66 90, 90 90 C114 90, 134 98, 136 128 Z"
                      fill="#059669"
                      stroke="#064E3B"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M76 90 Q90 104 104 90"
                      fill="none"
                      stroke="#A7F3D0"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </g>
                ) : estado === 'pernoite' ? (
                  <g>
                    <path
                      d="M44 128 C46 98, 66 90, 90 90 C114 90, 134 98, 136 128 Z"
                      fill="#4338CA"
                      stroke="#1E1B4B"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M77 90 Q90 102 103 90"
                      fill="none"
                      stroke="#C7D2FE"
                      strokeWidth="2.5"
                    />
                  </g>
                ) : (
                  <g>
                    {/* Uniforme azul-marinho de cabine */}
                    <path
                      d="M42 128 C45 99, 64 90, 90 90 C116 90, 135 99, 138 128 Z"
                      fill="#2E4387"
                      stroke="#172554"
                      strokeWidth="2.6"
                    />
                    <polygon points="75,88 105,88 90,124" fill="#FFFFFF" />
                    <path
                      d="M74 90 L67 104 L76 106 L86 126"
                      fill="none"
                      stroke="#172554"
                      strokeWidth="2.3"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M106 90 L113 104 L104 106 L94 126"
                      fill="none"
                      stroke="#172554"
                      strokeWidth="2.3"
                      strokeLinejoin="round"
                    />
                    {estiloAvatar === 'comissaria' ? (
                      <>
                        {/* Lenço de comissária */}
                        <path
                          d="M74 90 Q90 106 106 90 Q98 99 90 100 Q82 99 74 90 Z"
                          fill="#0EA5E9"
                          stroke="#0369A1"
                          strokeWidth="1.2"
                        />
                        <path
                          d="M95 96 L108 112 L98 116 L89 99 Z"
                          fill="#38BDF8"
                          stroke="#0369A1"
                          strokeWidth="1.1"
                          strokeLinejoin="round"
                        />
                      </>
                    ) : (
                      <>
                        <polygon
                          points="76,88 89,98 81,103"
                          fill="#FFFFFF"
                          stroke="#CBD5E1"
                          strokeWidth="1"
                        />
                        <polygon
                          points="104,88 91,98 99,103"
                          fill="#FFFFFF"
                          stroke="#CBD5E1"
                          strokeWidth="1"
                        />
                        <polygon points="84,99 96,99 93,107 87,107" fill="#4F95D9" />
                        <polygon points="87,107 93,107 96,128 84,128" fill="#4F95D9" />
                      </>
                    )}
                  </g>
                )}

                {/* Coque atrás da cabeça para estilo comissaria */}
                {estiloAvatar === 'comissaria' && (
                  <g>
                    <circle cx="90" cy="21" r="14" fill="#3B2314" />
                    <path
                      d="M78 26 Q90 31 102 26"
                      fill="none"
                      stroke="#0EA5E9"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {/* Pescoço */}
                <rect x="80" y="78" width="20" height="15" rx="4" fill="#E8BA9C" />
                <path
                  d="M80 82 Q90 91 100 82 L100 87 Q90 94 80 87 Z"
                  fill="#D4A181"
                  opacity="0.55"
                />

                {/* Orelhas */}
                <path
                  d="M61 52 C56 52, 55 62, 60 66 C62 67, 63 65, 63 63 Z"
                  fill="#F2C6AA"
                  stroke="#DCA788"
                  strokeWidth="1.2"
                />
                <path
                  d="M119 52 C124 52, 125 62, 120 66 C118 67, 117 65, 117 63 Z"
                  fill="#F2C6AA"
                  stroke="#DCA788"
                  strokeWidth="1.2"
                />

                {/* Cabelo */}
                {estiloAvatar === 'comissaria' ? (
                  <path
                    d="M60 54 C58 34, 68 20, 90 20 C112 20, 122 34, 120 54 L117 66 L63 66 Z"
                    fill="#3B2314"
                  />
                ) : estiloAvatar === 'comissario' ? (
                  <path
                    d="M62 47 C60 31, 70 19, 90 19 C110 19, 120 31, 118 47 L115 53 L65 53 Z"
                    fill="#2D1E17"
                  />
                ) : (
                  <>
                    <path
                      d="M62 46
                         C59 38, 61 30, 66 25
                         C68 20, 74 17, 79 16
                         C83 13, 97 13, 101 16
                         C106 17, 112 20, 114 25
                         C119 30, 121 38, 118 46
                         L115 53 L65 53 Z"
                      fill="#2B1A12"
                    />
                    <circle cx="71" cy="22" r="4" fill="#2B1A12" />
                    <circle cx="79" cy="18" r="4.5" fill="#2B1A12" />
                    <circle cx="90" cy="16.5" r="5" fill="#2B1A12" />
                    <circle cx="101" cy="18" r="4.5" fill="#2B1A12" />
                    <circle cx="109" cy="22" r="4" fill="#2B1A12" />
                  </>
                )}

                {/* Rosto */}
                <path
                  d="M63 45
                     C63 32, 72 26, 90 26
                     C108 26, 117 32, 117 45
                     C117 67, 109 85, 90 87
                     C71 85, 63 67, 63 45 Z"
                  fill="#F5CBB0"
                />

                {/* Franja / hairline */}
                {estiloAvatar === 'comissaria' ? (
                  <path
                    d="M63 46 C64 30, 76 24, 90 25 C106 25, 116 32, 117 46 C111 35, 101 32, 84 34 C72 36, 66 40, 63 46 Z"
                    fill="#3B2314"
                  />
                ) : (
                  <path
                    d="M65 44 C66 31, 74 26, 90 26 C106 26, 114 31, 115 44 C113 33, 105 29, 90 29 C75 29, 67 33, 65 44 Z"
                    fill="#2B1A12"
                  />
                )}

                {/* Fade lateral e barba apenas no estilo 'barba' */}
                {estiloAvatar === 'barba' && (
                  <>
                    <path
                      d="M62 39 L67 40 L66 53 L62 52 Z"
                      fill={`url(#${fadeLeftId})`}
                    />
                    <path
                      d="M118 39 L113 40 L114 53 L118 52 Z"
                      fill={`url(#${fadeRightId})`}
                    />
                    <path
                      d="M63 54
                         C63 72, 73 88, 90 88
                         C107 88, 117 72, 117 54
                         C115 62, 111 71, 104 75
                         C100 77, 95 79, 90 79
                         C85 79, 80 77, 76 75
                         C69 71, 65 62, 63 54 Z"
                      fill="#2B1A12"
                    />
                    <path
                      d="M76 74 C76 67, 83 65, 89 66.5 L89 69 C83 68, 79 70, 78 75 Z"
                      fill="#2B1A12"
                    />
                    <path
                      d="M104 74 C104 67, 97 65, 91 66.5 L91 69 C97 68, 101 70, 102 75 Z"
                      fill="#2B1A12"
                    />
                    <path
                      d="M86 76 Q90 79.5 94 76 L92.5 79.5 Q90 81 87.5 79.5 Z"
                      fill="#2B1A12"
                    />
                  </>
                )}

                {/* Sobrancelhas */}
                <path
                  d="M70 46 Q77 42.5 84 45.5"
                  fill="none"
                  stroke="#2B1A12"
                  strokeWidth={estiloAvatar === 'comissaria' ? '2.4' : '3.1'}
                  strokeLinecap="round"
                />
                <path
                  d="M96 45.5 Q103 42.5 110 46"
                  fill="none"
                  stroke="#2B1A12"
                  strokeWidth={estiloAvatar === 'comissaria' ? '2.4' : '3.1'}
                  strokeLinecap="round"
                />

                {/* Nariz */}
                <path
                  d="M93 50 C92 54, 92 57, 94 59"
                  fill="none"
                  stroke="#D69D7C"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d="M84 60 Q90 63.5 96 60"
                  fill="none"
                  stroke="#D69D7C"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />

                {/* Olhos */}
                {estado === 'pernoite' ? (
                  <g>
                    <path
                      d="M72 52 Q77 56 83 52"
                      fill="none"
                      stroke="#1C100B"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M97 52 Q103 56 108 52"
                      fill="none"
                      stroke="#1C100B"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                  </g>
                ) : (
                  <g>
                    <path d="M71 52 Q77 48 84 52 Q77 55 71 52 Z" fill="#FFFFFF" />
                    <circle cx="77.5" cy="52" r="3" fill="#140C08" />
                    <circle cx="78.8" cy="50.8" r="1" fill="#FFFFFF" />
                    <path
                      d="M71 52 Q77 47.8 84 52"
                      fill="none"
                      stroke="#140C08"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path d="M96 52 Q103 48 109 52 Q103 55 96 52 Z" fill="#FFFFFF" />
                    <circle cx="102.5" cy="52" r="3" fill="#140C08" />
                    <circle cx="103.8" cy="50.8" r="1" fill="#FFFFFF" />
                    <path
                      d="M96 52 Q103 47.8 109 52"
                      fill="none"
                      stroke="#140C08"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {/* Sorriso */}
                {estado === 'folga' ? (
                  <path
                    d="M82 71 Q90 76.5 98 71"
                    fill="#FFFFFF"
                    stroke={estiloAvatar === 'comissaria' ? '#BE123C' : '#7C3F23'}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                ) : (
                  <>
                    <path
                      d="M82 71.5 Q90 75 98 71.5"
                      fill="none"
                      stroke={estiloAvatar === 'comissaria' ? '#BE123C' : '#7C3F23'}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                    <path
                      d="M84 72 Q90 75.5 96 72"
                      fill={estiloAvatar === 'comissaria' ? '#FB7185' : '#C97F5A'}
                      opacity="0.45"
                    />
                  </>
                )}
              </>
            )}
          </g>

          {/* Avião branco e azul quando EM VOO */}
          {isVoo && (
            <g
              transform={
                flipPlane ? 'translate(180, 0) scale(-1, 1)' : undefined
              }
            >
              <path
                d="M24 114 L12 91 L31 91 L43 114 Z"
                fill="#2E4387"
                stroke="#172554"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M24 110
                   L144 110
                   C159 110, 170 116, 173 123
                   C170 128, 158 131, 140 131
                   L26 131
                   C15 131, 10 126, 11 120
                   C12 114, 17 110, 24 110 Z"
                fill="#FFFFFF"
                stroke="#172554"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M13 123 L171 123 C169 125.5, 162 127, 150 127 L16 127 C14 126, 13 124.5, 13 123 Z"
                fill="#2E4387"
              />
              <path
                d="M148 114 L161 114 C165 115, 167 117.5, 168 120 L148 120 Z"
                fill="#7CB4EB"
                stroke="#172554"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {[42, 54, 66, 78, 90, 102, 114, 126].map((cx) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy="118"
                  r="3.2"
                  fill="#7CB4EB"
                  stroke="#172554"
                  strokeWidth="1.6"
                />
              ))}
              <ellipse
                cx="95"
                cy="138"
                rx="11"
                ry="6.5"
                fill="#DCE6F5"
                stroke="#172554"
                strokeWidth="2.5"
              />
              <ellipse
                cx="102.5"
                cy="138"
                rx="3.2"
                ry="5"
                fill="#94A3B8"
                stroke="#172554"
                strokeWidth="1.8"
              />
              <path
                d="M78 126 L108 126 L66 141 L48 141 Z"
                fill="#DCE6F5"
                stroke="#172554"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
            </g>
          )}

          {estado === 'pernoite' && (
            <g transform="translate(124, 16)">
              <circle
                cx="14"
                cy="14"
                r="14"
                fill="#4F46E5"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <path
                d="M17 7 A7.5 7.5 0 1 0 21 19.5 A6 6 0 1 1 17 7 Z"
                fill="#FDE68A"
              />
            </g>
          )}

          {estado === 'em-solo' && (
            <g transform="translate(124, 16)">
              <circle
                cx="14"
                cy="14"
                r="14"
                fill="#0284C7"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <path
                d="M8 16 L20 11 L15 19 L14 15.5 Z"
                fill="#FFFFFF"
                stroke="#FFFFFF"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </g>
          )}

          {estado === 'folga' && (
            <g transform="translate(124, 16)">
              <circle
                cx="14"
                cy="14"
                r="14"
                fill="#10B981"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <circle cx="14" cy="14" r="5" fill="#FEF08A" />
            </g>
          )}

          {estado === 'deslocamento' && (
            <g transform="translate(124, 16)">
              <circle
                cx="14"
                cy="14"
                r="14"
                fill="#0891B2"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <path
                d="M7 16 L9 11 L19 11 L21 16 Z"
                fill="#FFFFFF"
              />
              <rect x="6" y="15" width="16" height="4" rx="1.5" fill="#FFFFFF" />
              <circle cx="9.5" cy="19.5" r="1.6" fill="#0F172A" />
              <circle cx="18.5" cy="19.5" r="1.6" fill="#0F172A" />
            </g>
          )}

          {estado === 'sobreaviso' && (
            <g transform="translate(124, 16)">
              <circle
                cx="14"
                cy="14"
                r="14"
                fill="#F59E0B"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <circle cx="14" cy="14" r="3" fill="#FFFFFF" />
              <path
                d="M9 10 Q7 14 9 18 M19 10 Q21 14 19 18"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          )}

          {isVoo && (
            <circle
              cx="134"
              cy="28"
              r="7.5"
              fill={isLive ? '#10B981' : '#F59E0B'}
              stroke="#FFFFFF"
              strokeWidth="2.8"
            />
          )}
        </svg>
      </div>

      {!compacto && (
        <div className="-mt-1 px-2.5 py-0.5 rounded-full bg-slate-900/92 dark:bg-white/95 text-white dark:text-slate-950 text-[11px] font-semibold shadow-md whitespace-nowrap flex items-center gap-1.5">
          <span>{nome}</span>
          <span className="opacity-50">·</span>
          <span>
            {subtitulo || (numeroVoo && isVoo ? numeroVoo : LABELS[estado])}
          </span>
        </div>
      )}
    </div>
  );
}
