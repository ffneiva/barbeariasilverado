// Custos num lugar só: as contas e despesas do mês, cada uma com o dia em que
// foi paga (aluguel, água, energia, internet, MEI, compras), e o custo de cada
// serviço e produto. No fim, as taxas da maquininha e os outros ajustes.
import { CATEGORIAS, FORMAS, VARIAVEIS, brasilia, diasNoMes, lerReais, somarMeses } from '../../../api/gestao/calculo.mjs'
import type { Categoria, Forma } from '../../../api/gestao/calculo.mjs'
import { PRODUCTS, SERVICES } from '../../lib/business'
import { E, catalogo, invalidar, pedir } from './api'
import type { Ajustes, Fixo, ItemCat, Sugestao } from './api'
import { aviso, diaCurto, esc, hoje, mensagemErro, nomeCategoria, nomeForma, nomeMesCurto, reais, seletorMes, valorCampo } from './comum'

/** Preço que está no site hoje (src/lib/business.ts), para avisar quando difere. */
const NO_SITE = new Map<string, number>([
  ...SERVICES.filter((s) => s.price != null).map((s) => [s.id, Math.round(s.price! * 100)] as [string, number]),
  ...PRODUCTS.map((p) => [p.id, Math.round(p.price * 100)] as [string, number]),
])
const bpsTexto = (b: number) => (b / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const nomeCusto = (f: { categoria: Categoria; descricao: string }) => (f.categoria === 'outros' ? f.descricao || 'Outros' : nomeCategoria(f.categoria))

type Rascunho = { id?: string; versao?: number; dia: string; categoria: Categoria; descricao: string; valor: string; forma: Forma | '' }

/** Formulário de uma conta ou despesa (nova ou editando). */
function formCusto(r: Rascunho, mes: string) {
  const h = hoje()
  const ultimo = `${mes}-${String(diasNoMes(mes)).padStart(2, '0')}`
  return `<form class="form g-form-custo" data-form-custo${r.id ? ` data-id="${esc(r.id)}"` : ''}>
    <div class="g-dois">
      <label class="campo">Dia em que pagou<input type="date" name="dia" value="${esc(r.dia)}" required max="${ultimo > h ? ultimo : h}"></label>
      <label class="campo">Valor (R$)<input name="valor" inputmode="decimal" autocomplete="off" required value="${esc(r.valor)}" placeholder="0,00"></label>
    </div>
    <div class="segmentos g-cats" role="radiogroup" aria-label="O que é">${CATEGORIAS.map((c) => `<button type="button" role="radio" aria-checked="${c === r.categoria}" data-cat="${c}">${c === 'mei' ? 'MEI (DAS)' : nomeCategoria(c)}</button>`).join('')}</div>
    <label class="campo">Descrição <small data-obrig>${r.categoria === 'outros' ? '(o que foi)' : '(opcional)'}</small><input name="descricao" maxlength="60" autocomplete="off" value="${esc(r.descricao)}" placeholder="ex.: produto de limpeza, manutenção da máquina"></label>
    <label class="campo seletor">Como pagou (opcional)<select name="forma"><option value="">não informar</option>${FORMAS.map((f) => `<option value="${f}"${f === r.forma ? ' selected' : ''}>${nomeForma(f)}</option>`).join('')}</select></label>
    <p class="nota">Compra de produto para revender não precisa entrar aqui: o custo de cada pomada já conta quando ela é vendida (em Custo de cada serviço e produto). Lançar a compra aqui também conta duas vezes.</p>
    <p class="g-acoes"><button class="botao" type="submit">${r.id ? 'Salvar' : 'Lançar'}</button>${r.id ? '<button type="button" class="link perigo" data-apagar-custo>Apagar</button>' : ''}<button type="button" class="link" data-fechar>Cancelar</button></p>
    <p class="erro" role="alert" data-erro-custo></p>
  </form>`
}

export async function telaCustos(tela: HTMLElement, pedido: string) {
  const atual = brasilia().mes
  const h = hoje()
  const mes = /^\d{4}-\d{2}$/.test(pedido) ? pedido : atual
  const [d, itens, { ajustes }] = await Promise.all([
    pedir<{ fixos: Fixo[]; totalCentavos: number; sugestoes: (Sugestao & { diaAnterior: number | null })[] }>('GET', `/fixos?mes=${mes}`),
    catalogo(true),
    pedir<{ ajustes: Ajustes }>('GET', '/ajustes'),
  ])
  const ant = nomeMesCurto(somarMeses(mes, -1))
  const diaPadrao = mes === atual ? h : `${mes}-01`
  /** Dia do mês anterior no mês mostrado (31 vira 28 em fevereiro). */
  const mesmoDia = (n: number | null) => (n ? `${mes}-${String(Math.min(n, diasNoMes(mes))).padStart(2, '0')}` : diaPadrao)
  const igual = (s: Sugestao) => s.mesAnteriorCentavos != null && !VARIAVEIS.includes(s.categoria)
  const servicos = itens.filter((i) => i.tipo === 'servico')
  const produtos = itens.filter((i) => i.tipo === 'produto')
  const linhaItem = (i: ItemCat) => `<li class="g-custo-linha${i.ativo ? '' : ' desligado'}">
    <a href="#gestao/custos/item/${esc(i.id)}" class="g-ci-nome"><b>${esc(i.nome)}</b><small>cobra ${i.aPartirDe ? 'a partir de ' : ''}${reais(i.precoCentavos)}${i.custoAtualCentavos != null ? `, sobra ${reais(i.precoCentavos - i.custoAtualCentavos)}` : ''}${i.ativo ? '' : ', desligado'}</small></a>
    <span class="g-preco"><span aria-hidden="true">R$</span><input aria-label="Custo de ${esc(i.nome)}" data-custo-item="${esc(i.id)}" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="custo" value="${i.custoAtualCentavos == null ? '' : valorCampo(i.custoAtualCentavos)}"></span>
  </li>`
  const faltamCusto = itens.filter((i) => i.ativo && i.custoAtualCentavos == null).length

  tela.innerHTML = `
  <section class="g-bloco" id="g-contas">
    <h2 class="g-titulo">Contas e despesas</h2>
    ${seletorMes(mes, 'custos', somarMeses(atual, 1))}
    ${d.sugestoes.length ? `<h3 class="g-sec-titulo">Falta lançar</h3>
    <ol class="g-linhas">${d.sugestoes.map((s, i) => `<li class="g-sug">
      <span class="g-l-corpo"><b>${esc(nomeCusto(s))}</b><small>${s.mesAnteriorCentavos != null ? `${reais(s.mesAnteriorCentavos)} em ${ant}${s.diaAnterior ? `, dia ${s.diaAnterior}` : ''}` : 'muda todo mês'}</small></span>
      <span class="g-sug-acoes">${igual(s) ? `<button type="button" class="botao pequeno" data-igual="${i}">Lançar igual</button>` : ''}<button type="button" class="botao botao-linha pequeno" data-outro="${i}">${igual(s) ? 'Outro valor' : 'Lançar'}</button></span>
    </li>`).join('')}</ol>` : ''}
    <h3 class="g-sec-titulo">Pagas em ${nomeMesCurto(mes)}</h3>
    ${d.fixos.length ? `<ol class="g-linhas" data-lista-custos>${d.fixos.map((f) => `<li data-li="${esc(f.id)}"><button type="button" class="g-linha g-linha-botao" data-abrir-custo="${esc(f.id)}">
      <span class="g-l-hora">${diaCurto(f.dia)}</span>
      <span class="g-l-corpo"><b>${esc(nomeCusto(f))}</b><small>${[f.categoria !== 'outros' && f.descricao ? f.descricao : '', f.forma ? nomeForma(f.forma) : '', f.origem === 'banco' ? 'do extrato' : ''].filter(Boolean).map(esc).join(', ')}</small></span>
      <span class="g-l-valor">${reais(f.valorCentavos)}</span></button></li>`).join('')}
      <li class="g-total-linha"><span>Total de ${nomeMesCurto(mes)}</span><strong>${reais(d.totalCentavos)}</strong></li></ol>` : '<p class="vazio">Nada lançado neste mês.</p>'}
    <p><button type="button" class="botao botao-linha g-largo" data-novo-custo>Lançar conta ou despesa</button></p>
    <div data-caixa-novo></div>
  </section>

  <section class="g-bloco" id="g-itens">
    <h2 class="g-titulo">Custo de cada serviço e produto</h2>
    <p class="nota">Serviço: quanto de material sai em um atendimento (lâmina, produto, toalha). Produto: quanto você pagou em uma unidade. Um valor novo vale a partir de hoje; o que já foi lançado continua com o custo antigo.${faltamCusto ? ` <b>${faltamCusto === 1 ? 'Falta 1 item.' : `Faltam ${faltamCusto} itens.`}</b>` : ''}</p>
    <form data-custos-itens>
      <h3 class="g-sec-titulo">Serviços</h3>
      <ol class="g-linhas">${servicos.map(linhaItem).join('')}</ol>
      <h3 class="g-sec-titulo">Produtos</h3>
      <ol class="g-linhas">${produtos.map(linhaItem).join('')}</ol>
      <p class="g-acoes"><button class="botao g-largo" type="submit">Salvar custos</button></p>
      <p class="erro" role="alert" data-erro-itens></p>
    </form>
    <details class="g-sec"><summary>Serviço ou produto novo</summary>
      <form class="form" data-novo-item>
        <div class="segmentos" role="radiogroup" aria-label="Tipo"><button type="button" role="radio" aria-checked="true" data-tipo="servico">Serviço</button><button type="button" role="radio" aria-checked="false" data-tipo="produto">Produto</button></div>
        <label class="campo">Nome<input name="nome" required minlength="2" maxlength="60" autocomplete="off"></label>
        <div class="g-dois"><label class="campo">Preço (R$)<input name="preco" inputmode="decimal" required autocomplete="off"></label><label class="campo">Custo (R$)<input name="custo" inputmode="decimal" autocomplete="off" placeholder="opcional"></label></div>
        <button class="botao" type="submit">Acrescentar</button><p class="erro" role="alert" data-erro-novo></p>
      </form>
    </details>
  </section>

  <details class="g-sec g-bloco"><summary>Taxas da maquininha e outros ajustes</summary>
    <form class="form g-ajustes" data-ajustes>
      <fieldset><legend>Taxa da maquininha, em % de cada pagamento</legend>
        <div class="g-taxas">${FORMAS.map((f) => `<label class="campo">${nomeForma(f)}<input inputmode="decimal" name="taxa-${f}" value="${bpsTexto(ajustes.taxas[f]?.at(-1)?.bps ?? 0)}" autocomplete="off"></label>`).join('')}</div>
        <label class="campo g-desde">Taxa nova vale desde<input type="date" name="desde" value="${h}" max="${h}"></label>
      </fieldset>
      <label class="campo">Limite do MEI por ano (R$)<input inputmode="decimal" name="mei" value="${valorCampo(ajustes.limiteMeiCentavos)}" autocomplete="off"></label>
      <fieldset><legend>Quando um cliente conta como sumido</legend>
        <div class="g-taxas">
          <label class="campo">Vezes o tempo de costume<input inputmode="decimal" name="fator" value="${String(ajustes.sumido.fator).replace('.', ',')}"></label>
          <label class="campo">No mínimo, dias<input inputmode="numeric" name="minimo" value="${ajustes.sumido.minimoDias}"></label>
          <label class="campo">Quem veio uma vez, dias<input inputmode="numeric" name="uma" value="${ajustes.sumido.umaVisitaDias}"></label>
        </div>
      </fieldset>
      <button class="botao" type="submit">Salvar ajustes</button><p class="erro" role="alert" data-erro-aj></p>
    </form>
  </details>`

  if (pedido === 'itens') tela.querySelector('#g-itens')?.scrollIntoView()

  // ── Contas e despesas ──
  const recarregar = (msg: string) => { invalidar(); aviso(msg, undefined, 4); E.ctx.navegar(`custos/${mes}`, true) }
  const abrirForm = (alvo: HTMLElement, r: Rascunho) => {
    tela.querySelectorAll('[data-form-custo]').forEach((x) => x.remove())
    alvo.insertAdjacentHTML('beforeend', formCusto(r, mes))
    const form = alvo.querySelector<HTMLFormElement>('[data-form-custo]')!
    let cat = r.categoria
    form.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      cat = b.dataset.cat as Categoria
      form.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
      form.querySelector('[data-obrig]')!.textContent = cat === 'outros' ? '(o que foi)' : '(opcional)'
    }))
    form.querySelector('[data-fechar]')!.addEventListener('click', () => form.remove())
    form.querySelector('[data-apagar-custo]')?.addEventListener('click', async () => {
      if (!confirm('Apagar este lançamento?')) return
      try { await pedir('DELETE', `/fixos/${r.id}`); recarregar('Apagado.') } catch (e) { form.querySelector('[data-erro-custo]')!.textContent = mensagemErro(e) }
    })
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const f = new FormData(form)
      const v = lerReais(f.get('valor'))
      const desc = String(f.get('descricao') ?? '').trim()
      const er = form.querySelector('[data-erro-custo]')!
      if (v === null) { er.textContent = 'Confira o valor (ex.: 1.200 ou 98,70).'; return }
      if (cat === 'outros' && !desc) { er.textContent = 'Em Outros, escreva o que foi.'; return }
      const corpo = { dia: String(f.get('dia')), categoria: cat, valorCentavos: v, descricao: desc, forma: String(f.get('forma') || '') || null }
      try {
        if (r.id) {
          const x = await pedir<{ fixo: Fixo }>('PUT', `/fixos/${r.id}`, { ...corpo, versao: r.versao })
          invalidar()
          aviso(`Salvo: ${nomeCusto(x.fixo)}, ${reais(x.fixo.valorCentavos)} em ${diaCurto(x.fixo.dia)}.`, undefined, 4)
          E.ctx.navegar(`custos/${x.fixo.mes}`, x.fixo.mes === mes)
        } else {
          const x = await pedir<{ fixo: Fixo }>('POST', '/fixos', corpo)
          invalidar()
          aviso(`Lançado: ${nomeCusto(x.fixo)}, ${reais(x.fixo.valorCentavos)} em ${diaCurto(x.fixo.dia)}.`, undefined, 4)
          E.ctx.navegar(`custos/${x.fixo.mes}`, x.fixo.mes === mes)
        }
      } catch (err) { er.textContent = mensagemErro(err) }
    })
    form.querySelector<HTMLInputElement>(r.id ? '[name="valor"]' : '[name="valor"]')?.focus()
  }
  tela.querySelector('[data-novo-custo]')!.addEventListener('click', () => abrirForm(tela.querySelector('[data-caixa-novo]')!, { dia: diaPadrao, categoria: 'aluguel', descricao: '', valor: '', forma: '' }))
  tela.querySelectorAll<HTMLButtonElement>('[data-abrir-custo]').forEach((b) => b.addEventListener('click', () => {
    const f = d.fixos.find((x) => x.id === b.dataset.abrirCusto)!
    abrirForm(b.closest('li')!, { id: f.id, versao: f.versao, dia: f.dia, categoria: f.categoria, descricao: f.descricao, valor: valorCampo(f.valorCentavos), forma: f.forma ?? '' })
  }))
  tela.querySelectorAll<HTMLButtonElement>('[data-igual]').forEach((b) => b.addEventListener('click', async () => {
    const s = d.sugestoes[Number(b.dataset.igual)]
    b.disabled = true
    try {
      await pedir('POST', '/fixos', { dia: mesmoDia(s.diaAnterior), categoria: s.categoria, valorCentavos: s.mesAnteriorCentavos, descricao: s.descricao || undefined })
      recarregar(`${nomeCusto(s)} lançado: ${reais(s.mesAnteriorCentavos!)} em ${diaCurto(mesmoDia(s.diaAnterior))}.`)
    } catch (e) { aviso(mensagemErro(e), undefined, 5); b.disabled = false }
  }))
  tela.querySelectorAll<HTMLButtonElement>('[data-outro]').forEach((b) => b.addEventListener('click', () => {
    const s = d.sugestoes[Number(b.dataset.outro)]
    abrirForm(b.closest('li')!, { dia: mesmoDia(s.diaAnterior), categoria: s.categoria, descricao: s.descricao, valor: '', forma: '' })
  }))

  // ── Custos dos itens ──
  const formItens = tela.querySelector<HTMLFormElement>('[data-custos-itens]')!
  const campos = [...formItens.querySelectorAll<HTMLInputElement>('[data-custo-item]')]
  campos.forEach((c, k) => c.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (campos[k + 1]) campos[k + 1].focus()
    else formItens.requestSubmit()
  }))
  formItens.addEventListener('submit', async (e) => {
    e.preventDefault()
    const er = formItens.querySelector('[data-erro-itens]')!
    const porId = new Map(itens.map((i) => [i.id, i]))
    const mudaram = campos.filter((c) => c.value.trim() && lerReais(c.value) !== porId.get(c.dataset.custoItem!)!.custoAtualCentavos)
    const ruins = mudaram.filter((c) => lerReais(c.value) === null)
    campos.forEach((c) => c.classList.toggle('invalido', ruins.includes(c)))
    if (ruins.length) { er.textContent = 'Confira os valores marcados (ex.: 6 ou 6,50).'; ruins[0].focus(); return }
    if (!mudaram.length) { er.textContent = 'Nenhum custo mudou.'; return }
    const botao = formItens.querySelector<HTMLButtonElement>('button[type=submit]')!
    botao.disabled = true
    let n = 0
    try {
      for (const c of mudaram) {
        await pedir('POST', `/catalogo/${encodeURIComponent(c.dataset.custoItem!)}/custos`, { custoCentavos: lerReais(c.value) })
        n++
      }
      invalidar()
      aviso(n === 1 ? '1 custo salvo.' : `${n} custos salvos.`, undefined, 4)
      E.ctx.navegar(`custos/${mes}`, true)
    } catch (err) {
      botao.disabled = false
      er.textContent = `${n ? `${n} salvos; ` : ''}${mensagemErro(err)}`
      if (n) invalidar()
    }
  })

  let tipoNovo: 'servico' | 'produto' = 'servico'
  tela.querySelectorAll<HTMLButtonElement>('[data-tipo]').forEach((b) => b.addEventListener('click', () => {
    tipoNovo = b.dataset.tipo as typeof tipoNovo
    tela.querySelectorAll('[data-tipo]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
  }))
  tela.querySelector<HTMLFormElement>('[data-novo-item]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const preco = lerReais(f.get('preco'))
    const custo = String(f.get('custo') ?? '').trim() ? lerReais(f.get('custo')) : undefined
    const er = tela.querySelector('[data-erro-novo]')!
    if (preco === null || custo === null) { er.textContent = 'Confira os valores (ex.: 60 ou 60,50).'; return }
    try {
      await pedir('POST', '/catalogo', { tipo: tipoNovo, nome: f.get('nome'), precoCentavos: preco, ...(custo !== undefined ? { custoCentavos: custo } : {}) })
      invalidar()
      aviso('Acrescentado.', undefined, 3)
      E.ctx.navegar(`custos/${mes}`, true)
    } catch (err) { er.textContent = mensagemErro(err) }
  })

  tela.querySelector<HTMLFormElement>('[data-ajustes]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const er = tela.querySelector('[data-erro-aj]')!
    const taxas: Partial<Record<Forma, { bps: number; desde?: string }>> = {}
    for (const forma of FORMAS) {
      const v = lerReais(f.get(`taxa-${forma}`))
      if (v === null || v > 3000) { er.textContent = `Confira a taxa de ${nomeForma(forma)} (ex.: 4,98).`; return }
      if (v !== (ajustes.taxas[forma]?.at(-1)?.bps ?? 0)) {
        // Primeira taxa com a data de hoje vale também para trás (como o primeiro custo).
        const virgem = (ajustes.taxas[forma] ?? []).every((x) => x.desde == null && x.bps === 0)
        const desde = String(f.get('desde') || h)
        taxas[forma] = virgem && desde === h ? { bps: v } : { bps: v, desde }
      }
    }
    const mei = lerReais(f.get('mei'))
    if (mei === null) { er.textContent = 'Confira o limite do MEI.'; return }
    const sumido = { fator: Number(String(f.get('fator')).replace(',', '.')), minimoDias: Number(f.get('minimo')), umaVisitaDias: Number(f.get('uma')) }
    try {
      await pedir('PUT', '/ajustes', { versao: ajustes.versao, taxas, limiteMeiCentavos: mei, sumido })
      invalidar()
      aviso('Ajustes salvos.', undefined, 3)
      E.ctx.navegar(`custos/${mes}`, true)
    } catch (err) { er.textContent = mensagemErro(err) }
  })
}

