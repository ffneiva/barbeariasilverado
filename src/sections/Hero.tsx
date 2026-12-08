import { useEffect, useRef } from 'react'
import { ArrowDown, MapPin, MessageCircle } from 'lucide-react'
import { Button } from '@/components/Button'
import { Logo } from '@/components/Logo'
import { OpenBadge } from '@/components/OpenBadge'
import { Picture } from '@/components/Picture'
import { BUSINESS, whatsappUrl, WHATSAPP_DEFAULT_MESSAGE } from '@/lib/business'
import { useReducedMotion } from '@/hooks/useMediaQuery'
import { scrollToSection } from '@/hooks/useSmoothScroll'
import { cn } from '@/lib/utils'

/**
 * A primeira tela já apareceu pelo HTML pré-renderizado (ver index.css,
 * `data-pre='home'`), na posição final. Animar a entrada por cima faria o
 * título sumir e voltar: nesse caso o herói monta parado.
 */
const JA_PINTADO =
  typeof document !== 'undefined' && document.getElementById('root')?.getAttribute('data-pre') === 'home'

export function Hero({ ready }: { ready: boolean }) {
  const rootRef = useRef<HTMLElement>(null)
  const parallaxRef = useRef<HTMLDivElement>(null)
  const letreiroRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  // A entrada e o parallax do Hero são CSS (ver index.css). O React só decide
  // QUANDO liberar: `hero-armed` esconde os elementos enquanto o preloader
  // cobre a tela, e `hero-ready` dispara a coreografia quando ele sai.
  //
  // A ordem importa e já custou um bug: se o estado escondido morasse no
  // markup sem depender de `hero-armed`, uma falha em liberar deixaria o <h1>
  // invisível para sempre. Sem a classe, nada é escondido.
  const heroClasses = reduced || JA_PINTADO ? '' : ready ? 'hero-armed hero-ready' : 'hero-armed'

  // Parallax de saída: o conteúdo sobe mais devagar que a página e desvanece,
  // o que faz a próxima seção parecer passar "por trás" do Hero.
  useEffect(() => {
    if (reduced) return
    const el = parallaxRef.current
    const section = rootRef.current
    const letreiro = letreiroRef.current
    if (!el || !section) return

    let agendado = false
    const atualizar = () => {
      agendado = false
      const altura = section.offsetHeight || 1
      const p = Math.min(1, Math.max(0, window.scrollY / altura))
      el.style.transform = `translateY(${(-14 * p).toFixed(2)}%)`
      el.style.opacity = String(1 - p * 0.85)
      if (letreiro) letreiro.style.transform = `translate3d(${(-22 * p).toFixed(2)}%, 0, 0)`
    }
    const onScroll = () => {
      if (agendado) return
      agendado = true
      requestAnimationFrame(atualizar)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    atualizar()
    return () => {
      window.removeEventListener('scroll', onScroll)
      el.style.transform = ''
      el.style.opacity = ''
      if (letreiro) letreiro.style.transform = ''
    }
  }, [reduced])

  return (
    <section
      ref={rootRef}
      id="inicio"
      className={cn(
        'relative flex min-h-[100svh] flex-col justify-between overflow-hidden pt-22 pb-6 sm:pt-28 sm:pb-8',
        heroClasses,
      )}
    >
      {/* Fundo: couro escurecido + vinheta.
          Via <Picture> para sair em AVIF — a versão .jpg crua pesava 268 kB,
          dez vezes mais, para um resultado idêntico a 28% de opacidade. */}
      <div aria-hidden className="absolute inset-0 -z-20">
        {/* O couro é a camada mais funda: anda contra o mouse (data-mx) e por isso sobra 3% de cada lado. */}
        <Picture
          name="leather"
          alt=""
          data-mx="-10"
          className="-top-[3%] -left-[3%] h-[106%] w-[106%] max-w-none opacity-[0.28]"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-linear-to-b from-void via-void/70 to-void" />
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse 70% 55% at 50% 42%, transparent, #030304 78%)' }}
        />
      </div>

      {/* Sem `isolate` de propósito: o fundo (-z-20) fica ABAIXO da navalha 3D
          fixa (-z-10, components/MarcaFixa) e o texto, acima dela. O pouso da
          navalha no desktop é este quadro à direita. */}
      {/* Letreiro vazado gigante, atrás de tudo: desliza com a rolagem. */}
      <div aria-hidden data-mx="-26" className="pointer-events-none absolute -inset-x-8 bottom-[6%] z-[-15] overflow-hidden">
        <div
          ref={letreiroRef}
          className="font-display text-[31vw] leading-[0.8] whitespace-nowrap text-transparent uppercase select-none [-webkit-text-stroke:1px_rgba(178,184,194,0.13)]"
        >
          Silverado
        </div>
      </div>

      <div
        aria-hidden
        data-marca-alvo="inicio"
        className="pointer-events-none absolute top-[17%] right-[4%] hidden aspect-[0.955] h-[60vh] lg:block"
      />

      <div ref={parallaxRef} className="container-x relative flex flex-1 flex-col justify-center">
        <div data-mx="9" className="max-w-4xl">
          {/* Celular: a navalha 3D tem lugar próprio, acima do título. No
              canto, ela ficava pequena e o fogo subia por trás do texto. Sem
              WebGL (ou antes de o 3D chegar), fica a marca em 2D aqui. */}
          <div data-marca-alvo="inicio" className="mx-auto mb-3 aspect-[0.955] h-[23svh] max-h-56 lg:hidden">
            <Logo variant="mark" className="h-full [.marca-3d_&]:invisible" />
          </div>

          <div data-hero-fade className="mb-4 flex flex-wrap items-center gap-4 sm:mb-7">
            <OpenBadge />
          </div>

          {/* Sem transform inline: o título nasce visível e é o GSAP que o
              esconde para animar. Se a animação não rodar, o pior caso é um
              título estático — nunca um título invisível. */}
          <h1 className="text-[clamp(3.2rem,12.5vw,10.5rem)] leading-[0.85]">
            {/* O que a casa é e onde fica, dentro do <h1>: é a frase que as
                pessoas digitam no Google. A linha de cromo sozinha não dizia. */}
            <span data-hero-fade className="label-mono mb-4 block leading-normal sm:mb-7">
              Barbearia no Jardim América,{' '}
              {/* No celular a cidade desce: a linha inteira passava por baixo da navalha. */}
              <span className="block sm:inline">Goiânia</span>
            </span>
            {/* O cromo é texto com background-clip: o fundo acabava antes do
                acento e o "Ê" de "você" sumia. O padding em cima (anulado pela
                margem negativa, sem mexer no layout) estende o fundo até o acento. */}
            {['Do jeito', 'que você pediu'].map((line, i) => (
              <span key={line} data-hero-line className="-mt-[0.32em] block overflow-hidden pt-[0.32em] pb-[0.06em]">
                <span
                  className={cn(
                    '-mt-[0.3em] inline-block pt-[0.3em]',
                    i === 0 ? 'chrome' : 'chrome animate-sheen',
                  )}
                >
                  {line}
                </span>
              </span>
            ))}
          </h1>

          <div data-hero-rule className="hairline mt-9 hidden max-w-lg origin-left sm:block" />

          <p data-hero-fade className="mt-5 max-w-xl text-base leading-relaxed text-steel-400 sm:mt-7 sm:text-lg">
            Corte na tesoura, degradê e barba na navalha, no Jardim América. Você chega com a
            referência na cabeça, ou só com uma ideia, e sai com o corte que pediu.
          </p>

          <div data-hero-fade className="mt-6 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center sm:gap-4">
            {/* Sem efeito magnético: o HTML pré-renderizado (que aparece antes do
                JavaScript) e o do React precisam ser iguais, senão os botões pulam. */}
            <Button size="lg" onClick={() => scrollToSection('agendar')} magnetic={false} external={false}>
              Marcar meu horário
            </Button>
            {/* No celular o WhatsApp já está no botão flutuante: aqui só ocupava a primeira tela. */}
            <Button
              size="lg"
              variant="outline"
              href={whatsappUrl(WHATSAPP_DEFAULT_MESSAGE)}
              magnetic={false}
              className="max-sm:hidden"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.6} />
              Chamar no WhatsApp
            </Button>
          </div>
        </div>
      </div>

      {/* Rodapé do Hero: endereço, logotipo e a seta de rolagem. */}
      <div data-hero-fade className="container-x relative">
        <div className="hairline mb-4 sm:mb-6" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <a
            href={BUSINESS.mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-start gap-2.5 text-sm text-steel-500 transition-colors hover:text-steel-200"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>
              {BUSINESS.address.street}
              <br />
              <span className="text-steel-600 group-hover:text-steel-400">
                {BUSINESS.address.district}, {BUSINESS.address.city}/{BUSINESS.address.state}
              </span>
            </span>
          </a>

          <Logo variant="wordmark" className="hidden w-32 opacity-40 lg:block" />

          <button
            type="button"
            onClick={() => scrollToSection('manifesto')}
            className="hidden items-center gap-3 self-start font-mono text-[0.65rem] tracking-[0.28em] text-steel-600 uppercase transition-colors hover:text-steel-200 sm:flex sm:self-auto"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-steel-800">
              <ArrowDown className="h-3.5 w-3.5 animate-bounce" strokeWidth={1.5} />
            </span>
            Role
          </button>
        </div>
      </div>
    </section>
  )
}
