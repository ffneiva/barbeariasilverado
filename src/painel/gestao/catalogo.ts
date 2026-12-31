// Catálogo com custos, ajustes (taxas da maquininha, limite do MEI, sumidos)
// e a edição de um item com o histórico de custos.
import { FORMAS, lerReais } from '../../../api/gestao/calculo.mjs'
import type { Forma } from '../../../api/gestao/calculo.mjs'
import { PRODUCTS, SERVICES } from '../../lib/business'
import { E, catalogo, invalidar, pedir } from './api'
import type { Ajustes, ItemCat } from './api'
import { aviso, diaCurto, esc, hoje, mensagemErro, nomeForma, reais, valorCampo } from './comum'

/** Preço que está no site hoje (src/lib/business.ts), para avisar quando difere. */
const NO_SITE = new Map<string, number>([
  ...SERVICES.filter((s) => s.price != null).map((s) => [s.id, Math.round(s.price! * 100)] as [string, number]),
  ...PRODUCTS.map((p) => [p.id, Math.round(p.price * 100)] as [string, number]),
])
const pctTexto = (n: number) => `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`
const bpsTexto = (b: number) => (b / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export async function telaCatalogo(tela: HTMLElement) {
  const [itens, { ajustes }] = await Promise.all([catalogo(true), pedir<{ ajustes: Ajustes }>('GET', '/ajustes')])
  const u = E.ctx.util
  const tabelaTipo = (tipo: 'servico' | 'produto') => {
    const ls = itens.filter((i) => i.tipo === tipo)
    return u.tabela(`g-cat-${tipo}`, ls, [
      { t: tipo === 'servico' ? 'Serviço' : 'Produto', v: (i) => -i.ordem, html: (i) => `<a href="#gestao/catalogo/${esc(i.id)}">${esc(i.nome)}</a>${!i.ativo ? '<small class="sub">desligado</small>' : ''}${NO_SITE.has(i.id) && NO_SITE.get(i.id) !== i.precoCentavos ? `<small class="sub g-dif">no site: ${reais(NO_SITE.get(i.id)!)}</small>` : ''}` },
      { t: 'Preço', num: true, v: (i) => i.precoCentavos, html: (i) => `${i.aPartirDe ? '<small>a partir de </small>' : ''}${reais(i.precoCentavos)}` },
      { t: 'Custo', num: true, v: (i) => i.custoAtualCentavos ?? -1, html: (i) => (i.custoAtualCentavos == null ? `<a href="#gestao/catalogo/${esc(i.id)}" class="g-falta">informar custo</a>` : reais(i.custoAtualCentavos)) },
      { t: 'Lucro', num: true, v: (i) => i.precoCentavos - (i.custoAtualCentavos ?? 0), html: (i) => (i.custoAtualCentavos == null ? '<small class="g-falta">falta custo</small>' : reais(i.precoCentavos - i.custoAtualCentavos)) },
      { t: 'Margem', num: true, v: (i) => (i.precoCentavos ? (i.precoCentavos - (i.custoAtualCentavos ?? 0)) / i.precoCentavos : 0), html: (i) => (i.custoAtualCentavos == null || !i.precoCentavos ? '' : pctTexto((i.precoCentavos - i.custoAtualCentavos) / i.precoCentavos)) },
    ], 0)
  }
  const faltam = itens.filter((i) => i.ativo && i.custoAtualCentavos == null)
  const semCusto = faltam.length
  // Custos que faltam numa lista só: digita, "próximo" no teclado, salva tudo de uma vez.
  const rapidos = semCusto ? `<section class="g-bloco">
    <h2 class="g-titulo">Custos que faltam <small>${semCusto === 1 ? '1 item' : `${semCusto} itens`}</small></h2>
    <form data-rapidos>
      <ol class="g-linhas">${faltam.map((i) => `<li class="g-custo-linha"><label for="cr-${esc(i.id)}"><b>${esc(i.nome)}</b><small>${i.tipo === 'servico' ? 'serviço' : 'produto'}, ${i.aPartirDe ? 'a partir de ' : ''}${reais(i.precoCentavos)}</small></label><span class="g-preco"><span aria-hidden="true">R$</span><input id="cr-${esc(i.id)}" data-rapido="${esc(i.id)}" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="custo"></span></li>`).join('')}</ol>
      <p class="g-acoes"><button class="botao" type="submit">Salvar os custos preenchidos</button></p>
      <p class="erro" role="alert" data-erro-rapidos></p>
    </form>
  </section>` : ''
  tela.innerHTML = `
  ${semCusto ? `<p class="g-alerta">${semCusto === 1 ? '1 item' : `${semCusto} itens`} sem custo. Preencha na lista abaixo; deixe em branco o que ainda não sabe. Enquanto falta, o lucro aparece maior do que o real.</p>` : ''}
  <p class="nota">Serviço: quanto de material sai em um atendimento (lâmina, produto, toalha). Produto: quanto você pagou em uma unidade.</p>
  ${rapidos}
  ${u.bloco('Serviços', tabelaTipo('servico'), { largo: true })}
  ${u.bloco('Produtos', tabelaTipo('produto'), { largo: true })}
  ${u.bloco('Item novo', `<form class="form" data-novo>
    <div class="segmentos" role="radiogroup" aria-label="Tipo"><button type="button" role="radio" aria-checked="true" data-tipo="servico">Serviço</button><button type="button" role="radio" aria-checked="false" data-tipo="produto">Produto</button></div>
    <label class="campo">Nome<input name="nome" required minlength="2" maxlength="60" autocomplete="off"></label>
    <div class="g-dois"><label class="campo">Preço (R$)<input name="preco" inputmode="decimal" required autocomplete="off"></label><label class="campo">Custo (R$, opcional)<input name="custo" inputmode="decimal" autocomplete="off"></label></div>
    <button class="botao" type="submit">Acrescentar</button><p class="erro" role="alert" data-erro-novo></p></form>`, { largo: true })}
  ${u.bloco('Ajustes', `<form class="form g-ajustes" data-ajustes>
    <fieldset><legend>Taxa da maquininha, em % de cada pagamento</legend>
      <div class="g-taxas">${FORMAS.map((f) => {
        const atual = ajustes.taxas[f]?.at(-1)
        return `<label class="campo">${nomeForma(f)}<input inputmode="decimal" name="taxa-${f}" value="${bpsTexto(atual?.bps ?? 0)}" autocomplete="off"></label>`
      }).join('')}</div>
      <label class="campo g-desde">Taxa nova vale desde<input type="date" name="desde" value="${hoje()}" max="${hoje()}"></label>
      <p class="nota">Quando nenhuma taxa foi informada ainda, a primeira com a data de hoje vale também para os atendimentos já lançados; com outra data, vale a partir dela.</p>
    </fieldset>
    <label class="campo">Limite anual do MEI (R$)<input inputmode="decimal" name="mei" value="${valorCampo(ajustes.limiteMeiCentavos)}" autocomplete="off"></label>
    <fieldset><legend>Quando um cliente conta como sumido</legend>
      <div class="g-taxas">
        <label class="campo">Vezes o intervalo dele<input inputmode="decimal" name="fator" value="${String(ajustes.sumido.fator).replace('.', ',')}"></label>
        <label class="campo">Mínimo de dias<input inputmode="numeric" name="minimo" value="${ajustes.sumido.minimoDias}"></label>
        <label class="campo">Quem veio uma vez, dias<input inputmode="numeric" name="uma" value="${ajustes.sumido.umaVisitaDias}"></label>
      </div>
    </fieldset>
    <button class="botao" type="submit">Salvar ajustes</button><p class="erro" role="alert" data-erro-aj></p></form>`, { largo: true })}`

  const form = tela.querySelector<HTMLFormElement>('[data-rapidos]')
  if (form) {
    const campos = [...form.querySelectorAll<HTMLInputElement>('[data-rapido]')]
    campos.forEach((c, k) => c.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      if (campos[k + 1]) campos[k + 1].focus()
      else form.requestSubmit()
    }))
    if (campos[campos.length - 1]) campos[campos.length - 1].enterKeyHint = 'done'
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const er = form.querySelector('[data-erro-rapidos]')!
      const preenchidos = campos.filter((c) => c.value.trim())
      const ruins = preenchidos.filter((c) => lerReais(c.value) === null)
      campos.forEach((c) => c.classList.toggle('invalido', ruins.includes(c)))
      if (ruins.length) { er.textContent = 'Confira os valores marcados (ex.: 6 ou 6,50).'; ruins[0].focus(); return }
      if (!preenchidos.length) { er.textContent = 'Preencha pelo menos um custo.'; return }
      const botao = form.querySelector<HTMLButtonElement>('button[type=submit]')!
      botao.disabled = true
      let n = 0
      try {
        for (const c of preenchidos) {
          await pedir('POST', `/catalogo/${encodeURIComponent(c.dataset.rapido!)}/custos`, { custoCentavos: lerReais(c.value) })
          n++
        }
        invalidar()
        aviso(n === 1 ? '1 custo salvo.' : `${n} custos salvos.`, undefined, 4)
        E.ctx.navegar('catalogo', true)
      } catch (err) {
        botao.disabled = false
        er.textContent = `${n ? `${n} salvos; ` : ''}${mensagemErro(err)}`
        if (n) invalidar()
      }
    })
  }

  let tipoNovo: 'servico' | 'produto' = 'servico'
  tela.querySelectorAll<HTMLButtonElement>('[data-tipo]').forEach((b) => b.addEventListener('click', () => {
    tipoNovo = b.dataset.tipo as typeof tipoNovo
    tela.querySelectorAll('[data-tipo]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
  }))
  tela.querySelector<HTMLFormElement>('[data-novo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const preco = lerReais(f.get('preco'))
    const custo = String(f.get('custo') ?? '').trim() ? lerReais(f.get('custo')) : undefined
    const er = tela.querySelector('[data-erro-novo]')!
    if (preco === null || custo === null) { er.textContent = 'Confira os valores (ex.: 60 ou 60,50).'; return }
    try {
      await pedir('POST', '/catalogo', { tipo: tipoNovo, nome: f.get('nome'), precoCentavos: preco, ...(custo !== undefined ? { custoCentavos: custo } : {}) })
      invalidar()
      aviso('Item acrescentado.', undefined, 3)
      E.ctx.navegar('catalogo', true)
    } catch (err) { er.textContent = mensagemErro(err) }
  })
  tela.querySelector<HTMLFormElement>('[data-ajustes]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const er = tela.querySelector('[data-erro-aj]')!
    const taxas: Partial<Record<Forma, { bps: number; desde: string }>> = {}
    for (const forma of FORMAS) {
      const v = lerReais(f.get(`taxa-${forma}`))
      if (v === null || v > 3000) { er.textContent = `Confira a taxa de ${nomeForma(forma)} (ex.: 4,98).`; return }
      if (v !== (ajustes.taxas[forma]?.at(-1)?.bps ?? 0)) taxas[forma] = { bps: v, desde: String(f.get('desde') || hoje()) }
    }
    const mei = lerReais(f.get('mei'))
    const fator = Number(String(f.get('fator')).replace(',', '.'))
    const sumido = { fator, minimoDias: Number(f.get('minimo')), umaVisitaDias: Number(f.get('uma')) }
    if (mei === null) { er.textContent = 'Confira o limite do MEI.'; return }
    const semTaxaAinda = (forma: Forma) => (ajustes.taxas[forma] ?? []).every((x) => x.desde == null && x.bps === 0)
    for (const forma of Object.keys(taxas) as Forma[]) if (semTaxaAinda(forma) && taxas[forma]!.desde === hoje()) delete (taxas[forma] as { desde?: string }).desde
    try {
      await pedir('PUT', '/ajustes', { versao: ajustes.versao, taxas, limiteMeiCentavos: mei, sumido })
      invalidar()
      aviso('Ajustes salvos.', undefined, 3)
      E.ctx.navegar('catalogo', true)
    } catch (err) { er.textContent = mensagemErro(err) }
  })
}

