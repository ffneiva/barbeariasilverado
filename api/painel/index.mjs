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
 *   GET  /resumo     ?de=AAAA-MM-DD&ate=AAAA-MM-DD (dias de Brasília, até
 *                    MAX_DIAS) ou ?dias=N (os últimos N dias até hoje)
 *                    indicadores do período + período anterior (o mesmo
 *                    número de dias logo antes de `de`),
 *                    de onde vêm os contatos (contatosOrigem) e os últimos
 *                    contatos com a jornada (ultimosContatos)
 *   GET  /visitantes ?de=&ate= ou ?dias=…  cada visitante (anônimo) com o caminho dele
 *   GET  /contatos   ?de=&ate= ou ?dias=…  contatos (idas com clique para falar) com a
 *                    jornada inteira (jornadas), os números (agregados) e,
 *                    como antes, um item por clique (contatos)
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
 *   p  caminho da página    r  referrer da 1ª página da sessão (só o HOST é
 *      guardado, em `ref`; nunca o endereço completo)
 *   u  { utm_source, utm_medium, utm_campaign, gclid, gbraid, wbraid, msclkid,
 *      fbclid } (os ids vêm como '1'; só o nome da rede é guardado, em `clid`)
 *   c  contexto do clique (seção do botão)   w  tela "390x844" (visita)
 *   s  segundos visíveis (leitura) ou serviço (agendamento)
 *   l  % rolado (leitura)    d, h  dia e hora pedidos (agendamento)
 *   x  id aleatório da ida (sessão da aba), 6 a 24 letras/números → `sessao`
 *   k  nº da ida neste aparelho (1 a 9999) → `ida`
 *   f  dia da 1ª visita neste aparelho (AAAA-MM-DD) → `desde`
 *   Campos novos inválidos são descartados sem perder o evento.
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
 * aleatório gerado no navegador. Exercícios e formulários contam só o uso,
 * nunca o conteúdo. Da referência, só o host. TTL de 13 meses.
 *
 * Leitura: a origem é reclassificada a partir dos campos guardados
 * (classificar), para corrigir eventos antigos; idas com utm_source=teste...
 * ficam fora dos números. O desenho está em painel-comum/CONTATOS.md.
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
/** Só hora e dia da semana em Brasília, sem montar o texto do dia (mais rápido, para o mapa de calor). */
const horaSemana = (ms) => {
  const h = Math.floor((ms - 3 * 3600 * 1000) / 3600000)
  return { hora: ((h % 24) + 24) % 24, semana: ((Math.floor(h / 24) + 4) % 7 + 7) % 7 }
}

// ── Origem: de onde a pessoa veio ──────────────────────────────────────────
// Uma função pura, classificar(), usada NA GRAVAÇÃO (para preencher `origem`,
// que os painéis antigos leem) e de novo NA LEITURA, sobre os campos
// guardados, para que eventos antigos também saiam certos (ver CONTATOS.md).

/** IA pela fonte (utm_source): o ChatGPT põe utm_source=chatgpt.com nos links. */
const IA_FONTE = [
  [/chatgpt|openai/, 'ChatGPT'],
  [/perplexity/, 'Perplexity'],
  [/gemini|bard/, 'Gemini'],
  [/copilot/, 'Copilot'],
  [/claude|anthropic/, 'Claude'],
  [/deepseek/, 'DeepSeek'],
  [/meta\.ai|metaai/, 'Meta AI'],
  [/grok|(^|\.)x\.ai$/, 'Grok'],
  [/you\.com|phind|poe\.com|mistral|kagi/, 'outra'],
]
/** IA pelo host da referência. Vem antes do Google e do Bing. */
const IA_HOST = [
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, 'ChatGPT'],
  [/(^|\.)perplexity\.ai$/, 'Perplexity'],
  [/^gemini\.google\.|^bard\.google\./, 'Gemini'],
  [/^copilot\.|(^|\.)copilot\.microsoft\.com$|^edgeservices\.bing\.com$/, 'Copilot'],
  [/(^|\.)claude\.ai$/, 'Claude'],
  [/(^|\.)deepseek\.com$/, 'DeepSeek'],
  [/(^|\.)meta\.ai$/, 'Meta AI'],
  [/(^|\.)grok\.com$|(^|\.)x\.ai$/, 'Grok'],
  [/(^|\.)you\.com$|(^|\.)phind\.com$|(^|\.)poe\.com$|^chat\.mistral\.ai$|(^|\.)kagi\.com$/, 'outra'],
]
const acha = (tabela, s) => (s ? tabela.find(([re]) => re.test(s))?.[1] : undefined)
/** Meio pago (utm_medium), palavra inteira: "leads", "uploads" e "pagode" não são anúncio. */
const PAGO = /(^|[^a-z])(cpc|cpm|ppc|paid|pago|ads?|anuncios?|anúncios?|display|retarget(ing)?|remarketing|patrocinado)([^a-z]|$)|^paid/
const MARCA_PERFIL = /^(perfil|gbp|gmb|local|maps|organic|organico|orgânico)$/

/**
 * Host da referência, e só o host: minúsculo, sem www., até 80 caracteres.
 * `android-app://com.x/` vira `com.x`. Vazio se for do próprio site ou se não
 * der para ler. Nunca leva caminho, `?` nem `#`.
 */
export function hostDe(referrer, hosts = SITE_HOSTS) {
  const bruto = String(referrer ?? '').trim()
  if (!bruto) return ''
  let host = ''
  const app = /^android-app:\/\/([a-z0-9._-]+)/i.exec(bruto)
  if (app) host = app[1]
  else {
    try {
      host = new URL(bruto).hostname
    } catch {
      return ''
    }
  }
  host = host.toLowerCase().replace(/^www\./, '').replace(/\.$/, '').slice(0, 80)
  if (!/^[a-z0-9.-]+$/.test(host)) return ''
  if (hosts.some((h) => host === h || host.endsWith(`.${h}`))) return ''
  return host
}

