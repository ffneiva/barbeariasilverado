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

/**
 * id da seção → pose no desktop e no celular. A ordem é a da página.
 *
 * A peça aparece em dois momentos: na abertura (onde pega fogo e some dentro
 * do portal) e no fecho, onde volta girando e pousa. No meio da página ela
 * não existe: passeando atrás do conteúdo, só disputava atenção com o texto.
 */
const POSES: [string, Pose, Pose][] = [
  ['inicio', P(0.52, 0, 0.66, -0.35, 1, { rx: 0.12 }), P(0.62, 0.63, 0.15, -0.3, 1, { rx: 0.1 })],
  // A peça vai para o centro e some exatamente onde o recorte do portal abre.
  ['portal', P(0, 0, 0.46, 0, 0, { rx: 0 }), P(0, 0, 0.29, 0, 0, { rx: 0 })],
  // Última seção antes do fecho: a peça espera fora da tela, embaixo.
  ['localizacao', P(0, -1.3, 0.3, VOLTA * 2.2, 0, { abre: 0.6 }), P(0, -1.3, 0.3, VOLTA * 2.2, 0, { abre: 0.6 })],
  // O fecho tem pouso: x/y/s vêm do elemento `data-marca-alvo="fecho"`.
  ['fecho', P(0, 0.3, 0.3, VOLTA * 3, 1, { rx: 0 }), P(0, 0.3, 0.3, VOLTA * 3, 1, { rx: 0 })],
]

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
    for (const [id, pd, pc] of POSES) {
      const el = document.getElementById(id)
      if (!el) continue
      const alvo = document.querySelector<HTMLElement>(`[data-marca-alvo="${id}"]`)
      ancoras.push({
        el,
        pose: desktop ? pd : pc,
        // O alvo só vale se estiver visível (o do herói é só desktop).
        alvo: alvo && alvo.offsetWidth > 0 ? alvo : undefined,
      })
    }
    cena.definirAncoras(ancoras)
    cena.iniciar()
    // Fontes e imagens mudam a altura das seções depois da primeira medida.
    const remedir = () => cena.medir()
    document.fonts?.ready.then(remedir)
    window.addEventListener('load', remedir)

    return () => {
      window.removeEventListener('load', remedir)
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
