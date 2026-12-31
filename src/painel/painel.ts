// Painel canônico (/painel/): quem visitou o site, de onde veio, o que leu e
// quem clicou para falar. Dados anônimos da API (painel-comum/index.mjs).
//
// Fonte única: _infra-sites/painel-comum/front/painel.ts. NÃO edite no site:
// o que é de cada site fica em ./config.ts (nome, endereço da API, nomes das
// páginas, cores). Sincronizar: bash _infra-sites/painel-comum/sincronizar.sh.
//
// Segurança: TUDO o que vem da API e entra em innerHTML passa por esc()
// (página, campanha e contexto são enviados pelo navegador do visitante).
// Os tooltips leem atributos data-* e escrevem com textContent.
import './painel.css'
import { CONFIG } from './config'
import type { ContextoAba } from './config-tipo'

// ── Tipos ──────────────────────────────────────────────────────────────────
type Item = { nome: string; total: number }
type Totais = Record<string, number>
type Dia = { dia: string; visitantes: number; visitas: number; contatos: number; pessoasContato?: number } & Record<string, number | string>
type Grupo = { nome: string; visitantes: number; chamaram: number; taxa: number; segundos: number; paginas: number }
type Pagina = { nome: string; total: number; visitantes: number; entradas: number; saidas?: number; rejeicao?: number; whatsapp: number; contatos?: number; chamaram?: number; taxa?: number; segundos: number; rolagem: number; leramTudo?: number }
type Resumo = {
  dias: number; geradoEm: string; totais: Totais; anterior: Totais; contatosTipos?: string[]
  serie: Dia[]; serieAnterior: { dia: string; visitantes: number; contatos: number; visitas?: number }[]
  origensDetalhe: Grupo[]; canais?: Grupo[]; canaisAnterior?: { nome: string; visitantes: number; chamaram: number }[]
  buscasIA?: Grupo[]; porAparelho?: Grupo[]; porRetorno?: Grupo[]; porCampanha?: Grupo[]; porFonte?: Grupo[]; porCidade?: Grupo[]
  funil: Item[]; agora: { pagina: string; origem: string; lugar: string }[]; retorno: Item[]
  porHora: number[]; porSemana: number[]; contatosPorHora?: number[]; contatosPorSemana?: number[]; calor: number[][]; calorContatos: number[][]
  leitura: Pagina[]; entradas?: Item[]; saidas?: Item[]; tempoFaixas?: Item[]; rolagemFaixas?: Item[]
  ondeClicaram: Item[]; tiposClique?: Item[]; aparelhos: Item[]; sistemas: Item[]; navegadores?: Item[]; telas?: Item[]; campanhas: Item[]
  cidades: Item[]; cidadesGoias: Item[]; estados: Item[]; paises: Item[]; exercicios: Item[]; servicos?: Item[]; horasPedidas?: Item[]
}
type Clique = { em: string; tipo: string; contexto: string; servico?: string }
type Visitante = {
  visitante: string; primeira: string; ultima: string; origem: string; lugar: string; aparelho: string; sistema: string; navegador?: string
  campanha?: string; novo: boolean; dias: number; segundos: number; exercicios: number
  caminho: { em: string; pagina: string }[]; contatos: Clique[]
}
type Contato = { em: string; tipo: string; contato?: boolean; pagina: string; contexto: string; visitante: string; origem: string; lugar: string; aparelho: string; servico?: string; diaPedido?: string; horaPedido?: string }
type Eu = { email: string; nome: string; papel: string; horas?: number }
type Usuario = Eu & { ultimoLogin?: string }
/** resumo, visitantes, contatos, usuarios, conta ou o id de uma aba extra (CONFIG.abas). */
type Aba = string

// ── Configuração do site ───────────────────────────────────────────────────
const P = CONFIG.prefixo
const CHAVE_TOKEN = `${P}.painel.token`
const CHAVE_DIAS = `${P}.painel.dias`
const CHAVE_NAO_CONTAR = CONFIG.chaveNaoContar ?? `${P}.nao-contar`
const FOCO = CONFIG.regiaoFoco ?? { uf: 'GO', nome: 'Goiás' }
const PRINCIPAL = CONFIG.principal ?? 'whatsapp'
const TIPOS: Record<string, { nome: string; acao: string }> = {
  whatsapp: { nome: 'WhatsApp', acao: 'Chamou no WhatsApp' },
  instagram: { nome: 'Instagram', acao: 'Abriu o Instagram' },
  telefone: { nome: 'Ligação', acao: 'Tocou para ligar' },
  email: { nome: 'E-mail', acao: 'Tocou no e-mail' },
  mapa: { nome: 'Como chegar', acao: 'Abriu o mapa' },
  agendamento: { nome: 'Pedido de horário', acao: 'Pediu um horário' },
  formulario: { nome: 'Formulário', acao: 'Enviou o formulário' },
  clique: { nome: 'Outro clique', acao: 'Clicou' },
  ...(CONFIG.tipos ?? {}),
}
const nomeTipo = (t: string) => TIPOS[t]?.nome ?? t
const acaoTipo = (t: string) => TIPOS[t]?.acao ?? t

// ── Formatação ─────────────────────────────────────────────────────────────
const app = document.getElementById('app')!
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const num = (n: number) => Math.round(n || 0).toLocaleString('pt-BR')
const dec = (n: number, d = 1) => (n || 0).toLocaleString('pt-BR', { maximumFractionDigits: d })
const pct = (n: number, d = 1) => `${((n || 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: d })}%`
const tempo = (s: number) => (!s ? '0 s' : s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')} min`)
const TZ = 'America/Sao_Paulo'
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const diaCurto = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const diaLongo = (d: string) => `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${diaCurto(d)}`
const pagina = (p: string) => CONFIG.paginas?.[p] ?? CONFIG.nomePagina?.(p) ?? p
const CONTEXTOS: Record<string, string> = {
  topo: 'botão do topo', rodape: 'rodapé', lateral: 'lateral do texto', final: 'convite no fim da página', texto: 'meio do texto', inicio: 'abertura',
  flutuante: 'botão flutuante', menu: 'menu', contato: 'seção de contato', ...(CONFIG.contextos ?? {}),
}
const contexto = (c: string) => CONTEXTOS[c] ?? pagina(c)
const PAISES: Record<string, string> = { BR: 'Brasil', PT: 'Portugal', US: 'Estados Unidos', GB: 'Reino Unido', CA: 'Canadá', DE: 'Alemanha', IE: 'Irlanda', JP: 'Japão', ES: 'Espanha', IT: 'Itália', FR: 'França', AU: 'Austrália', AR: 'Argentina', PY: 'Paraguai', CH: 'Suíça', NL: 'Holanda', BE: 'Bélgica', UY: 'Uruguai', CL: 'Chile', MX: 'México' }
const pais = (n: string) => PAISES[n] ?? n

// ── Estado ─────────────────────────────────────────────────────────────────
const guardado = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
let token = guardado(CHAVE_TOKEN) ?? ''
let eu: Eu | null = null
let dias = Number(guardado(CHAVE_DIAS)) || 7
// Endereço #aba ou #aba/subcaminho (as abas extras usam o subcaminho: #gestao/clientes).
function lerHash() {
  let h = location.hash.slice(1)
  try { h = decodeURIComponent(h) } catch { /* segue */ }
  const [a, ...resto] = h.split('/')
  return { aba: a, sub: resto.join('/') }
}
let aba: Aba = lerHash().aba
let sub = lerHash().sub
const PAPEIS_PADRAO = [{ valor: 'leitura', rotulo: 'Só vê os números', curto: 'só vê os números' }, { valor: 'admin', rotulo: 'Administra (inclui usuários)', curto: 'administra' }]
const PAPEIS = CONFIG.papeis ?? PAPEIS_PADRAO
const papelCurto = (p?: string) => PAPEIS.find((x) => x.valor === (p || 'admin'))?.curto ?? p ?? ''
const abaExtra = (a: Aba) => CONFIG.abas?.find((x) => x.id === a && x.papeis.includes(eu?.papel || 'admin'))
let ultimo: Resumo | null = null
let calorModo: 'visitas' | 'contatos' = 'visitas'
const filtrosV = { busca: '', origem: '', soChamou: false, soFoco: false, limite: 50 }
let filtroCanal = ''
let visitantesCache: Visitante[] = []
let contatosCache: Contato[] = []
let atualizador = 0

async function api<T>(rota: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`${CONFIG.api}${rota}`, {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    cache: 'no-store',
  })
  const dados = r.status === 204 ? {} : await r.json().catch(() => ({}))
  if (r.status === 401 && rota !== '/login' && rota !== '/senha') { sair('Sua sessão terminou. Entre de novo.'); throw new Error('sessao') }
  if (!r.ok) throw Object.assign(new Error((dados as { erro?: string }).erro ?? 'erro'), { status: r.status, dados })
  return dados as T
}
function guardarToken(t: string) { token = t; try { localStorage.setItem(CHAVE_TOKEN, t) } catch { /* segue */ } }
function sair(msg = '') { token = ''; eu = null; clearInterval(atualizador); try { localStorage.removeItem(CHAVE_TOKEN) } catch { /* segue */ } telaLogin(msg) }

