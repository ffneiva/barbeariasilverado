/**
 * Adia trabalho de terceiros (tag do Google Ads, Pixel da Meta) para depois da
 * abertura da página.
 *
 * Medido em 06/12/2026 num celular simulado (CPU 4× mais lenta): as duas tags
 * somavam ~2 s de JavaScript na thread principal, bem na hora em que o 3D e o
 * conteúdo estavam montando. Carregar "quando ocioso" não bastava, porque no
 * celular a primeira brecha ociosa chega cedo demais.
 *
 * Agora a tag espera o primeiro toque/clique/tecla OU 4,5 s, o que vier
 * primeiro, e mesmo assim só roda numa brecha ociosa. Nada se perde: as filas
 * (`dataLayer`, `fbq.queue`) já existem desde o início e guardam eventos e
 * conversões até a tag chegar.
 */
const ESPERA_MS = 4500

let pronto = false
const fila: Array<() => void> = []

function liberar() {
  if (pronto) return
  pronto = true
  removeEventListener('pointerdown', liberar, true)
  removeEventListener('keydown', liberar, true)
  const rodar = () => fila.splice(0).forEach((f) => f())
  if (typeof requestIdleCallback === 'function') requestIdleCallback(rodar, { timeout: 1500 })
  else setTimeout(rodar, 200)
}

let armado = false
function armar() {
  if (armado) return
  armado = true
  addEventListener('pointerdown', liberar, { capture: true, passive: true })
  addEventListener('keydown', liberar, { capture: true, passive: true })
  setTimeout(liberar, ESPERA_MS)
}

export function depoisDaAbertura(f: () => void): void {
  if (typeof window === 'undefined') return
  if (pronto) {
    f()
    return
  }
  fila.push(f)
  armar()
}
