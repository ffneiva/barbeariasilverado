// Relatório do período: o resumo e, em listas simples, quanto cada serviço e
// produto trouxe e deixou de lucro, as formas de pagamento, as contas pagas,
// os clientes e o MEI no ano.
import { E, catalogo, pedir } from './api'
import type { PorItem, Periodo } from './api'
import { diaCurto, esc, nomeCategoria, nomeMesCurto, plural, reais } from './comum'
import { numerosPeriodo } from './index'
import { barraPeriodo, lerPeriodo, ligarPeriodo, noPeriodo } from './periodo'

const pct = (n: number) => `${Math.round(n * 100).toLocaleString('pt-BR')}%`

export async function telaRelatorio(tela: HTMLElement, token: string) {
  const p = lerPeriodo(token)
  E.periodo = p.token
  const [d, cat] = await Promise.all([pedir<Periodo>('GET', `/periodo?de=${p.de}&ate=${p.ate}&lista=0&ano=1`), catalogo()])
  const nomeItem = new Map(cat.map((i) => [i.id, i.nome]))
  const t = d.totais
  const listaItens = (ls: PorItem[]) => (ls.length
    ? `<ol class="g-linhas">${ls.map((x) => `<li class="g-rel"><span class="g-l-corpo"><b>${esc(nomeItem.get(x.itemId) ?? x.nome)}</b><small>${plural(x.quantidade, 'vez', 'vezes')}${x.descontoCentavos ? `, ${reais(x.descontoCentavos)} de desconto` : ''}</small></span>
      <span class="g-l-valor">${reais(x.faturamentoCentavos)}<small>${x.semCusto ? 'falta o custo' : `lucro ${reais(x.lucroCentavos)}`}</small></span></li>`).join('')}</ol>`
    : `<p class="vazio">Nada ${noPeriodo(p)}.</p>`)
  const servicos = d.porItem.filter((x) => x.tipo === 'servico')
  const produtos = d.porItem.filter((x) => x.tipo === 'produto')
  const mei = d.ano && d.ano.limiteMeiCentavos ? d.ano.faturamentoCentavos / d.ano.limiteMeiCentavos : 0
  tela.innerHTML = `
  ${barraPeriodo(p)}
  ${numerosPeriodo(d, p, nomeItem)}
  <section class="g-bloco">
    <h2 class="g-titulo">Serviços</h2>
    <p class="nota">Quanto entrou e quanto sobrou depois do material de cada um.</p>
    ${listaItens(servicos)}
  </section>
  <section class="g-bloco">
    <h2 class="g-titulo">Produtos</h2>
    ${listaItens(produtos)}
  </section>
  <section class="g-bloco">
    <h2 class="g-titulo">Como pagaram</h2>
    ${d.porPagamento.length ? `<ol class="g-linhas">${d.porPagamento.map((x) => `<li class="g-rel"><span class="g-l-corpo"><b>${esc(x.nome)}</b><small>${plural(x.pagamentos, 'vez', 'vezes')}</small></span><span class="g-l-valor">${reais(x.valorCentavos)}${x.taxasCentavos ? `<small>taxa ${reais(x.taxasCentavos)}</small>` : ''}</span></li>`).join('')}</ol>` : `<p class="vazio">Nada ${noPeriodo(p)}.</p>`}
  </section>
  ${d.porMes.length ? `<section class="g-bloco">
    <h2 class="g-titulo">Mês a mês</h2>
    <ol class="g-linhas">${d.porMes.map((m) => `<li><a class="g-linha" href="#gestao/relatorio/${m.mes}"><span class="g-l-corpo"><b>${nomeMesCurto(m.mes).replace(/^./, (c) => c.toUpperCase())}</b><small>${plural(m.atendimentos, 'atendimento', 'atendimentos')}</small></span><span class="g-l-valor">${reais(m.faturamentoCentavos)}<small>lucro ${reais(m.lucroCentavos)}</small></span></a></li>`).join('')}</ol>
  </section>` : ''}
  <section class="g-bloco">
    <h2 class="g-titulo">Contas e despesas</h2>
    ${d.fixos.length ? `<ol class="g-linhas">${d.fixos.map((f) => `<li class="g-rel"><span class="g-l-hora">${diaCurto(f.dia)}</span><span class="g-l-corpo"><b>${esc(f.categoria === 'outros' ? f.descricao || 'Outros' : nomeCategoria(f.categoria))}</b></span><span class="g-l-valor">${reais(f.valorCentavos)}</span></li>`).join('')}</ol>` : `<p class="vazio">Nenhuma conta paga ${noPeriodo(p)}. <a href="#gestao/custos">Lançar</a></p>`}
  </section>
  <section class="g-bloco">
    <h2 class="g-titulo">Clientes</h2>
    <p>${t.clientesAtendidos ? `${plural(t.clientesAtendidos, 'cliente atendido', 'clientes atendidos')}: ${t.novos} ${t.novos === 1 ? 'veio pela primeira vez' : 'vieram pela primeira vez'}, ${t.voltaram} ${t.voltaram === 1 ? 'já era cliente' : 'já eram clientes'}${t.semCadastro ? `, ${t.semCadastro} sem cadastro` : ''}.` : `Nenhum cliente ${noPeriodo(p)}.`}</p>
  </section>
  ${d.ano ? `<section class="g-bloco">
    <h2 class="g-titulo">MEI em ${d.ano.ano}</h2>
    <p>Entrou ${reais(d.ano.faturamentoCentavos)} de ${reais(d.ano.limiteMeiCentavos)} que o MEI permite no ano (${pct(mei)}).</p>
    <span class="g-medidor" aria-hidden="true"><span style="width:${Math.min(100, mei * 100).toFixed(1)}%"></span></span>
    ${mei > 0.8 ? '<p class="g-alerta">Perto do limite do MEI. Vale conversar com o contador.</p>' : ''}
  </section>` : ''}
  <p class="g-bloco"><button type="button" class="botao botao-linha pequeno" data-csv>Baixar planilha (CSV)</button></p>`
  ligarPeriodo(tela, p, (tk) => E.ctx.navegar(`relatorio/${tk}`))
  tela.querySelector('[data-csv]')!.addEventListener('click', () => {
    const v = (c: number) => (c / 100).toFixed(2).replace('.', ',')
    const L: string[][] = [[`De ${p.de} até ${p.ate}`], [],
      ['Linha', 'Valor (R$)'], ['Entrou', v(t.faturamentoCentavos)], ['Descontos dados', v(t.descontoCentavos)], ['Material e produtos', v(t.custoItensCentavos)],
      ['Taxas da maquininha', v(t.taxasCentavos)], ['Contas e despesas', v(t.fixosCentavos)], ['Lucro', v(t.lucroLiquidoCentavos)], [],
      ['Item', 'Tipo', 'Vezes', 'Entrou', 'Descontos', 'Custo', 'Lucro'],
      ...d.porItem.map((x) => [nomeItem.get(x.itemId) ?? x.nome, x.tipo === 'servico' ? 'serviço' : 'produto', String(x.quantidade), v(x.faturamentoCentavos), v(x.descontoCentavos), v(x.custoCentavos), v(x.lucroCentavos)]), [],
      ['Dia', 'Conta ou despesa', 'Descrição', 'Forma', 'Valor'],
      ...d.fixos.map((f) => [f.dia, nomeCategoria(f.categoria), f.descricao, f.forma ?? '', v(f.valorCentavos)])]
    E.ctx.util.baixarCsv(`silverado-${p.token}.csv`, L)
  })
}