// ── Tooltip único ──────────────────────────────────────────────────────────
// Qualquer elemento com data-tip (valor, em destaque) e data-tip-l (rótulo,
// pode ter várias linhas com \n) mostra o tooltip no hover, no foco e no toque.
const tip = document.createElement('div')
tip.className = 'tip'
tip.setAttribute('role', 'tooltip')
tip.hidden = true
document.body.append(tip)
function posicionar(x: number, y: number, lado: boolean) {
  const r = tip.getBoundingClientRect()
  const left = lado ? Math.min(innerWidth - r.width - 8, Math.max(8, x + 16 + r.width > innerWidth - 8 ? x - r.width - 16 : x + 16)) : Math.min(innerWidth - r.width - 8, Math.max(8, x - r.width / 2))
  const top = lado ? Math.min(innerHeight - r.height - 8, Math.max(8, y - r.height / 2)) : y - r.height - 12 < 8 ? y + 18 : y - r.height - 12
  tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
}
function mostrarTip(valor: string, rotulo: string, x: number, y: number) {
  tip.replaceChildren()
  if (valor) { const b = document.createElement('strong'); b.textContent = valor; tip.append(b) }
  if (rotulo) { const s = document.createElement('span'); s.textContent = rotulo; tip.append(s) }
  tip.hidden = false
  posicionar(x, y, false)
}
function mostrarTipLinhas(titulo: string, linhas: { cor?: string; v: string; l: string }[], x: number, y: number) {
  tip.replaceChildren()
  const t = document.createElement('span'); t.className = 'tip-titulo'; t.textContent = titulo; tip.append(t)
  for (const ln of linhas) {
    const row = document.createElement('span'); row.className = 'tip-linha'
    const k = document.createElement('i'); if (ln.cor) k.style.background = ln.cor; else k.className = 'sem'
    const b = document.createElement('strong'); b.textContent = ln.v
    const s = document.createElement('em'); s.textContent = ln.l
    row.append(k, b, s); tip.append(row)
  }
  tip.hidden = false
  posicionar(x, y, true)
}
const esconderTip = () => { tip.hidden = true }
const alvoTip = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('[data-tip],[data-tip-l]')
document.addEventListener('pointermove', (e) => {
  if ((e.target as Element).closest?.('[data-cruz]')) return
  const el = alvoTip(e)
  if (el) mostrarTip(el.dataset.tip ?? '', el.dataset.tipL ?? '', e.clientX, e.clientY)
  else if (!tip.hidden) esconderTip()
})
document.addEventListener('pointerdown', (e) => {
  if ((e.target as Element).closest?.('[data-cruz]')) return
  const el = alvoTip(e)
  if (el && e.pointerType !== 'mouse') mostrarTip(el.dataset.tip ?? '', el.dataset.tipL ?? '', e.clientX, e.clientY)
})
document.addEventListener('focusin', (e) => {
  const el = alvoTip(e)
  if (!el) return
  const r = el.getBoundingClientRect()
  mostrarTip(el.dataset.tip ?? '', el.dataset.tipL ?? '', r.left + r.width / 2, r.top)
})
document.addEventListener('focusout', esconderTip)
addEventListener('scroll', esconderTip, { passive: true })

// ── Login ──────────────────────────────────────────────────────────────────
function telaLogin(msg = '') {
  app.innerHTML = `
  <main class="login">
    <p class="marca">${esc(CONFIG.nome)} <span>painel</span></p>
    <h1>Entrar</h1>
    <form data-login>
      <label class="campo">E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label class="campo">Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      <button class="botao" type="submit">Entrar</button>
      <p class="erro" role="alert">${esc(msg)}</p>
    </form>
  </main>`
  app.querySelector<HTMLFormElement>('[data-login]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const b = (e.target as HTMLFormElement).querySelector('button')!
    b.disabled = true; b.textContent = 'Entrando…'
    try {
      const r = await api<{ token: string } & Eu>('/login', { email: f.get('email'), senha: f.get('senha') })
      guardarToken(r.token); eu = { email: r.email, nome: r.nome, papel: r.papel, horas: r.horas }
      montar()
    } catch (err) {
      const x = err as { status?: number; dados?: { minutos?: number } }
      const min = x.dados?.minutos
      telaLogin(x.status === 429 ? `Muitas tentativas erradas. Espere ${min ? `${min} minuto(s)` : 'alguns minutos'} e tente de novo.` : 'E-mail ou senha não conferem.')
    }
  })
}

// ── Estrutura ──────────────────────────────────────────────────────────────
const PERIODOS: [number, string][] = [[1, 'Hoje'], [7, '7 dias'], [14, '14 dias'], [30, '30 dias'], [90, '90 dias']]
function intervalo() {
  if (dias === 1) return 'hoje'
  const f = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' })
  return `${f(new Date(Date.now() - (dias - 1) * 86400000))} a ${f(new Date())}`
}

