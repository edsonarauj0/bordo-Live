'use client';

import React, { useId, useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  formatarCidadeEstado,
  getAeroporto,
  listarAeroportos,
} from '@/lib/airports';
import { cn } from '@/lib/utils';

const BASES_DESTAQUE = [
  'GRU',
  'CGH',
  'VCP',
  'GIG',
  'SDU',
  'BSB',
  'CNF',
  'POA',
  'SSA',
  'REC',
  'FOR',
  'CWB',
  'FLN',
  'VIX',
  'BEL',
  'MAO',
];

function normalizarBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface AeroportoComboboxProps {
  value: string;
  onValueChange: (iata: string) => void;
  placeholder?: string;
  className?: string;
}

export function AeroportoCombobox({
  value,
  onValueChange,
  placeholder = 'Selecione o aeroporto',
  className,
}: AeroportoComboboxProps) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState('');
  const listboxId = useId();

  const todosAeroportos = useMemo(() => {
    const lista = listarAeroportos();
    const prioridade = new Map(BASES_DESTAQUE.map((iata, idx) => [iata, idx]));
    return [...lista].sort((a, b) => {
      const pa = prioridade.get(a.iata) ?? 999;
      const pb = prioridade.get(b.iata) ?? 999;
      if (pa !== pb) return pa - pb;
      return a.iata.localeCompare(b.iata);
    });
  }, []);

  const resultados = useMemo(() => {
    const q = normalizarBusca(busca);
    if (!q) return todosAeroportos.slice(0, 30);
    return todosAeroportos
      .filter((ap) => {
        const alvo = normalizarBusca(
          `${ap.iata} ${ap.icao} ${ap.cidade} ${ap.estado ?? ''} ${ap.nome} ${ap.pais}`
        );
        return alvo.includes(q);
      })
      .slice(0, 40);
  }, [busca, todosAeroportos]);

  const selecionado = useMemo(() => getAeroporto(value), [value]);
  const codigoCustom = busca.trim().toUpperCase();
  const podeUsarCustom =
    /^[A-Z]{3}$/.test(codigoCustom) &&
    !resultados.some((ap) => ap.iata === codigoCustom);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setBusca('');
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1 text-sm text-slate-900 dark:text-slate-100 shadow-2xs transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50',
            className
          )}
        >
          <span className="truncate text-left">
            {value ? (
              <>
                <span className="font-mono font-semibold uppercase">
                  {value}
                </span>
                {selecionado && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                    {selecionado.cidade}
                  </span>
                )}
              </>
            ) : (
              <span className="text-slate-400">{placeholder}</span>
            )}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        side="bottom"
        align="start"
        className="w-[290px] p-0 overflow-hidden"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 px-3 py-2">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar IATA ou cidade (ex.: GRU, Rio)..."
            autoFocus
            className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div id={listboxId} role="listbox" className="max-h-60 overflow-y-auto p-1">
          {resultados.map((ap) => {
            const ativo = value.toUpperCase() === ap.iata;
            return (
              <button
                key={ap.iata}
                type="button"
                onClick={() => {
                  onValueChange(ap.iata);
                  setOpen(false);
                }}
                className={cn(
                  'relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-sky-50 dark:hover:bg-sky-950/60',
                  ativo &&
                    'bg-sky-50/80 dark:bg-sky-950/50 text-sky-900 dark:text-sky-100'
                )}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 w-9 shrink-0">
                    {ap.iata}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {formatarCidadeEstado(ap)}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {ap.nome}
                    </div>
                  </div>
                </div>
                {ativo && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                )}
              </button>
            );
          })}

          {podeUsarCustom && (
            <button
              type="button"
              onClick={() => {
                onValueChange(codigoCustom);
                setOpen(false);
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/60"
            >
              Usar código IATA{' '}
              <span className="font-mono font-bold">{codigoCustom}</span>
            </button>
          )}

          {resultados.length === 0 && !podeUsarCustom && (
            <div className="px-3 py-6 text-center text-xs text-slate-500">
              Nenhum aeroporto encontrado. Digite um código IATA de 3 letras.
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
