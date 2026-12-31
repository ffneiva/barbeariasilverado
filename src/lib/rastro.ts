/**
 * Contagem própria de visitas e contatos, para o painel (/painel).
 *
 * Anônima de propósito: o visitante é um número aleatório guardado no
 * navegador (sem cookie, sem IP, sem nome). Cada página vista vira uma
 * "visita"; cada clique em WhatsApp, telefone, rota ou Instagram, um contato.
 * O pedido do agendador leva só serviço, dia e hora.
 *
 * Ida (sessão): cada aba tem um id aleatório (x) guardado com a origem no
 * sessionStorage. Uma ida nova começa quando a aba chega de outro site ou de
 * um link marcado diferente, ou depois de 30 minutos parada ESCONDIDA. O
 * aparelho guarda só dois contadores: quantas idas já fez (k) e o dia da
 * primeira visita (f). A API guarda da referência só o host. Mesma lógica do
 * coletor canônico (_infra-sites/painel-comum/front/rastro.ts), adaptada às
 * rotas do React.
 *
 * Não conta: robôs, o pré-render do build (navigator.webdriver) e aparelhos
 * marcados no painel como "não contar".
 */

// Mesmo domínio: o CloudFront manda /api/* para a Lambda do painel e acrescenta
// cidade e estado do visitante (cabeçalhos CloudFront-Viewer-*), sem o IP.
export const API_PAINEL = '/api'

const CHAVE_VISITANTE = 'slv.v'
export const CHAVE_NAO_CONTAR = 'slv.nao-contar'
const CHAVE_ORIGEM = 'slv.origem'
const CHAVE_IDAS = 'slv.idas'
const CHAVE_DESDE = 'slv.desde'
const TRINTA_MIN = 30 * 60 * 1000

type Evento = {
  t: 'visita' | 'leitura' | 'whatsapp' | 'agendamento' | 'telefone' | 'mapa' | 'instagram'
  c?: string
  s?: string | number
  l?: number
  w?: string
  d?: string
  h?: string
}

function guardado(chave: string): string | null {
  try {
    return window.localStorage.getItem(chave)
  } catch {
    return null
  }
}

function gravar(chave: string, valor: string) {
  try {
    window.localStorage.setItem(chave, valor)
  } catch {
    /* sem armazenamento */
  }
}

const aleatorio = (n: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, n)
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

function visitante(): { id: string; novo: boolean } {
  let id = guardado(CHAVE_VISITANTE)
  if (id) return { id, novo: false }
  id = aleatorio(20)
  gravar(CHAVE_VISITANTE, id)
  // Visitante novo: os contadores começam certos (quem já tinha o id fica sem eles).
  gravar(CHAVE_IDAS, '0')
  gravar(CHAVE_DESDE, hoje())
  return { id, novo: true }
}

type Ida = { r: string; u: Record<string, string>; x: string; k?: number; a: number }
let idaAtual: Ida | null = null
/** A ida trocou por tempo parado: a página atual abre a ida nova. */
let voltou = false
/** Quando a aba ficou escondida (0: visível) e se passou de 30 minutos assim. */
let escondidaEm = 0
let expirou = false

/** UTMs e ids de anúncio do endereço (os ids só como "1"). */
function marcas(): Record<string, string> {
  const q = new URLSearchParams(window.location.search)
  const u: Record<string, string> = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'gbraid', 'wbraid', 'msclkid', 'fbclid']) {
    const v = q.get(k)
    if (v) u[k] = /clid$|braid$/.test(k) ? '1' : v.slice(0, 80)
  }
  return u
}

/**
 * A ida desta aba: o referrer e as UTMs da PRIMEIRA página dela (nas páginas
 * seguintes o referrer é o próprio site, e a origem real se perderia), o id
 * da ida e o nº dela neste aparelho.
 */
