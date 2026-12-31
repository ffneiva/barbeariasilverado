// Lançar, editar ou conferir (rascunho) um atendimento. Caso comum em 4
// toques: Lançar, cliente recente, Corte + Barba, Salvar (a forma de
// pagamento já vem marcada com a última usada neste aparelho).
import { FORMAS, lerReais, normalizar, somarDias } from '../../../api/gestao/calculo.mjs'
import type { Forma } from '../../../api/gestao/calculo.mjs'
import { E, ErroGestao, catalogo, clientes, invalidar, pedir } from './api'
import type { Atendimento, Cliente, Inicio, ItemCat, Rascunho } from './api'
import { aviso, esc, haQuanto, hoje, mensagemErro, nomeForma, reais, valorCampo } from './comum'

type Escolha = { itemId: string; quantidade: number; texto: string }
type ClienteSel = { tipo: 'existe'; id: string; nome: string } | { tipo: 'novo'; nome: string; telefone: string } | { tipo: 'sem' } | null
const CHAVE_FORMA = 'slv.gestao.forma'
const guardada = (): Forma => {
  try { const f = localStorage.getItem(CHAVE_FORMA) as Forma; return FORMAS.includes(f) ? f : 'pix' } catch { return 'pix' }
}

export async function telaLancar(tela: HTMLElement, opc: { clienteId?: string; atendimentoId?: string; rascunhoId?: string }) {
  const [cat, cls, ini] = await Promise.all([catalogo(), clientes(), E.inicio ? Promise.resolve(E.inicio) : pedir<Inicio>('GET', '/inicio')])
  E.inicio = ini
  let editar: Atendimento | null = null
  let rascunho: Rascunho | null = null
  if (opc.atendimentoId) editar = (await pedir<{ atendimento: Atendimento }>('GET', `/atendimentos/${encodeURIComponent(opc.atendimentoId)}`)).atendimento
  if (opc.rascunhoId) {
    rascunho = (await pedir<{ rascunhos: Rascunho[] }>('GET', '/rascunhos')).rascunhos.find((r) => r.id === opc.rascunhoId) ?? null
    if (!rascunho) { tela.innerHTML = '<p class="vazio">Este rascunho já foi conferido ou descartado. <a href="#gestao/rascunhos">Voltar</a></p>'; return }
  }
  const porId = new Map(cat.map((i) => [i.id, i]))
  const uso = new Map(ini.maisUsados.map((id, i) => [id, i]))
  const ordem = (a: ItemCat, b: ItemCat) => (uso.get(a.id) ?? 999) - (uso.get(b.id) ?? 999) || a.ordem - b.ordem
  const usados = new Set(editar?.itens.map((l) => l.itemId) ?? [])
  const visiveis = cat.filter((i) => i.ativo || usados.has(i.id))
  const servicos = visiveis.filter((i) => i.tipo === 'servico').sort(ordem)
  const produtos = visiveis.filter((i) => i.tipo === 'produto').sort(ordem)

  const st = {
    idExterno: `painel-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
    cliente: null as ClienteSel,
    busca: '',
    itens: [] as Escolha[],
    outro: false,
    totalTexto: '',
    forma: guardada(),
    dividir: false,
    partes: [{ forma: guardada(), texto: '' }, { forma: 'dinheiro' as Forma, texto: '' }],
    observacao: '',
    dia: '',
    hora: '',
    salvando: false,
  }
  if (opc.clienteId) {
    const c = cls.find((x) => x.id === opc.clienteId)
    if (c) st.cliente = { tipo: 'existe', id: c.id, nome: c.nome }
  }
  if (editar) {
    st.cliente = editar.cliente ? { tipo: 'existe', id: editar.cliente.id, nome: editar.cliente.nome } : { tipo: 'sem' }
    for (const l of editar.itens) {
      const ja = st.itens.find((x) => x.itemId === l.itemId && lerReais(x.texto) === l.precoCentavos)
      if (ja) ja.quantidade += l.quantidade
      else st.itens.push({ itemId: l.itemId, quantidade: l.quantidade, texto: valorCampo(l.precoCentavos) })
    }
    if (editar.pagamentos.length > 1) {
      st.dividir = true
      st.partes = editar.pagamentos.slice(0, 2).map((p) => ({ forma: p.forma, texto: valorCampo(p.valorCentavos) }))
    } else st.forma = editar.pagamentos[0]?.forma ?? st.forma
    st.observacao = editar.observacao
    st.dia = editar.dia
    st.hora = editar.hora
  }

  const titulo = editar ? 'Editar atendimento' : rascunho ? 'Conferir lançamento por mensagem' : 'Lançar atendimento'
  const botaoItem = (i: ItemCat) => `<button type="button" class="g-item" data-item="${esc(i.id)}" aria-pressed="false"><span>${esc(i.nome)}</span><small>${i.aPartirDe ? 'a partir de ' : ''}${reais(i.precoCentavos).replace(',00', '')}</small></button>`
  tela.innerHTML = `
  <div class="g-lancar">
    <div class="g-lancar-cab"><h2 class="g-titulo">${titulo}</h2><a class="link" href="#gestao${rascunho ? '/rascunhos' : ''}" data-cancelar>Cancelar</a></div>
    ${rascunho ? `<blockquote class="g-rascunho"><p>${esc(rascunho.texto)}</p><small>${esc(rascunho.origem || 'mensagem')}, ${esc(new Date(rascunho.recebidoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</small></blockquote>` : ''}
    <section class="g-sec" data-sec="cliente"></section>
    <section class="g-sec">
      <h3 class="g-sec-titulo">O que fez</h3>
      <div class="g-grade-itens" data-grade>${servicos.map(botaoItem).join('')}</div>
      ${produtos.length ? `<h3 class="g-sec-titulo">Produtos</h3><div class="g-grade-itens" data-grade>${produtos.map(botaoItem).join('')}</div>` : ''}
    </section>
    <section class="g-sec" data-sec="resumo"></section>
    <section class="g-sec" data-sec="pagamento"></section>
    <details class="g-sec g-mais"${st.observacao || (editar && editar.dia !== hoje()) ? ' open' : ''}>
      <summary>Mais: observação, outro dia ou hora</summary>
      <label class="campo">Observação<textarea maxlength="280" rows="2" data-obs>${esc(st.observacao)}</textarea></label>
      <p class="nota">Anote preferências de corte. Não anote dado de saúde, religião ou documentos.</p>
      <div class="g-dois">
        <label class="campo">Dia<input type="date" max="${hoje()}" min="${somarDias(hoje(), -400)}" value="${esc(st.dia)}" data-dia></label>
        <label class="campo">Hora<input type="time" value="${esc(st.hora)}" data-hora></label>
      </div>
    </details>
    ${editar ? '<p class="g-perigo"><button type="button" class="link perigo" data-apagar>Apagar este atendimento</button></p>' : ''}
    ${rascunho ? '<p class="g-perigo"><button type="button" class="link perigo" data-descartar>Descartar esta mensagem</button></p>' : ''}
    <p class="erro" role="alert" data-erro></p>
    <div class="g-rodape-fixo"><button type="button" class="botao" data-salvar>Salvar</button></div>
  </div>`
  const $ = <T extends Element = HTMLElement>(s: string) => tela.querySelector<T>(s)!
  const erro = (t: string) => { $('[data-erro]').textContent = t }

  // ── Cliente ──
  const recentes = () => cls.filter((c) => c.ultimaVisita && c.ultimaVisita >= somarDias(hoje(), -7)).sort((a, b) => String(b.ultimaVisita).localeCompare(String(a.ultimaVisita))).slice(0, 6)
  function candidatos() {
    const b = normalizar(st.busca)
    const dig = st.busca.replace(/\D/g, '')
    if (b.length < 2 && dig.length < 4) return { titulo: 'Atendidos nos últimos 7 dias', lista: recentes() }
    const lista = cls.filter((c) => (b.length >= 2 && normalizar(c.nome).includes(b)) || (dig.length >= 4 && c.telefone.includes(dig)))
      .sort((x, y) => Number(normalizar(y.nome).startsWith(b)) - Number(normalizar(x.nome).startsWith(b)) || String(y.ultimaVisita ?? '').localeCompare(String(x.ultimaVisita ?? '')))
      .slice(0, 6)
    return { titulo: '', lista }
  }
  const linhaCli = (c: Cliente) => `<li><button type="button" class="g-escolha" data-cli="${esc(c.id)}"><b>${esc(c.nome)}</b><small>${esc(haQuanto(c.ultimaVisita))}${c.visitas ? `, ${c.visitas} visita(s)` : ''}</small></button></li>`
  function desenharCandidatos() {
    const { titulo: t, lista } = candidatos()
    const b = st.busca.trim()
    const podeCadastrar = b.replace(/[\d\s()+-]/g, '').length >= 2 && !cls.some((c) => normalizar(c.nome) === normalizar(b))
    $('[data-cands]').innerHTML = `${t && lista.length ? `<li class="g-escolhas-titulo">${t}</li>` : ''}${lista.map(linhaCli).join('')}
      ${podeCadastrar ? `<li><button type="button" class="g-escolha" data-cadastrar><b>Cadastrar “${esc(b)}”</b><small>cliente novo</small></button></li>` : ''}
      <li><button type="button" class="g-escolha" data-sem><b>Sem cadastro</b><small>entra no faturamento, sem nome</small></button></li>`
  }
  function desenharCliente() {
    const s = $('[data-sec="cliente"]')
    const c = st.cliente
    if (!c) {
      s.innerHTML = `<label class="campo"><span>Cliente</span><input type="search" data-busca placeholder="Nome ou telefone" autocomplete="off" enterkeyhint="search" value="${esc(st.busca)}"></label><ul class="g-escolhas" data-cands></ul>`
      desenharCandidatos()
      const inp = $<HTMLInputElement>('[data-busca]')
      inp.addEventListener('input', () => { st.busca = inp.value; desenharCandidatos() })
      if (matchMedia('(pointer: fine)').matches && !editar) inp.focus()
      return
    }
    s.innerHTML = `<p class="g-escolhido"><span>Cliente</span> <b>${c.tipo === 'sem' ? 'Sem cadastro' : esc(c.nome)}</b>${c.tipo === 'novo' ? ' <small>novo</small>' : ''} <button type="button" class="link" data-trocar>trocar</button></p>
      ${c.tipo === 'novo' ? `<label class="campo">Celular com DDD (opcional)<input type="tel" inputmode="tel" autocomplete="off" placeholder="62 99999 9999" value="${esc(c.telefone)}" data-tel></label>` : ''}`
    s.querySelector<HTMLInputElement>('[data-tel]')?.addEventListener('input', (e) => { if (st.cliente?.tipo === 'novo') st.cliente.telefone = (e.target as HTMLInputElement).value })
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
    if (st.cliente?.tipo === 'novo') tela.querySelector<HTMLInputElement>('[data-tel]')?.focus()
  })

  // ── Itens ──
  const precoDe = (x: Escolha) => lerReais(x.texto)
  const soma = () => st.itens.reduce((a, x) => a + (precoDe(x) ?? 0) * x.quantidade, 0)
  const totalCobrado = () => (st.outro ? lerReais(st.totalTexto) : soma())
  function marcarItens() {
    tela.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((b) => b.setAttribute('aria-pressed', String(st.itens.some((x) => x.itemId === b.dataset.item))))
  }
  tela.querySelectorAll('[data-grade]').forEach((g) => g.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-item]')
    if (!b) return
    const id = b.dataset.item!
    const i = st.itens.findIndex((x) => x.itemId === id)
    if (i >= 0) st.itens.splice(i, 1)
    else st.itens.push({ itemId: id, quantidade: 1, texto: valorCampo(porId.get(id)!.precoCentavos) })
    erro('')
    marcarItens()
    desenharResumo()
  }))

  function desenharResumo() {
    const s = $('[data-sec="resumo"]')
    if (!st.itens.length) { s.innerHTML = ''; atualizarTotal(); return }
    s.innerHTML = `<ul class="g-resumo">${st.itens.map((x, i) => {
      const it = porId.get(x.itemId)!
      return `<li><span class="g-r-nome">${esc(it.nome)}</span>
        <span class="g-qtd"><button type="button" aria-label="Menos um" data-menos="${i}">−</button><span aria-label="Quantidade">${x.quantidade}</span><button type="button" aria-label="Mais um" data-mais="${i}">+</button></span>
        <label class="g-preco"><span class="sr">Preço de ${esc(it.nome)}</span><span aria-hidden="true">R$</span><input inputmode="decimal" autocomplete="off" value="${esc(x.texto)}" data-preco="${i}"></label></li>`
    }).join('')}</ul>
    <div class="g-total-linha"><span>Total</span><strong data-total></strong></div>
    <p class="g-outro"><button type="button" class="link" data-outro>${st.outro ? 'Usar a soma dos itens' : 'Cobrei outro valor'}</button></p>
    ${st.outro ? `<label class="campo">Total cobrado<input inputmode="decimal" autocomplete="off" value="${esc(st.totalTexto)}" data-total-in></label>` : ''}
    <p class="nota" data-desconto></p>`
    atualizarTotal()
  }
  $('[data-sec="resumo"]').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.menos) {
      const x = st.itens[Number(b.dataset.menos)]
      if (x.quantidade > 1) x.quantidade--
      else { st.itens.splice(Number(b.dataset.menos), 1); marcarItens() }
    } else if (b.dataset.mais) {
      const x = st.itens[Number(b.dataset.mais)]
      x.quantidade = Math.min(20, x.quantidade + 1)
    } else if ('outro' in b.dataset) {
      st.outro = !st.outro
      if (st.outro && !st.totalTexto) st.totalTexto = valorCampo(soma())
    } else return
    desenharResumo()
    if ('outro' in b.dataset && st.outro) tela.querySelector<HTMLInputElement>('[data-total-in]')?.select()
  })
  $('[data-sec="resumo"]').addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement
    if (inp.dataset.preco) st.itens[Number(inp.dataset.preco)].texto = inp.value
    if ('totalIn' in inp.dataset) st.totalTexto = inp.value
    inp.classList.toggle('invalido', lerReais(inp.value) === null)
    atualizarTotal()
  })
  $('[data-sec="resumo"]').addEventListener('focusin', (e) => {
    const inp = e.target as HTMLInputElement
    if (inp.matches('input')) setTimeout(() => inp.select(), 0)
  })
  function atualizarTotal() {
    const t = totalCobrado()
    const el = tela.querySelector('[data-total]')
    if (el) el.textContent = t === null ? 'valor inválido' : reais(t)
    const d = tela.querySelector('[data-desconto]')
    if (d) {
      const tabela = st.itens.reduce((a, x) => a + porId.get(x.itemId)!.precoCentavos * x.quantidade, 0)
      const dif = t === null ? 0 : tabela - t
      d.textContent = dif > 0 ? `Desconto de ${reais(dif)} sobre a tabela (${reais(tabela)}).` : dif < 0 ? `Acréscimo de ${reais(-dif)} sobre a tabela.` : ''
    }
    $('[data-salvar]').textContent = st.salvando ? 'Salvando…' : t === null || !st.itens.length ? 'Salvar' : `Salvar, ${reais(t)}`
    desenharPartes()
  }

  // ── Pagamento ──
  function desenharPagamento() {
    $('[data-sec="pagamento"]').innerHTML = `<h3 class="g-sec-titulo">Pagamento</h3>
      ${st.dividir ? `<div class="g-partes" data-partes></div>` : `<div class="segmentos g-formas" role="radiogroup" aria-label="Forma de pagamento">${FORMAS.map((f) => `<button type="button" role="radio" aria-checked="${f === st.forma}" data-forma="${f}">${nomeForma(f)}</button>`).join('')}</div>`}
      <p class="g-outro"><button type="button" class="link" data-dividir>${st.dividir ? 'Uma forma só' : 'Dividir em duas formas'}</button></p>`
    desenharPartes()
  }
  function desenharPartes() {
    const box = tela.querySelector('[data-partes]')
    if (!box || !st.dividir) return
    const t = totalCobrado() ?? 0
    const primeira = lerReais(st.partes[0].texto) ?? 0
    const opcoes = (sel: Forma) => FORMAS.map((f) => `<option value="${f}"${f === sel ? ' selected' : ''}>${nomeForma(f)}</option>`).join('')
    if (!box.children.length) {
      box.innerHTML = `<div class="g-parte"><label class="campo seletor"><span class="sr">Forma</span><select data-pf="0">${opcoes(st.partes[0].forma)}</select></label><label class="campo"><span class="sr">Valor</span><input inputmode="decimal" autocomplete="off" value="${esc(st.partes[0].texto)}" data-pv placeholder="valor"></label></div>
        <div class="g-parte"><label class="campo seletor"><span class="sr">Forma</span><select data-pf="1">${opcoes(st.partes[1].forma)}</select></label><output data-resto></output></div>`
    }
    const r = box.querySelector('[data-resto]')!
    r.textContent = primeira > t ? 'a primeira parte passa do total' : `o resto: ${reais(t - primeira)}`
  }
  $('[data-sec="pagamento"]').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.forma) {
      st.forma = b.dataset.forma as Forma
      tela.querySelectorAll('[data-forma]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    } else if ('dividir' in b.dataset) {
      st.dividir = !st.dividir
      if (st.dividir) st.partes[0].forma = st.forma
      desenharPagamento()
    }
  })
  $('[data-sec="pagamento"]').addEventListener('change', (e) => {
    const s = e.target as HTMLSelectElement
    if (s.dataset.pf) st.partes[Number(s.dataset.pf)].forma = s.value as Forma
  })
  $('[data-sec="pagamento"]').addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement
    if ('pv' in inp.dataset) { st.partes[0].texto = inp.value; desenharPartes() }
  })

  // ── Mais ──
  $<HTMLTextAreaElement>('[data-obs]').addEventListener('input', (e) => { st.observacao = (e.target as HTMLTextAreaElement).value })
  $<HTMLInputElement>('[data-dia]').addEventListener('input', (e) => { st.dia = (e.target as HTMLInputElement).value })
  $<HTMLInputElement>('[data-hora]').addEventListener('input', (e) => { st.hora = (e.target as HTMLInputElement).value })

  // ── Salvar ──
  async function salvar() {
    if (st.salvando) return
    if (!st.cliente) return erro('Escolha o cliente ou toque em Sem cadastro.')
    if (!st.itens.length) return erro('Toque no que foi feito.')
    if (st.itens.some((x) => precoDe(x) === null)) return erro('Confira o preço dos itens (ex.: 47 ou 47,50).')
    const total = totalCobrado()
    if (total === null) return erro('Confira o total cobrado (ex.: 75 ou 75,50).')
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
          aviso(`Esse telefone já era de ${outro.nome}: o atendimento foi para a ficha dele.`, undefined, 6)
        }
        cliente = { id: (st.cliente as { id: string }).id }
      }
      const corpo: Record<string, unknown> = {
        cliente,
        itens: st.itens.map((x) => ({ itemId: x.itemId, quantidade: x.quantidade, precoCentavos: precoDe(x) })),
        ...(st.outro ? { totalCentavos: total } : {}),
        ...(pagamentos ? { pagamentos } : { pagamento: st.forma }),
        observacao: st.observacao.trim(),
        ...(st.dia ? { dia: st.dia } : {}),
        ...(st.hora ? { hora: st.hora } : {}),
      }
      let r: { atendimento: Atendimento }
      if (editar) r = await pedir('PUT', `/atendimentos/${editar.id}`, { ...corpo, versao: editar.versao })
      else if (rascunho) r = await pedir('POST', `/rascunhos/${rascunho.id}/confirmar`, corpo)
      else r = await pedir('POST', '/atendimentos', { ...corpo, idExterno: st.idExterno })
      try { localStorage.setItem(CHAVE_FORMA, pagamentos ? pagamentos[0].forma : st.forma) } catch { /* segue */ }
      invalidar()
      const a = r.atendimento
      const resumo = `${a.itens.map((l) => l.nome).join(' + ')}, ${reais(a.totalCentavos)}, ${a.pagamentos.map((p) => nomeForma(p.forma)).join(' + ')}`
      if (editar) aviso(`Atendimento salvo: ${resumo}.`, undefined, 5)
      else aviso(`Lançado: ${resumo}.`, {
        rotulo: 'Desfazer',
        fazer: async () => {
          try {
            await pedir('DELETE', `/atendimentos/${a.id}`)
            invalidar()
            aviso('Lançamento desfeito.', undefined, 4)
            if (location.hash === '#gestao' || location.hash === '') E.ctx.navegar('', true)
          } catch (e) { aviso(mensagemErro(e), undefined, 6) }
        },
      })
      E.ctx.navegar('')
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
    if (!editar || !confirm('Apagar este atendimento? Ele sai do faturamento e do histórico do cliente.')) return
    try {
      await pedir('DELETE', `/atendimentos/${editar.id}`)
      invalidar()
      aviso('Atendimento apagado.', undefined, 4)
      history.back()
    } catch (e) { erro(mensagemErro(e)) }
  })
  tela.querySelector('[data-descartar]')?.addEventListener('click', async () => {
    if (!rascunho || !confirm('Descartar esta mensagem? Nada é lançado e o texto é apagado.')) return
    try {
      await pedir('POST', `/rascunhos/${rascunho.id}/descartar`, {})
      invalidar()
      E.ctx.navegar('rascunhos')
    } catch (e) { erro(mensagemErro(e)) }
  })

  desenharCliente()
  marcarItens()
  desenharResumo()
  desenharPagamento()
}
