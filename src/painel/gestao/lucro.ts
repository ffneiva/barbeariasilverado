// Lucro do mês: demonstrativo em forma de extrato, números, por item, por
// forma de pagamento, por dia e a evolução dos últimos meses.
import { brasilia, diasNoMes, somarMeses } from '../../../api/gestao/calculo.mjs'
import { catalogo, pedir } from './api'
import type { PorItem, Relatorio, Totais } from './api'
import { diaSemana, esc, nomeCategoria, nomeMes, nomeMesCurto, plural, reais, seletorMes, variacao, variacaoComSinal } from './comum'
import { E } from './api'

const pct = (n: number) => `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`

/** Colunas de dinheiro (aceita negativo), com dica por coluna no tooltip do painel. */
function colunas(grupos: { rotulo: string; dica: string; valores: number[] }[], nomes: string[], largura: number, altura = 190) {
  const L = 52, R = 6, T = 10, B = 24
  const todos = grupos.flatMap((g) => g.valores)
  const max = Math.max(1, ...todos)
  const min = Math.min(0, ...todos)
  const passo = [1, 2, 5].flatMap((m) => [100, 1000, 10000, 100000, 1000000].map((e) => m * e)).sort((a, b) => a - b).find((p) => (max - min) / p <= 4) ?? 1000000
  const topo = Math.ceil(max / passo) * passo
  const base = Math.floor(min / passo) * passo
  const y = (v: number) => T + ((topo - v) / (topo - base || 1)) * (altura - T - B)
  const banda = (largura - L - R) / grupos.length
  const n = grupos[0]?.valores.length ?? 1
  const larg = Math.max(2, Math.min(14, (banda - 4) / n - 1))
  const grade: string[] = []
  for (let v = base; v <= topo; v += passo) grade.push(`<line x1="${L}" x2="${largura - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"${v === 0 ? ' class="zero"' : ''}/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(reais(v).replace(',00', ''))}</text>`)
  const cada = Math.max(1, Math.ceil(grupos.length / Math.max(3, Math.floor(largura / 60))))
  const barras = grupos.map((g, i) => {
    const x0 = L + banda * i + (banda - (larg + 1) * n) / 2
    const rects = g.valores.map((v, k) => {
      const ya = y(Math.max(0, v)), yb = y(Math.min(0, v))
      return `<rect class="g-c${k}" x="${(x0 + k * (larg + 1)).toFixed(1)}" y="${ya.toFixed(1)}" width="${larg.toFixed(1)}" height="${Math.max(v ? 1 : 0, yb - ya).toFixed(1)}" rx="1.5"/>`
    }).join('')
    const dica = g.valores.map((v, k) => `${nomes[k]}: ${reais(v)}`).join('\n')
    return `<g>${rects}<rect class="alvo-col" x="${(L + banda * i).toFixed(1)}" y="${T}" width="${banda.toFixed(1)}" height="${altura - T - B}" data-tip="${esc(g.dica)}" data-tip-l="${esc(dica)}"/>${i % cada === 0 || i === grupos.length - 1 ? `<text class="rot-col" x="${(L + banda * i + banda / 2).toFixed(1)}" y="${altura - 6}" text-anchor="middle">${esc(g.rotulo)}</text>` : ''}</g>`
  }).join('')
  return `<svg class="grafico g-grafico" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="${esc(nomes.join(' e '))}"><g class="g-grade">${grade.join('')}</g>${barras}</svg>
  <p class="legenda">${nomes.map((nm, k) => `<span><i class="k-caixa g-k${k}"></i>${esc(nm)}</span>`).join('')}</p>`
}

