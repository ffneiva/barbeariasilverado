/**
 * Profundidade: parallax de rolagem e de mouse para a home inteira, num motor só.
 *
 *   data-px="0.08"   desloca na vertical conforme a distância do elemento ao
 *                    centro da tela. Positivo atrasa (parece mais longe);
 *                    negativo adianta (parece mais perto).
 *   data-px-min="768" só vale a partir dessa largura de tela.
 *   data-mx="14"     acompanha o mouse, em px no máximo. Negativo vai contra
 *                    o mouse (camada de fundo).
 *
 * Regras que mantêm isso leve (ver a medição do redesign de 27/10):
 *  - nenhuma leitura de layout por rolagem: a posição de cada elemento é
 *    medida uma vez e refeita só quando a página muda de tamanho;
 *  - só mexe no que está na tela (IntersectionObserver);
 *  - escreve na propriedade `translate`, que soma com o `transform` das
 *    animações de entrada em vez de brigar com elas;
 *  - o laço para quando nada mais se move.
 *
 * Com "reduzir movimento" ligado, nada disso roda: o texto fica onde está.
 */

type Item = {
  el: HTMLElement
  f: number
  mx: number
  min: number
  top: number
  h: number
  vis: boolean
  y: number
}

export function iniciarProfundidade(): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  // No celular, não: o dedo já é o movimento, e cada escrita por rolagem
  // disputava quadro com o 3D (pedido de 06/12/2026: site mais rápido, foco no celular).
  if (!matchMedia('(min-width: 768px)').matches) return () => {}

  const itens = new Map<HTMLElement, Item>()
  const temMouse = matchMedia('(hover: hover) and (pointer: fine)').matches
  let vh = innerHeight
  let vw = innerWidth
  let alvoX = 0
  let alvoY = 0
  let mX = 0
  let mY = 0
  let quadro = 0
  let medir = 0

  const io = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        const it = itens.get(e.target as HTMLElement)
        if (it) it.vis = e.isIntersecting
      }
      pedir()
    },
    { rootMargin: '25% 0px' },
  )

  function coletar(): boolean {
    let mudou = false
    for (const el of document.querySelectorAll<HTMLElement>('[data-px], [data-mx]')) {
      if (itens.has(el)) continue
      itens.set(el, {
        el,
        f: Number(el.dataset.px ?? 0),
        mx: Number(el.dataset.mx ?? 0),
        min: Number(el.dataset.pxMin ?? 0),
        top: 0,
        h: 0,
        vis: false,
        y: 0,
      })
      io.observe(el)
      mudou = true
    }
    for (const el of itens.keys()) {
      if (el.isConnected) continue
      io.unobserve(el)
      itens.delete(el)
    }
    return mudou
  }

  function medirTudo() {
    medir = 0
    vh = innerHeight
    vw = innerWidth
    const sy = scrollY
    for (const it of itens.values()) {
      const r = it.el.getBoundingClientRect()
      it.top = r.top + sy - it.y
      it.h = r.height
    }
    pedir()
  }
  const pedirMedida = () => {
    if (!medir) medir = requestAnimationFrame(medirTudo)
  }

  function desenhar() {
    quadro = 0
    const sy = scrollY
    // No celular o gesto é o dedo: metade do deslocamento já dá a profundidade.
    const k = vw < 768 ? 0.5 : 1
    mX += (alvoX - mX) * 0.08
    mY += (alvoY - mY) * 0.08
    for (const it of itens.values()) {
      if (!it.vis) continue
      let y = 0
      if (it.f && vw >= it.min) {
        const centro = it.top + it.h / 2 - sy - vh / 2
        y = Math.max(-140, Math.min(140, centro * it.f * k))
      }
      it.y = y
      const x = it.mx * mX
      it.el.style.translate = `${x.toFixed(1)}px ${(y + it.mx * mY).toFixed(1)}px`
    }
    if (Math.abs(alvoX - mX) > 0.002 || Math.abs(alvoY - mY) > 0.002) pedir()
  }
  function pedir() {
    if (!quadro) quadro = requestAnimationFrame(desenhar)
  }

  const aoMover = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    alvoX = (e.clientX / vw - 0.5) * 2
    alvoY = (e.clientY / vh - 0.5) * 2
    pedir()
  }

  // Seções montam sob demanda: quando o DOM cresce, coleta e mede de novo.
  // Com folga: a home troca nós o tempo todo (contadores, faixa, selo de
  // aberto) e varrer o DOM a cada troca custava quadros com a CPU lenta.
  let espera = 0
  const mo = new MutationObserver(() => {
    if (espera) return
    espera = window.setTimeout(() => {
      espera = 0
      if (coletar()) pedirMedida()
    }, 400)
  })
  mo.observe(document.body, { childList: true, subtree: true })
  const ro = new ResizeObserver(pedirMedida)
  ro.observe(document.body)

  addEventListener('scroll', pedir, { passive: true })
  if (temMouse) addEventListener('pointermove', aoMover, { passive: true })
  coletar()
  pedirMedida()

  return () => {
    removeEventListener('scroll', pedir)
    removeEventListener('pointermove', aoMover)
    mo.disconnect()
    clearTimeout(espera)
    ro.disconnect()
    io.disconnect()
    cancelAnimationFrame(quadro)
    cancelAnimationFrame(medir)
    for (const it of itens.values()) it.el.style.translate = ''
    itens.clear()
  }
}