/** Origem pelo host da referência (regra 11 do CONTATOS.md). */
function porHost(h) {
  const i = acha(IA_HOST, h)
  if (i) return `IA: ${i}`
  if (/^maps\.google\.|^maps\.app\.goo\.gl$|^com\.google\.android\.apps\.maps$/.test(h)) return 'Google Maps'
  if (/^com\.google\.android\.gm$|^mail\.google\.|^outlook\.|(^|\.)outlook\.(com|live\.com)$|^mail\.yahoo\.|^webmail\.|^mail\.|^com\.microsoft\.office\.outlook$/.test(h)) return 'E-mail'
  // Apps do Google que não são a busca: YouTube e Mensagens (SMS).
  if (/^com\.google\.android\.youtube/.test(h)) return 'YouTube'
  if (/^com\.google\.android\.apps\.messaging$|^com\.android\.mms$|^com\.samsung\.android\.messaging$/.test(h)) return 'SMS'
  // Busca: só google.<país> e os apps da busca. docs., sites., lens., news.
  // e business.google.com ficam como Outros sites.
  if (/^google\.[a-z.]+$|^com\.google\.android\.(googlequicksearchbox|apps\.searchlite)$/.test(h)) return 'Busca Google'
  if (/(^|\.)bing\.com$/.test(h)) return 'Busca Bing'
  if (/duckduckgo|(^|\.)yahoo\.|ecosia|yandex|search\.brave|startpage|qwant|baidu|(^|\.)ask\.com$/.test(h)) return 'Outras buscas'
  if (/instagram/.test(h)) return 'Instagram'
  if (/(^|\.)threads\.(net|com)$/.test(h)) return 'Threads'
  if (/facebook|(^|\.)fb\.(com|me)$|(^|\.)messenger\.com$|^com\.facebook\./.test(h)) return 'Facebook'
  if (/whatsapp|(^|\.)wa\.me$|(^|\.)wl\.co$/.test(h)) return 'WhatsApp'
  if (/youtube|youtu\.be/.test(h)) return 'YouTube'
  if (/tiktok/.test(h)) return 'TikTok'
  if (/linkedin|(^|\.)lnkd\.in$/.test(h)) return 'LinkedIn'
  if (/(^|\.)t\.co$|twitter|(^|\.)x\.com$/.test(h)) return 'X/Twitter'
  if (/doctoralia/.test(h)) return 'Doctoralia'
  if (/linktr|(^|\.)bio\.link$|beacons|lnk\.bio|linkbio/.test(h)) return 'Link da bio'
  return `Outro site (${h})`
}