function montar() {
  const papel = eu?.papel || 'admin'
  const inicial = CONFIG.abaInicial?.[papel]
  const extras = (CONFIG.abas ?? []).filter((x) => x.papeis.includes(papel)).map((x) => [x.id, x.nome] as [Aba, string])
  // A aba inicial do papel vem primeiro; as outras extras, depois de Contatos.
  const abas: [Aba, string][] = [...extras.filter(([a]) => a === inicial), ['resumo', 'Resumo'], ['visitantes', 'Visitantes'], ['contatos', 'Contatos'], ...extras.filter(([a]) => a !== inicial), ...(papel === 'admin' ? [['usuarios', 'Usuários'] as [Aba, string]] : []), ['conta', 'Conta']]
  if (!abas.some(([a]) => a === aba)) { aba = inicial && abas.some(([a]) => a === inicial) ? inicial : 'resumo'; sub = '' }
  const comPeriodo = aba === 'resumo' || aba === 'visitantes' || aba === 'contatos'
  app.innerHTML = `
  <header class="cab">
    <div class="cab-linha">
      <p class="marca"><a href="/" target="_blank" rel="noopener">${esc(CONFIG.nome)}</a> <span>painel</span></p>
      <nav class="abas" aria-label="Seções do painel">${abas.map(([a, t]) => `<button type="button" data-aba="${a}"${a === aba ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>
    </div>
    ${comPeriodo ? `<div class="filtros">
      <div class="segmentos" role="radiogroup" aria-label="Período">${PERIODOS.map(([d, t]) => `<button type="button" role="radio" aria-checked="${d === dias}" data-dias="${d}">${t}</button>`).join('')}</div>
      <span class="intervalo">${intervalo()}</span>
      <span class="atualizado" data-atualizado></span>
      <button type="button" class="botao-icone" data-atualizar aria-label="Atualizar agora" data-tip-l="Atualizar agora"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>` : ''}
  </header>
  <main class="conteudo" data-conteudo><p class="carregando">Carregando…</p></main>`
  app.querySelectorAll<HTMLButtonElement>('[data-aba]').forEach((b) => b.addEventListener('click', () => { aba = b.dataset.aba as Aba; sub = ''; history.replaceState(null, '', `#${aba}`); montar() }))
  app.querySelectorAll<HTMLButtonElement>('[data-dias]').forEach((b) => b.addEventListener('click', () => {
    dias = Number(b.dataset.dias); try { localStorage.setItem(CHAVE_DIAS, String(dias)) } catch { /* segue */ }
    app.querySelectorAll<HTMLButtonElement>('[data-dias]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    app.querySelector('.intervalo')!.textContent = intervalo()
    filtrosV.limite = 50
    carregar()
  }))
  app.querySelector('[data-atualizar]')?.addEventListener('click', () => carregar())
  clearInterval(atualizador)
  atualizador = window.setInterval(() => { if (document.visibilityState === 'visible' && aba === 'resumo') carregar(true) }, 120000)
  carregar()
}

/** O que uma aba extra recebe do painel (ver config-tipo.ts, ContextoAba). */
function contextoAba(): ContextoAba {
  return {
    api: CONFIG.api, token: () => token, eu: eu!, sub,
    navegar: (s, substituir = false) => {
      const h = `#${aba}${s ? `/${s}` : ''}`
      if (!substituir) { location.hash = h; return }
      history.replaceState(null, '', h); sub = s; carregar()
    },
    sair,
    util: { esc, num, dec, pct, bloco, tabela, delta, info, baixarCsv, diaCurto, diaLongo },
  }
}
// Voltar e avançar do navegador dentro de uma aba extra (#gestao/clientes ↔ #gestao).
// Só age quando a aba de origem ou de destino é extra: sem abas extras, nada muda.
addEventListener('hashchange', () => {
  if (!eu) return
  const h = lerHash()
  if (!abaExtra(h.aba) && !abaExtra(aba)) return
  if (h.aba !== aba) { aba = h.aba || 'resumo'; sub = h.sub; montar() }
  else if (h.sub !== sub) { sub = h.sub; carregar() }
})

async function carregar(silencioso = false) {
  esconderTip()
  const alvo = app.querySelector<HTMLElement>('[data-conteudo]')!
  // Recarregar mantém o quadro anterior, só esmaecido (sem pular o layout).
  if (alvo.children.length && !alvo.querySelector('.carregando')) alvo.classList.add('recarregando')
  else if (!silencioso) alvo.innerHTML = '<p class="carregando">Carregando…</p>'
  try {
    if (aba === 'resumo') { ultimo = await api<Resumo>(`/resumo?dias=${dias}`); alvo.innerHTML = resumo(ultimo); ligarResumo(alvo) }
    else if (aba === 'visitantes') { visitantesCache = (await api<{ visitantes: Visitante[] }>(`/visitantes?dias=${dias}`)).visitantes; telaVisitantes(alvo) }
    else if (aba === 'contatos') { contatosCache = (await api<{ contatos: Contato[] }>(`/contatos?dias=${dias}`)).contatos; telaContatos(alvo) }
    else if (abaExtra(aba)) await (await abaExtra(aba)!.carregar()).default(alvo, contextoAba())
    else if (aba === 'usuarios') await usuarios(alvo)
    else conta(alvo)
    const at = app.querySelector('[data-atualizado]')
    if (at) at.textContent = `atualizado às ${hora(new Date().toISOString())}`
  } catch (err) {
    if ((err as Error).message !== 'sessao') alvo.innerHTML = '<p class="erro">Não foi possível carregar. Confira a internet e toque em atualizar.</p>'
  } finally {
    alvo.classList.remove('recarregando')
  }
}

// ── Peças de gráfico ───────────────────────────────────────────────────────
const COR = { v: 'var(--serie-1)', c: 'var(--serie-2)', ant: 'var(--anterior)' }

/** Ticks redondos para o eixo y. */
function ticks(max: number) {
  if (max <= 4) return Array.from({ length: Math.max(1, max) + 1 }, (_, i) => i)
  const bruto = max / 4
  const mag = 10 ** Math.floor(Math.log10(bruto))
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= bruto)!
  const out: number[] = []
  for (let v = 0; v <= max + passo * 0.001; v += passo) out.push(Math.round(v))
  if (out.at(-1)! < max) out.push(Math.round(out.at(-1)! + passo))
  return out
}

function info(texto: string) {
  return `<button type="button" class="info" aria-label="O que é isto: ${esc(texto)}" data-tip-l="${esc(texto)}">?</button>`
}

function delta(atual: number, anterior: number, bomSobe = true, fmt: (n: number) => string = num) {
  if (!anterior && !atual) return '<span class="delta neutro">sem mudança</span>'
  if (!anterior) return '<span class="delta neutro" tabindex="0" data-tip-l="No período anterior: 0">antes: 0</span>'
  const d = (atual - anterior) / anterior
  if (Math.abs(d) < 0.005) return `<span class="delta neutro" tabindex="0" data-tip-l="No período anterior: ${esc(fmt(anterior))}">igual</span>`
  const bom = d > 0 === bomSobe
  return `<span class="delta ${bom ? 'bom' : 'ruim'}" tabindex="0" data-tip-l="No período anterior: ${esc(fmt(anterior))}&#10;Agora: ${esc(fmt(atual))}"><span aria-hidden="true">${d > 0 ? '▲' : '▼'}</span> ${dec(Math.abs(d) * 100, 0)}%</span>`
}

function faisca(valores: number[], cor = COR.v) {
  if (valores.length < 2) return ''
  const W = 120, H = 30, max = Math.max(1e-9, ...valores)
  const x = (i: number) => (i * W) / (valores.length - 1)
  const y = (v: number) => H - 3 - (v / max) * (H - 6)
  const d = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  return `<svg class="faisca" viewBox="-4 -4 ${W + 8} ${H + 8}" aria-hidden="true"><path d="${d}" style="stroke:${cor}"/><circle cx="${x(valores.length - 1).toFixed(1)}" cy="${y(valores.at(-1)!).toFixed(1)}" r="3.5" style="fill:${cor}"/></svg>`
}

// Gráficos desenhados na largura real (texto dos eixos sempre com 11px de verdade).
function largura() {
  const m = Math.min(48, Math.max(16, innerWidth * 0.04))
  return Math.round(Math.min(1240, document.documentElement.clientWidth) - 2 * m)
}
const metade = () => (innerWidth <= 760 ? largura() : Math.round((largura() - 48) / 2))
const GL = { W: 760, H: 240, L: 34, R: 10, T: 12, B: 26 }
function escalaLinha(r: Resumo) {
  const s = r.serie, ant = r.serieAnterior
  const max = Math.max(1, ...s.map((d) => d.visitantes), ...ant.map((d) => d.visitantes))
  const tk = ticks(max), top = tk.at(-1)!
  const x = (i: number) => GL.L + (i * (GL.W - GL.L - GL.R)) / Math.max(1, s.length - 1)
  const y = (v: number) => GL.T + (1 - v / top) * (GL.H - GL.T - GL.B)
  return { tk, x, y }
}

/** Linha (visitantes) com área, período anterior e cruz que acompanha o ponteiro. */
function graficoLinha(r: Resumo) {
  const s = r.serie, ant = r.serieAnterior
  GL.W = largura(); GL.H = innerWidth <= 760 ? 200 : 260
  const { W, H, L, R, T, B } = GL
  const { tk, x, y } = escalaLinha(r)
  const linha = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const lv = linha(s.map((d) => d.visitantes))
  const area = `${lv}L${x(s.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`
  const passo = Math.max(1, Math.ceil(s.length / Math.max(3, Math.floor(W / 90))))
  const grade = tk.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text x="${L - 8}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${num(t)}</text>`).join('')
  const rot = s.map((d, i) => ((i % passo === 0 && s.length - 1 - i >= passo * 0.6) || i === s.length - 1 ? `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${diaCurto(d.dia)}</text>` : '')).join('')
  const fim = s.at(-1)!
  return `<div class="grafico-caixa">
    <svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Visitantes por dia no período. Use as setas para percorrer os dias." data-cruz="linha">
      <g class="g-grade">${grade}</g><g class="g-eixo">${rot}</g>
      <path class="g-ant" d="${linha(ant.map((d) => d.visitantes))}"/>
      <path class="g-area" d="${area}"/><path class="g-linha" d="${lv}"/>
      <circle class="g-fim" cx="${x(s.length - 1).toFixed(1)}" cy="${y(fim.visitantes).toFixed(1)}" r="4.5"/>
      <text class="g-rotulo-fim" x="${(x(s.length - 1) - 8).toFixed(1)}" y="${(y(fim.visitantes) - 10).toFixed(1)}" text-anchor="end">${num(fim.visitantes)}</text>
      <line class="g-cruz" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>
      <circle class="g-cruz-ponto" r="5" visibility="hidden"/>
      <rect class="g-alvo" x="${L}" y="0" width="${W - L - R}" height="${H}"/>
    </svg></div>
    <p class="legenda"><span><i class="k-linha"></i>visitantes por dia</span><span><i class="k-linha k-ant"></i>período anterior (${r.dias} dias antes)</span></p>`
}

/** Caminho de uma coluna com cantos de 4px só no topo (base reta). */
function coluna(x: number, y: number, w: number, h: number, arredonda: boolean) {
  const r = arredonda ? Math.min(4, w / 2, h) : 0
  return `M${x.toFixed(1)},${(y + h).toFixed(1)}V${(y + r).toFixed(1)}Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)}H${(x + w - r).toFixed(1)}Q${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + r).toFixed(1)}V${(y + h).toFixed(1)}Z`
}

/** Tipos de clique que aparecem no gráfico de contatos (os que tiveram algum clique). */
function tiposComDados(r: Resumo) {
  const contam = r.contatosTipos ?? ['whatsapp', 'instagram']
  return contam.filter((t) => (r.totais[t] ?? 0) > 0 || t === PRINCIPAL)
}

/** Colunas empilhadas de contatos por dia (um segmento por canal, 2px de folga). */
function graficoContatos(r: Resumo) {
  const s = r.serie
  const tipos = tiposComDados(r)
  const W = largura(), H = 170, L = 34, R = 10, T = 10, B = 26
  const soma = (d: Dia) => tipos.reduce((a, t) => a + (Number(d[t]) || 0), 0)
  const max = Math.max(1, ...s.map(soma))
  const tk = ticks(max), top = tk.at(-1)!
  const banda = (W - L - R) / s.length
  const larg = Math.min(24, Math.max(3, banda - 4))
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const passo = Math.max(1, Math.ceil(s.length / Math.max(3, Math.floor(W / 90))))
  const grade = tk.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text x="${L - 8}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${num(t)}</text>`).join('')
  const cols = s.map((d, i) => {
    const cx = L + banda * i + banda / 2
    let acum = 0
    const partes: string[] = []
    const presentes = tipos.filter((t) => Number(d[t]) > 0)
    presentes.forEach((t, k) => {
      const v = Number(d[t])
      const y0 = y(acum), y1 = y(acum + v)
      partes.push(`<path class="c-t-${t}" d="${coluna(cx - larg / 2, y1, larg, Math.max(1, y0 - y1 - (k ? 2 : 0)), k === presentes.length - 1)}"/>`)
      acum += v
    })
    const detalhe = tipos.map((t) => `${nomeTipo(t)}: ${num(Number(d[t]) || 0)}`).join(' · ')
    const taxa = d.visitantes ? ` · ${pct((d.pessoasContato ?? 0) / d.visitantes, 0)} dos visitantes` : ''
    return `<g>${partes.join('')}<rect class="alvo-col" x="${(L + banda * i).toFixed(1)}" y="${T}" width="${banda.toFixed(1)}" height="${H - T - B}" data-tip="${num(soma(d))} clique(s)" data-tip-l="${esc(diaLongo(d.dia))}&#10;${esc(detalhe)}${esc(taxa)}"/></g>`
  }).join('')
  const rot = s.map((d, i) => ((i % passo === 0 && s.length - 1 - i >= passo * 0.6) || i === s.length - 1 ? `<text x="${(L + banda * i + banda / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${diaCurto(d.dia)}</text>` : '')).join('')
  return `<div class="grafico-caixa"><svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Contatos por dia"><g class="g-grade">${grade}</g><g class="g-eixo">${rot}</g>${cols}</svg></div>
  <p class="legenda">${tipos.map((t) => `<span><i class="k-caixa k-t-${t}"></i>${esc(nomeTipo(t))} <b>${num(r.totais[t] ?? 0)}</b></span>`).join('')}</p>`
}

/** Colunas simples (por hora, por dia da semana). */
function colunas(valores: number[], rotulos: string[], dica: (i: number) => string, aria: string, mostrarRot: (i: number) => boolean = () => true, unidade = 'visita(s)', extra?: number[], unidadeExtra = 'contato(s)') {
  const W = metade(), H = 180, L = 28, R = 4, T = 10, B = 22
  const max = Math.max(1, ...valores)
  const total = valores.reduce((a, b) => a + b, 0)
  const tk = ticks(max), top = tk.at(-1)!
  const banda = (W - L - R) / valores.length
  const larg = Math.min(24, Math.max(3, banda - 3))
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const grade = tk.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text x="${L - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${num(t)}</text>`).join('')
  const barras = valores.map((v, i) => {
    const cx = L + banda * i + banda / 2
    const linhaExtra = extra ? `&#10;${num(extra[i] ?? 0)} ${unidadeExtra}` : ''
    return `<g>${v ? `<path class="c-vis" d="${coluna(cx - larg / 2, y(v), larg, y(0) - y(v), true)}"/>` : ''}<rect class="alvo-col" x="${(L + banda * i).toFixed(1)}" y="${T}" width="${banda.toFixed(1)}" height="${H - T - B}" data-tip="${num(v)} ${unidade}" data-tip-l="${esc(dica(i))}${total ? `&#10;${pct(v / total)} do total` : ''}${linhaExtra}"/>${mostrarRot(i) ? `<text class="rot-col" x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(rotulos[i])}</text>` : ''}</g>`
  }).join('')
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}"><g class="g-grade">${grade}</g>${barras}</svg>`
}

