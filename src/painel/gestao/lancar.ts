// Lançar ou editar um atendimento, em poucos toques: o dia (hoje, ontem ou
// outro, sempre à vista), o cliente, o que fez, o total cobrado (mudar o
// valor é o desconto), a forma de pagamento e Salvar. O lançamento novo em
// andamento fica guardado na aba: o voltar do celular não perde o que foi
// marcado.
import { FORMAS, lerReais, normalizar, somarDias } from '../../../api/gestao/calculo.mjs'
import type { Forma } from '../../../api/gestao/calculo.mjs'
import { E, ErroGestao, catalogo, clientes, invalidar, pedir } from './api'
import type { Atendimento, Cliente, Inicio, ItemCat } from './api'
import { aviso, diaCurto, esc, haQuanto, hoje, itensTexto, mensagemErro, nomeDia, nomeForma, plural, reais, valorCampo } from './comum'

/** preco: preço da linha em centavos (no novo, o do catálogo; na edição, o que foi gravado). custo: custo informado à mão na linha (mantido). */
type Escolha = { itemId: string; quantidade: number; preco: number; custo?: number }
type ClienteSel = { tipo: 'existe'; id: string; nome: string } | { tipo: 'novo'; nome: string; telefone: string } | { tipo: 'sem' } | null
const CHAVE_FORMA = 'slv.gestao.forma'
const guardada = (): Forma => {
  try { const f = localStorage.getItem(CHAVE_FORMA) as Forma; return FORMAS.includes(f) ? f : 'pix' } catch { return 'pix' }
}
const CHAVE_ANDAMENTO = 'slv.gestao.lancando.v2'
const lerAndamento = () => {
  try {
    const x = JSON.parse(sessionStorage.getItem(CHAVE_ANDAMENTO) ?? 'null')
    return x && Date.now() - x.em < 2 * 3600 * 1000 ? x : null
  } catch { return null }
}
const esquecerAndamento = () => { try { sessionStorage.removeItem(CHAVE_ANDAMENTO) } catch { /* segue */ } }
let verTodos = false
const MOSTRAR = { servico: 6, produto: 4 }

