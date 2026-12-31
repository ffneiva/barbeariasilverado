// Gestão da Silverado: aba do painel carregada por import() só para admin e
// gestao (config.ts). Endereços: #gestao (Hoje), #gestao/lancar, #gestao/editar/<id>,
// #gestao/conferir/<rascunho>, #gestao/clientes[/<id>], #gestao/lucro[/<mês>],
// #gestao/fixos[/<mês>], #gestao/catalogo[/<item>], #gestao/rascunhos, #gestao/chaves.
// Desenho em GESTAO.md, seção 6.
import './gestao.css'
import type { ContextoAba } from '../config-tipo'
import { E, catalogo, ehAdmin, pedir } from './api'
import type { Inicio } from './api'
import { botaoLancar, esc, diaSemana, itensTexto, nomeCategoria, nomeMesCurto, pagamentosTexto, plural, reais, variacao, variacaoComSinal } from './comum'
import { telaLancar } from './lancar'
import { telaClientes, telaFicha } from './clientes'
import { telaCatalogo, telaItem } from './catalogo'
import { telaFixos } from './fixos'
import { telaLucro } from './lucro'
import { telaChaves, telaRascunhos } from './extras'

const SUBS: [string, string][] = [['', 'Hoje'], ['clientes', 'Clientes'], ['lucro', 'Lucro'], ['fixos', 'Custos fixos'], ['catalogo', 'Catálogo'], ['rascunhos', 'Rascunhos']]

export default async function gestao(alvo: HTMLElement, ctx: ContextoAba) {
  E.ctx = ctx
  const [rota, a1 = ''] = ctx.sub.split('/')
  const cheia = rota === 'lancar' || rota === 'editar' || rota === 'conferir'
  const subs = [...SUBS, ...(ehAdmin() ? [['chaves', 'Chaves'] as [string, string]] : [])]
  const pend = E.inicio?.rascunhosPendentes ?? 0
  // No celular, quem é só da gestão (Lucas) não vê a barra principal dentro da
  // Gestão (gestao.css): um quarto da tela era menu. As abas do site ficam a
  // um toque, no fim das sub-abas.
  const lucas = ctx.eu.papel === 'gestao'
  document.body.classList.toggle('g-lucas', lucas)
  alvo.innerHTML = `
  ${cheia ? '' : `<nav class="g-sub" aria-label="Gestão">${subs.map(([s, t]) => `<a href="#gestao${s ? `/${s}` : ''}"${(rota || '') === s || (rota === 'hoje' && !s) ? ' aria-current="page"' : ''}>${t}${s === 'rascunhos' && pend ? ` <small>${pend}</small>` : ''}</a>`).join('')}${lucas ? '<a href="#resumo" class="g-so-celular">Site e conta</a>' : ''}</nav>`}
  <div class="g-tela${cheia ? ' cheia' : ''}" data-g></div>`
  const tela = alvo.querySelector<HTMLElement>('[data-g]')!
  document.body.classList.toggle('g-com-rodape', !cheia && (rota === '' || rota === 'hoje' || rota === 'clientes'))
  if (rota === '' || rota === 'hoje') return telaHoje(tela)
  if (rota === 'lancar') return telaLancar(tela, { clienteId: a1 || undefined })
  if (rota === 'editar') return telaLancar(tela, { atendimentoId: a1 })
  if (rota === 'conferir') return telaLancar(tela, { rascunhoId: a1 })
  if (rota === 'clientes') return a1 ? telaFicha(tela, a1) : telaClientes(tela)
  if (rota === 'lucro') return telaLucro(tela, a1)
  if (rota === 'fixos') return telaFixos(tela, a1)
  if (rota === 'catalogo') return a1 ? telaItem(tela, a1) : telaCatalogo(tela)
  if (rota === 'rascunhos') return telaRascunhos(tela)
  if (rota === 'chaves' && ehAdmin()) return telaChaves(tela)
  ctx.navegar('', true)
}

