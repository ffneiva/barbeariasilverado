import { useState, type ReactNode } from 'react'
import { Reveal, SplitHeading } from './Reveal'
import { SemEntrada } from './semEntrada'
import { OpenBadge } from './OpenBadge'
import { Picture } from './Picture'

/**
 * Cabeçalho das páginas dedicadas (/agendar e /loja).
 *
 * Deliberadamente mais curto que o Hero da home: estas páginas são destino de
 * anúncio pago, e quem clica num anúncio de "agendar" quer ver o agendamento —
 * não uma navalha girando por dois segundos. Sem preloader, sem WebGL, sem
 * altura de tela cheia. A primeira coisa útil aparece acima da dobra.
 */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  showStatus = true,
  compacto = false,
}: {
  eyebrow: string
  title: string
  lead: ReactNode
  children?: ReactNode
  showStatus?: boolean
  /** Logo abaixo de uma trilha de navegação: menos espaço em cima. */
  compacto?: boolean
}) {
  // Nas páginas de conteúdo o cabeçalho já aparece pelo HTML pré-renderizado,
  // antes do JavaScript (`data-pre='pagina'`, ver index.css e
  // scripts/prerender.mjs). Na primeira montagem ele fica parado, igual ao
  // HTML: sem entrada e sem o fade da textura. Lido uma vez, na montagem: o
  // Montado tira o atributo logo depois, e numa navegação interna a entrada
  // volta a acontecer (rodada 8 de SEO, 01/01/2027).
  const [parado] = useState(
    () => typeof document !== 'undefined' && (document.getElementById('root')?.getAttribute('data-pre') ?? '').startsWith('pagina'),
  )

  return (
    <SemEntrada.Provider value={parado}>
    <header className={`relative overflow-hidden pb-10 sm:pb-14 ${compacto ? 'pt-6 sm:pt-8' : 'pt-32 sm:pt-40'}`}>
      {/* Mesma textura do Hero, bem mais discreta: identidade sem competir
          com o conteúdo que vem logo abaixo. `priority`: é o maior elemento
          da primeira tela (o LCP) em todas as internas, e com lazy ele só
          começava a baixar depois do layout (rodada 8 de SEO). */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <Picture name="leather" alt="" className="h-full w-full opacity-[0.18]" sizes="100vw" priority semFade={parado} />
        <div className="absolute inset-0 bg-linear-to-b from-void/70 via-void/85 to-void" />
      </div>

      <div className="container-x">
        <Reveal>
          <span className="label-mono flex items-center gap-3">
            <span aria-hidden className="h-px w-8 bg-steel-700" />
            {eyebrow}
          </span>
        </Reveal>

        <h1 className="mt-5 max-w-4xl text-[clamp(2.5rem,7.5vw,5.25rem)] text-steel-100">
          <SplitHeading text={title} />
        </h1>

        <Reveal delay={0.12}>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-steel-400 sm:text-lg">{lead}</p>
        </Reveal>

        {showStatus && (
          <Reveal delay={0.18}>
            <div className="mt-7">
              <OpenBadge />
            </div>
          </Reveal>
        )}

        {children && (
          <Reveal delay={0.22}>
            <div className="mt-8">{children}</div>
          </Reveal>
        )}
      </div>
    </header>
    </SemEntrada.Provider>
  )
}