export async function telaLancar(tela: HTMLElement, opc: { clienteId?: string; atendimentoId?: string; dia?: string }) {
  const [cat, cls, ini] = await Promise.all([catalogo(), clientes(), E.inicio ? Promise.resolve(E.inicio) : pedir<Inicio>('GET', '/inicio')])
  E.inicio = ini
  let editar: Atendimento | null = null
  if (opc.atendimentoId) {
    try {
      editar = (await pedir<{ atendimento: Atendimento }>('GET', `/atendimentos/${encodeURIComponent(opc.atendimentoId)}`)).atendimento
    } catch (e) {
      if (e instanceof ErroGestao && e.message === 'nao-encontrado') { tela.innerHTML = '<p class="vazio">Este atendimento não existe mais (pode ter sido apagado). <a href="#gestao">Voltar</a></p>'; return }
      throw e
    }
  }
  const porId = new Map(cat.map((i) => [i.id, i]))
  const uso = new Map(ini.maisUsados.map((id, i) => [id, i]))
  const ordem = (a: ItemCat, b: ItemCat) => (uso.get(a.id) ?? 999) - (uso.get(b.id) ?? 999) || a.ordem - b.ordem
  const usados = new Set(editar?.itens.map((l) => l.itemId) ?? [])
  const visiveis = cat.filter((i) => i.ativo || usados.has(i.id))
  const servicos = visiveis.filter((i) => i.tipo === 'servico').sort(ordem)
  const produtos = visiveis.filter((i) => i.tipo === 'produto').sort(ordem)
  const corte = (n: number, k: number) => (n > k + 2 ? k : n)
  const nServ = corte(servicos.length, MOSTRAR.servico)
  const nProd = corte(produtos.length, MOSTRAR.produto)
  const escondidos = servicos.length - nServ + produtos.length - nProd
  const h = hoje()
  const ontem = somarDias(h, -1)

  const st = {
    idExterno: `painel-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
    dia: opc.dia && /^\d{4}-\d{2}-\d{2}$/.test(opc.dia) && opc.dia <= h ? opc.dia : h,
    hora: '',
    cliente: null as ClienteSel,
    busca: '',
    itens: [] as Escolha[],
    /** Total digitado (desconto); '' = a soma dos itens. */
    totalTexto: '',
    forma: guardada(),
    dividir: false,
    partes: [{ forma: guardada(), texto: '' }, { forma: 'dinheiro' as Forma, texto: '' }],
    observacao: '',
    salvando: false,
    voltou: false,
  }
  let recuperado = false
  if (!editar) {
    const a = lerAndamento()
    if (a && (!opc.clienteId || a.cliente?.id === opc.clienteId) && (!opc.dia || a.dia === opc.dia) && Array.isArray(a.itens) && a.itens.length) {
      const itens = (a.itens as Escolha[]).filter((x) => porId.get(x.itemId)?.ativo && Number.isInteger(x.preco))
      if (itens.length) {
        Object.assign(st, { idExterno: a.idExterno, dia: a.dia ?? st.dia, cliente: a.cliente, itens, totalTexto: a.totalTexto ?? '', forma: a.forma, dividir: a.dividir, partes: a.partes, observacao: a.observacao ?? '' })
        recuperado = true
      }
    }
  }
  if (opc.clienteId && !recuperado) {
    const c = cls.find((x) => x.id === opc.clienteId)
    if (c) st.cliente = { tipo: 'existe', id: c.id, nome: c.nome }
  }
  if (editar) {
    st.dia = editar.dia
    st.hora = editar.hora
    st.cliente = editar.cliente ? { tipo: 'existe', id: editar.cliente.id, nome: editar.cliente.nome } : { tipo: 'sem' }
    // Linhas do mesmo item (o desconto pode ter dividido uma em duas) voltam a ser uma;
    // o total gravado fica no campo Total cobrado, então nada muda se só o dia ou o cliente mudar.
    const somas = new Map<string, { q: number; v: number }>()
    for (const l of editar.itens) {
      const k = `${l.itemId}|${l.custoInformadoCentavos ?? ''}`
      const ja = somas.get(k)
      somas.set(k, { q: (ja?.q ?? 0) + l.quantidade, v: (ja?.v ?? 0) + l.precoCentavos * l.quantidade })
      if (!ja) st.itens.push({ itemId: l.itemId, quantidade: 0, preco: 0, ...(l.custoInformadoCentavos != null ? { custo: l.custoInformadoCentavos } : {}) })
    }
    for (const x of st.itens) {
      const s = somas.get(`${x.itemId}|${x.custo ?? ''}`)!
      x.quantidade = s.q
      x.preco = Math.round(s.v / s.q)
    }
    const somaEd = st.itens.reduce((a, x) => a + x.preco * x.quantidade, 0)
    if (somaEd !== editar.totalCentavos) st.totalTexto = valorCampo(editar.totalCentavos)
    if (editar.pagamentos.length > 1) {
      st.dividir = true
      st.partes = editar.pagamentos.slice(0, 2).map((p) => ({ forma: p.forma, texto: valorCampo(p.valorCentavos) }))
    } else st.forma = editar.pagamentos[0]?.forma ?? st.forma
    st.observacao = editar.observacao
  }

  const botaoItem = (i: ItemCat, k: number, mostra: number) => `<button type="button" class="g-item${k >= mostra ? ' g-extra' : ''}" data-item="${esc(i.id)}" aria-pressed="false"><span>${esc(i.nome)}</span><small>${i.aPartirDe ? 'a partir de ' : ''}${reais(i.precoCentavos).replace(',00', '')}</small></button>`
  const textoTodos = () => (verTodos ? 'Mostrar só os mais usados' : `Mostrar todos (mais ${[servicos.length - nServ ? plural(servicos.length - nServ, 'serviço', 'serviços') : '', produtos.length - nProd ? plural(produtos.length - nProd, 'produto', 'produtos') : ''].filter(Boolean).join(' e ')})`)
  tela.innerHTML = `
  <div class="g-lancar">
    <div class="g-lancar-cab"><h2 class="g-titulo">${editar ? 'Editar atendimento' : 'Novo atendimento'}</h2><a class="link" href="#gestao" data-cancelar>${editar ? 'Voltar' : 'Cancelar'}</a></div>
    ${recuperado ? '<p class="g-alerta">Voltou o lançamento que não foi salvo. <button type="button" class="link" data-recomecar>Começar de novo</button></p>' : ''}
    <section class="g-sec" data-sec="dia"></section>
    <section class="g-sec" data-sec="cliente"></section>
    <section class="g-sec g-itens${verTodos ? ' g-todos' : ''}" data-itens>
      <h3 class="g-sec-titulo">O que fez</h3>
      <div class="g-grade-itens" data-grade>${servicos.map((i, k) => botaoItem(i, k, nServ)).join('')}</div>
      ${produtos.length ? `<h3 class="g-sec-titulo">Produtos que levou</h3><div class="g-grade-itens" data-grade>${produtos.map((i, k) => botaoItem(i, k, nProd)).join('')}</div>` : ''}
      ${escondidos ? `<p class="g-outro"><button type="button" class="link" data-todos aria-expanded="${verTodos}">${textoTodos()}</button></p>` : ''}
    </section>
    <section class="g-sec" data-sec="resumo"></section>
    <section class="g-sec" data-sec="pagamento"></section>
    <details class="g-sec g-mais"${st.observacao ? ' open' : ''}>
      <summary>Anotação (opcional)</summary>
      <label class="campo"><span class="sr">Anotação</span><textarea maxlength="280" rows="2" data-obs placeholder="ex.: prefere máquina 2 dos lados">${esc(st.observacao)}</textarea></label>
      <p class="nota">Não anote dado de saúde, religião ou documentos.</p>
    </details>
    ${editar ? '<p class="g-perigo"><button type="button" class="link perigo" data-apagar>Apagar este atendimento</button></p>' : ''}
    <p class="erro" role="alert" data-erro></p>
    <div class="g-rodape-fixo"><button type="button" class="botao" data-salvar>Salvar</button></div>
  </div>`
  const $ = <T extends Element = HTMLElement>(s: string) => tela.querySelector<T>(s)!
  const erro = (t: string) => { $('[data-erro]').textContent = t }

  // ── Dia ──
  function desenharDia() {
    const qual = st.dia === h ? 'hoje' : st.dia === ontem ? 'ontem' : 'outro'
    $('[data-sec="dia"]').innerHTML = `<div class="g-dia-linha"><span class="g-rot">Dia</span><div class="segmentos g-dias" role="radiogroup" aria-label="Dia do atendimento">
        <button type="button" role="radio" aria-checked="${qual === 'hoje'}" data-d="hoje">Hoje</button>
        <button type="button" role="radio" aria-checked="${qual === 'ontem'}" data-d="ontem">Ontem</button>
        <button type="button" role="radio" aria-checked="${qual === 'outro'}" data-d="outro">Outro dia</button></div></div>
      <label class="campo g-outro-dia"${qual === 'outro' ? '' : ' hidden'}><span>${qual === 'outro' ? esc(nomeDia(st.dia, h)) : 'Qual dia'}</span><input type="date" max="${h}" min="${somarDias(h, -400)}" value="${esc(st.dia)}" data-dia></label>`
  }
  $('[data-sec="dia"]').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-d]')
    if (!b) return
    if (b.dataset.d === 'hoje') st.dia = h
    else if (b.dataset.d === 'ontem') st.dia = ontem
    else if (st.dia === h || st.dia === ontem) st.dia = somarDias(h, -2)
    desenharDia()
    if (b.dataset.d === 'outro') {
      const inp = tela.querySelector<HTMLInputElement>('[data-dia]')
      inp?.focus()
      try { inp?.showPicker?.() } catch { /* alguns navegadores só abrem com toque */ }
    }
    atualizarTotal()
  })
  $('[data-sec="dia"]').addEventListener('change', (e) => {
    const v = (e.target as HTMLInputElement).value
    if (v && v <= h) st.dia = v
    desenharDia()
    atualizarTotal()
  })

  // ── Cliente ──
  const recentes = () => cls.filter((c) => c.ultimaVisita).sort((a, b) => String(b.ultimaVisita).localeCompare(String(a.ultimaVisita))).slice(0, 4)
  function candidatos() {
    const b = normalizar(st.busca)
    const dig = st.busca.replace(/\D/g, '')
    if (b.length < 2 && dig.length < 4) return { titulo: 'Vieram por último', lista: recentes() }
    const lista = cls.filter((c) => (b.length >= 2 && normalizar(c.nome).includes(b)) || (dig.length >= 4 && c.telefone.includes(dig)))
      .sort((x, y) => Number(normalizar(y.nome).startsWith(b)) - Number(normalizar(x.nome).startsWith(b)) || String(y.ultimaVisita ?? '').localeCompare(String(x.ultimaVisita ?? '')))
      .slice(0, 5)
    return { titulo: '', lista }
  }
  const linhaCli = (c: Cliente) => `<li><button type="button" class="g-escolha" data-cli="${esc(c.id)}"><b>${esc(c.nome)}</b><small>${esc(haQuanto(c.ultimaVisita))}</small></button></li>`
  function desenharCandidatos() {
    const { titulo: t, lista } = candidatos()
    const b = st.busca.trim()
    const podeCadastrar = b.replace(/[\d\s()+-]/g, '').length >= 2 && !cls.some((c) => normalizar(c.nome) === normalizar(b))
    $('[data-cands]').innerHTML = `${t && lista.length ? `<li class="g-escolhas-titulo">${t}</li>` : ''}${lista.map(linhaCli).join('')}
      ${podeCadastrar ? `<li><button type="button" class="g-escolha" data-cadastrar><b>Cliente novo: ${esc(b)}</b><small>cadastrar</small></button></li>` : ''}
      <li><button type="button" class="g-escolha" data-sem><b>Sem cadastro</b><small>não guarda o nome</small></button></li>`
  }
  function desenharCliente() {
    const s = $('[data-sec="cliente"]')
    const c = st.cliente
    if (!c) {
      s.innerHTML = `<label class="campo"><span class="g-rot">Cliente</span><input type="search" data-busca placeholder="Buscar pelo nome ou celular" autocomplete="off" enterkeyhint="search" value="${esc(st.busca)}"></label><ul class="g-escolhas" data-cands></ul>`
      desenharCandidatos()
      const inp = $<HTMLInputElement>('[data-busca]')
      inp.addEventListener('input', () => { st.busca = inp.value; desenharCandidatos() })
      if (matchMedia('(pointer: fine)').matches && !editar) inp.focus()
      return
    }
    s.innerHTML = `<p class="g-escolhido"><span class="g-rot">Cliente</span> <b>${c.tipo === 'sem' ? 'Sem cadastro' : esc(c.nome)}</b>${c.tipo === 'novo' ? ' <small>novo</small>' : ''} <button type="button" class="link" data-trocar>trocar</button></p>
      ${c.tipo === 'novo' ? `<label class="campo">Celular com DDD (opcional)<input type="tel" inputmode="tel" autocomplete="off" placeholder="62 99999 9999" value="${esc(c.telefone)}" data-tel></label>` : ''}`
    s.querySelector<HTMLInputElement>('[data-tel]')?.addEventListener('input', (e) => { if (st.cliente?.tipo === 'novo') { st.cliente.telefone = (e.target as HTMLInputElement).value; guardar() } })
  }
  $('[data-sec="cliente"]').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button')
    if (!b) return
    if (b.dataset.cli) { const c = cls.find((x) => x.id === b.dataset.cli)!; st.cliente = { tipo: 'existe', id: c.id, nome: c.nome } }
    else if ('cadastrar' in b.dataset) st.cliente = { tipo: 'novo', nome: st.busca.trim(), telefone: '' }
    else if ('sem' in b.dataset) st.cliente = { tipo: 'sem' }
    else if ('trocar' in b.dataset) st.cliente = null
    else return
    erro('')
    desenharCliente()
    guardar()
  })

  // ── Itens ──
  const soma = () => st.itens.reduce((a, x) => a + x.preco * x.quantidade, 0)
  const tabela = () => st.itens.reduce((a, x) => a + porId.get(x.itemId)!.precoCentavos * x.quantidade, 0)
  const totalCobrado = () => (st.totalTexto.trim() ? lerReais(st.totalTexto) : soma())
  /** Itens mudaram com o total digitado: o total volta para a soma (senão vira desconto sem querer). */
  function voltarSoma() {
    if (!st.totalTexto.trim()) return
    st.totalTexto = ''
    st.voltou = true
  }
  function guardar() {
    if (editar) return
    try {
      if (!st.itens.length) sessionStorage.removeItem(CHAVE_ANDAMENTO)
      else sessionStorage.setItem(CHAVE_ANDAMENTO, JSON.stringify({ em: Date.now(), idExterno: st.idExterno, dia: st.dia, cliente: st.cliente, itens: st.itens, totalTexto: st.totalTexto, forma: st.forma, dividir: st.dividir, partes: st.partes, observacao: st.observacao }))
    } catch { /* sem armazenamento: segue */ }
  }
  function marcarItens() {
    tela.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((b) => b.setAttribute('aria-pressed', String(st.itens.some((x) => x.itemId === b.dataset.item))))
  }
  tela.querySelectorAll('[data-grade]').forEach((g) => g.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-item]')
    if (!b) return
    const id = b.dataset.item!
    const i = st.itens.findIndex((x) => x.itemId === id)
    if (i >= 0) st.itens = st.itens.filter((x) => x.itemId !== id)
    else st.itens.push({ itemId: id, quantidade: 1, preco: porId.get(id)!.precoCentavos })
    voltarSoma()
    erro('')
    marcarItens()
    desenharResumo()
  }))
  tela.querySelector('[data-todos]')?.addEventListener('click', (e) => {
    verTodos = !verTodos
    const b = e.currentTarget as HTMLButtonElement
    $('[data-itens]').classList.toggle('g-todos', verTodos)
    b.setAttribute('aria-expanded', String(verTodos))
    b.textContent = textoTodos()
  })

  function desenharResumo() {
    const s = $('[data-sec="resumo"]')
    if (!st.itens.length) { s.innerHTML = ''; atualizarTotal(); return }
    s.innerHTML = `<ul class="g-resumo">${st.itens.map((x, i) => {
      const it = porId.get(x.itemId)!
      return `<li><span class="g-r-nome">${esc(it.nome)}</span>
        <span class="g-qtd"><button type="button" aria-label="Menos um" data-menos="${i}">−</button><span aria-label="Quantidade">${x.quantidade}</span><button type="button" aria-label="Mais um" data-mais="${i}">+</button></span>
        <span class="g-r-valor">${reais(x.preco * x.quantidade)}</span></li>`
    }).join('')}</ul>
    <label class="g-total-campo"><span>Total cobrado</span><span class="g-preco"><span aria-hidden="true">R$</span><input inputmode="decimal" autocomplete="off" enterkeyhint="done" data-total-in value="${esc(st.totalTexto.trim() ? st.totalTexto : valorCampo(soma()))}"></span></label>
    <p class="nota" data-desconto></p>`
    atualizarTotal()
  }
  $('[data-sec="resumo"]').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.menos) {
      const k = Number(b.dataset.menos)
      if (st.itens[k].quantidade > 1) st.itens[k].quantidade--
      else { st.itens.splice(k, 1); marcarItens() }
    } else if (b.dataset.mais) {
      const x = st.itens[Number(b.dataset.mais)]
      x.quantidade = Math.min(20, x.quantidade + 1)
    } else return
    voltarSoma()
    desenharResumo()
  })
  $('[data-sec="resumo"]').addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement
    if (!('totalIn' in inp.dataset)) return
    // Digitar a própria soma não é desconto.
    st.totalTexto = lerReais(inp.value) === soma() ? '' : inp.value
    st.voltou = false
    inp.classList.toggle('invalido', lerReais(inp.value) === null)
    atualizarTotal()
  })
  $('[data-sec="resumo"]').addEventListener('focusin', (e) => {
    const inp = e.target as HTMLInputElement
    if (inp.matches('input')) setTimeout(() => inp.select(), 0)
  })
  $('[data-sec="resumo"]').addEventListener('keydown', (e) => { if (e.key === 'Enter') (e.target as HTMLElement).blur() })
  function atualizarTotal() {
    const t = totalCobrado()
    const d = tela.querySelector('[data-desconto]')
    if (d) {
      const tab = tabela()
      const dif = t === null ? 0 : tab - t
      d.textContent = st.voltou ? 'Os itens mudaram: o total voltou para a soma.'
        : t === null ? 'Valor inválido (ex.: 75 ou 75,50).'
        : dif > 0 ? `Desconto de ${reais(dif)} (tabela: ${reais(tab)}).`
        : dif < 0 ? `${reais(-dif)} acima da tabela.`
        : 'Deu desconto? Mude o total.'
    }
    const quando = st.dia === h ? '' : `, ${diaCurto(st.dia)}`
    $('[data-salvar]').textContent = st.salvando ? 'Salvando…' : t === null || !st.itens.length ? `Salvar${quando}` : `Salvar ${reais(t)}${quando}`
    desenharPartes()
    guardar()
  }

  // ── Pagamento ──
  function desenharPagamento() {
    $('[data-sec="pagamento"]').innerHTML = `<h3 class="g-sec-titulo">Pagamento</h3>
      ${st.dividir ? `<div class="g-partes" data-partes></div>` : `<div class="segmentos g-formas" role="radiogroup" aria-label="Forma de pagamento">${FORMAS.map((f) => `<button type="button" role="radio" aria-checked="${f === st.forma}" data-forma="${f}">${nomeForma(f)}</button>`).join('')}</div>`}
      <p class="g-outro"><button type="button" class="link" data-dividir>${st.dividir ? 'Pagou com uma forma só' : 'Pagou com duas formas'}</button></p>`
    desenharPartes()
  }
  function desenharPartes() {
    const box = tela.querySelector('[data-partes]')
    if (!box || !st.dividir) return
    const t = totalCobrado() ?? 0
    const primeira = lerReais(st.partes[0].texto) ?? 0
    const opcoes = (sel: Forma) => FORMAS.map((f) => `<option value="${f}"${f === sel ? ' selected' : ''}>${nomeForma(f)}</option>`).join('')
    if (!box.children.length) {
      box.innerHTML = `<div class="g-parte"><label class="campo seletor"><span class="sr">Primeira forma</span><select data-pf="0">${opcoes(st.partes[0].forma)}</select></label><label class="campo"><span class="sr">Valor</span><input inputmode="decimal" autocomplete="off" value="${esc(st.partes[0].texto)}" data-pv placeholder="valor"></label></div>
        <div class="g-parte"><label class="campo seletor"><span class="sr">Segunda forma</span><select data-pf="1">${opcoes(st.partes[1].forma)}</select></label><output data-resto></output></div>`
    }
    box.querySelector('[data-resto]')!.textContent = primeira > t ? 'passa do total' : `o resto: ${reais(t - primeira)}`
  }
  $('[data-sec="pagamento"]').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.forma) {
      st.forma = b.dataset.forma as Forma
      tela.querySelectorAll('[data-forma]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    } else if ('dividir' in b.dataset) {
      st.dividir = !st.dividir
      if (st.dividir) {
        st.partes[0].forma = st.forma
        if (st.partes[1].forma === st.forma) st.partes[1].forma = st.forma === 'dinheiro' ? 'pix' : 'dinheiro'
      }
      desenharPagamento()
    }
    guardar()
  })
  $('[data-sec="pagamento"]').addEventListener('change', (e) => {
    const s = e.target as HTMLSelectElement
    if (s.dataset.pf) st.partes[Number(s.dataset.pf)].forma = s.value as Forma
    guardar()
  })
  $('[data-sec="pagamento"]').addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement
    if ('pv' in inp.dataset) { st.partes[0].texto = inp.value; desenharPartes(); guardar() }
  })

  $<HTMLTextAreaElement>('[data-obs]').addEventListener('input', (e) => { st.observacao = (e.target as HTMLTextAreaElement).value; guardar() })

  $('[data-cancelar]').addEventListener('click', (e) => {
    if (editar) { e.preventDefault(); if (history.length > 1) history.back(); else E.ctx.navegar(''); return }
    if (st.itens.length && !confirm('Descartar este lançamento? O que foi marcado se perde.')) { e.preventDefault(); return }
    esquecerAndamento()
  })
  tela.querySelector('[data-recomecar]')?.addEventListener('click', () => {
    esquecerAndamento()
    E.ctx.navegar(['lancar', opc.dia ? `dia/${opc.dia}` : '', opc.clienteId ? `cliente/${opc.clienteId}` : ''].filter(Boolean).join('/'), true)
  })

  // ── Salvar ──
  async function salvar() {
    if (st.salvando) return
    if (!st.cliente) return erro('Escolha o cliente ou toque em Sem cadastro.')
    if (!st.itens.length) return erro('Toque no que foi feito.')
    const total = totalCobrado()
    if (total === null) return erro('Confira o total cobrado (ex.: 75 ou 75,50).')
    if (total === 0 && !confirm('Lançar como cortesia, por R$ 0,00?')) return
    let pagamentos: { forma: Forma; valorCentavos: number }[] | null = null
    if (st.dividir) {
      const p1 = lerReais(st.partes[0].texto)
      if (p1 === null || p1 > total) return erro('Confira o valor da primeira forma de pagamento.')
      pagamentos = [{ forma: st.partes[0].forma, valorCentavos: p1 }, { forma: st.partes[1].forma, valorCentavos: total - p1 }]
    }
    st.salvando = true
    atualizarTotal()
    const botao = $<HTMLButtonElement>('[data-salvar]')
    botao.disabled = true
    erro('')
    try {
      let cliente: { id: string } | null = null
      const c = st.cliente
      if (c.tipo === 'existe') cliente = { id: c.id }
      else if (c.tipo === 'novo') {
        try {
          const r = await pedir<{ cliente: Cliente }>('POST', '/clientes', { nome: c.nome, telefone: c.telefone || undefined })
          st.cliente = { tipo: 'existe', id: r.cliente.id, nome: r.cliente.nome }
          cls.push(r.cliente)
        } catch (e) {
          if (!(e instanceof ErroGestao) || e.message !== 'telefone-existe') throw e
          const outro = e.dados.cliente as { id: string; nome: string }
          st.cliente = { tipo: 'existe', id: outro.id, nome: outro.nome }
          aviso(`Esse celular já era de ${outro.nome}: o atendimento foi para a ficha dele.`, undefined, 6)
        }
        cliente = { id: (st.cliente as { id: string }).id }
      }
      const corpo: Record<string, unknown> = {
        cliente,
        itens: st.itens.map((x) => ({ itemId: x.itemId, quantidade: x.quantidade, precoCentavos: x.preco, ...(x.custo != null ? { custoCentavos: x.custo } : {}) })),
        ...(total !== soma() ? { totalCentavos: total } : {}),
        ...(pagamentos ? { pagamentos } : { pagamento: st.forma }),
        observacao: st.observacao.trim(),
        dia: st.dia,
        // Na edição a hora fica a mesma; no lançamento novo a API usa agora (hoje) ou meio-dia (outro dia).
        ...(editar ? { hora: st.hora } : {}),
      }
      let r: { atendimento: Atendimento }
      if (editar) r = await pedir('PUT', `/atendimentos/${editar.id}`, { ...corpo, versao: editar.versao })
      else r = await pedir('POST', '/atendimentos', { ...corpo, idExterno: st.idExterno })
      try { localStorage.setItem(CHAVE_FORMA, pagamentos ? pagamentos[0].forma : st.forma) } catch { /* segue */ }
      if (!editar) esquecerAndamento()
      invalidar()
      const a = r.atendimento
      const resumo = `${itensTexto(a, ' + ')}, ${reais(a.totalCentavos)}${a.dia !== h ? `, em ${diaCurto(a.dia)}` : ''}`
      // Volta para o Início mostrando o período em que o atendimento caiu.
      const dentro = E.periodo && lerDentro(E.periodo, a.dia)
      if (!dentro) E.periodo = a.dia.slice(0, 7)
      if (editar) aviso(`Salvo: ${resumo}.`, undefined, 5)
      else aviso(`Lançado: ${resumo}.`, {
        rotulo: 'Desfazer',
        fazer: async () => {
          try {
            await pedir('DELETE', `/atendimentos/${a.id}`)
            invalidar()
            aviso('Lançamento desfeito.', undefined, 4)
            if (location.hash.startsWith('#gestao') && !location.hash.startsWith('#gestao/')) E.ctx.navegar('', true)
            else if (location.hash.startsWith('#gestao/inicio')) E.ctx.navegar(location.hash.slice('#gestao/'.length), true)
          } catch (e) { aviso(mensagemErro(e), undefined, 6) }
        },
      })
      E.ctx.navegar(`inicio/${E.periodo}`)
    } catch (e) {
      st.salvando = false
      botao.disabled = false
      atualizarTotal()
      if (e instanceof ErroGestao && e.message === 'versao') erro('Este atendimento foi mudado em outro aparelho. Volte e abra de novo.')
      else erro(mensagemErro(e))
    }
  }
  $('[data-salvar]').addEventListener('click', salvar)
  tela.querySelector('[data-apagar]')?.addEventListener('click', async () => {
    if (!editar || !confirm('Apagar este atendimento? Ele sai do que entrou e do histórico do cliente.')) return
    try {
      await pedir('DELETE', `/atendimentos/${editar.id}`)
      invalidar()
      aviso('Atendimento apagado.', undefined, 4)
      E.ctx.navegar(`inicio/${E.periodo || editar.dia.slice(0, 7)}`)
    } catch (e) { erro(mensagemErro(e)) }
  })

  desenharDia()
  desenharCliente()
  marcarItens()
  desenharResumo()
  desenharPagamento()
}

/** O dia está dentro do período guardado (palavra do endereço)? */
function lerDentro(token: string, dia: string) {
  if (/^\d{4}-\d{2}$/.test(token)) return dia.startsWith(token)
  if (/^\d{4}$/.test(token)) return dia.startsWith(token)
  if (/^\d{4}-\d{2}-\d{2}$/.test(token)) return dia === token
  if (token.startsWith('s')) return dia >= token.slice(1) && dia <= somarDias(token.slice(1), 6)
  const [de, ate] = token.split('_')
  return !!ate && dia >= de && dia <= ate
}