export async function telaItem(tela: HTMLElement, id: string) {
  const itens = await catalogo(true)
  const i = itens.find((x) => x.id === id)
  if (!i) { tela.innerHTML = '<p class="vazio">Item não encontrado. <a href="#gestao/catalogo">Voltar ao catálogo</a></p>'; return }
  const primeiro = !i.custos.length
  const site = NO_SITE.get(i.id)
  tela.innerHTML = `
  <p class="g-voltar"><a href="#gestao/catalogo">‹ Catálogo</a></p>
  <h2 class="g-titulo">${esc(i.nome)} <small>${i.tipo === 'servico' ? 'serviço' : 'produto'}</small></h2>
  <section class="g-sec">
    <h3 class="g-sec-titulo">Custo</h3>
    <p class="nota">${i.tipo === 'servico' ? 'Quanto de material sai em um atendimento.' : 'Quanto você pagou em uma unidade.'} Custo atual: <b>${i.custoAtualCentavos == null ? 'não informado' : reais(i.custoAtualCentavos)}</b>.</p>
    <form class="form" data-custo>
      <label class="campo">Custo (R$)<input name="custo" inputmode="decimal" required autocomplete="off" value="${i.custoAtualCentavos == null ? '' : valorCampo(i.custoAtualCentavos)}"></label>
      ${i.tipo === 'servico' ? `<p class="g-calc">Paguei R$ <input inputmode="decimal" data-pago aria-label="Quanto pagou"> e rende <input inputmode="numeric" data-rende aria-label="Quantos atendimentos"> atendimentos <button type="button" class="link" data-calcular>calcular</button></p>` : ''}
      ${primeiro ? '<p class="nota">É o primeiro custo deste item: vale também para os atendimentos já lançados.</p>' : `<label class="campo">Vale desde<input type="date" name="desde" value="${hoje()}" max="${hoje()}"></label>`}
      <button class="botao" type="submit">Salvar custo</button><p class="erro" role="alert" data-erro-custo></p>
    </form>
    ${i.custos.length ? `<table class="tabela simples g-hist"><thead><tr><th>Vale desde</th><th class="n">Custo</th></tr></thead><tbody>${[...i.custos].reverse().map((c) => `<tr><td>${c.desde ? diaCurto(c.desde) + `/${c.desde.slice(2, 4)}` : 'sempre (primeiro custo)'}</td><td class="n">${reais(c.custoCentavos)}</td></tr>`).join('')}</tbody></table>` : ''}
  </section>
  <section class="g-sec">
    <h3 class="g-sec-titulo">Preço e situação</h3>
    <form class="form" data-item>
      <label class="campo">Nome<input name="nome" value="${esc(i.nome)}" required minlength="2" maxlength="60"></label>
      <label class="campo">Preço padrão (R$)<input name="preco" inputmode="decimal" value="${valorCampo(i.precoCentavos)}" required autocomplete="off"></label>
      ${site != null && site !== i.precoCentavos ? `<p class="nota g-dif">No site está ${reais(site)}. Um dos dois precisa ser atualizado (o site muda pelo Felipe).</p>` : ''}
      <label class="alternar"><input type="checkbox" name="aPartirDe"${i.aPartirDe ? ' checked' : ''}><span>Preço “a partir de”</span></label>
      <label class="alternar"><input type="checkbox" name="ativo"${i.ativo ? ' checked' : ''}><span>Aparece no lançamento</span></label>
      <p class="nota">Mudar o preço padrão não muda os atendimentos já lançados.</p>
      <button class="botao botao-linha" type="submit">Salvar</button><p class="erro" role="alert" data-erro-item></p>
    </form>
  </section>`
  // Item sem custo: o campo já vem com o foco (abre o teclado direto onde o navegador deixa).
  if (i.custoAtualCentavos == null) tela.querySelector<HTMLInputElement>('[name="custo"]')?.focus()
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
      aviso(`Custo de ${i.nome} salvo: ${reais(v)}.`, undefined, 3)
      E.ctx.navegar('catalogo')
    } catch (err) { tela.querySelector('[data-erro-custo]')!.textContent = mensagemErro(err) }
  })
  tela.querySelector<HTMLFormElement>('[data-item]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const f = new FormData(form)
    const preco = lerReais(f.get('preco'))
    if (preco === null) { tela.querySelector('[data-erro-item]')!.textContent = 'Confira o preço.'; return }
    try {
      await pedir<{ item: ItemCat }>('PUT', `/catalogo/${encodeURIComponent(i.id)}`, { versao: i.versao, nome: f.get('nome'), precoCentavos: preco, aPartirDe: f.get('aPartirDe') === 'on', ativo: f.get('ativo') === 'on' })
      invalidar()
      aviso('Item salvo.', undefined, 3)
      E.ctx.navegar('catalogo')
    } catch (err) { tela.querySelector('[data-erro-item]')!.textContent = mensagemErro(err) }
  })
}
