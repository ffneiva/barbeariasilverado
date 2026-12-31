// Custos fixos do mês: sugestões do mês anterior, lançamentos e o total.
import { CATEGORIAS, VARIAVEIS, brasilia, lerReais, somarMeses } from '../../../api/gestao/calculo.mjs'
import type { Categoria } from '../../../api/gestao/calculo.mjs'
import { E, invalidar, pedir } from './api'
import type { Fixo, Sugestao } from './api'
import { aviso, esc, mensagemErro, nomeCategoria, nomeMesCurto, reais, seletorMes, valorCampo } from './comum'

export async function telaFixos(tela: HTMLElement, mesPedido: string) {
  const atual = brasilia().mes
  const mes = /^\d{4}-\d{2}$/.test(mesPedido) ? mesPedido : atual
  const d = await pedir<{ fixos: Fixo[]; totalCentavos: number; sugestoes: Sugestao[] }>('GET', `/fixos?mes=${mes}`)
  const ant = nomeMesCurto(somarMeses(mes, -1))
  tela.innerHTML = `
  ${seletorMes(mes, 'fixos', somarMeses(atual, 1))}
  ${d.sugestoes.length ? `<section class="g-bloco">
    <h2 class="g-titulo">Falta lançar <small>com base em ${ant}</small></h2>
    <ol class="g-linhas">${d.sugestoes.map((s, i) => `<li class="g-sug" data-sug="${i}">
      <span class="g-l-corpo"><b>${esc(nomeCategoria(s.categoria))}${s.descricao ? `: ${esc(s.descricao)}` : ''}</b><small>${s.mesAnteriorCentavos != null ? `${reais(s.mesAnteriorCentavos)} em ${ant}` : 'muda todo mês'}</small></span>
      <span class="g-sug-acoes">${s.mesAnteriorCentavos != null && !VARIAVEIS.includes(s.categoria) ? `<button type="button" class="botao pequeno" data-igual="${i}">Lançar igual</button>` : ''}<button type="button" class="botao botao-linha pequeno" data-outro="${i}">${s.mesAnteriorCentavos != null && !VARIAVEIS.includes(s.categoria) ? 'Outro valor' : 'Informar valor'}</button></span>
      <form class="g-sug-form" data-form-sug="${i}" hidden><label class="campo"><span class="sr">Valor de ${esc(nomeCategoria(s.categoria))}</span><input inputmode="decimal" autocomplete="off" placeholder="${s.mesAnteriorCentavos != null ? `em ${ant}: ${valorCampo(s.mesAnteriorCentavos)}` : 'R$'}"></label><button class="botao pequeno" type="submit">Lançar</button></form>
    </li>`).join('')}</ol>
  </section>` : ''}
  <section class="g-bloco">
    <h2 class="g-titulo">Lançados em ${nomeMesCurto(mes)}</h2>
    ${d.fixos.length ? `<ol class="g-linhas">${d.fixos.map((f) => `<li class="g-fixo"><span class="g-l-corpo"><b>${esc(nomeCategoria(f.categoria))}</b>${f.descricao ? `<small>${esc(f.descricao)}</small>` : ''}</span><span class="g-l-valor">${reais(f.valorCentavos)}</span><button type="button" class="link perigo" data-apagar="${esc(f.id)}" aria-label="Apagar ${esc(nomeCategoria(f.categoria))}">apagar</button></li>`).join('')}
      <li class="g-fixo g-total"><span class="g-l-corpo"><b>Total do mês</b></span><span class="g-l-valor">${reais(d.totalCentavos)}</span><span></span></li></ol>` : '<p class="vazio">Nada lançado neste mês.</p>'}
  </section>
  <section class="g-bloco">
    <h2 class="g-titulo">Lançar custo fixo</h2>
    <form class="form" data-novo>
      <div class="segmentos g-cats" role="radiogroup" aria-label="Categoria">${CATEGORIAS.map((c, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-cat="${c}">${nomeCategoria(c)}</button>`).join('')}</div>
      <label class="campo">Valor (R$)<input name="valor" inputmode="decimal" required autocomplete="off"></label>
      <label class="campo">Descrição <small data-obrig>(opcional)</small><input name="descricao" maxlength="60" autocomplete="off" placeholder="ex.: contador, produto de limpeza"></label>
      <button class="botao" type="submit">Lançar em ${nomeMesCurto(mes)}</button>
      <p class="erro" role="alert" data-erro></p>
    </form>
    <p class="nota">Compra de produto para revender e material de serviço não entram aqui: entram pelo custo de cada item no <a href="#gestao/catalogo">Catálogo</a>. O DAS do MEI entra aqui, na categoria MEI.</p>
  </section>`

  const lancar = async (corpo: { categoria: Categoria; valorCentavos: number; descricao?: string }) => {
    await pedir('POST', '/fixos', { mes, ...corpo })
    invalidar()
    aviso(`${nomeCategoria(corpo.categoria)} lançado: ${reais(corpo.valorCentavos)}.`, undefined, 3)
    E.ctx.navegar(`fixos/${mes}`, true)
  }
  tela.querySelectorAll<HTMLButtonElement>('[data-igual]').forEach((b) => b.addEventListener('click', async () => {
    const s = d.sugestoes[Number(b.dataset.igual)]
    b.disabled = true
    try { await lancar({ categoria: s.categoria, valorCentavos: s.mesAnteriorCentavos!, descricao: s.descricao || undefined }) } catch (e) { aviso(mensagemErro(e), undefined, 5); b.disabled = false }
  }))
  tela.querySelectorAll<HTMLButtonElement>('[data-outro]').forEach((b) => b.addEventListener('click', () => {
    const f = tela.querySelector<HTMLFormElement>(`[data-form-sug="${b.dataset.outro}"]`)!
    f.hidden = false
    f.querySelector('input')!.focus()
  }))
  tela.querySelectorAll<HTMLFormElement>('[data-form-sug]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault()
    const s = d.sugestoes[Number(f.dataset.formSug)]
    const v = lerReais(f.querySelector('input')!.value)
    if (v === null) { aviso('Confira o valor (ex.: 98,70).', undefined, 4); return }
    try { await lancar({ categoria: s.categoria, valorCentavos: v, descricao: s.descricao || undefined }) } catch (err) { aviso(mensagemErro(err), undefined, 5) }
  }))
  tela.querySelectorAll<HTMLButtonElement>('[data-apagar]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Apagar este custo fixo?')) return
    try {
      await pedir('DELETE', `/fixos/${b.dataset.apagar}`)
      invalidar()
      E.ctx.navegar(`fixos/${mes}`, true)
    } catch (e) { aviso(mensagemErro(e), undefined, 5) }
  }))
  let cat: Categoria = 'aluguel'
  tela.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) => b.addEventListener('click', () => {
    cat = b.dataset.cat as Categoria
    tela.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    tela.querySelector('[data-obrig]')!.textContent = cat === 'outros' ? '(obrigatória em Outros)' : '(opcional)'
  }))
  tela.querySelector<HTMLFormElement>('[data-novo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    const v = lerReais(f.get('valor'))
    const desc = String(f.get('descricao') ?? '').trim()
    const er = tela.querySelector('[data-erro]')!
    if (v === null) { er.textContent = 'Confira o valor (ex.: 1.200 ou 98,70).'; return }
    if (cat === 'outros' && !desc) { er.textContent = 'Em Outros, escreva o que é.'; return }
    try { await lancar({ categoria: cat, valorCentavos: v, descricao: desc || undefined }) } catch (err) { er.textContent = mensagemErro(err) }
  })
}
