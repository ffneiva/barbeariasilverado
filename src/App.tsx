import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Nav } from '@/components/Nav'
import { Footer } from '@/components/Footer'
import { Cursor } from '@/components/Cursor'
import { Grain, ScrollProgress } from '@/components/Atmosphere'
import { WhatsAppFab } from '@/components/WhatsAppFab'
import { Hero } from '@/sections/Hero'
import { Manifesto } from '@/sections/Manifesto'
import { Portal } from '@/sections/Portal'
import { Services } from '@/sections/Services'
import { Cuts } from '@/sections/Cuts'
import { Booking } from '@/sections/Booking'
import { Testimonials } from '@/sections/Testimonials'
import { Products } from '@/sections/Products'
import { Location } from '@/sections/Location'
import { Faq } from '@/sections/Faq'
import { FinalCta } from '@/sections/FinalCta'
import { NaoEncontrada } from '@/pages/NaoEncontrada'
import { Agendar } from '@/pages/Agendar'
import { routeFor } from '@/lib/rotas-app'
import { sem } from '@/lib/utils'
import { iniciarProfundidade } from '@/lib/profundidade'
import { pagina } from '@/pages/carregar'

// three.js só chega depois da abertura, quando a thread fica livre: o texto do
// herói pinta antes. Fora da home não é baixado.
const MarcaFixa = lazy(() => import('@/components/MarcaFixa'))
const FogoFixo = lazy(() => import('@/components/FogoFixo'))

// Páginas internas em arquivo próprio: o texto delas (guias, cortes, serviços)
// pesava no bundle que a home precisa rodar antes de aparecer (06/12/2026).
// O arquivo da página de entrada chega antes da primeira montagem (ver
// pages/carregar.ts e iniciar.tsx).
const Privacy = pagina<{ onBack: () => void }>('privacidade', 'Privacy')
const Loja = pagina<{ onNavigate: (path: string) => void }>('loja', 'Loja')
const Servicos = pagina('conteudo', 'Servicos')
const Servico = pagina<{ path: string }>('conteudo', 'Servico')
const Cortes = pagina('conteudo', 'Cortes')
const Corte = pagina<{ path: string }>('conteudo', 'Corte')
const Guias = pagina('conteudo', 'Guias')
const Guia = pagina<{ path: string }>('conteudo', 'Guia')
const Perguntas = pagina('conteudo', 'Perguntas')
const ComoChegar = pagina('conteudo', 'ComoChegar')
const EmGoiania = pagina('conteudo', 'EmGoiania')
const Sobre = pagina('conteudo', 'Sobre')

function useOcioso(liberado: boolean) {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    if (!liberado) return
    const ir = () => setOk(true)
    if (typeof window.requestIdleCallback === 'function') {
      const h = window.requestIdleCallback(ir, { timeout: 1200 })
      return () => window.cancelIdleCallback(h)
    }
    const h = window.setTimeout(ir, 400)
    return () => window.clearTimeout(h)
  }, [liberado])
  return ok
}
import { useRouteMeta } from '@/hooks/useRouteMeta'
import { useRouteAnnounce } from '@/hooks/useRouteAnnounce'
import { scrollToSection, useSmoothScroll } from '@/hooks/useSmoothScroll'

/**
 * Roteador de ~30 linhas.
 *
 * São quatro telas (a landing, /agendar, /produtos e a política de privacidade),
 * o que ainda não justifica os ~15 kB do react-router. A History API resolve.
 *
 * As rotas e seus metadados vivem em lib/routes.ts, que é lido pelo build
 * (o app recebe a mesma lista, sem o texto dos guias, por lib/rotas-app.ts)
 * para gerar um HTML estático por rota: assim /agendar e /produtos chegam ao
 * robô do Google Ads e ao leitor de link do WhatsApp já com título e descrição
 * próprios, sem depender de a aplicação rodar.
 */
