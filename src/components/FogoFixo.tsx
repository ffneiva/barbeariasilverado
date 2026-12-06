import { useEffect, useRef } from 'react'
import { Fogo } from '@/scene/fogo'
import { marcaNaTela } from '@/scene/estado'
import contorno from '@/lib/navalha-contorno.json'

/**
 * O fogo preto: um fluido fixo atrás do conteúdo da home (ver scene/fogo.ts).
 *
 * A navalha 3D pega fogo onde aparece (abertura e fecho) e o ponteiro mexe a
 * fumaça em qualquer ponto da página; no celular, o dedo e a rolagem fazem o
 * mesmo. O canvas é transparente: o miolo da chama é preto de verdade e tapa o
 * que está atrás, a borda acende em prata.
 *
 * Desempenho: o laço só roda enquanto há chama ou movimento recente. Parado,
 * a tela é limpa e nada é desenhado. Se a máquina não acompanha, a simulação
 * desce de resolução sozinha (Fogo.aliviar).
 */

/** Folga da máscara em volta da navalha, para a chama nascer fora da silhueta. */
const FOLGA = 1.5

/** Máscara da navalha: vermelho = contorno desfocado, verde = silhueta. */
function mascara(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const escala = 256 / FOLGA
  g.translate(128, 128)
  g.scale(escala, -escala)
  const p = new Path2D()
  for (const anel of [contorno.contorno, contorno.furo]) {
    anel.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
    p.closePath()
  }
  g.globalCompositeOperation = 'lighter'
  g.lineJoin = 'round'
  g.strokeStyle = '#f00'
  g.shadowColor = '#f00'
  for (const [largura, desfoque] of [[0.05, 22], [0.03, 10]] as const) {
    g.lineWidth = largura
    g.shadowBlur = desfoque
    g.stroke(p)
  }
  g.shadowBlur = 0
  g.shadowColor = 'transparent'
  g.fillStyle = '#0f0'
  g.fill(p, 'evenodd')
  return c
}

export default function FogoFixo() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const celular = !window.matchMedia('(min-width: 1024px)').matches
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let w = 1
    let h = 1
    const dimensionar = () => {
      w = window.innerWidth
      h = window.innerHeight
      // A chama é desfocada por natureza: meia resolução basta e sobra.
      const k = celular ? 0.5 : 0.66
      canvas.width = Math.round(w * k)
      canvas.height = Math.round(h * k)
    }
    dimensionar()

    let fogo: Fogo
    try {
      fogo = new Fogo(canvas, celular)
    } catch {
      return
    }
    if (!fogo.ok) return
    fogo.definirAve(mascara(), { left: 0, top: 0, width: 1, height: 1 })
    fogo.chama = 0

    let raf = 0
    let rodando = false
    let atividade = performance.now()
    let px = -1
    let py = -1
    let dx = 0
    let dy = 0
    let rolagem = window.scrollY
    let dRolagem = 0
    let lento = 0
    let quadros = 0
    let anterior = performance.now()

    const quadro = (agora: number) => {
      raf = 0
      const dt = Math.min(agora - anterior, 100)
      anterior = agora

      // A navalha em chamas, onde ela estiver na tela.
      const m = marcaNaTela
      const tamanho = Math.min(1, Math.max(0, (m.s - 0.06) / 0.12))
      const alvo = m.op * tamanho * (calmo ? 0.5 : 1)
      // Por tempo, não por quadro; apaga mais depressa do que acende, para a
      // chama não ficar para trás sobre o texto quando a navalha some.
      fogo.chama += (alvo - fogo.chama) * (1 - Math.exp(-dt / (alvo < fogo.chama ? 110 : 320)))
      if (fogo.chama > 0.01) {
        const alt = m.s * h * FOLGA
        fogo.moverAve({
          left: ((m.x + 1) / 2) * w - alt / 2,
          top: ((1 - m.y) / 2) * h - alt / 2,
          width: alt,
          height: alt,
        })
        atividade = agora
      }

      // O ponteiro (ou o dedo) risca a fumaça.
      if (dx || dy) {
        // Um salto grande do ponteiro (ou quadro perdido) viraria um risco reto na fumaça.
        dx = Math.max(-36, Math.min(36, dx))
        dy = Math.max(-36, Math.min(36, dy))
        const forca = celular ? 7 : 5
        fogo.splat(px / w, 1 - py / h, dx * forca, -dy * forca, [0.07, 0, 0], celular ? 0.004 : 0.003)
        dx = dy = 0
      }

      // A rolagem dá um sopro no fluido, sem tinta: só mexe o que já existe.
      if (Math.abs(dRolagem) > 1 && !calmo) {
        const sopro = Math.max(-80, Math.min(80, dRolagem)) * 12
        fogo.splat(0.2 + Math.random() * 0.6, 0.45, 0, sopro, [0, 0, 0], 0.08)
      }
      dRolagem = 0

      fogo.quadro([1, 0, 0])

      // Máquina que não acompanha: desce a resolução da simulação.
      quadros++
      if (dt > 26) lento++
      if (quadros >= 90) {
        if (lento > 45) fogo.aliviar()
        quadros = lento = 0
      }

      if (agora - atividade < 5000) raf = requestAnimationFrame(quadro)
      else {
        rodando = false
        fogo.limpar()
      }
    }

    const acordar = () => {
      atividade = performance.now()
      if (rodando || document.hidden) return
      rodando = true
      anterior = atividade
      fogo.acordar()
      raf = requestAnimationFrame(quadro)
    }

    const mover = (x: number, y: number) => {
      if (px >= 0) {
        dx += x - px
        dy += y - py
      }
      px = x
      py = y
      acordar()
    }
    const aoPonteiro = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') mover(e.clientX, e.clientY)
    }
    const aoToque = (e: TouchEvent) => {
      const t = e.touches[0]
      if (t) mover(t.clientX, t.clientY)
    }
    const aoSoltar = () => {
      px = py = -1
    }
    const aoRolar = () => {
      dRolagem += window.scrollY - rolagem
      rolagem = window.scrollY
      // Só vale acordar pela rolagem se há chama para soprar.
      if (rodando || marcaNaTela.op > 0.05) acordar()
    }
    const aoVisibilidade = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
        rodando = false
      } else acordar()
    }
    let lote = 0
    const aoRedimensionar = () => {
      clearTimeout(lote)
      lote = window.setTimeout(() => {
        // A barra do navegador no celular muda a altura a toda hora: só a
        // largura recria as grades (o fogo reinicia).
        if (Math.abs(window.innerWidth - w) < 2) {
          h = window.innerHeight
          return
        }
        dimensionar()
        fogo.redimensionar()
        acordar()
      }, 150)
    }

    window.addEventListener('pointermove', aoPonteiro, { passive: true })
    window.addEventListener('touchmove', aoToque, { passive: true })
    window.addEventListener('touchend', aoSoltar, { passive: true })
    window.addEventListener('scroll', aoRolar, { passive: true })
    window.addEventListener('resize', aoRedimensionar)
    document.addEventListener('visibilitychange', aoVisibilidade)
    acordar()

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(lote)
      window.removeEventListener('pointermove', aoPonteiro)
      window.removeEventListener('touchmove', aoToque)
      window.removeEventListener('touchend', aoSoltar)
      window.removeEventListener('scroll', aoRolar)
      window.removeEventListener('resize', aoRedimensionar)
      document.removeEventListener('visibilitychange', aoVisibilidade)
      fogo.dispose()
    }
  }, [])

  // Acima do fundo e do letreiro do herói (-z-20 e -z-15), abaixo da navalha (-z-10).
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-[12] h-full w-full" />
}