/** Um serviço ou produto: nome, preço, se aparece no lançamento e o histórico de custos. */
export async function telaItem(tela: HTMLElement, id: string) {
  const itens = await catalogo(true)
  const i = itens.find((x) => x.id === id)
  if (!i) { tela.innerHTML = '<p class="vazio">Não encontrado. <a href="#gestao/custos/itens">Voltar aos custos</a></p>'; return }
  const site = NO_SITE.get(i.id)
  const h = hoje()
  tela.innerHTML = `
  <p class="g-voltar"><a href="#gestao/custos/itens">‹ Custos</a></p>
  <h2 class="g-titulo">${esc(i.nome)}</h2>
  <form class="form g-sec" data-custo>
    <label class="campo">Custo (R$)<input name="custo" inputmode="decimal" required autocomplete="off" value="${i.custoAtualCentavos == null ? '' : valorCampo(i.custoAtualCentavos)}"></label>
    ${i.tipo === 'servico' ? '<p class="g-calc">Paguei R$ <input inputmode="decimal" data-pago aria-label="Quanto pagou"> e rende <input inputmode="numeric" data-rende aria-label="Quantos atendimentos"> atendimentos <button type="button" class="link" data-calcular>calcular</button></p>' : ''}
    ${i.custos.length ? `<label class="campo">Vale desde<input type="date" name="desde" value="${h}" max="${h}"></label>` : '<p class="nota">É o primeiro custo: vale também para o que já foi lançado.</p>'}
    <button class="botao" type="submit">Salvar custo</button><p class="erro" role="alert" data-erro-custo></p>
    ${i.custos.length ? `<ol class="g-linhas g-hist">${[...i.custos].reverse().map((c) => `<li class="g-fixo"><span>${c.desde ? `desde ${diaCurto(c.desde)}/${c.desde.slice(2, 4)}` : 'primeiro custo'}</span><span class="g-l-valor">${reais(c.custoCentavos)}</span></li>`).join('')}</ol>` : ''}
  </form>
  <form class="form g-sec" data-item>
    <h3 class="g-sec-titulo">Nome e preço</h3>
    <label class="campo">Nome<input name="nome" value="${esc(i.nome)}" required minlength="2" maxlength="60"></label>
    <label class="campo">Preço (R$)<input name="preco" inputmode="decimal" value="${valorCampo(i.precoCentavos)}" required autocomplete="off"></label>
    ${site != null && site !== i.precoCentavos ? `<p class="nota g-dif">No site está ${reais(site)}. Avise o Felipe para igualar.</p>` : ''}
    <label class="alternar"><input type="checkbox" name="aPartirDe"${i.aPartirDe ? ' checked' : ''}><span>Preço "a partir de"</span></label>
    <label class="alternar"><input type="checkbox" name="ativo"${i.ativo ? ' checked' : ''}><span>Aparece na hora de lançar</span></label>
    <p class="nota">Mudar o preço não muda o que já foi lançado.</p>
    <button class="botao botao-linha" type="submit">Salvar</button><p class="erro" role="alert" data-erro-item></p>
  </form>`
  tela.querySelector('[data-calcular]')?.addEventListener('click', () => {
    const pago = lerReais(tela.querySelector<HTMLInputElement>('[data-pago]')!.value)
    const rende = Number(tela.querySelector<HTMLInputElement>('[data-rende]')!.value)
    if (pago && rende > 0) tela.querySelector<HTMLInputElement>('[name="custo"]')!.value = valorCampo(Math.round(pago / rende))
  })
  tela.querySelector<HTMLFormElement>('[data-custo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const v = lerReais(f.get('custo'))
    if (v === null) { tela.querySelector('[data-erro-custo]')!.textContent = 'Confira o custo (ex.: 6 ou 6,50).'; return }
    try {
      await pedir('POST', `/catalogo/${encodeURIComponent(i.id)}/custos`, { custoCentavos: v, ...(f.get('desde') ? { desde: f.get('desde') } : {}) })
      invalidar()
      aviso(`Custo de ${i.nome}: ${reais(v)}.`, undefined, 3)
      E.ctx.navegar('custos/itens')
    } catch (err) { tela.querySelector('[data-erro-custo]')!.textContent = mensagemErro(err) }
  })
  tela.querySelector<HTMLFormElement>('[data-item]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const preco = lerReais(f.get('preco'))
    if (preco === null) { tela.querySelector('[data-erro-item]')!.textContent = 'Confira o preço.'; return }
    try {
      await pedir('PUT', `/catalogo/${encodeURIComponent(i.id)}`, { versao: i.versao, nome: f.get('nome'), precoCentavos: preco, aPartirDe: f.get('aPartirDe') === 'on', ativo: f.get('ativo') === 'on' })
      invalidar()
      aviso('Salvo.', undefined, 3)
      E.ctx.navegar('custos/itens')
    } catch (err) { tela.querySelector('[data-erro-item]')!.textContent = mensagemErro(err) }
  })
}