export async function telaLucro(tela: HTMLElement, mesPedido: string) {
  const atual = brasilia().mes
  const mes = /^\d{4}-\d{2}$/.test(mesPedido) && mesPedido <= atual ? mesPedido : atual
  const [r, evo, cat] = await Promise.all([
    pedir<Relatorio>('GET', `/relatorio?mes=${mes}`),
    pedir<{ meses: { mes: string; totais: Totais }[] }>('GET', `/relatorio?de=${somarMeses(mes, -5)}&ate=${mes}`),
    catalogo(),
  ])
  const u = E.ctx.util
  const t = r.totais
  const a = r.anteriorMesmoPeriodo ?? r.anterior
  const antNome = nomeMesCurto(somarMeses(mes, -1))
  const comp = r.corrente ? `${antNome} até o dia ${r.ateDia}` : antNome
  const nomeItem = new Map(cat.map((i) => [i.id, i.nome]))
  // Custos (negativos na tela) comparam pelo tamanho; lucro compara com o sinal.
  const linha = (rot: string, v: number, ant: number | null, opc: { bomSobe?: boolean; classe?: string; extra?: string; lucro?: boolean } = {}) =>
    `<div${opc.classe ? ` class="${opc.classe}"` : ''}><dt>${rot}${opc.extra ? ` <small>${opc.extra}</small>` : ''}</dt><dd>${reais(v)}</dd><dd class="g-var">${ant === null ? '' : opc.lucro ? variacaoComSinal(v, ant) : variacao(Math.abs(v), Math.abs(ant), opc.bomSobe ?? true)}</dd></div>`
  const margem = t.faturamentoCentavos ? t.lucroBrutoCentavos / t.faturamentoCentavos : 0
  const falta = t.pontoEquilibrioAtendimentos != null ? Math.max(0, t.pontoEquilibrioAtendimentos - t.atendimentos) : null
  const ret = t.retornoNovosMesAnterior
  const largura = Math.min(1180, tela.clientWidth || innerWidth - 32)
  const dias = Array.from({ length: r.corrente ? r.ateDia : diasNoMes(mes) }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
  const porDia = new Map(r.porDia.map((d) => [d.dia, d]))
  const tabItens = (tipo: string) => {
    const ls = r.porItem.filter((p) => p.tipo === tipo)
    if (!ls.length) return '<p class="vazio">Nada no mês.</p>'
    return `<div class="g-por-item">${u.tabela<PorItem>(`g-lucro-${tipo}`, ls, [
      { t: tipo === 'servico' ? 'Serviço' : 'Produto', v: (p) => p.nome, html: (p) => `${esc(nomeItem.get(p.itemId) ?? p.nome)}${p.semCusto ? '<small class="sub g-falta">sem custo informado</small>' : ''}` },
      { t: 'Qtde', num: true, v: (p) => p.quantidade, html: (p) => String(p.quantidade) },
      { t: 'Faturamento', num: true, v: (p) => p.faturamentoCentavos, html: (p) => reais(p.faturamentoCentavos) },
      { t: 'Descontos', num: true, v: (p) => p.descontoCentavos, html: (p) => (p.descontoCentavos ? reais(p.descontoCentavos) : '') },
      { t: 'Custo', num: true, v: (p) => p.custoCentavos, html: (p) => reais(p.custoCentavos) },
      { t: 'Lucro bruto', num: true, v: (p) => p.lucroCentavos, html: (p) => reais(p.lucroCentavos), info: 'Faturamento menos o custo do item. As taxas de pagamento e os custos fixos entram só no total do mês.' },
      { t: 'Margem', num: true, v: (p) => (p.faturamentoCentavos ? p.lucroCentavos / p.faturamentoCentavos : 0), html: (p) => (p.faturamentoCentavos ? pct(p.lucroCentavos / p.faturamentoCentavos) : '') },
      { t: 'Parte do faturamento', num: true, v: (p) => p.faturamentoCentavos, html: (p) => (t.faturamentoCentavos ? pct(p.faturamentoCentavos / t.faturamentoCentavos) : '') },
    ], 2)}</div>`
  }
  const avisos = r.avisos.map((x) => x.tipo === 'sem-custo'
    ? `<li>Sem custo informado: ${esc((x.itens ?? []).map((i) => nomeItem.get(i) ?? i).join(', '))}. O lucro aparece maior do que o real. <a href="#gestao/catalogo">Catálogo</a></li>`
    : x.tipo === 'fixo-faltando' ? `<li>Falta lançar: ${esc((x.categorias ?? []).map((c) => `${nomeCategoria(c.categoria)}${c.mesAnteriorCentavos != null ? ` (${reais(c.mesAnteriorCentavos)} em ${antNome})` : ''}`).join('; '))}. <a href="#gestao/fixos/${mes}">Custos fixos</a></li>` : '').join('')
  const meiPct = r.ano.limiteMeiCentavos ? r.ano.faturamentoCentavos / r.ano.limiteMeiCentavos : 0
  tela.innerHTML = `
  ${seletorMes(mes, 'lucro', atual)}
  ${r.corrente ? `<p class="nota g-centro">Mês em andamento: números até agora (dia ${r.ateDia}). A comparação é com ${comp}.</p>` : ''}
  <section class="g-bloco">
    <h2 class="g-titulo">Demonstrativo <small>variação contra ${comp}</small></h2>
    <dl class="g-extrato">
      ${linha('Faturamento a preço de tabela', t.tabelaCentavos, a.tabelaCentavos)}
      ${linha('Descontos dados', -t.descontoCentavos, -a.descontoCentavos, { bomSobe: false })}
      ${linha('Faturamento', t.faturamentoCentavos, a.faturamentoCentavos, { classe: 'g-sub-total' })}
      ${linha('Custo dos serviços e produtos', -t.custoItensCentavos, -a.custoItensCentavos, { bomSobe: false })}
      ${linha('Taxas de pagamento', -t.taxasCentavos, -a.taxasCentavos, { bomSobe: false })}
      ${linha('Lucro bruto', t.lucroBrutoCentavos, a.lucroBrutoCentavos, { classe: 'g-sub-total', extra: `margem ${pct(margem)}`, lucro: true })}
      ${linha('Custos fixos', -t.fixosCentavos, r.corrente ? null : -r.anterior.fixosCentavos, { bomSobe: false })}
      ${linha(r.corrente ? 'Lucro líquido até agora' : 'Lucro líquido do mês', t.lucroLiquidoCentavos, r.corrente ? null : r.anterior.lucroLiquidoCentavos, { classe: 'g-total', lucro: true })}
    </dl>
    <p class="nota">Lucro antes do pró-labore. Não substitui a contabilidade.</p>
  </section>
  <dl class="secundarios g-sec-num">
    <div><dt>Atendimentos</dt><dd>${t.atendimentos} ${u.delta(t.atendimentos, a.atendimentos)}</dd></div>
    <div><dt>Ticket médio</dt><dd>${reais(t.ticketMedioCentavos)}</dd></div>
    <div><dt>Clientes atendidos</dt><dd>${t.clientesAtendidos}<small class="sub">${plural(t.novos, 'novo', 'novos')}, ${t.voltaram} ${t.voltaram === 1 ? 'voltou' : 'voltaram'}${t.semCadastro ? `, ${t.semCadastro} sem cadastro` : ''}</small></dd></div>
    <div><dt>Recorrência${u.info('Dos clientes com cadastro atendidos no mês, quantos já tinham vindo antes.')}</dt><dd>${pct(t.recorrencia)}</dd></div>
    <div><dt>Volta a cada${u.info('Intervalo médio entre visitas, entre os clientes que vieram 2 vezes ou mais. Calculado com o histórico de hoje, também nos meses passados.')}</dt><dd>${t.intervaloMedioDias != null ? `${Math.round(t.intervaloMedioDias)} dias` : 'sem dado'}</dd></div>
    <div><dt>Novos de ${antNome} que voltaram${u.info(`Clientes que vieram pela primeira vez em ${antNome} e voltaram depois do fim daquele mês.`)}</dt><dd>${ret ? `${ret.voltaram} de ${ret.novos}` : 'sem dado'}</dd></div>
    <div><dt>Custo fixo por atendimento</dt><dd>${reais(t.custoFixoPorAtendimentoCentavos)}</dd></div>
    <div><dt>Ponto de equilíbrio${u.info('Quantos atendimentos, no lucro bruto médio do mês, pagam os custos fixos lançados.')}</dt><dd>${t.pontoEquilibrioAtendimentos == null ? 'sem dado' : `${t.pontoEquilibrioAtendimentos} atendimentos`}${falta && r.corrente ? `<small class="sub">faltam ${falta}</small>` : ''}</dd></div>
  </dl>
  ${u.bloco('Por dia', r.porDia.length ? colunas(dias.map((d) => ({ rotulo: d.slice(8), dica: diaSemana(d), valores: [porDia.get(d)?.faturamentoCentavos ?? 0, porDia.get(d)?.lucroBrutoCentavos ?? 0] })), ['faturamento', 'lucro bruto'], largura) : '<p class="vazio">Nada no mês.</p>', { largo: true })}
  ${u.bloco('Por serviço', tabItens('servico'), { largo: true })}
  ${u.bloco('Por produto', tabItens('produto'), { largo: true })}
  <div class="grade-2">
    ${u.bloco('Por forma de pagamento', r.porPagamento.length ? `<table class="tabela simples"><thead><tr><th>Forma</th><th class="n">Pagamentos</th><th class="n">Valor</th><th class="n">Taxas</th></tr></thead><tbody>${r.porPagamento.map((p) => `<tr><td>${esc(p.nome)}</td><td class="n">${p.pagamentos}</td><td class="n">${reais(p.valorCentavos)}</td><td class="n">${reais(p.taxasCentavos)}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nada no mês.</p>')}
    ${u.bloco('Custos fixos', r.fixos.length ? `<table class="tabela simples"><tbody>${r.fixos.map((f) => `<tr><td>${esc(nomeCategoria(f.categoria))}${f.descricao ? ` <small>${esc(f.descricao)}</small>` : ''}</td><td class="n">${reais(f.valorCentavos)}</td></tr>`).join('')}</tbody></table>` : `<p class="vazio">Nada lançado. <a href="#gestao/fixos/${mes}">Lançar</a></p>`)}
  </div>
  ${u.bloco('Últimos 6 meses', colunas(evo.meses.map((m) => ({ rotulo: nomeMesCurto(m.mes).slice(0, 3), dica: nomeMes(m.mes), valores: [m.totais.faturamentoCentavos, m.totais.lucroLiquidoCentavos] })), ['faturamento', 'lucro líquido'], largura, 170), { largo: true })}
  ${u.bloco(`MEI em ${r.ano.ano}`, `<p>Faturamento em ${r.ano.ano}: <b>${reais(r.ano.faturamentoCentavos)}</b> de ${reais(r.ano.limiteMeiCentavos)} (${pct(meiPct)}).</p><span class="g-medidor" aria-hidden="true"><span style="width:${Math.min(100, meiPct * 100).toFixed(1)}%"></span></span>${meiPct > 0.8 ? '<p class="g-alerta">Perto do limite do MEI. Vale conversar com o contador.</p>' : ''}`, { largo: true })}
  ${avisos ? u.bloco('Avisos', `<ul class="g-avisos">${avisos}</ul>`, { largo: true }) : ''}
  <p class="nota"><button type="button" class="botao botao-linha pequeno" data-csv>Baixar o mês (CSV)</button></p>`
  tela.querySelector('[data-csv]')!.addEventListener('click', () => {
    const v = (c: number) => (c / 100).toFixed(2).replace('.', ',')
    const L: string[][] = [[`Lucro de ${nomeMes(mes)}`, r.corrente ? `até o dia ${r.ateDia}` : 'mês fechado'], [],
      ['Linha', 'Valor (R$)'], ['Faturamento a preço de tabela', v(t.tabelaCentavos)], ['Descontos dados', v(-t.descontoCentavos)], ['Faturamento', v(t.faturamentoCentavos)],
      ['Custo dos serviços e produtos', v(-t.custoItensCentavos)], ['Taxas de pagamento', v(-t.taxasCentavos)], ['Lucro bruto', v(t.lucroBrutoCentavos)],
      ['Custos fixos', v(-t.fixosCentavos)], ['Lucro líquido', v(t.lucroLiquidoCentavos)], [],
      ['Item', 'Tipo', 'Quantidade', 'Faturamento', 'Descontos', 'Custo', 'Lucro bruto'],
      ...r.porItem.map((p) => [nomeItem.get(p.itemId) ?? p.nome, p.tipo === 'servico' ? 'serviço' : 'produto', String(p.quantidade), v(p.faturamentoCentavos), v(p.descontoCentavos), v(p.custoCentavos), v(p.lucroCentavos)]), [],
      ['Dia', 'Atendimentos', 'Faturamento', 'Lucro bruto'], ...r.porDia.map((d) => [d.dia, String(d.atendimentos), v(d.faturamentoCentavos), v(d.lucroBrutoCentavos)])]
    u.baixarCsv(`lucro-${mes}.csv`, L)
  })
}