function ida(leitura = false): Ida {
  const agora = Date.now()
  let s = idaAtual
  // Página recém-aberta: o tempo parado conta desde o último evento da aba.
  // Com a página aberta, só conta o tempo com a aba escondida.
  const recemAberta = !s
  if (!s) {
    try {
      s = JSON.parse(window.sessionStorage.getItem(CHAVE_ORIGEM) ?? 'null')
    } catch {
      s = null
    }
    // Aba aberta com a versão anterior do coletor (só r e u): ganha o id da ida.
    if (s && !s.x) s = { r: s.r ?? '', u: s.u ?? {}, x: aleatorio(12), a: agora }
    // Chegou de outro site ou por outro link marcado: outra ida, com a origem nova.
    const semWww = (h: string) => h.replace(/^www\./, '')
    let externo = false
    try {
      externo = !!document.referrer && semWww(new URL(document.referrer).host) !== semWww(window.location.host)
    } catch {
      /* segue */
    }
    const u = marcas()
    if (s && ((externo && s.r !== document.referrer) || (Object.keys(u).length && JSON.stringify(u) !== JSON.stringify(s.u)))) s = null
    if (!s) s = nova(document.referrer, u)
  }
  // Mais de 30 minutos parada: outra ida (Direto; o painel credita a anterior).
  // A ida de teste (utm_source=teste...) continua de teste.
  if (!leitura && s.a && (expirou || (recemAberta && agora - s.a > TRINTA_MIN))) {
    s = nova('', /^teste/i.test(s.u?.utm_source ?? '') ? s.u : {})
    voltou = true
  }
  if (!leitura) expirou = false
  s.a = agora
  idaAtual = s
  try {
    window.sessionStorage.setItem(CHAVE_ORIGEM, JSON.stringify(s))
  } catch {
    /* segue */
  }
  return s
}

function nova(r: string, u: Record<string, string>): Ida {
  const s: Ida = { r, u, x: aleatorio(12), a: 0 }
  const n = Number(guardado(CHAVE_IDAS))
  if (guardado(CHAVE_IDAS) !== null && Number.isInteger(n)) {
    s.k = n + 1
    gravar(CHAVE_IDAS, String(s.k))
  }
  return s
}

function desligado(): boolean {
  return (
    typeof window === 'undefined' ||
    navigator.webdriver ||
    guardado(CHAVE_NAO_CONTAR) === '1' ||
    window.location.pathname.startsWith('/painel')
  )
}

export function registrar(evento: Evento, caminho = window.location.pathname): void {
  if (desligado()) return
  const v = visitante()
  const s = ida(evento.t === 'leitura')
  if (voltou && evento.t !== 'visita') enviar({ t: 'visita', w: `${window.screen.width}x${window.screen.height}` }, caminho, v, s)
  voltou = false
  enviar(evento, caminho, v, s)
}

function enviar(evento: Evento, caminho: string, v: { id: string; novo: boolean }, s: Ida): void {
  const desde = guardado(CHAVE_DESDE)
  const corpo = JSON.stringify({
    ...evento,
    v: v.id,
    n: v.novo,
    p: caminho,
    r: s.r,
    u: s.u,
    x: s.x,
    ...(s.k ? { k: s.k } : {}),
    ...(desde ? { f: desde } : {}),
  })
  // text/plain não dispara preflight de CORS, e o sendBeacon sobrevive à saída
  // da página (o clique no WhatsApp abre outra aba ou outro app).
  const blob = new Blob([corpo], { type: 'text/plain' })
  if (!navigator.sendBeacon?.(`${API_PAINEL}/e`, blob)) {
    fetch(`${API_PAINEL}/e`, { method: 'POST', body: corpo, keepalive: true, mode: 'no-cors' }).catch(() => {})
  }
}

// ── Leitura: segundos com a página visível e até onde foi rolada ────────────
// O site troca de rota sem recarregar: a cada troca, manda a leitura da página
// que ficou para trás (paginaNova, chamada junto com a visita).
let caminhoAtual = ''
let desde = 0
let acumulado = 0
let maxRolagem = 0
let ligado = false

function medir() {
  const alto = document.documentElement.scrollHeight - window.innerHeight
  const r = alto > 0 ? Math.min(100, Math.round((window.scrollY / alto) * 100)) : 100
  if (r > maxRolagem) maxRolagem = r
}

function enviarLeitura() {
  if (desde) {
    acumulado += performance.now() - desde
    desde = document.visibilityState === 'visible' ? performance.now() : 0
  }
  const s = Math.round(acumulado / 1000)
  if (s >= 2 && caminhoAtual) registrar({ t: 'leitura', s, l: maxRolagem }, caminhoAtual)
  acumulado = 0
}

/** Chamar a cada página aberta (depois de trocar a rota). */
export function paginaNova(): void {
  if (desligado()) return
  if (!ligado) {
    ligado = true
    desde = document.visibilityState === 'visible' ? performance.now() : 0
    window.addEventListener('scroll', medir, { passive: true })
    escondidaEm = document.visibilityState === 'hidden' ? Date.now() : 0
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        escondidaEm = Date.now()
        enviarLeitura()
      } else {
        desde = performance.now()
        if (escondidaEm && Date.now() - escondidaEm > TRINTA_MIN) expirou = true
        escondidaEm = 0
      }
    })
    window.addEventListener('pagehide', enviarLeitura)
  }
  if (caminhoAtual && caminhoAtual !== window.location.pathname) {
    enviarLeitura()
    maxRolagem = 0
  }
  caminhoAtual = window.location.pathname
  window.requestAnimationFrame(medir)
}
