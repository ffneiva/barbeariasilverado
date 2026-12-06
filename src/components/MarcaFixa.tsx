import { useEffect, useRef } from 'react'
import { type Ancora, CenaMarca, type Pose } from '@/scene/marca'

/**
 * A navalha-S em 3D, fixa atrás do conteúdo da home (ver scene/marca.ts).
 *
 * A peça aparece na abertura e no fecho, e é dela que sai o fogo preto
 * (components/FogoFixo). Onde a seção tem um "pouso" (`data-marca-alvo`), a
 * peça se encaixa exatamente ali.
 *
 * Só depende de WebGL: com "reduzir movimento" ligado (muito Windows vem assim
 * sem a pessoa saber), roda no modo calmo, sem nada se mexendo sozinho.
 */

const P = (x: number, y: number, s: number, ry: number, op: number, extra: Partial<Pose> = {}): Pose => ({
  x,
  y,
  s,
  rx: 0.06,
  ry,
  rz: 0,
  op,
  abre: 0,
  ...extra,
})

const VOLTA = Math.PI * 2

/** Tamanho do recorte do portal (sections/Portal.tsx), descontada a perspectiva da face. */
const tamanhoPortal = (w: number, h: number) => (Math.min(h * 0.46, w * 0.62) / h) * 0.97

/**
 * id da seção → pose no desktop e no celular, e opções. A ordem é a da página.
 *
 * A peça aparece em dois momentos: na abertura e no fecho. Entre o herói e o
 * portal ela vai para o centro, passa para a FRENTE do conteúdo e pousa
 * exatamente sobre o recorte da tela preta; aí some e o recorte abre na foto:
 * a logo vira a janela (pedido de 06/12/2026).
 */
const POSES: [string, Pose, Pose, Partial<Ancora>?][] = [
  // No celular o lugar sai do `data-marca-alvo` do herói (em cima do título).
  ['inicio', P(0.52, 0, 0.66, -0.35, 1, { rx: 0.12 }), P(0, 0.45, 0.24, -0.28, 1, { rx: 0.08 })],
  ['portal', P(0, 0, 0.46, 0, 1, { rx: 0 }), P(0, 0, 0.29, 0, 1, { rx: 0 }), { sDaTela: tamanhoPortal, frenteAntes: 0.85 }],
  ['portal', P(0, 0, 0.46, 0, 0, { rx: 0 }), P(0, 0, 0.29, 0, 0, { rx: 0 }), { sDaTela: tamanhoPortal, adiante: 0.18 }],
  // Última seção antes do fecho: a peça espera fora da tela, embaixo.
  ['localizacao', P(0, -1.3, 0.3, VOLTA * 2.2, 0, { abre: 0.6 }), P(0, -1.3, 0.3, VOLTA * 2.2, 0, { abre: 0.6 })],
  // O fecho tem pouso: x/y/s vêm do elemento `data-marca-alvo="fecho"`.
  ['fecho', P(0, 0.3, 0.3, VOLTA * 3, 1, { rx: 0 }), P(0, 0.3, 0.3, VOLTA * 3, 1, { rx: 0 })],
]

/** O pouso visível de uma seção (o herói tem um para desktop e outro para celular). */
const alvoVisivel = (id: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-marca-alvo="${id}"]`)].find((a) => a.offsetWidth > 0)

/**
 * Os pousos viram alça: arrastar (mouse ou dedo) gira a peça. `pan-y` deixa a
 * rolagem vertical com o navegador; no celular o gesto de lado gira.
 */
function ligarArrasto(cena: CenaMarca, alvos: HTMLElement[]): () => void {
  const desligar: (() => void)[] = []
  for (const el of alvos) {
    let id = -1
    let lx = 0
    let ly = 0
    el.style.pointerEvents = 'auto'
    el.style.touchAction = 'pan-y'
    el.style.cursor = 'grab'
    const baixo = (e: PointerEvent) => {
      if (e.button > 0) return
      id = e.pointerId
      lx = e.clientX
      ly = e.clientY
      el.setPointerCapture(id)
      el.style.cursor = 'grabbing'
      cena.pegar()
    }
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      cena.arrastar(e.clientX - lx, e.clientY - ly)
      lx = e.clientX
      ly = e.clientY
    }
    const fim = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      id = -1
      el.style.cursor = 'grab'
      cena.soltar()
    }
    el.addEventListener('pointerdown', baixo)
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', fim)
    el.addEventListener('pointercancel', fim)
    desligar.push(() => {
      el.removeEventListener('pointerdown', baixo)
      el.removeEventListener('pointermove', mover)
      el.removeEventListener('pointerup', fim)
      el.removeEventListener('pointercancel', fim)
      el.style.pointerEvents = el.style.touchAction = el.style.cursor = ''
    })
  }
  return () => desligar.forEach((f) => f())
}

function temWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function MarcaFixa() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !temWebGL()) return
    const desktop = window.matchMedia('(min-width: 1024px)').matches
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let cena: CenaMarca
    try {
      cena = new CenaMarca(canvas, { compacto: !desktop, calmo })
    } catch {
      return
    }
    document.documentElement.classList.add('marca-3d')

    const ancoras: Ancora[] = []
    for (const [id, pd, pc, extra] of POSES) {
      const el = document.getElementById(id)
      if (!el) continue
      ancoras.push({ el, pose: desktop ? pd : pc, alvo: extra?.adiante ? undefined : alvoVisivel(id), ...extra })
    }
    cena.definirAncoras(ancoras)
    cena.iniciar()
    const soltarArrasto = ligarArrasto(
      cena,
      ['inicio', 'fecho'].map(alvoVisivel).filter((a): a is HTMLElement => Boolean(a)),
    )
    // Fontes e imagens mudam a altura das seções depois da primeira medida.
    const remedir = () => cena.medir()
    document.fonts?.ready.then(remedir)
    window.addEventListener('load', remedir)

    return () => {
      window.removeEventListener('load', remedir)
      soltarArrasto()
      document.documentElement.classList.remove('marca-3d')
      cena.dispose()
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  )
}
