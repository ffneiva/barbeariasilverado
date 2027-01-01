import { useEffect, useState } from 'react'
import { SCHEDULE_SUMMARY } from '@/lib/business'
import { getOpenState } from '@/lib/hours'
import { emPreRender } from '@/lib/prerender'
import { cn } from '@/lib/utils'

/**
 * Selo "aberto agora".
 *
 * O estado é recalculado a cada minuto porque a página costuma ficar aberta em
 * segundo plano — sem isso, alguém que abriu o site às 11h58 continuaria vendo
 * "aberto" depois que a barbearia parou para o almoço.
 *
 * O cálculo roda no fuso de Goiânia (ver lib/hours), não no do visitante.
 *
 * No pré-render o selo sai com o horário fixo ("Seg a sáb · 9h às 19h"), e não
 * com o estado da hora do build: um robô de IA leria "Fechado · Abre amanhã"
 * congelado em todas as páginas (ver lib/prerender).
 */
export function OpenBadge({ className }: { className?: string }) {
  const [state, setState] = useState(() => (emPreRender() ? null : getOpenState()))

  useEffect(() => {
    if (emPreRender()) return
    const id = window.setInterval(() => setState(getOpenState()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  if (!state) {
    return (
      <span
        data-badge
        className={cn(
          'inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5',
          'font-mono text-[0.65rem] tracking-[0.16em] uppercase',
          'border-steel-800 bg-white/[0.02] text-steel-500',
          className,
        )}
      >
        <span className="relative flex h-1.5 w-1.5">
          <span className="relative h-1.5 w-1.5 rounded-full bg-steel-600" />
        </span>
        Seg a sáb
        <span className="text-steel-600">·</span>
        <span className="text-steel-600">{SCHEDULE_SUMMARY[0].hours}</span>
      </span>
    )
  }

  return (
    <span
      data-badge
      className={cn(
        'inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5',
        'font-mono text-[0.65rem] tracking-[0.16em] uppercase',
        state.open
          ? 'border-steel-500/40 bg-steel-100/[0.06] text-steel-100'
          : 'border-steel-800 bg-white/[0.02] text-steel-500',
        className,
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {state.open && (
          <span
            aria-hidden
            className="absolute inset-0 rounded-full bg-steel-100"
            style={{ animation: 'pulse-ring 2.4s var(--ease-blade) infinite' }}
          />
        )}
        <span className={cn('relative h-1.5 w-1.5 rounded-full', state.open ? 'bg-steel-100' : 'bg-steel-600')} />
      </span>
      {state.open ? 'Aberto agora' : 'Fechado'}
      <span className="text-steel-600">·</span>
      <span className={state.open ? 'text-steel-400' : 'text-steel-600'}>{state.detail}</span>
    </span>
  )
}
