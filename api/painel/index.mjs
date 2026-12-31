/**
 * API canônica dos painéis dos sites (/painel/): coleta anônima de visitas e
 * contatos + leitura autenticada para o painel.
 *
 * Fonte única: _infra-sites/painel-comum/index.mjs. Os sites e o
 * painel-site.sh usam esta cópia; os repositórios guardam só uma cópia para
 * teste (api/painel/index.mjs), sincronizada a partir daqui.
 *
 * Uma Lambda com Function URL. O site não fala com ela direto: chama /api/*
 * no próprio domínio, e um proxy repassa (Worker da Cloudflare, ver
 * worker.js, ou um behavior /api/* do CloudFront), acrescentando cidade,
 * estado e país do visitante e o segredo do proxy (x-geo-proxy). O IP não
 * chega aqui nem é guardado. O prefixo /api é removido aqui mesmo.
 *
 * Rotas:
 *   POST /e          evento do site (público, sem dado pessoal)
 *   POST /login      { email, senha } → { token, email, nome, papel }
 *   GET  /resumo     ?dias=1..90 indicadores do período + período anterior
 *   GET  /visitantes ?dias=…     cada visitante (anônimo) com o caminho dele
 *   GET  /contatos   ?dias=…     cliques de contato (WhatsApp, ligação etc.)
 *   POST /senha      { atual, nova } troca a senha (derruba as outras sessões)
 *   POST /sair-todos              derruba todas as sessões do usuário
 *   GET  /eu         quem está logado (nome, papel)
 *   GET  /usuarios                        lista (só admin)
 *   POST /usuarios   { email, nome, papel, senha? } cria; sem senha, gera uma
 *   POST /usuarios/redefinir { email }    nova senha aleatória (derruba sessões)
 *   POST /usuarios/remover   { email }    remove (não a si mesmo)
 *
 * Corpo de POST /e (JSON, enviado como text/plain para não ter preflight):
 *   t  tipo: visita | leitura | exercicio | whatsapp | instagram | telefone |
 *      email | mapa | agendamento | formulario | clique
 *   v  id aleatório do aparelho (8 a 40 letras/números)   n  primeira vez (bool)
 *   p  caminho da página    r  referrer da 1ª página da sessão
 *   u  { utm_source, utm_medium, utm_campaign, gclid: '1', fbclid: '1' }
 *   c  contexto do clique (seção do botão)   w  tela "390x844" (visita)
 *   s  segundos visíveis (leitura) ou serviço (agendamento)
 *   l  % rolado (leitura)    d, h  dia e hora pedidos (agendamento)
 *
 * Variáveis de ambiente:
 *   TABELA_EVENTOS, TABELA_USUARIOS, SEGREDO_JWT, SEGREDO_PROXY
 *   SITE_HOSTS    hosts do próprio site, separados por vírgula (referrer
 *                 interno conta como Direto)
 *   CONTATOS      tipos que contam como contato (padrão abaixo)
 *   ORIGENS       origens aceitas em POST /e (vazio: não confere)
 *   EXIGIR_PROXY  "1": recusa (403) quem chama a Function URL sem o proxy
 *   SESSAO_HORAS  validade do login (padrão 12)
 *   SESSAO_HORAS_<PAPEL>  validade só para um papel (ex.: SESSAO_HORAS_GESTAO=168)
 *   PAPEIS        papéis aceitos, separados por vírgula (padrão admin,leitura;
 *                 admin sempre entra). Ex.: admin,leitura,gestao
 *
 * Privacidade: nada de nome, telefone, IP ou cookie. O visitante é um número
 * aleatório gerado no navegador. Exercícios contam só o uso. TTL de 13 meses.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const env = typeof process !== 'undefined' ? process.env : {}
const lista = (v, padrao) => String(v ?? padrao).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
const TABELA_EVENTOS = env.TABELA_EVENTOS
const TABELA_USUARIOS = env.TABELA_USUARIOS
const SEGREDO = env.SEGREDO_JWT ?? ''
const SEGREDO_PROXY = env.SEGREDO_PROXY ?? ''
const SITE_HOSTS = lista(env.SITE_HOSTS, '')
const ORIGENS = lista(env.ORIGENS, '')
const EXIGIR_PROXY = env.EXIGIR_PROXY === '1'
const SESSAO_HORAS = Math.max(1, Number(env.SESSAO_HORAS) || 12)
const TREZE_MESES = 60 * 60 * 24 * 396
export const TIPOS = new Set(['visita', 'leitura', 'exercicio', 'whatsapp', 'instagram', 'telefone', 'email', 'mapa', 'agendamento', 'formulario', 'clique'])
/** Tipos que são cliques (não são visita, leitura nem exercício). */
export const CLIQUES = [...TIPOS].filter((t) => !['visita', 'leitura', 'exercicio'].includes(t))
export const CONTATOS = new Set(lista(env.CONTATOS, 'whatsapp,instagram,telefone,email,agendamento,formulario').filter((t) => TIPOS.has(t)))
export const PAPEIS = new Set(['admin', ...lista(env.PAPEIS, 'admin,leitura')])
/** Validade do login de um papel: SESSAO_HORAS_<PAPEL>, senão SESSAO_HORAS. */
export const horasDoPapel = (papel) => Math.max(1, Number(env[`SESSAO_HORAS_${String(papel || 'admin').toUpperCase()}`]) || SESSAO_HORAS)
const SENHA_MINIMA = 8
const MAX_TENTATIVAS = 5
const BLOQUEIO_MIN = 15
const ROBO = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp\/|curl|wget|python|axios|node-fetch|playwright|puppeteer|go-http|java\/|okhttp|scrapy|httpclient/i

// ── Utilidades puras (testadas) ────────────────────────────────────────────

const limpar = (v, max = 120) =>
  String(v ?? '')
    .replace(/\p{Cc}/gu, ' ')
    .trim()
    .slice(0, max)

const decodificar = (v, max = 60) => {
  try {
    return limpar(decodeURIComponent(String(v ?? '')), max)
  } catch {
    return limpar(v, max)
  }
}