/** Barra segmentada (um todo dividido em partes), com legenda. */
function segmentada(itens: Item[], aria: string, fmt: (n: string) => string = (n) => n) {
  const total = itens.reduce((a, b) => a + b.total, 0)
  if (!total) return '<p class="vazio">Sem dados no período.</p>'
  const cores = ['var(--serie-1)', 'var(--serie-2)', 'var(--serie-3)', 'var(--cinza-serie)']
  const visiveis = itens.slice(0, 3)
  const outros = itens.slice(3).reduce((a, b) => a + b.total, 0)
  const partes = (outros ? [...visiveis, { nome: 'Outros', total: outros }] : visiveis).map((p) => ({ ...p, nome: fmt(p.nome) }))
  return `<div class="segmentada" role="img" aria-label="${esc(aria)}: ${esc(partes.map((p) => `${p.nome} ${pct(p.total / total, 0)}`).join(', '))}">${partes.map((p, i) => {
    const f = p.total / total
    return `<span class="seg" style="flex:${p.total};background:${cores[i]}" tabindex="0" data-tip="${pct(f)}" data-tip-l="${esc(p.nome)}: ${num(p.total)} de ${num(total)}">${f >= 0.12 ? pct(f, 0) : ''}</span>`
  }).join('')}</div>
  <p class="legenda">${partes.map((p, i) => `<span><i class="k-caixa" style="background:${cores[i]}"></i>${esc(p.nome)} <b>${num(p.total)}</b></span>`).join('')}</p>`
}

/** Lista com barras finas, participação e tooltip. */
function lista(itens: Item[] | undefined, fmt: (n: string) => string = (n) => n, opc: { total?: number; limite?: number; unidade?: string; vazio?: string } = {}) {
  if (!itens?.length) return `<p class="vazio">${esc(opc.vazio ?? 'Sem dados no período.')}</p>`
  // Junta itens que ficam com o mesmo nome depois de formatados.
  const juntos = new Map<string, number>()
  for (const i of itens) juntos.set(fmt(i.nome), (juntos.get(fmt(i.nome)) ?? 0) + i.total)
  const ord = [...juntos].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total)
  const max = Math.max(1, ...ord.map((i) => i.total))
  const soma = opc.total || ord.reduce((a, b) => a + b.total, 0)
  const un = opc.unidade ?? 'visitante(s)'
  return `<ol class="barras">${ord.slice(0, opc.limite ?? 12).map((i) => `
    <li tabindex="0" data-tip="${num(i.total)} ${esc(un)}" data-tip-l="${esc(i.nome)}${soma ? `&#10;${pct(i.total / soma)} do total (${num(soma)})` : ''}">
      <span class="b-nome">${esc(i.nome)}</span><span class="b-num">${num(i.total)}</span><span class="b-pct">${soma ? pct(i.total / soma, 0) : ''}</span>
      <span class="b-trilho"><span class="b-barra" style="width:${((i.total / max) * 100).toFixed(1)}%"></span></span>
    </li>`).join('')}</ol>`
}

function bloco(titulo: string, corpo: string, opc: { info?: string; largo?: boolean; extra?: string } = {}) {
  return `<section class="bloco${opc.largo ? ' largo' : ''}"><div class="bloco-cab"><h2>${titulo}${opc.info ? info(opc.info) : ''}</h2>${opc.extra ?? ''}</div>${corpo}</section>`
}