function usePath() {
  const [path, setPath] = useState(() => window.location.pathname)

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((next: string) => {
    if (next === window.location.pathname) return
    window.history.pushState({}, '', next)
    setPath(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  // Links internos são <a href> de verdade (robôs seguem); aqui o clique vira
  // navegação sem recarregar. Âncoras, nova aba e teclas modificadoras passam.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target || a.hasAttribute('download')) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || url.hash || url.pathname.startsWith('/painel')) return
      e.preventDefault()
      navigate(url.pathname)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [navigate])

  return { path, navigate }
}

export default function App() {
  const { path, navigate } = usePath()
  const route = routeFor(path)
  const isHome = route.path === '/'

  useRouteMeta(route)
  useSmoothScroll()
  const { alvoRef, aviso } = useRouteAnnounce(route)

  // Sem cortina de abertura (06/12/2026, "tá meio lento"): eram 2,4 s de espera
  // antes do conteúdo. A entrada do herói começa na hora; a montagem da
  // navalha 3D (as lâminas se fechando) já faz o papel de abertura.
  const ready = true

  // A home monta em duas etapas: herói, portal e "a casa" na hora; o resto
  // numa brecha ociosa logo depois. No celular a primeira montagem da página
  // inteira era uma tarefa de ~0,5 s só de layout. Quem chega com #âncora ou
  // clica num link da navegação recebe tudo na hora.
  const [tudoPedido, setTudoPedido] = useState(() => Boolean(window.location.hash))
  const tudoOcioso = useOcioso(isHome)
  const tudo = tudoPedido || tudoOcioso
  // A navalha precisa das âncoras do fecho: só monta depois da segunda etapa.
  const montarMarca = useOcioso(ready && isHome && tudo && !sem('marca'))
  // Parallax de rolagem e de mouse da home (lib/profundidade). `?sem=px` desliga.
  useEffect(() => {
    if (!ready || !isHome || sem('px')) return
    return iniciarProfundidade()
  }, [ready, isHome])

  const montarFogo = useOcioso(ready && isHome && tudo && !sem('fogo') && !sem('marca'))

  /**
   * Leva a uma seção da home a partir de qualquer rota.
   *
   * Fora da home as seções não estão montadas, então rolar até elas é
   * impossível: primeiro volta-se para "/" e só depois — com o React já tendo
   * pintado a home — é que a rolagem acontece. Os dois `requestAnimationFrame`
   * aninhados garantem esse "depois" sem `setTimeout` chutado.
   */
  const goToSection = useCallback(
    (id: string) => {
      if (document.getElementById(id)) {
        scrollToSection(id)
        return
      }
      setTudoPedido(true)
      navigate('/')
      requestAnimationFrame(() => requestAnimationFrame(() => scrollToSection(id)))
    },
    [navigate],
  )

  return (
    <>
      <Cursor />
      <Grain />
      <ScrollProgress />

      <a
        href="#conteudo"
        className="sr-only rounded-full bg-steel-100 px-5 py-2 font-mono text-xs text-void focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[300]"
      >
        Pular para o conteúdo
      </a>

      {/* Região viva: só existe para o leitor de tela saber que a rota mudou. */}
      <p aria-live="polite" role="status" className="sr-only">
        {aviso}
      </p>

      <Nav onSection={goToSection} path={path} />

      {/* Recebe o foco a cada troca de rota (ver useRouteAnnounce), para a
          navegação por teclado recomeçar do início do conteúdo novo. */}
      <div ref={alvoRef} tabIndex={-1} className="outline-none">
      {route.path === '/agendar' && <Agendar onNavigate={navigate} />}
      {/* Numa navegação interna para página ainda não baixada: segura a altura
          da tela, para o rodapé não subir e depois saltar (rodada 8 de SEO). */}
      <Suspense fallback={<div className="min-h-[100svh]" aria-hidden />}>
      {(route.path === '/produtos' || route.path === '/loja') && <Loja onNavigate={navigate} />}
      {route.path === '/politica-de-privacidade' && <Privacy onBack={() => navigate('/')} />}
      {route.path === '/servicos' && <Servicos />}
      {route.path.startsWith('/servicos/') && <Servico path={route.path} />}
      {route.path === '/cortes' && <Cortes />}
      {route.path.startsWith('/cortes/') && <Corte path={route.path} />}
      {route.path === '/guias' && <Guias />}
      {route.path.startsWith('/guias/') && <Guia path={route.path} />}
      {route.path === '/perguntas-frequentes' && <Perguntas />}
      {route.path === '/como-chegar' && <ComoChegar />}
      {route.path === '/barbearia-em-goiania' && <EmGoiania />}
      {route.path === '/sobre-a-barbearia' && <Sobre />}
      </Suspense>
      {route.path === '/404' && <NaoEncontrada onNavigate={navigate} />}

      {isHome && montarMarca && (
        <Suspense fallback={null}>
          <MarcaFixa />
        </Suspense>
      )}

      {isHome && montarFogo && (
        <Suspense fallback={null}>
          <FogoFixo />
        </Suspense>
      )}

      {isHome && (
        <main id="conteudo">
          <Hero ready={ready} />
          <Portal />
          <Manifesto />
          {tudo && (
            <>
              {/* Agendamento antes dos serviços (pedido de 06/12/2026). */}
              <Booking />
              <Services />
              <Cuts />
              <Testimonials />
              <Products />
              <Faq />
              <Location />
              <FinalCta />
            </>
          )}
        </main>
      )}
      </div>

      <Footer onNavigate={navigate} onSection={goToSection} />
      <WhatsAppFab />
    </>
  )
}