/** Rótulos gravados por versões antigas que a leitura corrige. */
function legado(origem, navegador) {
  if (!origem || origem === 'Direto' || /^Link \(/.test(origem)) return null
  if (origem === 'Outro site (l.wl.co)' || origem === 'Outro site (wl.co)') return 'WhatsApp'
  if (origem === 'IA: Outra IA') return 'IA: outra'
  if (origem === 'Instagram/Facebook') {
    if (navegador === 'Instagram (app)') return 'Instagram'
    if (navegador === 'Facebook (app)') return 'Facebook'
  }
  const host = /^Outro site \((.+)\)$/.exec(origem)?.[1]
  if (host) return porHost(host)
  return origem
}

/**
 * Classifica a origem de uma ida. `x`: { ref (host; undefined em evento
 * antigo), fonte, meio, campanha, clid ('google' | 'microsoft' | 'meta'),
 * navegador, origem (a gravada, para eventos antigos) }.
 * Devolve { origem, canal, detalhe, teste }. As regras, na ordem, estão no
 * CONTATOS.md (seção 3); a primeira que bate vale.
 */
export function classificar(x = {}) {
  const fonte = String(x.fonte ?? '').toLowerCase().trim()
  const meio = String(x.meio ?? '').toLowerCase().trim()
  const campanha = String(x.campanha ?? '').toLowerCase().trim()
  const clid = x.clid ?? ''
  const ref = x.ref
  const pronto = (origem, detalhe = '') => ({ origem, canal: canalDe(origem), detalhe, teste: false })
  // 1. Ida de teste (links com utm_source=teste-...): fora dos números.
  if (/^teste/.test(fonte)) return { origem: 'Teste', canal: 'Teste', detalhe: fonte, teste: true }
  // Evento antigo marcado como anúncio pelo gclid/fbclid (não guardados): fica.
  if (ref === undefined && !clid && /^Anúncio/.test(x.origem ?? '')) return pronto(x.origem)
  const pago = PAGO.test(meio)
  // 2 a 4. Anúncios. fbclid sozinho NÃO é anúncio: o Instagram e o Facebook põem em todo link.
  if (clid === 'google' || (/google|adwords/.test(fonte) && pago)) return pronto('Anúncio Google')
  if (clid === 'microsoft' || (/bing|microsoft/.test(fonte) && pago)) return pronto('Anúncio Microsoft')
  if (pago && /instagram|^ig$|facebook|^fb$|meta/.test(fonte)) return pronto('Anúncio Meta')
  // 5. IA pela fonte. Vence o perfil e a bio: a pessoa clicou no assistente.
  const iaFonte = acha(IA_FONTE, fonte)
  if (iaFonte) {
    const perfil = /^(perfil-google|gbp|gmb)/.test(campanha) || /^(perfil|gbp|gmb|local|maps)$/.test(meio)
    return pronto(`IA: ${iaFonte}`, perfil ? 'link do Perfil do Google' : /bio/.test(`${meio} ${campanha}`) ? 'link da bio' : '')
  }
  // 6. Perfil do Google (a busca orgânica do Google nunca traz UTM).
  if (/perfil-google|google-?business|gbp|gmb|google-?maps|^maps$/.test(fonte) || /^(perfil-google|gbp|gmb)/.test(campanha) || (/^google(\.com)?$/.test(fonte) && MARCA_PERFIL.test(meio)))
    return pronto('Perfil do Google')
  // 7. Redes sociais pela fonte.
  if (/instagram|^ig$|^ig[-_]/.test(fonte)) return pronto('Instagram')
  if (/facebook|^fb$|^fb[-_]/.test(fonte)) return pronto('Facebook')
  if (/^meta$/.test(fonte)) return pronto('Instagram/Facebook')
  if (/threads/.test(fonte)) return pronto('Threads')
  if (/youtube|^yt$/.test(fonte)) return pronto('YouTube')
  if (/tiktok/.test(fonte)) return pronto('TikTok')
  if (/linkedin/.test(fonte)) return pronto('LinkedIn')
  if (/twitter|^x$/.test(fonte)) return pronto('X/Twitter')
  if (/linktree|linktr|bio-?link|beacons/.test(fonte)) return pronto('Link da bio')
  // 8 a 10. WhatsApp, e-mail, QR code.
  if (/whatsapp|^wa$|^zap/.test(fonte)) return pronto('WhatsApp')
  if (/e-?mail|newsletter|^mail/.test(fonte) || /^e-?mail$/.test(meio)) return pronto('E-mail')
  if (/^qr|qr-?code/.test(fonte) || /^qr/.test(meio)) return pronto('QR code')
  if (/doctoralia/.test(fonte)) return pronto('Doctoralia')
  // 11. Pela referência. Evento antigo (sem `ref`): o rótulo gravado, corrigido.
  if (ref) return pronto(porHost(ref))
  if (ref === undefined) {
    const antigo = legado(x.origem, x.navegador)
    if (antigo) return pronto(antigo)
  }
  // 12. Sem referência.
  if (x.navegador === 'Instagram (app)') return pronto('Instagram', 'aberto no app')
  if (x.navegador === 'Facebook (app)') return pronto('Facebook', 'aberto no app')
  if (clid === 'meta') return pronto('Instagram/Facebook')
  if (campanha) return pronto(`Campanha: ${String(x.campanha).trim()}`)
  if (fonte) return pronto(`Link (${fonte})`)
  return pronto('Direto')
}

/**
 * Origem a partir do referrer e das UTMs (compatível com a versão antiga).
 * `utm` aceita utm_source, utm_medium, utm_campaign e os ids de anúncio
 * (gclid, gbraid, wbraid, msclkid, fbclid).
 */
export function origemDe(referrer, utm = {}, hosts = SITE_HOSTS, navegador = '') {
  return classificar({ ref: hostDe(referrer, hosts), fonte: utm.utm_source, meio: utm.utm_medium, campanha: utm.utm_campaign, clid: clidDe(utm), navegador }).origem
}

/** Qual id de anúncio veio no link (só o nome da rede, nunca o valor). */
export function clidDe(utm = {}) {
  if (utm.gclid || utm.gbraid || utm.wbraid) return 'google'
  if (utm.msclkid) return 'microsoft'
  if (utm.fbclid) return 'meta'
  return ''
}

/** Grupo da origem, para comparar canais (busca, IA, redes, anúncio...). */
export function canalDe(origem = '') {
  if (/^Anúncio/.test(origem)) return 'Anúncios'
  if (/^Busca|Outras buscas/.test(origem)) return 'Buscadores'
  if (/^IA:|Assistentes de IA/.test(origem)) return 'Assistentes de IA'
  if (/Perfil do Google|Google Maps/.test(origem)) return 'Perfil do Google e Maps'
  if (/Instagram|Facebook|YouTube|TikTok|LinkedIn|X\/Twitter|Threads|Link da bio/.test(origem)) return 'Redes sociais'
  if (/^Campanha:|^Link \(|^QR code/.test(origem)) return 'Campanhas e links marcados'
  if (origem === 'WhatsApp') return 'WhatsApp'
  if (origem === 'Direto') return 'Direto'
  if (origem === 'Teste') return 'Teste'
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

/** Caminho do próprio site: uma barra e depois nada de outra barra nem de contrabarra. */
export const CAMINHO = /^\/(?![/\\])/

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
  // Caminho do próprio site: começa com uma barra só ("//outro.com" e "/\outro.com" abririam outro site).
  if (!CAMINHO.test(pagina)) return null
  const fonte = limpar(utm.utm_source, 60).toLowerCase()
  const meio = limpar(utm.utm_medium, 60).toLowerCase()
  const campanha = limpar(utm.utm_campaign, 80)
  const ref = hostDe(limpar(corpo.r, 300), hosts)
  const clid = clidDe({ gclid: limpar(utm.gclid, 10), gbraid: limpar(utm.gbraid, 10), wbraid: limpar(utm.wbraid, 10), msclkid: limpar(utm.msclkid, 10), fbclid: limpar(utm.fbclid, 10) })
  const navegador = navegadorDe(ua)
  const item = {
    dia,
    em: `${agora}#${randomBytes(3).toString('hex')}`,
    tipo,
    visitante,
    pagina,
    contexto: limpar(corpo.c, 40),
    origem: classificar({ ref, fonte, meio, campanha, clid, navegador }).origem,
    campanha,
    aparelho: aparelhoDe(ua),
    sistema: sistemaDe(ua),
    navegador,
    novo: corpo.n === true,
    expiraEm: Math.floor(Date.parse(agora) / 1000) + TREZE_MESES,
  }
  if (fonte) item.fonte = fonte
  if (meio) item.meio = meio
  // Só o host da referência (nunca o endereço completo) e qual rede de
  // anúncio marcou o link (nunca o valor do id). `ref` vai sempre, vazio
  // quando não há referência: é a marca de evento novo, que a leitura
  // reclassifica pelas regras atuais (sem ela, vale o rótulo gravado).
  item.ref = ref
  if (clid) item.clid = clid
  // Ida (sessão da aba), nº da ida e dia da 1ª visita neste aparelho.
  // Inválidos são descartados sem perder o evento.
  const sessao = limpar(corpo.x, 30).toLowerCase()
  if (/^[a-z0-9]{6,24}$/.test(sessao)) item.sessao = sessao
  const k = Number(corpo.k)
  if (Number.isInteger(k) && k >= 1 && k <= 9999) item.ida = k
  const desde = limpar(corpo.f, 10)
  // (fuso de quem visita: até 1 dia à frente de Brasília vira hoje)
  const amanha = new Date(Date.parse(`${dia}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(desde) && desde >= '2024-01-01' && desde <= amanha && !Number.isNaN(Date.parse(`${desde}T12:00:00Z`))) item.desde = desde > dia ? dia : desde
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
const semId = (em) => { const i = em.indexOf('#'); return i < 0 ? em : em.slice(0, i) }
const instante = (e) => Date.parse(semId(e.em))

export const lugarTexto = (e) => (e?.cidade ? `${e.cidade}${e.uf ? `/${e.uf}` : ''}${e.pais && e.pais !== 'BR' ? ` (${e.pais})` : ''}` : e?.pais ? `(${e.pais})` : '')

// ── Leitura: normalização, idas, crédito e jornadas (testadas) ─────────────

const NORMAIS = new WeakSet()
const cacheOrigem = new Map()
/**
 * Evento pronto para a leitura: origem reclassificada (classificar) com canal
 * e detalhe, e o mapa do coletor antigo (tipo exercicio com contexto
 * "mapa:onde") como tipo mapa, contexto "onde". Não muda o objeto recebido.
 * Idempotente.
 */
export function normalizar(e) {
  if (!e || NORMAIS.has(e)) return e
  const chave = [e.ref ?? '\u0000', e.fonte, e.meio, e.campanha, e.clid, e.navegador, e.origem].join('\u0001')
  let c = cacheOrigem.get(chave)
  if (!c) {
    c = classificar({ ref: e.ref, fonte: e.fonte, meio: e.meio, campanha: e.campanha, clid: e.clid, navegador: e.navegador, origem: e.origem })
    if (cacheOrigem.size > 5000) cacheOrigem.clear()
    cacheOrigem.set(chave, c)
  }
  const n = { ...e, origem: c.origem, canal: c.canal, detalhe: c.detalhe, teste: c.teste }
  if (e.tipo === 'exercicio' && /^mapa:/.test(e.contexto ?? '')) {
    n.tipo = 'mapa'
    n.contexto = e.contexto.slice(5)
  }
  NORMAIS.add(n)
  return n
}

/** Ordem do momento do evento (`em` é ISO, então a ordem do texto serve; sem localeCompare, que é lento). */
const porEm = (a, b) => (a.em < b.em ? -1 : a.em > b.em ? 1 : 0)
const ordenado = (xs) => {
  for (let i = 1; i < xs.length; i++) if (xs[i - 1].em > xs[i].em) return false
  return true
}

/** Eventos para os números: normalizados, sem as idas de teste e em ordem de tempo. */
export function preparar(eventos) {
  const xs = (eventos ?? []).map(normalizar).filter((e) => e && !e.teste)
  return ordenado(xs) ? xs : xs.sort(porEm)
}

const TRINTA_MIN = 30 * 60 * 1000
/**
 * Mesma `sessao` continua a mesma ida por até 6 horas sem evento: quem lê uma
 * página por mais de 30 minutos e depois clica não ganha uma ida nova (a
 * leitura só chega quando a aba some). O coletor já troca a sessão depois de
 * 30 minutos com a aba escondida.
 */
const SESSAO_MAX = 6 * 3600 * 1000
const iso = (e) => semId(e.em)
const diaMenos = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) - n * 86400000).toISOString().slice(0, 10)

// ── Período pedido ─────────────────────────────────────────────────────────
/**
 * Maior período aceito, em dias. O /resumo lê 2 × dias + 60 dias (um Query
 * do DynamoDB por dia, em paralelo), mas nunca além dos 13 meses do TTL
 * (DIAS_GUARDADOS): com 366, são no máximo ~460 consultas pequenas (os sites
 * gravam dezenas de eventos por dia), abaixo de 1 s e de 1 centavo por mil
 * aberturas. Um ano inteiro cabe ("Este ano", "12 meses").
 */
export const MAX_DIAS = 366
/** Dias que ainda existem na tabela (TTL de 396 dias, com 1 de folga). */
export const DIAS_GUARDADOS = 397
/** Dias de `de` a `ate`, contando os dois. */
export const diasEntre = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400000) + 1
const diaValido = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const t = Date.parse(`${s}T12:00:00Z`)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s
}
/**
 * O período de uma consulta: `?de=AAAA-MM-DD&ate=AAAA-MM-DD` (dias de
 * Brasília) ou, como antes, `?dias=N` (os últimos N dias até hoje). `ate` no
 * futuro (ou ausente) vira hoje. Devolve `{ de, ate, dias }` ou
 * `{ erro, mensagem }` (resposta 400).
 */
export function periodo(q = {}, hojeIso = new Date().toISOString()) {
  const { dia: hoje } = horaLocal(hojeIso)
  const temData = (q.de ?? '') !== '' || (q.ate ?? '') !== ''
  if (!temData) {
    const dias = Math.min(MAX_DIAS, Math.max(1, Math.floor(Number(q.dias ?? 30)) || 30))
    return { de: diaMenos(hoje, dias - 1), ate: hoje, dias }
  }
  const de = String(q.de ?? '')
  const ate0 = String(q.ate ?? '') || hoje
  if (!diaValido(de)) return { erro: 'data', mensagem: 'Data inicial (de) inválida: use AAAA-MM-DD.' }
  if (!diaValido(ate0)) return { erro: 'data', mensagem: 'Data final (ate) inválida: use AAAA-MM-DD.' }
  const ate = ate0 > hoje ? hoje : ate0
  if (de > ate) return { erro: 'periodo', mensagem: de > hoje ? 'A data inicial (de) está no futuro.' : 'A data inicial (de) é depois da final (ate).' }
  const dias = diasEntre(de, ate)
  if (dias > MAX_DIAS) return { erro: 'periodo', mensagem: `O período pode ter até ${MAX_DIAS} dias (pedido: ${dias}).` }
  return { de, ate, dias }
}
/** Aceita um número de dias (até hoje, como antes) ou um período `{ de, ate }`. */
function comoPeriodo(p, hojeIso) {
  const r = typeof p === 'number' ? periodo({ dias: p }, hojeIso) : periodo(p, hojeIso)
  if (r.erro) throw new Error(r.mensagem)
  return r
}
/**
 * Os dias que uma rota lê (AAAA-MM-DD, `de` e `ate`): /visitantes só o
 * período; /contatos o período e o histórico; /resumo também o período
 * anterior com o histórico dele (ver diasLidos).
 */
export function janelaLida(p, rota) {
  const antes = rota === 'resumo' ? p.dias + HISTORICO_DIAS : rota === 'contatos' ? HISTORICO_DIAS : 0
  return { de: diaMenos(p.de, antes), ate: p.ate }
}

/**
 * Idas ao site (sessões). Eventos do mesmo visitante com a mesma `sessao`
 * (aba do navegador; até 6 horas sem evento); sem `sessao` (eventos antigos),
 * a regra de sempre: menos de 30 minutos entre um evento e outro. A leitura conta a partir de
 * quando a página ficou visível (chega no fim, às vezes muito depois).
 * Cada ida: eventos, páginas, cliques, contatos, origem e lugar da 1ª página.
 */
export function idas(eventos) {
  const por = new Map()
  for (const e of ordenado(eventos) ? eventos : [...eventos].sort(porEm)) {
    const t = instante(e)
    const t0 = e.tipo === 'leitura' ? t - (e.segundos ?? 0) * 1000 : t
    let lista = por.get(e.visitante)
    if (!lista) por.set(e.visitante, (lista = []))
    const aberta = (x) => t0 - x.fim <= TRINTA_MIN
    let ida = e.sessao
      ? lista.findLast((x) => x.sessao === e.sessao && t0 - x.fim <= SESSAO_MAX) ?? lista.findLast((x) => aberta(x) && !x.sessao)
      : lista.at(-1) && aberta(lista.at(-1)) ? lista.at(-1) : undefined
    if (!ida) lista.push((ida = { visitante: e.visitante, sessao: e.sessao, inicio: t, fim: t, eventos: [] }))
    if (!ida.sessao && e.sessao) ida.sessao = e.sessao
    ida.fim = Math.max(ida.fim, t)
    ida.eventos.push(e)
  }
  const saida = []
  for (const lista of por.values())
    for (const ida of lista) {
      const ev = ida.eventos
      const visitas = ev.filter((e) => e.tipo === 'visita')
      const base = visitas[0] ?? ev.find((e) => e.tipo !== 'leitura') ?? ev[0]
      Object.assign(ida, {
        dia: ev[0].dia,
        origem: base.origem ?? 'Direto',
        canal: base.canal ?? canalDe(base.origem),
        detalhe: base.detalhe ?? '',
        campanha: base.campanha ?? '',
        fonte: base.fonte ?? '',
        meio: base.meio ?? '',
        ref: base.ref ?? '',
        aparelho: base.aparelho ?? '',
        sistema: base.sistema ?? '',
        navegador: base.navegador ?? '',
        lugar: lugarTexto(base),
        uf: base.uf ?? '',
        pais: base.pais ?? '',
        novo: ev.some((e) => e.novo),
        k: ev.find((e) => e.ida)?.ida,
        desde: ev.find((e) => e.desde)?.desde,
        paginas: visitas.map((e) => e.pagina),
        cliques: ev.filter((e) => CLIQUES.includes(e.tipo)),
        contatos: ev.filter((e) => CONTATOS.has(e.tipo)),
        segundos: ev.filter((e) => e.tipo === 'leitura').reduce((a, e) => a + (e.segundos ?? 0), 0),
      })
      // Ida só com leitura (a página ficou aberta e a leitura chegou tarde) não é ida.
      if (ida.paginas.length || ida.cliques.length) saida.push(ida)
    }
  return saida.sort((a, b) => a.inicio - b.inicio)
}

/**
 * Idas com número, crédito e ligação às anteriores do mesmo visitante.
 * - n / nMin: nº da ida (campo `ida` do coletor; senão contado na janela,
 *   "pelo menos" quando a 1ª ida conhecida já não era a primeira).
 * - credito: a ida que leva o crédito. A própria, ou, se ela for Direto, a
 *   anterior mais recente que não é Direto (último canal que não é Direto).
 */
export function analisar(eventos) {
  const todas = idas(preparar(eventos))
  const porVisitante = new Map()
  for (const i of todas) {
    const l = porVisitante.get(i.visitante) ?? []
    l.push(i)
    porVisitante.set(i.visitante, l)
  }
  const doEvento = new Map()
  for (const lista of porVisitante.values()) {
    let naoDireto = null
    let comK = null
    const primeiraNova = lista.findIndex((x) => x.novo)
    lista.forEach((ida, j) => {
      ida.j = j
      ida.lista = lista
      if (ida.k) comK = ida
      if (comK) [ida.n, ida.nMin] = [comK.k + (j - comK.j), false]
      else if (primeiraNova >= 0 && primeiraNova <= j) [ida.n, ida.nMin] = [j - primeiraNova + 1, false]
      else [ida.n, ida.nMin] = [j + 2, true]
      ida.credito = ida.canal !== 'Direto' || !naoDireto ? ida : naoDireto
      if (ida.canal !== 'Direto') naoDireto = ida
      for (const e of ida.eventos) doEvento.set(e, ida)
    })
  }
  return { idas: todas, porVisitante, doEvento }
}

const resumoIda = (x) => ({
  inicio: new Date(x.inicio).toISOString(),
  origem: x.origem,
  entrada: x.paginas[0] ?? x.cliques[0]?.pagina ?? '',
  paginas: x.paginas.slice(0, 12),
  segundos: x.segundos,
  cliques: x.cliques.map((c) => c.tipo),
})

/** A jornada de uma ida com contato. Só leva os campos da lista branca. */
function jornadaDe(ida) {
  const c0 = ida.contatos[0]
  const t0 = instante(c0)
  const passos = []
  const ultimaVisita = new Map()
  let i0 = -1
  for (const e of ida.eventos) {
    if (e.tipo === 'visita') {
      const p = { em: iso(e), t: 'visita', pagina: e.pagina, segundos: 0, rolagem: 0 }
      passos.push(p)
      ultimaVisita.set(e.pagina, p)
    } else if (e.tipo === 'leitura') {
      // A leitura chega quando a página some (muitas vezes depois do clique): soma na visita da página.
      const p = ultimaVisita.get(e.pagina)
      if (p) {
        p.segundos += e.segundos ?? 0
        p.rolagem = Math.max(p.rolagem, e.rolagem ?? 0)
      }
    } else if (CLIQUES.includes(e.tipo) || e.tipo === 'exercicio') {
      if (e === c0) i0 = passos.length
      passos.push({ em: iso(e), t: e.tipo, pagina: e.pagina, contexto: e.contexto ?? '', ...(e.servico ? { servico: e.servico } : {}) })
    }
  }
  passos.forEach((p, k) => {
    if (k > i0) p.depois = true
    // Tempo lendo ANTES do clique: a leitura chega inteira (às vezes com o
    // tempo depois do clique); limita ao intervalo até o passo seguinte.
    else if (k < i0 && p.t === 'visita') p.ateClique = Math.min(p.segundos, Math.max(0, Math.round((Date.parse(passos[k + 1].em) - Date.parse(p.em)) / 1000)))
  })
  const antes = passos.slice(0, i0).filter((p) => p.t === 'visita')
  // Até 40 passos, em volta do clique: até 30 antes dele e o resto depois.
  const ini = Math.max(0, i0 - 30)
  const lista = ida.lista
  const cred = ida.credito
  const primeira = lista[0]
  const anteriores = lista.slice(0, ida.j).reverse()
  const tem = ida.paginas.length > 0
  const j = {
    id: `${ida.visitante}-${Math.floor(ida.inicio / 1000)}`,
    visitante: ida.visitante,
    em: iso(c0),
    tipos: [...new Set(ida.contatos.map((c) => c.tipo))],
    // Sem dia e hora do pedido: junto do histórico, ajudariam a reconhecer a pessoa na agenda.
    cliques: ida.cliques.map((c) => ({ em: iso(c), tipo: c.tipo, pagina: c.pagina, contexto: c.contexto ?? '', ...(c.servico ? { servico: c.servico } : {}) })),
    origem: cred.origem,
    canal: cred.canal,
    detalhe: cred.detalhe,
    atribuicao: cred === ida ? 'ida' : 'anterior',
    campanha: cred.campanha,
    fonte: cred.fonte,
    meio: cred.meio,
    ref: cred.ref,
    entrada: ida.paginas[0] ?? c0.pagina,
    paginaClique: c0.pagina,
    contextoClique: c0.contexto ?? '',
    paginasAntes: antes.length,
    segundosAntes: antes.reduce((a, p) => a + (p.ateClique ?? 0), 0),
    ateContato: tem ? Math.max(0, Math.round((t0 - ida.inicio) / 1000)) : 0,
    ida: ida.n,
    idaMinima: ida.nMin,
    novo: ida.n === 1 && !ida.nMin,
    lugar: ida.lugar,
    uf: ida.uf,
    pais: ida.pais,
    aparelho: ida.aparelho,
    sistema: ida.sistema,
    navegador: ida.navegador,
    passos: passos.slice(ini, ini + 40),
    anteriores: anteriores.slice(0, 10).map(resumoIda),
    anterioresTotal: anteriores.length,
  }
  if (cred !== ida) j.origemIda = ida.origem
  if (primeira !== ida && primeira.origem !== cred.origem) j.origemPrimeira = primeira.origem
  // Da 1ª ida ao contato: exato só quando a 1ª ida está na janela lida.
  if (ida.j > 0) {
    j.ateContatoTotal = Math.max(0, Math.round((t0 - primeira.inicio) / 1000))
    if (primeira.n !== 1 || primeira.nMin) j.ateContatoTotalMinimo = true
  }
  if (ida.desde) j.desde = ida.desde
  else if (ida.j > 0) [j.desde, j.desdeMinimo] = [primeira.dia, true]
  if (passos.length > 40) j.passosTotal = passos.length
  if (ini) j.passosOmitidos = ini
  return j
}

/** Chaves que uma jornada pode ter (o teste de privacidade confere). */
export const CHAVES_JORNADA = new Set(['id', 'visitante', 'em', 'tipos', 'cliques', 'origem', 'canal', 'detalhe', 'atribuicao', 'origemIda', 'origemPrimeira', 'campanha', 'fonte', 'meio', 'ref', 'entrada', 'paginaClique', 'contextoClique', 'paginasAntes', 'segundosAntes', 'ateContato', 'ateContatoTotal', 'ateContatoTotalMinimo', 'ida', 'idaMinima', 'novo', 'desde', 'desdeMinimo', 'lugar', 'uf', 'pais', 'aparelho', 'sistema', 'navegador', 'passos', 'passosTotal', 'passosOmitidos', 'anteriores', 'anterioresTotal'])
/** Chaves de cada passo, de cada clique e de cada ida anterior (o teste confere). */
export const CHAVES_PASSO = new Set(['em', 't', 'pagina', 'segundos', 'rolagem', 'ateClique', 'contexto', 'servico', 'depois'])
export const CHAVES_CLIQUE = new Set(['em', 'tipo', 'pagina', 'contexto', 'servico'])
export const CHAVES_ANTERIOR = new Set(['inicio', 'origem', 'entrada', 'paginas', 'segundos', 'cliques'])
export const CHAVES_ANTERIOR_RESUMO = new Set(['total', 'inicio', 'origem', 'paginas'])

/**
 * Contatos: idas com pelo menos um clique de contato (CONTATOS) cujo 1º
 * clique caiu entre os dias `de` e `ate` (AAAA-MM-DD, Brasília). `eventos`
 * inclui o histórico (para crédito, idas anteriores e nº da ida). Dois cliques
 * na mesma ida são UM contato. Da mais recente para a mais antiga.
 */
export function jornadas(eventos, de = '', ate = '9999-12-31', analise = analisar(eventos)) {
  return analise.idas
    .filter((i) => i.contatos.length && i.contatos[0].dia >= de && i.contatos[0].dia <= ate)
    .map(jornadaDe)
    .sort((a, b) => porEm(b, a))
}

/**
 * Idas que entram no denominador das taxas de um período: as que começaram
 * nele e as que começaram antes (23h50) com o 1º contato nele (0h10). Assim
 * todo contato do período tem a sua ida contada.
 */
export function idasDoPeriodo(idasTodas, de, ate) {
  const dentro = (d) => d >= de && d <= ate
  return idasTodas.filter((i) => dentro(i.dia) || (i.contatos.length > 0 && dentro(i.contatos[0].dia)))
}

/** Dias de histórico antes do período, para o crédito, as idas anteriores e o nº da ida. */
export const HISTORICO_DIAS = 60
/**
 * Quantos dias cada rota lê. /contatos: o período e o histórico. /resumo: o
 * período, o anterior e o histórico de CADA um (o mesmo do /contatos), para o
 * mesmo contato sair igual nas duas abas e o anterior ter a mesma base.
 */
export const diasLidos = (dias, rota) => (rota === 'resumo' ? 2 * dias : dias) + HISTORICO_DIAS
/** Eventos de um período com o histórico dele (`de` e `ate`, AAAA-MM-DD). */
const comHistorico = (ev, de, ate) => {
  const ini = diaMenos(de, HISTORICO_DIAS)
  return ev.filter((e) => e.dia >= ini && e.dia <= ate)
}

const rotuloIda = (n, min) => (n === 1 && !min ? 'Primeira visita' : n === 2 && !min ? '2ª visita' : n >= 3 ? '3ª visita ou mais' : 'Já tinha vindo')
const um = (x) => Math.round(x * 10) / 10

function agrupar(js, ids, fj, fi, ant = []) {
  const m = new Map()
  const pega = (nome) => {
    if (!m.has(nome)) m.set(nome, { nome, contatos: 0, pessoas: new Set(), idas: 0, ate: [], antes: [], anterior: 0 })
    return m.get(nome)
  }
  const chaves = (x, f) => [...new Set([].concat(f(x) ?? []))].filter((k) => k !== '' && k !== undefined && k !== null)
  for (const i of ids) for (const k of chaves(i, fi)) pega(k).idas++
  for (const j of js)
    for (const k of chaves(j, fj)) {
      const g = pega(k)
      g.contatos++
      g.pessoas.add(j.visitante)
      if (j.paginasAntes) g.ate.push(j.ateContato)
      g.antes.push(j.paginasAntes)
    }
  for (const j of ant) for (const k of chaves(j, fj)) pega(k).anterior++
  return [...m.values()]
    .map((g) => ({ nome: g.nome, contatos: g.contatos, pessoas: g.pessoas.size, idas: g.idas, taxa: g.idas ? g.contatos / g.idas : 0, ateContato: Math.round(mediana(g.ate)), paginasAntes: um(media(g.antes)), contatosAnterior: g.anterior }))
    .sort((a, b) => b.contatos - a.contatos || b.idas - a.idas)
}

/**
 * Números dos contatos de um período. `js`: jornadas do período; `ids`:
 * idas do período (idasDoPeriodo: denominador das taxas, com o mesmo
 * crédito); `jsAnt` e `idsAnt`: o mesmo do período anterior, para comparar.
 */
export function agregadosContatos(js, ids, jsAnt = [], idsAnt = []) {
  const comVisita = js.filter((j) => j.paginasAntes > 0)
  const ate = comVisita.map((j) => j.ateContato)
  // Só os valores exatos (a 1ª ida está na janela lida); "pelo menos" puxaria a mediana para baixo.
  const voltaram = js.filter((j) => j.ateContatoTotal !== undefined && !j.ateContatoTotalMinimo).map((j) => j.ateContatoTotal)
  const cr = (i) => i.credito ?? i
  const porOrigem = agrupar(js, ids, (j) => j.origem, (i) => cr(i).origem, jsAnt)
  const canalDaOrigem = new Map([...ids.map((i) => [cr(i).origem, cr(i).canal]), ...js.map((j) => [j.origem, j.canal])])
  for (const o of porOrigem) o.canal = canalDaOrigem.get(o.nome) ?? canalDe(o.nome)
  const botoes = new Map()
  for (const j of js) {
    const k = `${j.tipos[0]}|${j.paginaClique}|${j.contextoClique}`
    const b = botoes.get(k) ?? { tipo: j.tipos[0], pagina: j.paginaClique, contexto: j.contextoClique, total: 0 }
    b.total++
    botoes.set(k, b)
  }
  const caminhos = new Map()
  for (const j of js) {
    const pags = []
    for (const p of j.passos) {
      if (p.depois || p.t !== 'visita') continue
      if (pags.at(-1) !== p.pagina) pags.push(p.pagina)
    }
    const c = { paginas: pags.slice(-3), mais: pags.length > 3 || !!j.passosOmitidos, tipo: j.tipos[0], total: 0 }
    const k = JSON.stringify([c.paginas, c.mais, c.tipo])
    const x = caminhos.get(k) ?? c
    x.total++
    caminhos.set(k, x)
  }
  const tipos = new Map()
  for (const j of js) for (const t of j.tipos) tipos.set(t, (tipos.get(t) ?? 0) + 1)
  return {
    totais: {
      contatos: js.length,
      pessoas: new Set(js.map((j) => j.visitante)).size,
      idas: ids.length,
      taxa: ids.length ? js.length / ids.length : 0,
      contatosAnterior: jsAnt.length,
      idasAnterior: idsAnt.length,
      taxaAnterior: idsAnt.length ? jsAnt.length / idsAnt.length : 0,
      ateContatoMediana: Math.round(mediana(ate)),
      ateContatoMedia: Math.round(media(ate)),
      // Sobre TODOS os contatos (quem não teve a entrada registrada conta como "não").
      naPrimeiraPagina: js.length ? comVisita.filter((j) => j.paginasAntes === 1).length / js.length : 0,
      naPrimeiraIda: js.length ? js.filter((j) => j.novo).length / js.length : 0,
      jaTinhamVindo: js.length ? js.filter((j) => !j.novo).length / js.length : 0,
      creditoAnterior: js.filter((j) => j.atribuicao === 'anterior').length,
      idasAteContato: um(media(js.filter((j) => !j.idaMinima).map((j) => j.ida))),
      decidiramMediana: Math.round(mediana(voltaram)),
      decidiramBase: voltaram.length,
    },
    porOrigem,
    porCanal: agrupar(js, ids, (j) => j.canal, (i) => cr(i).canal, jsAnt),
    // Os dois lados com a mesma regra da jornada (sem visita, a página do clique).
    porEntrada: agrupar(js, ids, (j) => j.entrada, (i) => i.paginas[0] ?? i.contatos[0]?.pagina).slice(0, 15),
    porPaginaClique: agrupar(js, ids, (j) => j.paginaClique, (i) => (i.contatos[0] ? [...i.paginas, i.contatos[0].pagina] : i.paginas)).slice(0, 15),
    porBotao: [...botoes.values()].sort((a, b) => b.total - a.total).slice(0, 15),
    porTipo: [...tipos].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total),
    porRetorno: agrupar(js, ids, (j) => rotuloIda(j.ida, j.idaMinima), (i) => rotuloIda(i.n, i.nMin)),
    porAparelho: agrupar(js, ids, (j) => j.aparelho, (i) => i.aparelho),
    porCidade: agrupar(js, ids, (j) => j.lugar, (i) => i.lugar).filter((g) => g.contatos).slice(0, 10),
    caminhos: [...caminhos.values()].sort((a, b) => b.total - a.total).slice(0, 10),
  }
}

/** Jornada curta para o Resumo: sem as idas anteriores completas. */
function jornadaCurta(j) {
  const { anteriores, ...resto } = j
  const ultima = anteriores[0]
  return { ...resto, ...(ultima ? { anterioresResumo: { total: j.anterioresTotal, inicio: ultima.inicio, origem: ultima.origem, paginas: ultima.paginas.length } } : {}) }
}

/**
 * Tudo o que GET /resumo devolve. `todos`: eventos dos últimos
 * diasLidos(dias, 'resumo') dias: o período e o anterior, cada um com o seu
 * histórico de HISTORICO_DIAS (o mesmo que o /contatos usa).
 */
export function resumoCompleto(todos, per, hojeIso = new Date().toISOString()) {
  const { de: corte, ate: hoje, dias } = comoPeriodo(per, hojeIso)
  const fimAnt = diaMenos(corte, 1)
  const corteAnt = diaMenos(corte, dias)
  const ev = preparar(todos)
  // Cada período analisado com a própria janela de histórico.
  const an = analisar(comHistorico(ev, corte, hoje))
  const anAnt = analisar(comHistorico(ev, corteAnt, fimAnt))
  const atual = ev.filter((e) => e.dia >= corte && e.dia <= hoje)
  const anterior = ev.filter((e) => e.dia >= corteAnt && e.dia <= fimAnt)
  // As idas já montadas servem aos indicadores (não monta de novo).
  const base = indicadores(atual, dias, hojeIso, an.idas.filter((i) => i.dia >= corte && i.dia <= hoje), hoje)
  const ant = indicadores(anterior, dias, hojeIso, anAnt.idas.filter((i) => i.dia >= corteAnt && i.dia <= fimAnt), fimAnt)
  const js = jornadas(null, corte, hoje, an)
  const jsAnt = jornadas(null, corteAnt, fimAnt, anAnt)
  const ids = idasDoPeriodo(an.idas, corte, hoje)
  const contatosOrigem = agregadosContatos(js, ids, jsAnt, idasDoPeriodo(anAnt.idas, corteAnt, fimAnt))
  // Contatos e idas por dia, para a faísca da taxa (mesma base da tabela).
  const porDia = new Map(base.serie.map((d) => [d.dia, { dia: d.dia, contatos: 0, idas: 0 }]))
  for (const j of js) { const d = porDia.get(horaLocal(j.em).dia); if (d) d.contatos++ }
  for (const i of ids) { const d = porDia.get(i.dia); if (d) d.idas++ }
  return {
    dias, de: corte, ate: hoje, anteriorDe: corteAnt, anteriorAte: fimAnt, geradoEm: hojeIso, ...base,
    serieContatos: [...porDia.values()],
    origensContato: contatosOrigem.porOrigem.map((o) => ({ nome: o.nome, total: o.contatos })),
    anterior: ant.totais,
    serieAnterior: ant.serie.map((x) => ({ dia: x.dia, visitantes: x.visitantes, contatos: x.contatos, visitas: x.visitas })),
    canaisAnterior: ant.canais.map(({ nome, visitantes, chamaram }) => ({ nome, visitantes, chamaram })),
    contatosOrigem,
    ultimosContatos: js.slice(0, 8).map(jornadaCurta),
  }
}

/**
 * Tudo o que GET /contatos devolve. `todos`: eventos dos últimos
 * diasLidos(dias, 'contatos') dias (o período e o histórico). `contatos` (um
 * por clique) fica como antes, para os painéis antigos, mas com a origem da
 * ida em que a pessoa clicou.
 */
export function contatosCompleto(todos, per, hojeIso = new Date().toISOString(), limite = 500) {
  const { de: corte, ate: hoje, dias } = comoPeriodo(per, hojeIso)
  const ev = comHistorico(preparar(todos), corte, hoje)
  const an = analisar(ev)
  const js = jornadas(null, corte, hoje, an)
  const cliques = ev
    .filter((e) => e.dia >= corte && e.dia <= hoje && CLIQUES.includes(e.tipo))
    .reverse()
    .slice(0, 1000)
    .map((e) => {
      const ida = an.doEvento.get(e)
      return {
        em: iso(e), tipo: e.tipo, contato: CONTATOS.has(e.tipo), pagina: e.pagina, contexto: e.contexto ?? '', visitante: e.visitante,
        origem: ida?.credito.origem ?? e.origem, lugar: ida?.lugar ?? lugarTexto(e), aparelho: e.aparelho,
        ...(e.servico ? { servico: e.servico, diaPedido: e.diaPedido, horaPedido: e.horaPedido } : {}),
      }
    })
  return {
    dias, de: corte, ate: hoje,
    tipos: [...CONTATOS],
    contatos: cliques,
    jornadas: js.slice(0, limite),
    ...(js.length > limite ? { jornadasTotal: js.length } : {}),
    agregados: agregadosContatos(js, idasDoPeriodo(an.idas, corte, hoje)),
  }
}

/**
 * Sessões (compatível com a versão antiga): as idas com alguma página vista,
 * com o número de cliques de contato.
 */
export function sessoes(eventos) {
  return idas(preparar(eventos))
    .filter((s) => s.paginas.length)
    .map((s) => ({ visitante: s.visitante, inicio: s.inicio, fim: s.fim, paginas: s.paginas, contatos: s.contatos.length, segundos: s.segundos }))
}

const FAIXAS_TEMPO = [[0, 10, 'menos de 10 s'], [10, 30, '10 a 30 s'], [30, 60, '30 s a 1 min'], [60, 180, '1 a 3 min'], [180, 1e9, 'mais de 3 min']]
const FAIXAS_ROLAGEM = [[0, 25, 'até 25%'], [25, 50, '25 a 50%'], [50, 75, '50 a 75%'], [75, 90, '75 a 90%'], [90, 101, 'até o fim (90% ou mais)']]
const faixas = (valores, tabela) => tabela.map(([de, ate, nome]) => ({ nome, total: valores.filter((v) => v >= de && v < ate).length }))

/**
 * Indicadores de um período. `eventos` já filtrados pelo período. `idasProntas`
 * (opcional): as idas do período já montadas por analisar(), para não montar de novo.
 */
export function indicadores(brutos, dias, hojeIso = new Date().toISOString(), idasProntas, fim = horaLocal(hojeIso).dia) {
  const eventos = preparar(brutos)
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
  for (const v of visitas) if (!primeira.has(v.visitante)) primeira.set(v.visitante, v) // já em ordem (preparar)
  const pessoas = [...primeira.values()]
  const novos = new Set(visitas.filter((e) => e.novo).map((e) => e.visitante))

  const serie = []
  const porDia = new Map()
  for (const e of eventos) {
    const l = porDia.get(e.dia)
    if (l) l.push(e)
    else porDia.set(e.dia, [e])
  }
  for (let i = dias - 1; i >= 0; i--) {
    const d = diaMenos(fim, i)
    const doDia = porDia.get(d) ?? []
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
    const { hora, semana } = horaSemana(instante(v))
    calor[semana][hora]++
  }
  for (const c of contatos) {
    const { hora, semana } = horaSemana(instante(c))
    calorContatos[semana][hora]++
  }
  const porHora = Array.from({ length: 24 }, (_, h) => calor.reduce((a, l) => a + l[h], 0))
  const porSemana = calor.map((l) => l.reduce((a, b) => a + b, 0))
  const contatosPorHora = Array.from({ length: 24 }, (_, h) => calorContatos.reduce((a, l) => a + l[h], 0))
  const contatosPorSemana = calorContatos.map((l) => l.reduce((a, b) => a + b, 0))

  // Sessões (idas): entradas, saídas e quem saiu sem interagir.
  const todasIdas = idasProntas ?? idas(eventos)
  const ss = todasIdas.filter((s) => s.paginas.length).map((s) => ({ ...s, contatos: s.contatos.length }))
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

  // Quanto tempo até o contato: da 1ª página da ida ao 1º clique, DENTRO da ida.
  const ateContato = todasIdas.filter((s) => s.paginas.length && s.contatos.length).map((s) => Math.max(0, (instante(s.contatos[0]) - s.inicio) / 1000))

  // Agora: visitantes com algum evento nos últimos 30 minutos.
  const meiaHora = new Date(Date.parse(hojeIso) - 30 * 60 * 1000).toISOString()
  const agoraVis = new Map()
  for (const e of eventos.filter((x) => x.em >= meiaHora && x.tipo === 'visita')) agoraVis.set(e.visitante, { pagina: e.pagina, origem: primeira.get(e.visitante)?.origem ?? e.origem, lugar: lugarTexto(primeira.get(e.visitante) ?? e) })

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
  for (const e of preparar(eventos)) {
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
    .sort((a, b) => (a.ultima < b.ultima ? 1 : a.ultima > b.ultima ? -1 : 0))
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

/** Eventos dos dias `de` a `ate` (um Query por dia; dias além do TTL não são lidos). */
async function eventosDoPeriodo({ de, ate }) {
  const { cli, QueryCommand, unmarshall } = await aws()
  const { dia: hoje } = horaLocal(new Date().toISOString())
  const inicio0 = de > diaMenos(hoje, DIAS_GUARDADOS) ? de : diaMenos(hoje, DIAS_GUARDADOS)
  const saida = []
  const consultas = []
  for (let i = 0, n = diasEntre(inicio0, ate); i < n; i++) {
    const d = diaMenos(ate, i)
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
  if (metodo === 'GET' && (rota === '/resumo' || rota === '/visitantes' || rota === '/contatos')) {
    const agoraIso = new Date().toISOString()
    const p = periodo(evento.queryStringParameters ?? {}, agoraIso)
    if (p.erro) return resposta(400, p)
    if (rota === '/resumo') {
      // O período e o anterior, cada um com o seu histórico (o mesmo do /contatos).
      return resposta(200, resumoCompleto(await eventosDoPeriodo(janelaLida(p, 'resumo')), p, agoraIso))
    }
    if (rota === '/visitantes') {
      return resposta(200, { dias: p.dias, de: p.de, ate: p.ate, visitantes: listaVisitantes(await eventosDoPeriodo(p)) })
    }
    // O período e o histórico (HISTORICO_DIAS).
    return resposta(200, contatosCompleto(await eventosDoPeriodo(janelaLida(p, 'contatos')), p, agoraIso))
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