/** Data e hora em Brasília (UTC−3, sem horário de verão desde 2019). */
export function horaLocal(iso) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600 * 1000)
  return { dia: d.toISOString().slice(0, 10), hora: d.getUTCHours(), semana: d.getUTCDay() }
}

const IAS = [
  [/chatgpt|openai/, 'ChatGPT'],
  [/perplexity/, 'Perplexity'],
  [/gemini|bard\.google/, 'Gemini'],
  [/copilot/, 'Copilot'],
  [/claude\.ai|anthropic/, 'Claude'],
  [/deepseek/, 'DeepSeek'],
  [/meta\.ai/, 'Meta AI'],
  [/grok|x\.ai/, 'Grok'],
  [/you\.com|phind|poe\.com|mistral|kagi/, 'Outra IA'],
]
const ia = (s) => IAS.find(([re]) => re.test(s))?.[1]

/**
 * De onde a pessoa veio: anúncio, busca, IA, perfil do Google, rede social,
 * link ou direto. IAs aparecem como "IA: ChatGPT" etc. (o ChatGPT põe
 * utm_source=chatgpt.com nos links que mostra).
 */
export function origemDe(referrer, utm = {}, hosts = SITE_HOSTS) {
  const fonte = (utm.utm_source ?? '').toLowerCase()
  const meio = (utm.utm_medium ?? '').toLowerCase()
  const pago = /cpc|ppc|paid|ads|anuncio/.test(meio)
  if (utm.gclid || (fonte.includes('google') && pago)) return 'Anúncio Google'
  if (/perfil-google|google-business|gbp|maps|gmb/.test(fonte)) return 'Perfil do Google'
  if (utm.fbclid || /facebook|instagram|meta|^ig$|^fb$/.test(fonte)) return pago ? 'Anúncio Meta' : 'Instagram/Facebook'
  if (ia(fonte)) return `IA: ${ia(fonte)}`
  if (/whatsapp/.test(fonte)) return 'WhatsApp'
  let host = ''
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    /* sem referrer */
  }
  const proprio = host && hosts.some((h) => host === h || host.endsWith(`.${h}`))
  if (!host || proprio) return fonte ? `Link (${fonte})` : 'Direto'
  if (ia(host)) return `IA: ${ia(host)}`
  if (/(^|\.)google\.|googleusercontent|android-app:\/\/com\.google/.test(host)) return /maps\./.test(host) ? 'Google Maps' : 'Busca Google'
  if (/bing\./.test(host)) return 'Busca Bing'
  if (/duckduckgo|yahoo|ecosia|yandex|brave|startpage|qwant|baidu/.test(host)) return 'Outras buscas'
  if (/instagram|facebook|fb\.|threads|messenger/.test(host)) return 'Instagram/Facebook'
  if (/whatsapp|wa\.me/.test(host)) return 'WhatsApp'
  if (/youtube|youtu\.be/.test(host)) return 'YouTube'
  if (/tiktok/.test(host)) return 'TikTok'
  if (/linkedin|lnkd\.in/.test(host)) return 'LinkedIn'
  if (/(^|\.)t\.co$|twitter|x\.com/.test(host)) return 'X/Twitter'
  if (/doctoralia/.test(host)) return 'Doctoralia'
  if (/linktr|bio\.link|beacons|lnk\.bio/.test(host)) return 'Link da bio'
  return `Outro site (${host})`
}

/** Grupo da origem, para comparar canais (busca, IA, redes, anúncio...). */
export function canalDe(origem = '') {
  if (/^Anúncio/.test(origem)) return 'Anúncios'
  if (/^Busca|Outras buscas/.test(origem)) return 'Buscadores'
  if (/^IA:|Assistentes de IA/.test(origem)) return 'Assistentes de IA'
  if (/Perfil do Google|Google Maps/.test(origem)) return 'Perfil do Google e Maps'
  if (/Instagram|Facebook|YouTube|TikTok|LinkedIn|X\/Twitter|Link da bio/.test(origem)) return 'Redes sociais'
  if (origem === 'WhatsApp') return 'WhatsApp'
  if (origem === 'Direto') return 'Direto'
  return 'Outros sites e links'
}

export function aparelhoDe(ua = '') {
  if (/ipad|tablet/i.test(ua)) return 'Tablet'
  if (/mobi|android|iphone/i.test(ua)) return 'Celular'
  return 'Computador'
}

export function sistemaDe(ua = '') {
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone/iPad'
  if (/android/i.test(ua)) return 'Android'
  if (/windows/i.test(ua)) return 'Windows'
  if (/mac os/i.test(ua)) return 'Mac'
  if (/cros/i.test(ua)) return 'Chromebook'
  if (/linux/i.test(ua)) return 'Linux'
  return 'Outro'
}