/** "aluguel", "aluguel e água", "aluguel, água e energia", "aluguel, água e mais 3". */
const lista = (xs: string[]) => {
  if (xs.length > 3) return `${xs.slice(0, 2).join(', ')} e mais ${xs.length - 2}`
  return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`
}

async function telaHoje(tela: HTMLElement) {
  const [ini, cat] = await Promise.all([pedir<Inicio>('GET', '/inicio'), catalogo()])
  E.inicio = ini
  const nomeItem = new Map(cat.map((i) => [i.id, i.nome]))
  const h = ini.hoje
  const m = ini.mes
  const ant = m.anteriorMesmoPeriodo
  // Lucro sem custo ou sem os fixos parece maior do que é: o aviso fica junto do número.
  const semCusto = ini.avisos.find((a) => a.tipo === 'sem-custo')?.itens?.length ?? 0
  const faltaFixo = ini.avisos.find((a) => a.tipo === 'fixo-faltando')?.categorias ?? []
  const notaBruto = semCusto ? `<a class="g-num-nota" href="#gestao/catalogo">sem custo de ${plural(semCusto, 'item', 'itens')}</a>` : ''
  const notaLiquido = faltaFixo.length
    ? `<a class="g-num-nota" href="#gestao/fixos">${faltaFixo.length === 1 ? 'falta' : 'faltam'} ${esc(lista(faltaFixo.map((c) => (c.categoria === 'outros' && c.descricao ? c.descricao.toLowerCase() : c.categoria === 'mei' ? 'MEI' : nomeCategoria(c.categoria).toLowerCase()))))}</a>`
    : !m.fixosLancadosCentavos ? '<a class="g-num-nota" href="#gestao/fixos">nenhum custo fixo lançado</a>' : ''
  const avisos = ini.avisos.map((a) => {
    if (a.tipo === 'sem-custo') {
      const n = a.itens?.length ?? 0
      return `<li>${n === 1 ? '1 item' : `${n} itens`} sem custo: o lucro aparece maior do que o real. <a href="#gestao/catalogo">Informar no catálogo</a><small class="sub">${esc((a.itens ?? []).slice(0, 4).map((i) => nomeItem.get(i) ?? i).join(', '))}${n > 4 ? ' e outros' : ''}</small></li>`
    }
    if (a.tipo === 'fixo-faltando') {
      const cs = a.categorias ?? []
      return `<li>Falta lançar em ${nomeMesCurto(m.mes)}: ${esc(cs.map((c) => `${nomeCategoria(c.categoria)}${c.descricao ? ` (${c.descricao})` : ''}${c.mesAnteriorCentavos != null ? `, ${reais(c.mesAnteriorCentavos)} no mês passado` : ''}`).join('; '))}. <a href="#gestao/fixos">Custos fixos</a></li>`
    }
    return ''
  }).join('')
  tela.innerHTML = `
  ${ini.rascunhosPendentes ? `<p class="g-alerta"><a href="#gestao/rascunhos">${ini.rascunhosPendentes === 1 ? '1 lançamento por mensagem esperando você conferir' : `${ini.rascunhosPendentes} lançamentos por mensagem esperando você conferir`}</a></p>` : ''}
  <section class="g-bloco">
    <h2 class="g-titulo">Hoje <small>${esc(diaSemana(h.dia))}</small></h2>
    <dl class="g-numeros">
      <div><dt>Faturamento</dt><dd>${reais(h.faturamentoCentavos)}</dd></div>
      <div><dt>Atendimentos</dt><dd>${h.atendimentos}</dd></div>
      <div><dt>Lucro bruto</dt><dd>${reais(h.lucroBrutoCentavos)}</dd>${notaBruto ? `<dd class="g-num-sub">${notaBruto}</dd>` : ''}</div>
    </dl>
    ${h.lista.length ? `<ol class="g-linhas">${h.lista.map((a) => `
      <li><a href="#gestao/editar/${esc(a.id)}" class="g-linha">
        <span class="g-l-hora">${esc(a.hora)}</span>
        <span class="g-l-corpo"><b>${esc(a.cliente?.nome ?? 'Sem cadastro')}</b><small>${esc(itensTexto(a))}</small></span>
        <span class="g-l-valor">${reais(a.totalCentavos)}<small>${esc(pagamentosTexto(a.pagamentos))}</small></span>
      </a></li>`).join('')}</ol>` : '<p class="vazio">Nenhum atendimento lançado hoje.</p>'}
  </section>
  <section class="g-bloco">
    <h2 class="g-titulo">O mês até agora <small>${nomeMesCurto(m.mes)}, até o dia ${m.ateDia}</small></h2>
    <dl class="g-extrato">
      <div><dt>Faturamento</dt><dd>${reais(m.faturamentoCentavos)}</dd><dd class="g-var">${variacao(m.faturamentoCentavos, ant.faturamentoCentavos)}</dd></div>
      <div><dt>Lucro bruto${notaBruto ? ` <small>${notaBruto}</small>` : ''}</dt><dd>${reais(m.lucroBrutoCentavos)}</dd><dd class="g-var">${variacaoComSinal(m.lucroBrutoCentavos, ant.lucroBrutoCentavos)}</dd></div>
      <div><dt>Custos fixos lançados</dt><dd>${reais(-m.fixosLancadosCentavos)}</dd><dd class="g-var"></dd></div>
      <div class="g-total"><dt>Lucro líquido até agora${notaLiquido ? ` <small>${notaLiquido}</small>` : ''}</dt><dd>${reais(m.lucroLiquidoAteAgoraCentavos)}</dd><dd class="g-var"></dd></div>
    </dl>
    <p class="nota">${plural(m.atendimentos, 'atendimento', 'atendimentos')} no mês. A variação compara com o mesmo período do mês anterior. <a href="#gestao/lucro">Ver o lucro do mês</a></p>
  </section>
  ${avisos ? `<section class="g-bloco"><h2 class="g-titulo">Avisos</h2><ul class="g-avisos">${avisos}</ul></section>` : ''}
  ${botaoLancar()}`
}