/** Tabela que ordena ao clicar no cabeçalho. */
type Coluna<T> = { t: string; v: (x: T) => number | string; html: (x: T) => string; num?: boolean; info?: string }
const tabelas = new Map<string, { linhas: unknown[]; cols: Coluna<unknown>[]; ordem: number; desc: boolean }>()
function tabela<T>(id: string, linhas: T[], cols: Coluna<T>[], ordem = 1) {
  const st = tabelas.get(id)
  tabelas.set(id, { linhas, cols: cols as Coluna<unknown>[], ordem: st?.ordem ?? ordem, desc: st?.desc ?? true })
  return `<div class="tabela-caixa" data-tabela="${id}">${corpoTabela(id)}</div>`
}
function corpoTabela(id: string) {
  const st = tabelas.get(id)!
  if (!st.linhas.length) return '<p class="vazio">Sem dados no período.</p>'
  const col = st.cols[st.ordem]
  const ord = [...st.linhas].sort((a, b) => {
    const x = col.v(a), y = col.v(b)
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR')
    return st.desc ? -c : c
  })
  return `<table class="tabela"><thead><tr>${st.cols.map((c, i) => `<th${c.num ? ' class="n"' : ''} aria-sort="${i === st.ordem ? (st.desc ? 'descending' : 'ascending') : 'none'}"><button type="button" data-ordenar="${i}">${c.t}<span class="seta" aria-hidden="true">${i === st.ordem ? (st.desc ? '↓' : '↑') : ''}</span></button>${c.info ? info(c.info) : ''}</th>`).join('')}</tr></thead>
  <tbody>${ord.map((l) => `<tr>${st.cols.map((c) => `<td${c.num ? ' class="n"' : ''} data-rotulo="${esc(c.t)}">${c.html(l)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest?.<HTMLButtonElement>('[data-ordenar]')
  if (!b) return
  const caixa = b.closest<HTMLElement>('[data-tabela]')!
  const st = tabelas.get(caixa.dataset.tabela!)!
  const i = Number(b.dataset.ordenar)
  if (st.ordem === i) st.desc = !st.desc
  else { st.ordem = i; st.desc = st.cols[i].num ?? false }
  caixa.innerHTML = corpoTabela(caixa.dataset.tabela!)
  caixa.querySelector<HTMLButtonElement>(`[data-ordenar="${i}"]`)?.focus()
})

const medidor = (p: number) => `<span class="medidor" aria-hidden="true"><span style="width:${Math.min(100, p)}%"></span></span>`
const barraCelula = (v: number, max: number) => `<span class="celula-barra" aria-hidden="true"><span style="width:${max ? ((v / max) * 100).toFixed(1) : 0}%"></span></span>`
/** Taxa com tooltip "x de y". Destaca quando passa da média do site. */
const taxaHtml = (g: { chamaram: number; visitantes: number; taxa: number }, media: number) =>
  `<span tabindex="0" class="${g.visitantes >= 3 && g.taxa > media && g.taxa > 0 ? 'taxa-alta' : ''}" data-tip="${pct(g.taxa)}" data-tip-l="${num(g.chamaram)} de ${num(g.visitantes)} visitante(s) clicaram para falar&#10;média do site: ${pct(media)}">${pct(g.taxa, 0)}</span>`

/** Tabela de desempenho de um grupo (origem, canal, aparelho, cidade...). */
function tabelaGrupo(id: string, linhas: Grupo[] | undefined, titulo: string, media: number, fmt: (n: string) => string = (n) => n, anteriores?: Map<string, number>) {
  const ls = linhas ?? []
  const max = Math.max(1, ...ls.map((o) => o.visitantes))
  const cols: Coluna<Grupo>[] = [
    { t: titulo, v: (o) => fmt(o.nome), html: (o) => esc(fmt(o.nome)) },
    { t: 'Visitantes', num: true, v: (o) => o.visitantes, html: (o) => `${barraCelula(o.visitantes, max)}${num(o.visitantes)}` },
  ]
  if (anteriores) cols.push({ t: 'Antes', num: true, v: (o) => anteriores.get(o.nome) ?? 0, html: (o) => delta(o.visitantes, anteriores.get(o.nome) ?? 0), info: 'Comparação com o período anterior de mesmo tamanho.' })
  cols.push(
    { t: 'Clicaram para falar', num: true, v: (o) => o.chamaram, html: (o) => num(o.chamaram) },
    { t: 'Taxa', num: true, v: (o) => o.taxa, html: (o) => taxaHtml(o, media), info: 'Dos visitantes deste grupo, quantos clicaram para falar. Em verde, acima da média do site (com 3 visitantes ou mais).' },
  )
  if (ls.some((o) => o.segundos)) cols.push({ t: 'Tempo no site', num: true, v: (o) => o.segundos, html: (o) => tempo(o.segundos), info: 'Tempo médio de leitura de cada visitante deste grupo, somando as páginas.' })
  cols.push({ t: 'Páginas', num: true, v: (o) => o.paginas, html: (o) => dec(o.paginas), info: 'Páginas abertas por visitante deste grupo.' })
  return tabela(id, ls, cols)
}

// ── Resumo ─────────────────────────────────────────────────────────────────
function resumo(r: Resumo) {
  const t = r.totais, a = r.anterior
  const ant = `vs ${r.dias === 1 ? 'ontem' : `${r.dias} dias anteriores`}`
  const s = r.serie
  const semLugar = !t.comLugar
  const temLeitura = r.leitura.some((l) => l.segundos)
  const media = t.conversao ?? 0
  const principalNome = nomeTipo(PRINCIPAL)
  const taxaDia = s.map((d) => (d.visitantes ? (d.pessoasContato ?? (Number(d[PRINCIPAL]) || 0)) / d.visitantes : 0))
  const tiposCliques = (r.tiposClique ?? []).map((x) => x.nome)

  const herois = [
    { k: 'Visitantes', v: num(t.visitantes), d: delta(t.visitantes, a.visitantes), f: faisca(s.map((d) => d.visitantes)), i: 'Aparelhos diferentes que abriram o site. A mesma pessoa no celular e no computador conta duas vezes.' },
    { k: PRINCIPAL === 'whatsapp' ? 'Chamaram no WhatsApp' : principalNome, v: num(t[PRINCIPAL] ?? 0), d: delta(t[PRINCIPAL] ?? 0, a[PRINCIPAL] ?? 0), f: faisca(s.map((d) => Number(d[PRINCIPAL]) || 0), COR.c), i: `Cliques em ${principalNome}. Quem clicou pode não ter concluído o contato.` },
    { k: 'Taxa de contato', v: pct(t.conversao), d: delta(t.conversao, a.conversao, true, (n) => pct(n)), f: faisca(taxaDia, COR.c), i: `Dos visitantes, quantos clicaram para falar (${(r.contatosTipos ?? []).map(nomeTipo).join(', ')}).` },
    temLeitura
      ? { k: 'Tempo médio por página', v: tempo(t.tempoMedio), d: delta(t.tempoMedio, a.tempoMedio, true, tempo), f: '', i: 'Quanto tempo, em média, cada página ficou aberta e visível na tela.' }
      : { k: 'Páginas por visitante', v: dec(t.paginasPorVisitante), d: delta(t.paginasPorVisitante, a.paginasPorVisitante, true, (n) => dec(n)), f: '', i: 'Quantas páginas cada visitante abriu, em média.' },
  ]
  const secundarios: [string, string, string][] = [
    ['Visitas', num(t.visitas), 'Páginas abertas no total.'],
    ['Páginas por visitante', dec(t.paginasPorVisitante), 'Quantas páginas cada visitante abriu, em média.'],
    ...(temLeitura ? [['Leram até', `${t.rolagemMedia}%`, 'Até onde, em média, as pessoas rolaram cada página.'] as [string, string, string]] : []),
    ['Primeira vez no site', `${num(t.novos)} (${pct(t.visitantes ? t.novos / t.visitantes : 0, 0)})`, 'Visitantes que nunca tinham entrado antes neste aparelho.'],
    ...(t.sessoes !== undefined ? [
      ['Visitas completas', num(t.sessoes), 'Sessões: idas ao site. Depois de 30 minutos sem nada, conta como outra ida.'],
      ['Saíram sem interagir', pct(t.rejeicao, 0), 'Das idas ao site, quantas viram uma página só, ficaram menos de 10 segundos e não clicaram para falar.'],
    ] as [string, string, string][] : []),
    ...(t.ateContato ? [['Tempo até o contato', tempo(t.ateContato), 'Metade de quem clicou para falar fez isso em até este tempo, contando da primeira página que abriu.'] as [string, string, string]] : []),
    [`De ${FOCO.nome}`, semLugar ? 'sem dado' : `${num(t.emGoias)} (${pct(t.comLugar ? t.emGoias / t.comLugar : 0, 0)})`, `Visitantes com localização em ${FOCO.nome}, pela conexão de internet (aproximada).`],
    ...tiposCliques.filter((x) => x !== PRINCIPAL).map((x) => [nomeTipo(x), num(t[x] ?? 0), `Cliques em ${nomeTipo(x)}.`] as [string, string, string]),
    ...(t.exercicios ? [['Exercícios usados', num(t.exercicios), 'Vezes que alguém usou um exercício do site. O que a pessoa escreve nunca é enviado.'] as [string, string, string]] : []),
  ]

  const agora = r.agora.length
    ? `<p class="agora" tabindex="0" data-tip="${r.agora.length} no site agora" data-tip-l="${esc(r.agora.map((x) => `${pagina(x.pagina)} · ${x.origem}${x.lugar ? ` · ${x.lugar}` : ''}`).join('\n'))}"><span class="pulso" aria-hidden="true"></span>${r.agora.length === 1 ? '1 pessoa' : `${r.agora.length} pessoas`} no site nos últimos 30 minutos</p>`
    : '<p class="agora quieto"><span class="pulso" aria-hidden="true"></span>Ninguém no site nos últimos 30 minutos</p>'

  const f0 = r.funil[0]?.total || 0
  const funil = `<ol class="funil">${r.funil.map((e, i) => {
    const p = f0 ? e.total / f0 : 0
    const passo = i && r.funil[i - 1].total ? e.total / r.funil[i - 1].total : 0
    return `<li tabindex="0" data-tip="${num(e.total)} (${pct(p)} dos visitantes)" data-tip-l="${esc(e.nome)}${i ? `&#10;${pct(passo)} da etapa anterior` : ''}">
      <span class="f-nome">${esc(e.nome)}</span><span class="f-num">${num(e.total)} <small>${pct(p, 0)}</small></span>
      <span class="f-trilho"><span style="width:${(p * 100).toFixed(1)}%"></span></span></li>`
  }).join('')}</ol>`

  const canaisAnt = new Map((r.canaisAnterior ?? []).map((c) => [c.nome, c.visitantes]))
  const maxVistas = Math.max(1, ...r.leitura.map((l) => l.total))
  const colsPag: Coluna<Pagina>[] = [
    { t: 'Página', v: (l) => pagina(l.nome), html: (l) => `<a href="${esc(l.nome)}" target="_blank" rel="noopener">${esc(pagina(l.nome))}</a>` },
    { t: 'Vistas', num: true, v: (l) => l.total, html: (l) => `${barraCelula(l.total, maxVistas)}${num(l.total)}` },
    { t: 'Visitantes', num: true, v: (l) => l.visitantes, html: (l) => num(l.visitantes) },
    { t: 'Entradas', num: true, v: (l) => l.entradas, html: (l) => num(l.entradas), info: 'Quantas pessoas chegaram ao site por esta página (a primeira que viram).' },
  ]
  if (r.leitura.some((l) => l.saidas !== undefined)) colsPag.push(
    { t: 'Saídas', num: true, v: (l) => l.saidas ?? 0, html: (l) => num(l.saidas ?? 0), info: 'Quantas idas ao site terminaram nesta página (a última que viram).' },
    { t: 'Sem interagir', num: true, v: (l) => l.rejeicao ?? 0, html: (l) => (l.entradas ? `<span tabindex="0" data-tip="${pct(l.rejeicao ?? 0)}" data-tip-l="De quem entrou por esta página, saiu sem ver outra, sem clicar e em menos de 10 segundos">${pct(l.rejeicao ?? 0, 0)}</span>` : ''), info: 'De quem entrou por esta página, quantos saíram logo (uma página só, menos de 10 segundos, sem clicar).' },
  )
  if (temLeitura) colsPag.push(
    { t: 'Tempo médio', num: true, v: (l) => l.segundos, html: (l) => (l.segundos ? tempo(l.segundos) : '') },
    { t: 'Leram até', num: true, v: (l) => l.rolagem, html: (l) => (l.segundos ? `<span tabindex="0" data-tip="${l.rolagem}% da página" data-tip-l="média de até onde rolaram${l.leramTudo !== undefined ? `&#10;${pct(l.leramTudo, 0)} foram até o fim` : ''}">${medidor(l.rolagem)}${l.rolagem}%</span>` : ''), info: 'Até onde, em média, a página foi rolada.' },
  )
  colsPag.push(
    { t: 'Cliques', num: true, v: (l) => l.contatos ?? l.whatsapp, html: (l) => num(l.contatos ?? l.whatsapp), info: 'Cliques para falar feitos nesta página.' },
    ...(r.leitura.some((l) => l.taxa !== undefined) ? [{ t: 'Taxa', num: true, v: (l: Pagina) => l.taxa ?? 0, html: (l: Pagina) => taxaHtml({ chamaram: l.chamaram ?? 0, visitantes: l.visitantes, taxa: l.taxa ?? 0 }, media), info: 'De quem viu esta página, quantos clicaram para falar em algum momento do período. Mostra as páginas que ajudam a convencer.' } as Coluna<Pagina>] : []),
  )
  const paginas = tabela('paginas', r.leitura, colsPag)

  const principal = r.dias === 1
    ? bloco('Visitas por hora, hoje', colunas(r.porHora, r.porHora.map((_, h) => `${h}h`), (h) => `das ${h}h às ${h + 1}h`, 'Visitas por hora hoje', (h) => h % 3 === 0, 'visita(s)', r.contatosPorHora), { largo: true })
    : bloco('Visitantes por dia', graficoLinha(r), { largo: true, info: 'Passe o dedo ou o mouse sobre o gráfico para ver cada dia. A linha cinza é o período anterior, para comparar.' })

  const calorAtual = calorModo === 'visitas' ? r.calor : r.calorContatos
  const buscasIA = r.buscasIA ?? []
  const temCampanha = (r.porCampanha?.length ?? 0) || (r.porFonte?.length ?? 0)
  return `
  ${agora}
  <section class="herois" aria-label="Principais números">${herois.map((h) => `
    <div class="heroi"><p class="h-rot">${esc(h.k)}${info(h.i)}</p><p class="h-val">${h.v}</p><p class="h-rodape">${h.d}<span class="h-ant">${ant}</span></p>${h.f}</div>`).join('')}
  </section>
  <dl class="secundarios">${secundarios.map(([k, v, i]) => `<div><dt>${esc(k)}${info(i)}</dt><dd>${v}</dd></div>`).join('')}</dl>
  ${principal}
  ${r.dias > 1 ? bloco('Cliques para falar, por dia', graficoContatos(r), { largo: true, info: 'Cliques nos botões de contato, dia a dia, separados por canal.' }) : ''}
  <div class="grade-2">
    ${bloco('Do visitante ao contato', funil, { info: 'Quantos visitantes passaram por cada etapa. A porcentagem pequena é sobre o total de visitantes.' })}
    ${bloco('Primeira vez ou voltando', segmentada(r.retorno, 'Visitantes novos e recorrentes') + (r.porRetorno?.length ? `<div class="nota">${r.porRetorno.map((g) => `${esc(g.nome)}: ${taxaHtml(g, media)} clicaram para falar`).join(' · ')}</div>` : ''), { info: 'Visitantes que entraram pela primeira vez neste aparelho e os que já tinham vindo, e quanto cada grupo clica para falar.' })}
  </div>
  ${r.canais ? bloco('Canais', tabelaGrupo('canais', r.canais, 'Canal', media, (n) => n, canaisAnt), { largo: true, info: 'Origens agrupadas: buscadores (Google, Bing), assistentes de IA (ChatGPT, Perplexity, Gemini...), redes sociais, anúncios, Perfil do Google, direto. Compara com o período anterior.' }) : ''}
  <div class="grade-2">
    ${bloco('Buscadores e IAs', buscasIA.length ? lista(buscasIA.map((g) => ({ nome: g.nome, total: g.visitantes }))) : '<p class="vazio">Ninguém chegou por busca ou IA no período.</p>', { info: 'Quem chegou pelo Google, Bing e outros buscadores ou por um assistente de IA (ChatGPT, Perplexity, Gemini, Copilot, Claude). O ChatGPT marca os links dele, então aparece pelo nome.' })}
    ${bloco('Aparelho', segmentada(r.aparelhos, 'Aparelhos') + (r.porAparelho?.length ? `<div class="nota">${r.porAparelho.map((g) => `${esc(g.nome)}: ${taxaHtml(g, media)} clicaram${g.segundos ? `, ${tempo(g.segundos)} lendo` : ''}`).join(' · ')}</div>` : ''), { info: 'Celular, computador ou tablet, e quanto cada um clica para falar.' })}
  </div>
  ${bloco('De onde vieram', tabelaGrupo('origens', r.origensDetalhe, 'Origem', media), { largo: true, info: 'Origem da primeira visita de cada pessoa no período. Toque no título de uma coluna para ordenar.' })}
  ${temCampanha ? `<div class="grade-2">
    ${bloco('Campanhas', tabelaGrupo('campanhas', r.porCampanha, 'Campanha', media), { info: 'Links com utm_campaign (anúncios, bio do Instagram, QR code...).' })}
    ${bloco('Fonte e meio (UTM)', tabelaGrupo('fontes', r.porFonte, 'Fonte / meio', media), { info: 'utm_source e utm_medium dos links marcados.' })}
  </div>` : ''}
  ${bloco('Cidades', r.porCidade?.length ? tabelaGrupo('cidades', r.porCidade, 'Cidade', media) : lista(r.cidades, (n) => n, { total: t.comLugar, vazio: 'Sem localização no período.' }), { largo: true, info: semLugar ? 'A cidade aparece quando a localização estiver ativa.' : 'Cidade aproximada, pela conexão de internet (no celular, às vezes aparece a cidade da operadora).' })}
  <div class="grade-2">
    ${bloco(`Cidades de ${esc(FOCO.nome)}`, lista(r.cidadesGoias, (n) => n, { total: t.emGoias }))}
    ${bloco('Estados', lista(r.estados))}
    ${bloco('Países', lista(r.paises, pais))}
    ${bloco('Sistema', segmentada(r.sistemas, 'Sistemas'))}
  </div>
  ${bloco('Páginas', paginas, { largo: true, info: 'Desempenho de cada página no período. Toque no título de uma coluna para ordenar.' })}
  <div class="grade-2">
    ${bloco('Por onde entram', lista(r.entradas, pagina, { unidade: 'ida(s) ao site' }), { info: 'A primeira página de cada ida ao site.' })}
    ${bloco('Por onde saem', lista(r.saidas, pagina, { unidade: 'ida(s) ao site' }), { info: 'A última página de cada ida ao site. Página de contato aqui é bom sinal; página de serviço pode indicar dúvida.' })}
    ${temLeitura ? bloco('Quanto tempo leram', lista(r.tempoFaixas, (n) => n, { unidade: 'leitura(s)' }), { info: 'Tempo com a página aberta e visível, por página lida.' }) : ''}
    ${temLeitura ? bloco('Até onde rolaram', lista(r.rolagemFaixas, (n) => n, { unidade: 'leitura(s)' }), { info: 'Quanto de cada página foi rolado.' }) : ''}
  </div>
  <div class="grade-2">
    ${bloco('Por hora do dia', colunas(r.porHora, r.porHora.map((_, h) => `${h}h`), (h) => `das ${h}h às ${h + 1}h (Brasília)`, 'Visitas por hora do dia', (h) => h % 3 === 0, 'visita(s)', r.contatosPorHora))}
    ${bloco('Por dia da semana', colunas(r.porSemana, ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], (d) => SEMANA[d], 'Visitas por dia da semana', () => true, 'visita(s)', r.contatosPorSemana))}
  </div>
  ${bloco('Semana × hora', calor(calorAtual, calorModo), { largo: true, extra: `<div class="segmentos pequeno" role="radiogroup" aria-label="Mostrar">${(['visitas', 'contatos'] as const).map((m) => `<button type="button" role="radio" aria-checked="${m === calorModo}" data-calor="${m}">${m === 'visitas' ? 'Visitas' : 'Contatos'}</button>`).join('')}</div>`, info: 'Cada quadrado é um dia da semana numa hora (horário de Brasília). Mais escuro, mais movimento. Bom para escolher a hora de postar ou de responder rápido.' })}
  <div class="grade-2">
    ${bloco('Onde clicaram', lista(r.ondeClicaram, (n) => { const [tp, c] = n.split(' · '); return `${nomeTipo(tp)} · ${contexto(c ?? '')}` }, { unidade: 'clique(s)' }), { info: 'Em que parte do site estava o botão clicado.' })}
    ${r.navegadores?.length ? bloco('Navegador', lista(r.navegadores), { info: 'Instagram (app) e Facebook (app) são quem abriu o link dentro do aplicativo.' }) : ''}
    ${r.exercicios?.length ? bloco('Exercícios', lista(r.exercicios, (n) => CONFIG.exercicios?.[n] ?? n, { unidade: 'uso(s)' })) : ''}
    ${r.servicos?.length ? bloco('Serviços pedidos', lista(r.servicos, (n) => n, { unidade: 'pedido(s)' }), { info: 'Serviço escolhido no pedido de horário.' }) : ''}
    ${r.horasPedidas?.length ? bloco('Horários pedidos', lista(r.horasPedidas, (n) => n, { unidade: 'pedido(s)' })) : ''}
    ${r.telas?.length ? bloco('Tamanho de tela', lista(r.telas, (n) => n.replace('x', ' × '), { unidade: 'visita(s)' }), { info: 'Largura × altura da tela, em pixels. Ajuda a conferir o site nos aparelhos mais usados.' }) : ''}
  </div>
  <p class="nota"><button type="button" class="botao botao-linha pequeno" data-csv-resumo>Baixar o resumo (CSV)</button></p>`
}

function calor(c: number[][], modo: string) {
  const max = Math.max(1, ...c.flat())
  const total = c.flat().reduce((a, b) => a + b, 0)
  const dd = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
  const un = modo === 'visitas' ? 'visita(s)' : 'contato(s)'
  return `<div class="calor" role="table" aria-label="${un} por dia da semana e hora">
    <div class="c-lin c-cab" role="row"><span></span>${Array.from({ length: 24 }, (_, h) => `<span role="columnheader">${h % 3 === 0 ? `${h}h` : ''}</span>`).join('')}</div>
    ${c.map((lin, d) => `<div class="c-lin" role="row"><span role="rowheader">${dd[d]}</span>${lin.map((v, h) => `<span class="c-cel" role="cell" style="--a:${v ? (0.18 + (v / max) * 0.82).toFixed(2) : 0}" data-tip="${v} ${un}" data-tip-l="${SEMANA[d]}, das ${h}h às ${h + 1}h${total ? `&#10;${pct(v / total)} do total` : ''}"></span>`).join('')}</div>`).join('')}
  </div>
  <p class="legenda escala"><span>menos</span><i style="--a:.18"></i><i style="--a:.45"></i><i style="--a:.72"></i><i style="--a:1"></i><span>mais</span></p>`
}

function csvResumo(r: Resumo) {
  const L: string[][] = [[`Resumo de ${CONFIG.nome}`, intervalo()], []]
  const tot = r.totais
  L.push(['Indicador', 'Período', 'Período anterior'])
  for (const [k, n] of [['visitantes', 'Visitantes'], ['visitas', 'Páginas vistas'], ['novos', 'Primeira vez'], ['contatos', 'Cliques para falar'], ['pessoasQueContataram', 'Pessoas que clicaram'], ['sessoes', 'Idas ao site'], ['tempoMedio', 'Tempo médio por página (s)'], ['rolagemMedia', 'Rolagem média (%)']] as const)
    if (tot[k] !== undefined) L.push([n, String(tot[k]), String(r.anterior[k] ?? '')])
  L.push(['Taxa de contato (%)', dec((tot.conversao ?? 0) * 100), dec((r.anterior.conversao ?? 0) * 100)], [])
  const grupo = (titulo: string, gs?: Grupo[]) => {
    if (!gs?.length) return
    L.push([titulo, 'Visitantes', 'Clicaram para falar', 'Taxa (%)', 'Tempo no site (s)', 'Páginas por visitante'])
    for (const g of gs) L.push([g.nome, String(g.visitantes), String(g.chamaram), dec(g.taxa * 100), String(g.segundos), dec(g.paginas)])
    L.push([])
  }
  grupo('Canal', r.canais); grupo('Origem', r.origensDetalhe); grupo('Campanha', r.porCampanha); grupo('Fonte / meio', r.porFonte); grupo('Cidade', r.porCidade); grupo('Aparelho', r.porAparelho)
  L.push(['Página', 'Vistas', 'Visitantes', 'Entradas', 'Saídas', 'Tempo médio (s)', 'Rolagem média (%)', 'Cliques para falar', 'Taxa (%)'])
  for (const p of r.leitura) L.push([pagina(p.nome), String(p.total), String(p.visitantes), String(p.entradas), String(p.saidas ?? ''), String(p.segundos), String(p.rolagem), String(p.contatos ?? p.whatsapp), dec((p.taxa ?? 0) * 100)])
  L.push([], ['Dia', 'Visitantes', 'Páginas vistas', 'Cliques para falar'])
  for (const d of r.serie) L.push([d.dia, String(d.visitantes), String(d.visitas), String(d.contatos)])
  baixarCsv(`resumo-${dias}-dias.csv`, L)
}

function ligarResumo(alvo: HTMLElement) {
  alvo.querySelectorAll<HTMLButtonElement>('[data-calor]').forEach((b) => b.addEventListener('click', () => {
    calorModo = b.dataset.calor as typeof calorModo
    if (ultimo) { alvo.innerHTML = resumo(ultimo); ligarResumo(alvo) }
  }))
  alvo.querySelector('[data-csv-resumo]')?.addEventListener('click', () => ultimo && csvResumo(ultimo))
  const svg = alvo.querySelector<SVGSVGElement>('[data-cruz="linha"]')
  if (!svg || !ultimo) return
  const r = ultimo
  const s = r.serie, ant = r.serieAnterior
  const { x, y } = escalaLinha(r)
  const cruz = svg.querySelector<SVGLineElement>('.g-cruz')!
  const ponto = svg.querySelector<SVGCircleElement>('.g-cruz-ponto')!
  const mover = (cx: number, cy: number) => {
    const caixa = svg.getBoundingClientRect()
    const vx = ((cx - caixa.left) / caixa.width) * GL.W
    const i = Math.max(0, Math.min(s.length - 1, Math.round(((vx - GL.L) / (GL.W - GL.L - GL.R)) * (s.length - 1))))
    foco = i
    const d = s[i], da = ant[i]
    cruz.setAttribute('x1', String(x(i))); cruz.setAttribute('x2', String(x(i))); cruz.setAttribute('visibility', 'visible')
    ponto.setAttribute('cx', String(x(i))); ponto.setAttribute('cy', String(y(d.visitantes))); ponto.setAttribute('visibility', 'visible')
    const variacao = da?.visitantes ? ` (${d.visitantes >= da.visitantes ? '+' : ''}${dec(((d.visitantes - da.visitantes) / da.visitantes) * 100, 0)}%)` : ''
    mostrarTipLinhas(diaLongo(d.dia), [
      { cor: COR.v, v: num(d.visitantes), l: `visitantes${variacao}` },
      { cor: COR.ant, v: da ? num(da.visitantes) : '0', l: `período anterior${da ? ` (${diaCurto(da.dia)})` : ''}` },
      { v: num(d.visitas), l: 'páginas vistas' },
      { cor: COR.c, v: num(d.contatos), l: `cliques para falar${d.visitantes ? ` (${pct((d.pessoasContato ?? 0) / d.visitantes, 0)} dos visitantes)` : ''}` },
    ], caixa.left + (x(i) / GL.W) * caixa.width, cy)
  }
  const largar = () => { cruz.setAttribute('visibility', 'hidden'); ponto.setAttribute('visibility', 'hidden'); esconderTip() }
  let foco = s.length - 1
  svg.addEventListener('pointermove', (e) => mover(e.clientX, e.clientY))
  svg.addEventListener('pointerdown', (e) => mover(e.clientX, e.clientY))
  svg.addEventListener('pointerleave', largar)
  // Teclado: setas percorrem os dias.
  svg.setAttribute('tabindex', '0')
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const prox = Math.max(0, Math.min(s.length - 1, foco + (e.key === 'ArrowRight' ? 1 : -1)))
    const caixa = svg.getBoundingClientRect()
    mover(caixa.left + (x(prox) / GL.W) * caixa.width, caixa.top + caixa.height / 3)
  })
  svg.addEventListener('blur', largar)
}

// ── Visitantes ─────────────────────────────────────────────────────────────
const falou = (v: Visitante) => v.contatos.some((c) => (ultimo?.contatosTipos ?? ['whatsapp', 'instagram', 'telefone', 'agendamento']).includes(c.tipo))
function filtrarVisitantes() {
  const b = filtrosV.busca.trim().toLowerCase()
  const re = new RegExp(`/${FOCO.uf}\\b`)
  return visitantesCache.filter((v) => {
    if (filtrosV.origem && v.origem !== filtrosV.origem) return false
    if (filtrosV.soChamou && !falou(v)) return false
    if (filtrosV.soFoco && !re.test(v.lugar)) return false
    if (b && ![v.origem, v.lugar, v.aparelho, v.sistema, v.campanha ?? '', ...v.caminho.map((c) => pagina(c.pagina))].join(' ').toLowerCase().includes(b)) return false
    return true
  })
}

function telaVisitantes(alvo: HTMLElement) {
  const origens = [...new Set(visitantesCache.map((v) => v.origem))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  if (filtrosV.origem && !origens.includes(filtrosV.origem)) filtrosV.origem = ''
  alvo.innerHTML = `
  <div class="barra-ferramentas">
    <label class="campo busca"><span class="sr">Buscar</span><input type="search" placeholder="Buscar cidade, página, origem" value="${esc(filtrosV.busca)}" data-f="busca"></label>
    <label class="campo seletor"><span class="sr">Origem</span><select data-f="origem"><option value="">Todas as origens</option>${origens.map((o) => `<option${o === filtrosV.origem ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
    <label class="alternar"><input type="checkbox" data-f="soChamou"${filtrosV.soChamou ? ' checked' : ''}><span>Só quem clicou para falar</span></label>
    <label class="alternar"><input type="checkbox" data-f="soFoco"${filtrosV.soFoco ? ' checked' : ''}><span>Só de ${esc(FOCO.nome)}</span></label>
    <button type="button" class="botao botao-linha pequeno" data-csv>Baixar planilha (CSV)</button>
  </div>
  <div data-lista></div>`
  const desenhar = () => {
    const vs = filtrarVisitantes()
    const caixa = alvo.querySelector<HTMLElement>('[data-lista]')!
    if (!vs.length) { caixa.innerHTML = `<p class="vazio">${visitantesCache.length ? 'Nenhum visitante com esses filtros.' : 'Ninguém no período.'}</p>`; return }
    const chamaram = vs.filter(falou).length
    caixa.innerHTML = `<p class="nota">${num(vs.length)} visitante(s)${chamaram ? `, ${num(chamaram)} clicaram para falar (${pct(chamaram / vs.length, 0)})` : ''}. Cada um é anônimo: um número aleatório do aparelho, sem nome nem telefone. Toque numa linha para ver o caminho.</p>
    <ol class="visitantes">${vs.slice(0, filtrosV.limite).map(linhaVisitante).join('')}</ol>
    ${vs.length > filtrosV.limite ? `<button type="button" class="botao botao-linha mais" data-mais>Mostrar mais ${Math.min(50, vs.length - filtrosV.limite)}</button>` : ''}`
    caixa.querySelector('[data-mais]')?.addEventListener('click', () => { filtrosV.limite += 50; desenhar() })
  }
  alvo.querySelector<HTMLInputElement>('[data-f="busca"]')!.addEventListener('input', (e) => { filtrosV.busca = (e.target as HTMLInputElement).value; filtrosV.limite = 50; desenhar() })
  alvo.querySelector<HTMLSelectElement>('[data-f="origem"]')!.addEventListener('change', (e) => { filtrosV.origem = (e.target as HTMLSelectElement).value; desenhar() })
  alvo.querySelectorAll<HTMLInputElement>('input[type=checkbox][data-f]').forEach((c) => c.addEventListener('change', () => { (filtrosV as unknown as Record<string, unknown>)[c.dataset.f!] = c.checked; desenhar() }))
  alvo.querySelector('[data-csv]')!.addEventListener('click', () => baixarCsv(`visitantes-${dias}-dias.csv`, [
    ['Última visita', 'Primeira visita', 'Origem', 'Campanha', 'Cidade', 'Aparelho', 'Sistema', 'Navegador', 'Páginas', 'Tempo (s)', 'Clicou para falar', 'Cliques', 'Primeira vez', 'Dias diferentes', 'Caminho'],
    ...filtrarVisitantes().map((v) => [quando(v.ultima), quando(v.primeira), v.origem, v.campanha ?? '', v.lugar, v.aparelho, v.sistema, v.navegador ?? '', String(v.caminho.length), String(v.segundos),
      falou(v) ? 'sim' : 'não', v.contatos.map((c) => nomeTipo(c.tipo)).join(', '), v.novo ? 'sim' : 'não', String(v.dias), v.caminho.map((c) => pagina(c.pagina)).join(' > ')]),
  ]))
  desenhar()
}

function linhaVisitante(v: Visitante) {
  const chamou = falou(v)
  const primeiroTipo = v.contatos.find((c) => c.tipo === PRINCIPAL)?.tipo ?? v.contatos[0]?.tipo
  const passos = [
    ...v.caminho.map((c) => ({ em: c.em, t: `Abriu <a href="${esc(c.pagina)}" target="_blank" rel="noopener">${esc(pagina(c.pagina))}</a>` })),
    ...v.contatos.map((c) => ({ em: c.em, t: `<b>${esc(acaoTipo(c.tipo))}</b>${c.servico ? ` (${esc(c.servico)})` : ''}${c.contexto ? ` pelo botão em ${esc(contexto(c.contexto))}` : ''}` })),
  ].sort((a, b) => a.em.localeCompare(b.em))
  return `<li class="${chamou ? 'chamou' : ''}"><details>
    <summary>
      <span class="v-quando"><time>${quando(v.ultima)}</time>${v.dias > 1 ? `<small>voltou em ${v.dias} dias</small>` : !v.novo ? '<small>já tinha vindo</small>' : ''}</span>
      <span class="v-campo"><span class="v-rot">veio de</span>${esc(v.origem)}${v.campanha ? ` <small>${esc(v.campanha)}</small>` : ''}</span>
      <span class="v-campo"><span class="v-rot">cidade</span>${esc(v.lugar || 'sem dado')}</span>
      <span class="v-campo"><span class="v-rot">leitura</span>${v.caminho.length} página(s)${v.segundos ? ` · ${tempo(v.segundos)}` : ''}</span>
      <span class="v-campo"><span class="v-rot">aparelho</span>${esc(v.aparelho)}${v.sistema ? `, ${esc(v.sistema)}` : ''}</span>
      <span class="v-selo">${primeiroTipo ? `<span class="selo${chamou ? ' selo-whats' : ''}">${esc(acaoTipo(primeiroTipo).toLowerCase())}</span>` : ''}</span>
    </summary>
    <ol class="caminho">${passos.map((p) => `<li><time>${hora(p.em)}</time><span>${p.t}</span></li>`).join('')}${v.exercicios ? `<li><time></time><span>Usou ${v.exercicios} exercício(s)</span></li>` : ''}</ol>
  </details></li>`
}

// ── Contatos ───────────────────────────────────────────────────────────────
function telaContatos(alvo: HTMLElement) {
  const tipos = [...new Set(contatosCache.map((c) => c.tipo))]
  if (filtroCanal && !tipos.includes(filtroCanal)) filtroCanal = ''
  const temServico = contatosCache.some((c) => c.servico)
  const desenhar = () => {
    const cs = contatosCache.filter((c) => !filtroCanal || c.tipo === filtroCanal)
    alvo.innerHTML = `
    <div class="barra-ferramentas">
      <div class="segmentos" role="radiogroup" aria-label="Canal">${[['', `Todos (${contatosCache.length})`], ...tipos.map((t) => [t, `${nomeTipo(t)} (${contatosCache.filter((c) => c.tipo === t).length})`])].map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === filtroCanal}" data-canal="${esc(k)}">${esc(t)}</button>`).join('')}</div>
      <button type="button" class="botao botao-linha pequeno" data-csv>Baixar planilha (CSV)</button>
    </div>
    <p class="nota">Cliques nos botões. Quem clicou pode não ter enviado a mensagem; a conversa em si fica só no aplicativo.</p>
    ${tabela('contatos', cs, [
      { t: 'Quando', v: (c) => c.em, html: (c) => quando(c.em) },
      { t: 'Canal', v: (c) => c.tipo, html: (c) => `<span class="selo${c.tipo === PRINCIPAL ? ' selo-whats' : ''}">${esc(nomeTipo(c.tipo))}</span>` },
      ...(temServico ? [{ t: 'Pedido', v: (c: Contato) => c.servico ?? '', html: (c: Contato) => (c.servico ? `${esc(c.servico)}<small class="sub">${esc([c.diaPedido, c.horaPedido].filter(Boolean).join(' às '))}</small>` : '') }] : []),
      { t: 'Página', v: (c) => pagina(c.pagina), html: (c) => `${esc(pagina(c.pagina))}${c.contexto ? `<small class="sub">botão em ${esc(contexto(c.contexto))}</small>` : ''}` },
      { t: 'Veio de', v: (c) => c.origem, html: (c) => esc(c.origem) },
      { t: 'Cidade', v: (c) => c.lugar, html: (c) => esc(c.lugar || 'sem dado') },
      { t: 'Aparelho', v: (c) => c.aparelho, html: (c) => esc(c.aparelho) },
    ], 0)}`
    alvo.querySelectorAll<HTMLButtonElement>('[data-canal]').forEach((b) => b.addEventListener('click', () => { filtroCanal = b.dataset.canal!; desenhar() }))
    alvo.querySelector('[data-csv]')!.addEventListener('click', () => baixarCsv(`contatos-${dias}-dias.csv`, [
      ['Quando', 'Canal', 'Serviço', 'Dia pedido', 'Hora pedida', 'Página', 'Botão', 'Veio de', 'Cidade', 'Aparelho'],
      ...cs.map((c) => [quando(c.em), nomeTipo(c.tipo), c.servico ?? '', c.diaPedido ?? '', c.horaPedido ?? '', pagina(c.pagina), contexto(c.contexto), c.origem, c.lugar, c.aparelho]),
    ]))
  }
  desenhar()
}

function baixarCsv(nome: string, linhas: string[][]) {
  // ; e BOM: o Excel em português abre com acentos e colunas certas.
  // Célula que começa com = + - @ tab ou retorno ganha um apóstrofo (evita
  // fórmula injetada, como a OWASP recomenda), menos número puro (-1,00 ou
  // -1.234,50), que precisa continuar número para o Excel somar; ; " e
  // quebras vão entre aspas.
  const cel = (v: string) => {
    const s = /^[=+\-@\t\r]/.test(v) && !/^-?\d[\d.,]*$/.test(v) ? `'${v}` : v
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '﻿' + linhas.map((l) => l.map((v) => cel(String(v ?? ''))).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// ── Usuários (admin) ───────────────────────────────────────────────────────
async function usuarios(alvo: HTMLElement) {
  const { usuarios: us } = await api<{ usuarios: Usuario[] }>('/usuarios')
  alvo.innerHTML = `
  ${bloco('Quem tem acesso', `<table class="tabela simples"><thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Último acesso</th><th></th></tr></thead><tbody>
    ${us.map((u) => `<tr><td data-rotulo="Nome">${esc(u.nome)}</td><td data-rotulo="E-mail">${esc(u.email)}</td><td data-rotulo="Papel">${esc(papelCurto(u.papel))}</td><td data-rotulo="Último acesso">${u.ultimoLogin ? quando(u.ultimoLogin) : '<small>ainda não entrou</small>'}</td><td class="acoes-linha">
      <button type="button" class="link" data-redefinir="${esc(u.email)}">gerar nova senha</button>
      ${u.email === eu?.email ? '<small>(você)</small>' : `<button type="button" class="link perigo" data-remover="${esc(u.email)}">remover</button>`}</td></tr>`).join('')}
    </tbody></table><p class="aviso" data-aviso role="status"></p>`, { largo: true })}
  ${bloco('Adicionar pessoa', `<form class="form" data-novo>
      <label class="campo">Nome<input name="nome" required maxlength="80"></label>
      <label class="campo">E-mail<input name="email" type="email" required maxlength="120"></label>
      <label class="campo seletor">Papel<select name="papel">${PAPEIS.map((p) => `<option value="${esc(p.valor)}">${esc(p.rotulo)}</option>`).join('')}</select></label>
      <button class="botao" type="submit">Adicionar</button>
    </form>`, { largo: true })}`
  const mostrarSenha = (email: string, senha: string) => { alvo.querySelector<HTMLElement>('[data-aviso]')!.innerHTML = `Senha de <b>${esc(email)}</b>: <code>${esc(senha)}</code>. Ela aparece só agora; mande por mensagem e peça para trocar em Conta.` }
  alvo.querySelector<HTMLFormElement>('[data-novo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    try {
      const r = await api<{ email: string; senha: string }>('/usuarios', { nome: f.get('nome'), email: f.get('email'), papel: f.get('papel') })
      await usuarios(alvo); mostrarSenha(r.email, r.senha)
    } catch (err) { alvo.querySelector<HTMLElement>('[data-aviso]')!.textContent = (err as Error).message === 'existe' ? 'Esse e-mail já tem acesso.' : 'Não foi possível adicionar.' }
  })
  alvo.querySelectorAll<HTMLButtonElement>('[data-redefinir]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Gerar uma nova senha para ${b.dataset.redefinir}? A senha atual deixa de valer.`)) return
    const r = await api<{ email: string; senha: string }>('/usuarios/redefinir', { email: b.dataset.redefinir })
    if (r.email === eu?.email) { sair(`Sua nova senha: ${r.senha}. Anote e entre com ela.`); return }
    mostrarSenha(r.email, r.senha)
  }))
  alvo.querySelectorAll<HTMLButtonElement>('[data-remover]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Remover o acesso de ${b.dataset.remover}?`)) return
    await api('/usuarios/remover', { email: b.dataset.remover }); await usuarios(alvo)
  }))
}

// ── Conta ──────────────────────────────────────────────────────────────────
function conta(alvo: HTMLElement) {
  const naoConta = guardado(CHAVE_NAO_CONTAR) === '1'
  alvo.innerHTML = `
  ${bloco('Este aparelho', `<label class="alternar grande"><input type="checkbox" data-nao-contar${naoConta ? ' checked' : ''}><span>Não contar as minhas visitas neste aparelho</span></label>
    <p class="nota">Marque no celular e no computador de quem mexe no site, para os números mostrarem só os visitantes de verdade.</p>`, { largo: true })}
  ${bloco('Trocar senha', `<form class="form" data-senha>
      <label class="campo">Senha atual<input name="atual" type="password" autocomplete="current-password" required></label>
      <label class="campo">Nova senha (8 caracteres ou mais)<input name="nova" type="password" autocomplete="new-password" minlength="8" maxlength="200" required></label>
      <button class="botao" type="submit">Trocar senha</button>
      <p class="aviso" data-aviso-senha role="status"></p>
    </form>`, { largo: true })}
  ${bloco('Sessão', `<p>Entrou como ${esc(eu?.nome || eu?.email)}${eu?.papel === 'admin' ? ' (administra)' : ''}. Por segurança, o acesso vale por ${eu?.horas ?? 12} horas; depois o painel pede a senha de novo.</p>
    <p style="display:flex;gap:12px;flex-wrap:wrap"><button class="botao botao-linha" type="button" data-sair>Sair</button><button class="botao botao-linha" type="button" data-sair-todos>Sair de todos os aparelhos</button></p>`, { largo: true })}`
  alvo.querySelector<HTMLInputElement>('[data-nao-contar]')!.addEventListener('change', (e) => {
    try { if ((e.target as HTMLInputElement).checked) localStorage.setItem(CHAVE_NAO_CONTAR, '1'); else localStorage.removeItem(CHAVE_NAO_CONTAR) } catch { /* segue */ }
  })
  alvo.querySelector<HTMLFormElement>('[data-senha]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const aviso = alvo.querySelector<HTMLElement>('[data-aviso-senha]')!
    try {
      const r = await api<{ token: string }>('/senha', { atual: f.get('atual'), nova: f.get('nova') })
      guardarToken(r.token); aviso.textContent = 'Senha trocada. Os outros aparelhos vão pedir a senha nova.'; (e.target as HTMLFormElement).reset()
    } catch (err) { aviso.textContent = (err as Error).message === 'senha-atual' ? 'A senha atual não confere.' : 'A nova senha precisa de 8 caracteres ou mais.' }
  })
  alvo.querySelector<HTMLButtonElement>('[data-sair]')!.addEventListener('click', () => sair())
  alvo.querySelector<HTMLButtonElement>('[data-sair-todos]')!.addEventListener('click', async () => {
    if (!confirm('Sair deste e de todos os outros aparelhos?')) return
    try { await api('/sair-todos', {}) } catch { /* sai mesmo assim */ }
    sair('Você saiu de todos os aparelhos.')
  })
}

// ── Início ─────────────────────────────────────────────────────────────────
let ultimaLargura = innerWidth
let rz = 0
addEventListener('resize', () => {
  clearTimeout(rz)
  rz = window.setTimeout(() => {
    if (Math.abs(innerWidth - ultimaLargura) < 40 || aba !== 'resumo' || !ultimo) return
    ultimaLargura = innerWidth
    const alvo = app.querySelector<HTMLElement>('[data-conteudo]')
    if (alvo) { alvo.innerHTML = resumo(ultimo); ligarResumo(alvo) }
  }, 200)
})

;(async () => {
  if (!token) return telaLogin()
  try { eu = await api<Eu>('/eu'); montar() } catch { /* sair() já mostrou o login */ }
})()