export function navegadorDe(ua = '') {
  if (/instagram/i.test(ua)) return 'Instagram (app)'
  if (/fban|fbav|fb_iab/i.test(ua)) return 'Facebook (app)'
  if (/edg\//i.test(ua)) return 'Edge'
  if (/samsungbrowser/i.test(ua)) return 'Samsung'
  if (/opr\/|opera/i.test(ua)) return 'Opera'
  if (/firefox|fxios/i.test(ua)) return 'Firefox'
  if (/chrome|crios/i.test(ua)) return 'Chrome'
  if (/safari/i.test(ua)) return 'Safari'
  return 'Outro'
}

/** O proxy confere? (Worker da Cloudflare ou CloudFront com o cabeçalho x-geo-proxy.) */
export const viaProxy = (cab = {}, segredo = SEGREDO_PROXY) => {
  if (!segredo) return false
  const a = Buffer.from(String(cab['x-geo-proxy'] ?? ''))
  const b = Buffer.from(segredo)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Cabeçalho com acento que chegou como latin1 ("GoiÃ¢nia") volta a UTF-8. */
export function utf8(v) {
  const s = String(v ?? '')
  if (!/[À-ÿ]/.test(s)) return s
  const t = Buffer.from(s, 'latin1').toString('utf8')
  return t.includes('�') ? s : t
}

/**
 * Localização vinda do proxy (só se o segredo confere). Aceita os cabeçalhos
 * do Worker (x-geo-*), os da Cloudflare (Managed Transform: cf-ipcity,
 * cf-region, cf-region-code, cf-ipcountry) e os do CloudFront
 * (cloudfront-viewer-*).
 */
export function lugarDe(cab = {}, segredo = SEGREDO_PROXY) {
  if (!viaProxy(cab, segredo)) return {}
  const pega = (...ks) => utf8(ks.map((k) => cab[k]).find((v) => v !== undefined && v !== ''))
  const cidade = decodificar(pega('x-geo-cidade', 'cf-ipcity', 'cloudfront-viewer-city'))
  const uf = decodificar(pega('x-geo-regiao-cod', 'cf-region-code', 'cloudfront-viewer-country-region'), 6).toUpperCase()
  const regiao = decodificar(pega('x-geo-regiao', 'cf-region', 'cloudfront-viewer-country-region-name'))
  let pais = decodificar(pega('x-geo-pais', 'cf-ipcountry', 'cloudfront-viewer-country'), 4).toUpperCase()
  if (pais === 'XX' || pais === 'T1') pais = ''
  return { cidade, uf, regiao, pais }
}

const ESTADOS = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' }

/** Valida o corpo de POST /e. Devolve o item a gravar ou null. */
export function validarEvento(corpo, ua, lugar = {}, agora = new Date().toISOString(), hosts = SITE_HOSTS) {
  if (!corpo || typeof corpo !== 'object') return null
  if (!ua || ROBO.test(ua)) return null
  const tipo = limpar(corpo.t, 20)
  const visitante = limpar(corpo.v, 40)
  if (!TIPOS.has(tipo) || !/^[a-z0-9]{8,40}$/i.test(visitante)) return null
  const { dia } = horaLocal(agora)
  const utm = typeof corpo.u === 'object' && corpo.u ? corpo.u : {}
  const pagina = limpar(corpo.p, 120) || '/'
  if (!pagina.startsWith('/')) return null
  const item = {
    dia,
    em: `${agora}#${randomBytes(3).toString('hex')}`,
    tipo,
    visitante,
    pagina,
    contexto: limpar(corpo.c, 40),
    origem: origemDe(limpar(corpo.r, 300), {
      utm_source: limpar(utm.utm_source, 60),
      utm_medium: limpar(utm.utm_medium, 60),
      gclid: limpar(utm.gclid, 10),
      fbclid: limpar(utm.fbclid, 10),
    }, hosts),
    campanha: limpar(utm.utm_campaign, 80),
    aparelho: aparelhoDe(ua),
    sistema: sistemaDe(ua),
    navegador: navegadorDe(ua),
    novo: corpo.n === true,
    expiraEm: Math.floor(Date.parse(agora) / 1000) + TREZE_MESES,
  }
  const fonte = limpar(utm.utm_source, 60).toLowerCase()
  const meio = limpar(utm.utm_medium, 60).toLowerCase()
  if (fonte) item.fonte = fonte
  if (meio) item.meio = meio
  for (const k of ['cidade', 'uf', 'regiao', 'pais']) if (lugar[k]) item[k] = lugar[k]
  if (item.pais === 'BR' && item.uf && !item.regiao && ESTADOS[item.uf]) item.regiao = ESTADOS[item.uf]
  if (tipo === 'leitura') {
    item.segundos = Math.max(0, Math.min(3600, Math.round(Number(corpo.s) || 0)))
    item.rolagem = Math.max(0, Math.min(100, Math.round(Number(corpo.l) || 0)))
    if (!item.segundos) return null
  }
  if (tipo === 'visita') {
    const tela = limpar(corpo.w, 12)
    if (/^\d{3,4}x\d{3,4}$/.test(tela)) item.tela = tela
  }
  if (tipo === 'agendamento') {
    item.servico = limpar(corpo.s, 60)
    item.diaPedido = limpar(corpo.d, 10)
    item.horaPedido = limpar(corpo.h, 5)
  }
  return item
}

// ── Indicadores (testados) ─────────────────────────────────────────────────

const contar = (itens, chave) => {
  const m = new Map()
  for (const x of itens) {
    const k = typeof chave === 'function' ? chave(x) : x?.[chave]
    if (k === undefined || k === '' || k === null) continue
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([nome, total]) => ({ nome, total }))
}

const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const mediana = (xs) => {
  if (!xs.length) return 0
  const o = [...xs].sort((a, b) => a - b)
  const m = Math.floor(o.length / 2)
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2
}
const instante = (e) => Date.parse(e.em.split('#')[0])

export const lugarTexto = (e) => (e?.cidade ? `${e.cidade}${e.uf ? `/${e.uf}` : ''}${e.pais && e.pais !== 'BR' ? ` (${e.pais})` : ''}` : e?.pais ? `(${e.pais})` : '')

/**
 * Sessões: eventos de um visitante com menos de 30 minutos entre um e outro.
 * Cada sessão: páginas na ordem, contatos, início e fim.
 */
export function sessoes(eventos) {
  const por = new Map()
  for (const e of [...eventos].sort((a, b) => a.em.localeCompare(b.em))) {
    const lista = por.get(e.visitante) ?? []
    const atual = lista.at(-1)
    const t = instante(e)
    if (!atual || t - atual.fim > 30 * 60 * 1000) lista.push({ visitante: e.visitante, inicio: t, fim: t, paginas: [], contatos: 0, segundos: 0 })
    const s = lista.at(-1)
    s.fim = t
    if (e.tipo === 'visita') s.paginas.push(e.pagina)
    else if (CONTATOS.has(e.tipo)) s.contatos++
    else if (e.tipo === 'leitura') s.segundos += e.segundos ?? 0
    por.set(e.visitante, lista)
  }
  return [...por.values()].flat().filter((s) => s.paginas.length)
}

const FAIXAS_TEMPO = [[0, 10, 'menos de 10 s'], [10, 30, '10 a 30 s'], [30, 60, '30 s a 1 min'], [60, 180, '1 a 3 min'], [180, 1e9, 'mais de 3 min']]
const FAIXAS_ROLAGEM = [[0, 25, 'até 25%'], [25, 50, '25 a 50%'], [50, 75, '50 a 75%'], [75, 90, '75 a 90%'], [90, 101, 'até o fim (90% ou mais)']]
const faixas = (valores, tabela) => tabela.map(([de, ate, nome]) => ({ nome, total: valores.filter((v) => v >= de && v < ate).length }))

/** Indicadores de um período. `eventos` já filtrados pelo período. */
export function indicadores(eventos, dias, hojeIso = new Date().toISOString()) {
  const visitas = eventos.filter((e) => e.tipo === 'visita')
  const contatos = eventos.filter((e) => CONTATOS.has(e.tipo))
  const cliques = eventos.filter((e) => CLIQUES.includes(e.tipo))
  // Leituras somadas por visitante e página (sair e voltar para a aba manda mais de uma).
  const somadas = new Map()
  for (const l of eventos.filter((e) => e.tipo === 'leitura')) {
    const k = `${l.visitante} ${l.pagina}`
    const x = somadas.get(k) ?? { visitante: l.visitante, pagina: l.pagina, segundos: 0, rolagem: 0 }
    x.segundos += l.segundos ?? 0
    x.rolagem = Math.max(x.rolagem, l.rolagem ?? 0)
    somadas.set(k, x)
  }
  const leituras = [...somadas.values()]
  const exercicios = eventos.filter((e) => e.tipo === 'exercicio')
  const visitantes = new Set(visitas.map((e) => e.visitante))
  const quemContatou = new Set(contatos.map((e) => e.visitante))
  // Origem e lugar do visitante = os da primeira visita dele no período.
  const primeira = new Map()
  for (const v of [...visitas].sort((a, b) => a.em.localeCompare(b.em))) if (!primeira.has(v.visitante)) primeira.set(v.visitante, v)
  const pessoas = [...primeira.values()]
  const novos = new Set(visitas.filter((e) => e.novo).map((e) => e.visitante))

  const { dia: hoje } = horaLocal(hojeIso)
  const serie = []
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(Date.parse(`${hoje}T12:00:00Z`) - i * 86400000).toISOString().slice(0, 10)
    const doDia = eventos.filter((e) => e.dia === d)
    const vis = doDia.filter((e) => e.tipo === 'visita')
    const ponto = {
      dia: d,
      visitantes: new Set(vis.map((e) => e.visitante)).size,
      visitas: vis.length,
      contatos: doDia.filter((e) => CONTATOS.has(e.tipo)).length,
      pessoasContato: new Set(doDia.filter((e) => CONTATOS.has(e.tipo)).map((e) => e.visitante)).size,
    }
    for (const t of CLIQUES) ponto[t] = doDia.filter((e) => e.tipo === t).length
    serie.push(ponto)
  }

  const calor = Array.from({ length: 7 }, () => Array(24).fill(0))
  const calorContatos = Array.from({ length: 7 }, () => Array(24).fill(0))
  for (const v of visitas) {
    const { hora, semana } = horaLocal(v.em.split('#')[0])
    calor[semana][hora]++
  }
  for (const c of contatos) {
    const { hora, semana } = horaLocal(c.em.split('#')[0])
    calorContatos[semana][hora]++
  }
  const porHora = Array.from({ length: 24 }, (_, h) => calor.reduce((a, l) => a + l[h], 0))
  const porSemana = calor.map((l) => l.reduce((a, b) => a + b, 0))
  const contatosPorHora = Array.from({ length: 24 }, (_, h) => calorContatos.reduce((a, l) => a + l[h], 0))
  const contatosPorSemana = calorContatos.map((l) => l.reduce((a, b) => a + b, 0))

  // Sessões: entradas, saídas e quem saiu sem interagir.
  const ss = sessoes(eventos)
  const saidasMapa = new Map(contar(ss, (s) => s.paginas.at(-1)).map((x) => [x.nome, x.total]))
  const entradasSessao = new Map(contar(ss, (s) => s.paginas[0]).map((x) => [x.nome, x.total]))
  const rejeitadas = ss.filter((s) => s.paginas.length === 1 && !s.contatos && s.segundos < 10)
  const rejeicaoMapa = new Map(contar(rejeitadas, (s) => s.paginas[0]).map((x) => [x.nome, x.total]))

  // Leitura por página: tempo médio e quanto da página foi rolado.
  const porPagina = new Map()
  for (const l of leituras) {
    const p = porPagina.get(l.pagina) ?? { s: [], r: [] }
    p.s.push(l.segundos ?? 0)
    p.r.push(l.rolagem ?? 0)
    porPagina.set(l.pagina, p)
  }
  const vistas = contar(visitas, 'pagina')
  const entradasMapa = new Map(contar(pessoas, 'pagina').map((x) => [x.nome, x.total]))
  const cliquesMapa = new Map(contar(contatos.filter((c) => c.tipo === 'whatsapp'), 'pagina').map((x) => [x.nome, x.total]))
  const contatosMapa = new Map(contar(contatos, 'pagina').map((x) => [x.nome, x.total]))
  const leitura = vistas.slice(0, 40).map(({ nome, total }) => {
    const p = porPagina.get(nome)
    const quem = new Set(visitas.filter((e) => e.pagina === nome).map((e) => e.visitante))
    const chamaram = [...quem].filter((v) => quemContatou.has(v)).length
    const entradas = entradasSessao.get(nome) ?? 0
    return {
      nome, total,
      visitantes: quem.size,
      entradas: entradasMapa.get(nome) ?? 0,
      saidas: saidasMapa.get(nome) ?? 0,
      rejeicao: entradas ? (rejeicaoMapa.get(nome) ?? 0) / entradas : 0,
      whatsapp: cliquesMapa.get(nome) ?? 0,
      contatos: contatosMapa.get(nome) ?? 0,
      chamaram,
      taxa: quem.size ? chamaram / quem.size : 0,
      segundos: p ? Math.round(media(p.s)) : 0,
      rolagem: p ? Math.round(media(p.r)) : 0,
      leramTudo: p ? p.r.filter((r) => r >= 90).length / p.r.length : 0,
    }
  })

  // Desempenho por grupo (origem, canal, aparelho, campanha...): quantos
  // vieram, quantos chamaram, quanto leram.
  const segundosDe = new Map()
  for (const l of leituras) segundosDe.set(l.visitante, (segundosDe.get(l.visitante) ?? 0) + l.segundos)
  const paginasDe = new Map()
  for (const v of visitas) paginasDe.set(v.visitante, (paginasDe.get(v.visitante) ?? 0) + 1)
  const desempenho = (chave) => {
    const m = new Map()
    for (const p of pessoas) {
      const nome = chave(p)
      if (!nome) continue
      const o = m.get(nome) ?? { nome, visitantes: 0, chamaram: 0, segundos: 0, paginas: 0 }
      o.visitantes++
      if (quemContatou.has(p.visitante)) o.chamaram++
      o.segundos += segundosDe.get(p.visitante) ?? 0
      o.paginas += paginasDe.get(p.visitante) ?? 0
      m.set(nome, o)
    }
    return [...m.values()]
      .map((o) => ({ ...o, taxa: o.visitantes ? o.chamaram / o.visitantes : 0, segundos: o.visitantes ? Math.round(o.segundos / o.visitantes) : 0, paginas: o.visitantes ? o.paginas / o.visitantes : 0 }))
      .sort((a, b) => b.visitantes - a.visitantes)
  }
  const origensDetalhe = desempenho((p) => p.origem)

  // Funil: visitou → leu metade de alguma página → viu mais de uma página → chamou.
  const leuMetade = new Set(leituras.filter((l) => l.rolagem >= 50).map((l) => l.visitante))
  const maisDeUma = [...paginasDe.entries()].filter(([, n]) => n > 1).length
  const chamouWhats = new Set(contatos.filter((c) => c.tipo === 'whatsapp').map((c) => c.visitante))
  const funil = [
    { nome: 'Visitaram o site', total: visitantes.size },
    ...(leituras.length ? [{ nome: 'Leram metade de uma página', total: [...leuMetade].filter((v) => visitantes.has(v)).length }] : []),
    { nome: 'Viram mais de uma página', total: maisDeUma },
    { nome: 'Clicaram para falar', total: [...quemContatou].filter((v) => visitantes.has(v)).length },
  ]
  if (CONTATOS.has('whatsapp') && CONTATOS.size > 1) funil.push({ nome: 'Chamaram no WhatsApp', total: [...chamouWhats].filter((v) => visitantes.has(v)).length })

  // Quanto tempo até o contato: da primeira visita do período ao primeiro clique.
  const ateContato = []
  for (const v of quemContatou) {
    const p = primeira.get(v)
    const c = contatos.filter((x) => x.visitante === v).sort((a, b) => a.em.localeCompare(b.em))[0]
    if (p && c) ateContato.push(Math.max(0, (instante(c) - instante(p)) / 1000))
  }

  // Agora: visitantes com algum evento nos últimos 30 minutos.
  const meiaHora = new Date(Date.parse(hojeIso) - 30 * 60 * 1000).toISOString()
  const agoraVis = new Map()
  for (const e of eventos.filter((x) => x.em >= meiaHora && x.tipo === 'visita').sort((a, b) => a.em.localeCompare(b.em))) agoraVis.set(e.visitante, { pagina: e.pagina, origem: primeira.get(e.visitante)?.origem ?? e.origem, lugar: lugarTexto(primeira.get(e.visitante) ?? e) })

  const emGoias = pessoas.filter((p) => p.uf === 'GO').length
  const comLugar = pessoas.filter((p) => p.pais).length
  const noBrasil = pessoas.filter((p) => p.pais === 'BR').length
  const agendamentos = eventos.filter((e) => e.tipo === 'agendamento')

  const totais = {
    visitas: visitas.length,
    visitantes: visitantes.size,
    novos: novos.size,
    recorrentes: visitantes.size - novos.size,
    contatos: contatos.length,
    pessoasQueContataram: quemContatou.size,
    conversao: visitantes.size ? quemContatou.size / visitantes.size : 0,
    tempoMedio: Math.round(media(leituras.map((l) => l.segundos ?? 0))),
    rolagemMedia: Math.round(media(leituras.map((l) => l.rolagem ?? 0))),
    paginasPorVisitante: visitantes.size ? visitas.length / visitantes.size : 0,
    sessoes: ss.length,
    rejeicao: ss.length ? rejeitadas.length / ss.length : 0,
    duracaoSessao: Math.round(media(ss.map((s) => Math.max(s.segundos, (s.fim - s.inicio) / 1000)))),
    ateContato: Math.round(mediana(ateContato)),
    exercicios: exercicios.length,
    emGoias,
    noBrasil,
    comLugar,
  }
  for (const t of CLIQUES) totais[t] = eventos.filter((e) => e.tipo === t).length

  return {
    totais,
    contatosTipos: [...CONTATOS],
    serie,
    origensDetalhe,
    canais: desempenho((p) => canalDe(p.origem)),
    buscasIA: desempenho((p) => (/^(Busca|IA:|Outras buscas|Assistentes de IA)/.test(p.origem) ? p.origem : '')),
    porAparelho: desempenho((p) => p.aparelho),
    porRetorno: desempenho((p) => (novos.has(p.visitante) ? 'Primeira vez' : 'Já tinham vindo')),
    porCampanha: desempenho((p) => p.campanha || ''),
    porFonte: desempenho((p) => (p.fonte ? `${p.fonte}${p.meio ? ` / ${p.meio}` : ''}` : '')),
    porCidade: desempenho((p) => lugarTexto(p)).slice(0, 30),
    funil,
    agora: [...agoraVis.values()],
    retorno: [
      { nome: 'Primeira vez', total: novos.size },
      { nome: 'Já tinham vindo', total: visitantes.size - novos.size },
    ],
    porHora,
    porSemana,
    contatosPorHora,
    contatosPorSemana,
    calorContatos,
    origens: contar(pessoas, 'origem'),
    origensContato: contar(contatos, (c) => primeira.get(c.visitante)?.origem ?? c.origem),
    paginas: vistas.slice(0, 15),
    leitura,
    entradas: contar(ss, (s) => s.paginas[0]).slice(0, 15),
    saidas: contar(ss, (s) => s.paginas.at(-1)).slice(0, 15),
    tempoFaixas: faixas(leituras.map((l) => l.segundos), FAIXAS_TEMPO),
    rolagemFaixas: faixas(leituras.map((l) => l.rolagem), FAIXAS_ROLAGEM),
    ondeClicaram: contar(cliques, (c) => `${c.tipo} · ${c.contexto || c.pagina}`).slice(0, 15),
    tiposClique: contar(cliques, 'tipo'),
    aparelhos: contar(pessoas, 'aparelho'),
    sistemas: contar(pessoas, 'sistema'),
    navegadores: contar(pessoas, 'navegador'),
    telas: contar(visitas.filter((e) => e.tela), 'tela').slice(0, 10),
    campanhas: contar(visitas.filter((e) => e.campanha), 'campanha').slice(0, 10),
    cidades: contar(pessoas, lugarTexto).slice(0, 25),
    cidadesGoias: contar(pessoas.filter((p) => p.uf === 'GO'), 'cidade').slice(0, 20),
    estados: contar(pessoas.filter((p) => p.pais === 'BR'), (p) => p.regiao || p.uf).slice(0, 27),
    paises: contar(pessoas, 'pais').slice(0, 15),
    exercicios: contar(exercicios, 'contexto'),
    servicos: contar(agendamentos, 'servico'),
    horasPedidas: contar(agendamentos.filter((e) => e.horaPedido), 'horaPedido'),
    calor,
  }
}

/** Cada visitante do período, do mais recente ao mais antigo. */
export function listaVisitantes(eventos, limite = 500) {
  const por = new Map()
  for (const e of [...eventos].sort((a, b) => a.em.localeCompare(b.em))) {
    let v = por.get(e.visitante)
    if (!v) {
      v = { visitante: e.visitante, primeira: e.em.split('#')[0], ultima: '', origem: '', lugar: '', aparelho: '', sistema: '', navegador: '', novo: false, caminho: [], contatos: [], segundos: 0, exercicios: 0, dias: new Set() }
      por.set(e.visitante, v)
    }
    v.ultima = e.em.split('#')[0]
    v.dias.add(e.dia)
    if (e.tipo === 'visita') {
      if (!v.origem) {
        v.origem = e.origem
        v.lugar = lugarTexto(e)
        v.aparelho = e.aparelho
        v.sistema = e.sistema ?? ''
        v.navegador = e.navegador ?? ''
        v.campanha = e.campanha || undefined
      }
      if (e.novo) v.novo = true
      v.caminho.push({ em: v.ultima, pagina: e.pagina })
    } else if (CLIQUES.includes(e.tipo)) v.contatos.push({ em: v.ultima, tipo: e.tipo, contexto: e.contexto, ...(e.servico ? { servico: e.servico } : {}) })
    else if (e.tipo === 'leitura') v.segundos += e.segundos ?? 0
    else if (e.tipo === 'exercicio') v.exercicios++
  }
  return [...por.values()]
    .filter((v) => v.caminho.length)
    .sort((a, b) => b.ultima.localeCompare(a.ultima))
    .slice(0, limite)
    .map(({ dias, ...v }) => ({ ...v, dias: dias.size }))
}

// ── Sessão (JWT HS256 próprio) ─────────────────────────────────────────────

const b64 = (b) => Buffer.from(b).toString('base64url')
export function assinar(dados, segredo = SEGREDO, horas = SESSAO_HORAS) {
  const agora = Math.floor(Date.now() / 1000)
  const cab = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const corpo = b64(JSON.stringify({ ...dados, iat: agora, exp: agora + horas * 3600 }))
  const ass = createHmac('sha256', segredo).update(`${cab}.${corpo}`).digest('base64url')
  return `${cab}.${corpo}.${ass}`
}
export function verificar(token, segredo = SEGREDO) {
  if (!segredo) return null
  const [cab, corpo, ass] = String(token ?? '').split('.')
  if (!cab || !corpo || !ass) return null
  const esperado = createHmac('sha256', segredo).update(`${cab}.${corpo}`).digest()
  const recebido = Buffer.from(ass, 'base64url')
  if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) return null
  try {
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString())
    return typeof dados.exp === 'number' && dados.exp > Date.now() / 1000 ? dados : null
  } catch {
    return null
  }
}
export function hashSenha(senha, sal = randomBytes(16).toString('hex')) {
  return { sal, hash: scryptSync(senha, sal, 32).toString('hex') }
}
export function confere(senha, sal, hash) {
  if (!sal || !hash) return false
  const a = scryptSync(String(senha).slice(0, 200), sal, 32)
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Senha legível para passar por mensagem: 14 caracteres sem ambíguos. */
export function senhaAleatoria(n = 14) {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  // 256 % 55 ≠ 0: descarta os bytes que viciariam a distribuição.
  const out = []
  while (out.length < n) for (const b of randomBytes(n * 2)) if (b < 220 && out.length < n) out.push(letras[b % 55])
  return out.join('')
}

/** Origem aceita para POST /e? Sem cabeçalho Origin (alguns navegadores), aceita. */
export function origemAceita(origin, origens = ORIGENS) {
  if (!origens.length || !origin) return true
  try {
    return origens.includes(new URL(origin).host.toLowerCase())
  } catch {
    return false
  }
}

// ── HTTP + DynamoDB ────────────────────────────────────────────────────────

const CABECALHOS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store, max-age=0',
  pragma: 'no-cache',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
}
function resposta(status, corpo) {
  return { statusCode: status, headers: CABECALHOS, body: corpo === undefined ? '' : JSON.stringify(corpo) }
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

/* c8 ignore start — integração com a AWS */
let sdk
async function aws() {
  if (!sdk) {
    const ddb = await import('@aws-sdk/client-dynamodb')
    const util = await import('@aws-sdk/util-dynamodb')
    sdk = { cli: new ddb.DynamoDBClient({}), ...ddb, ...util }
  }
  return sdk
}

async function eventosDoPeriodo(dias) {
  const { cli, QueryCommand, unmarshall } = await aws()
  const { dia: hoje } = horaLocal(new Date().toISOString())
  const saida = []
  const consultas = []
  for (let i = 0; i < dias; i++) {
    const d = new Date(Date.parse(`${hoje}T12:00:00Z`) - i * 86400000).toISOString().slice(0, 10)
    consultas.push(
      (async () => {
        let inicio
        do {
          const r = await cli.send(
            new QueryCommand({
              TableName: TABELA_EVENTOS,
              KeyConditionExpression: 'dia = :d',
              ExpressionAttributeValues: { ':d': { S: d } },
              ExclusiveStartKey: inicio,
            }),
          )
          for (const it of r.Items ?? []) saida.push(unmarshall(it))
          inicio = r.LastEvaluatedKey
        } while (inicio)
      })(),
    )
  }
  await Promise.all(consultas)
  return saida
}

async function usuario(email) {
  if (!email) return null
  const { cli, GetItemCommand, unmarshall } = await aws()
  const r = await cli.send(new GetItemCommand({ TableName: TABELA_USUARIOS, Key: { email: { S: email } }, ConsistentRead: true }))
  return r.Item ? unmarshall(r.Item) : null
}

async function listarUsuarios() {
  const { cli, ScanCommand, unmarshall } = await aws()
  const r = await cli.send(new ScanCommand({ TableName: TABELA_USUARIOS }))
  return (r.Items ?? []).map((i) => unmarshall(i))
}

async function removerUsuario(email) {
  const { cli, DeleteItemCommand } = await aws()
  await cli.send(new DeleteItemCommand({ TableName: TABELA_USUARIOS, Key: { email: { S: email } } }))
}

const publico = (u) => ({ email: u.email, nome: u.nome ?? '', papel: u.papel ?? 'admin' })

async function salvarUsuario(u) {
  const { cli, PutItemCommand, marshall } = await aws()
  await cli.send(new PutItemCommand({ TableName: TABELA_USUARIOS, Item: marshall(u, { removeUndefinedValues: true }) }))
}

async function autenticado(evento) {
  const auth = evento.headers?.authorization ?? ''
  const dados = verificar(auth.replace(/^Bearer\s+/i, ''))
  if (!dados) return null
  const u = await usuario(dados.sub)
  return u && u.versao === dados.v ? u : null
}

function lerCorpo(evento) {
  const bruto = evento.isBase64Encoded ? Buffer.from(evento.body ?? '', 'base64').toString('utf8') : (evento.body ?? '')
  if (bruto.length > 4000) throw new Error('grande')
  const dados = JSON.parse(bruto || '{}')
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error('formato')
  return dados
}

export async function handler(evento) {
  const metodo = evento?.requestContext?.http?.method
  const rota = (evento?.rawPath ?? '/').replace(/^\/api(?=\/|$)/, '') || '/'
  const cab = evento?.headers ?? {}
  if (EXIGIR_PROXY && !viaProxy(cab)) return resposta(403, { erro: 'proxy' })
  if (metodo === 'OPTIONS') return { statusCode: 204, headers: CABECALHOS }
  if (metodo !== 'GET' && metodo !== 'POST') return resposta(405, { erro: 'metodo' })

  let corpo = {}
  if (metodo === 'POST') {
    try {
      corpo = lerCorpo(evento)
    } catch {
      return resposta(400, { erro: 'corpo' })
    }
  }

  if (metodo === 'POST' && rota === '/e') {
    if (!origemAceita(cab.origin)) return resposta(204)
    const item = validarEvento(corpo, cab['user-agent'], lugarDe(cab))
    if (item) {
      const { cli, PutItemCommand, marshall } = await aws()
      await cli.send(new PutItemCommand({ TableName: TABELA_EVENTOS, Item: marshall(item, { removeUndefinedValues: true }) }))
    }
    return resposta(204)
  }

  if (metodo === 'POST' && rota === '/login') {
    const email = limpar(corpo.email, 120).toLowerCase()
    const u = await usuario(email)
    const agora = Date.now()
    if (u?.bloqueadoAte && u.bloqueadoAte > agora) {
      await espera(400)
      return resposta(429, { erro: 'bloqueado', minutos: Math.ceil((u.bloqueadoAte - agora) / 60000) })
    }
    if (!u || !confere(String(corpo.senha ?? ''), u.sal, u.hash)) {
      if (u) {
        // Tentativas antigas (mais de 1 hora) não somam.
        if (u.ultimaFalha && agora - u.ultimaFalha > 3600 * 1000) u.tentativas = 0
        u.tentativas = (u.tentativas ?? 0) + 1
        u.ultimaFalha = agora
        if (u.tentativas >= MAX_TENTATIVAS) {
          u.bloqueios = (u.bloqueios ?? 0) + 1
          // 15 min, depois 30, 60... até 24 horas.
          u.bloqueadoAte = agora + Math.min(24 * 60, BLOQUEIO_MIN * 2 ** (u.bloqueios - 1)) * 60 * 1000
          u.tentativas = 0
        }
        await salvarUsuario(u)
      } else hashSenha('x') // mesmo custo com e-mail inexistente
      await espera(600 + Math.floor(Math.random() * 400))
      return resposta(401, { erro: 'credenciais' })
    }
    if (u.tentativas || u.bloqueios || u.bloqueadoAte) {
      Object.assign(u, { tentativas: 0, bloqueios: 0, bloqueadoAte: undefined, ultimaFalha: undefined })
    }
    u.ultimoLogin = new Date(agora).toISOString()
    await salvarUsuario(u)
    const horas = horasDoPapel(u.papel)
    return resposta(200, { token: assinar({ sub: u.email, v: u.versao }, SEGREDO, horas), horas, ...publico(u) })
  }

  const u = await autenticado(evento)
  if (!u) return resposta(401, { erro: 'sessao' })
  const dias = Math.min(90, Math.max(1, Number(evento.queryStringParameters?.dias ?? 30) || 30))

  if (metodo === 'GET' && rota === '/resumo') {
    const todos = await eventosDoPeriodo(dias * 2)
    const { dia: hoje } = horaLocal(new Date().toISOString())
    const corte = new Date(Date.parse(`${hoje}T12:00:00Z`) - (dias - 1) * 86400000).toISOString().slice(0, 10)
    const atual = todos.filter((e) => e.dia >= corte)
    const anterior = todos.filter((e) => e.dia < corte)
    const ant = indicadores(anterior, dias, new Date(Date.now() - dias * 86400000).toISOString())
    return resposta(200, {
      dias, geradoEm: new Date().toISOString(), ...indicadores(atual, dias),
      anterior: ant.totais,
      serieAnterior: ant.serie.map((x) => ({ dia: x.dia, visitantes: x.visitantes, contatos: x.contatos, visitas: x.visitas })),
      canaisAnterior: ant.canais.map(({ nome, visitantes, chamaram }) => ({ nome, visitantes, chamaram })),
    })
  }

  if (metodo === 'GET' && rota === '/visitantes') {
    return resposta(200, { dias, visitantes: listaVisitantes(await eventosDoPeriodo(dias)) })
  }

  if (metodo === 'GET' && rota === '/contatos') {
    const todos = await eventosDoPeriodo(dias)
    const primeira = new Map()
    for (const v of todos.filter((e) => e.tipo === 'visita').sort((a, b) => a.em.localeCompare(b.em)))
      if (!primeira.has(v.visitante)) primeira.set(v.visitante, v)
    const saida = todos
      .filter((e) => CLIQUES.includes(e.tipo))
      .sort((x, y) => y.em.localeCompare(x.em))
      .slice(0, 1000)
      .map((e) => ({
        em: e.em.split('#')[0], tipo: e.tipo, contato: CONTATOS.has(e.tipo), pagina: e.pagina, contexto: e.contexto, visitante: e.visitante,
        origem: primeira.get(e.visitante)?.origem ?? e.origem, lugar: lugarTexto(primeira.get(e.visitante) ?? e), aparelho: e.aparelho,
        ...(e.servico ? { servico: e.servico, diaPedido: e.diaPedido, horaPedido: e.horaPedido } : {}),
      }))
    return resposta(200, { dias, contatos: saida, tipos: [...CONTATOS] })
  }

  if (metodo === 'POST' && rota === '/senha') {
    if (!confere(String(corpo.atual ?? ''), u.sal, u.hash)) {
      await espera(600)
      return resposta(401, { erro: 'senha-atual' })
    }
    const nova = String(corpo.nova ?? '')
    if (nova.length < SENHA_MINIMA || nova.length > 200) return resposta(400, { erro: 'senha-curta' })
    Object.assign(u, hashSenha(nova), { versao: (u.versao ?? 1) + 1 })
    await salvarUsuario(u)
    return resposta(200, { token: assinar({ sub: u.email, v: u.versao }, SEGREDO, horasDoPapel(u.papel)) })
  }

  if (metodo === 'POST' && rota === '/sair-todos') {
    u.versao = (u.versao ?? 1) + 1
    await salvarUsuario(u)
    return resposta(200, { ok: true })
  }

  if (metodo === 'GET' && rota === '/eu') return resposta(200, { ...publico(u), horas: horasDoPapel(u.papel), contatos: [...CONTATOS] })

  // ── Usuários: só admin ──
  if (rota.startsWith('/usuarios')) {
    if ((u.papel ?? 'admin') !== 'admin') return resposta(403, { erro: 'permissao' })

    if (metodo === 'GET' && rota === '/usuarios') {
      const todos = (await listarUsuarios()).map((x) => ({ ...publico(x), ultimoLogin: x.ultimoLogin ?? '' })).sort((a, b) => a.email.localeCompare(b.email))
      return resposta(200, { usuarios: todos })
    }

    const email = limpar(corpo.email, 120).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return resposta(400, { erro: 'email' })

    if (metodo === 'POST' && rota === '/usuarios') {
      if (await usuario(email)) return resposta(409, { erro: 'existe' })
      const papel = PAPEIS.has(corpo.papel) ? corpo.papel : 'leitura'
      const senha = String(corpo.senha ?? '') || senhaAleatoria()
      if (senha.length < SENHA_MINIMA || senha.length > 200) return resposta(400, { erro: 'senha-curta' })
      await salvarUsuario({ email, nome: limpar(corpo.nome, 80), papel, versao: 1, tentativas: 0, ...hashSenha(senha) })
      return resposta(201, { email, senha })
    }

    const alvo = await usuario(email)
    if (!alvo) return resposta(404, { erro: 'nao-existe' })

    if (metodo === 'POST' && rota === '/usuarios/redefinir') {
      const senha = senhaAleatoria()
      Object.assign(alvo, hashSenha(senha), { versao: (alvo.versao ?? 1) + 1, tentativas: 0, bloqueios: 0, bloqueadoAte: undefined })
      await salvarUsuario(alvo)
      return resposta(200, { email, senha })
    }

    if (metodo === 'POST' && rota === '/usuarios/remover') {
      if (email === u.email) return resposta(400, { erro: 'si-mesmo' })
      await removerUsuario(email)
      return resposta(200, { email })
    }
  }

  return resposta(404, { erro: 'rota' })
}
/* c8 ignore stop */
