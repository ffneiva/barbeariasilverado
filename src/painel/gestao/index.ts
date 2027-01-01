// Gestão da Silverado: aba do painel carregada por import() só para admin e
// gestao (config.ts). Quatro telas, pensadas para o celular no balcão:
//   #gestao[/inicio/<período>]      Início: quanto entrou, custou e sobrou, e os atendimentos
//   #gestao/lancar[/dia/<d>][/cliente/<id>], #gestao/editar/<id>
//   #gestao/clientes[/<id>]
//   #gestao/custos[/<mês>], #gestao/custos/item/<id>
//   #gestao/relatorio/<período>     por serviço, produto e forma de pagamento
// Período: periodo.ts. Desenho em GESTAO.md.
import './gestao.css'
import type { ContextoAba } from '../config-tipo'
import { E, catalogo, pedir } from './api'
import type { Atendimento, Periodo } from './api'
import { botaoLancar, esc, nomeDia, itensTexto, nomeCategoria, nomeMesCurto, pagamentosTexto, plural, reais } from './comum'
import { barraPeriodo, lerPeriodo, ligarPeriodo, noPeriodo } from './periodo'
import type { Per } from './periodo'
import { telaLancar } from './lancar'
import { telaClientes, telaFicha } from './clientes'
import { telaCustos, telaItem } from './custos'
import { telaRelatorio } from './relatorio'

const SUBS: [string, string][] = [['', 'Início'], ['clientes', 'Clientes'], ['custos', 'Custos'], ['relatorio', 'Relatório']]
/** Endereços da versão anterior (favoritos e links antigos). */
const ANTIGOS: Record<string, string> = { hoje: '', lucro: 'relatorio', fixos: 'custos', catalogo: 'custos', rascunhos: '', chaves: '', conferir: '' }

export default async function gestao(alvo: HTMLElement, ctx: ContextoAba) {
  E.ctx = ctx
  const partes = ctx.sub.split('/')
  let rota = partes[0]
  const resto = partes.slice(1)
  if (rota in ANTIGOS) {
    const mes = (rota === 'lucro' || rota === 'fixos') && resto[0] ? `/${resto[0]}` : ''
    return ctx.navegar(ANTIGOS[rota] + (ANTIGOS[rota] ? mes : ''), true)
  }
  if (rota === 'inicio') rota = ''
  const cheia = rota === 'lancar' || rota === 'editar'
  // No celular, quem é só da gestão (Lucas) não vê a barra principal dentro
  // da Gestão (gestao.css): as quatro telas cabem numa linha só.
  document.body.classList.toggle('g-lucas', ctx.eu.papel === 'gestao')
  alvo.innerHTML = `
  ${cheia ? '' : `<nav class="g-sub" aria-label="Gestão">${SUBS.map(([s, t]) => `<a href="#gestao${s ? `/${s}` : ''}"${rota === s ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`}
  <div class="g-tela${cheia ? ' cheia' : ''}" data-g></div>`
  const tela = alvo.querySelector<HTMLElement>('[data-g]')!
  document.body.classList.toggle('g-com-rodape', cheia || rota === '' || rota === 'clientes')
  if (rota === '') return telaInicio(tela, resto[0] ?? '')
  if (rota === 'lancar') {
    const par = new Map<string, string>()
    for (let i = 0; i + 1 < resto.length; i += 2) par.set(resto[i], resto[i + 1])
    // Endereço antigo #gestao/lancar/<cliente>.
    if (resto.length === 1 && resto[0].startsWith('c-')) par.set('cliente', resto[0])
    return telaLancar(tela, { clienteId: par.get('cliente'), dia: par.get('dia') })
  }
  if (rota === 'editar') return telaLancar(tela, { atendimentoId: resto[0] })
  if (rota === 'clientes') return resto[0] ? telaFicha(tela, resto[0]) : telaClientes(tela)
  if (rota === 'custos') return resto[0] === 'item' && resto[1] ? telaItem(tela, resto[1]) : telaCustos(tela, resto[0] ?? '')
  if (rota === 'relatorio') return telaRelatorio(tela, resto[0] ?? '')
  ctx.navegar('', true)
}

/** "aluguel", "aluguel e água", "aluguel, água e energia". */
export const lista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)

/** Os três números do período (entrou, custos, lucro) e os avisos que mudam o lucro. */
export function numerosPeriodo(d: Periodo, p: Per, nomeItem: Map<string, string>) {
  const t = d.totais
  const custos = t.custoItensCentavos + t.taxasCentavos + t.fixosCentavos
  const partes = [
    t.custoItensCentavos ? `material e produtos vendidos ${reais(t.custoItensCentavos)}` : '',
    t.taxasCentavos ? `taxas da maquininha ${reais(t.taxasCentavos)}` : '',
    t.fixosCentavos ? `contas e despesas pagas ${reais(t.fixosCentavos)}` : '',
  ].filter(Boolean)
  const avisos: string[] = []
  const semCusto = d.avisos.find((a) => a.tipo === 'sem-custo')?.itens ?? []
  if (semCusto.length) {
    const nomes = semCusto.slice(0, 3).map((i) => nomeItem.get(i) ?? i)
    avisos.push(`Sem custo informado: ${esc(lista(semCusto.length > 3 ? [...nomes, `mais ${semCusto.length - 3}`] : nomes))}. O lucro aparece maior do que é. <a href="#gestao/custos/itens">Preencher</a>`)
  }
  const falta = d.avisos.find((a) => a.tipo === 'fixo-faltando')
  if (falta?.categorias?.length) {
    const mes = falta.mes ?? d.de.slice(0, 7)
    const nomes = falta.categorias.map((c) => (c.categoria === 'outros' && c.descricao ? c.descricao.toLowerCase() : c.categoria === 'mei' ? 'MEI' : nomeCategoria(c.categoria).toLowerCase()))
    avisos.push(`Falta lançar em ${nomeMesCurto(mes)}: ${esc(lista(nomes))}. <a href="#gestao/custos/${mes}">Lançar</a>`)
  }
  return `<dl class="g-tres">
    <div><dt>Entrou</dt><dd>${reais(t.faturamentoCentavos)}</dd></div>
    <div><dt>Custos</dt><dd>${reais(custos)}</dd></div>
    <div class="g-lucro${t.lucroLiquidoCentavos < 0 ? ' negativo' : ''}"><dt>Lucro</dt><dd>${reais(t.lucroLiquidoCentavos)}</dd></div>
  </dl>
  <p class="g-explica">${plural(t.atendimentos, 'atendimento', 'atendimentos')} ${noPeriodo(p)}${t.descontoCentavos ? `, ${reais(t.descontoCentavos)} de desconto` : ''}.${partes.length ? ` Custos: ${partes.join(', ')}.` : ''}</p>
  ${avisos.map((a) => `<p class="g-alerta">${a}</p>`).join('')}`
}


/** Atendimentos agrupados por dia, do mais recente; cada linha abre a edição. */
export function listaPorDia(ats: Atendimento[], hoje: string, limite: number) {
  const totalDia = new Map<string, { n: number; v: number }>()
  for (const a of ats) {
    const x = totalDia.get(a.dia) ?? { n: 0, v: 0 }
    totalDia.set(a.dia, { n: x.n + 1, v: x.v + a.totalCentavos })
  }
  const dias = new Map<string, Atendimento[]>()
  for (const a of ats.slice(0, limite)) dias.set(a.dia, [...(dias.get(a.dia) ?? []), a])
  return [...dias].map(([dia, xs]) => `<section class="g-dia">
    <h3 class="g-dia-cab"><span>${nomeDia(dia, hoje)}</span><small>${plural(totalDia.get(dia)!.n, 'atendimento', 'atendimentos')}, ${reais(totalDia.get(dia)!.v)}</small></h3>
    <ol class="g-linhas">${xs.map((a) => `<li><a href="#gestao/editar/${esc(a.id)}" class="g-linha">
      <span class="g-l-corpo"><b>${esc(a.cliente?.nome ?? 'Sem cadastro')}</b><small>${esc(itensTexto(a))}</small></span>
      <span class="g-l-valor">${reais(a.totalCentavos)}<small>${esc(pagamentosTexto(a.pagamentos))}</small></span>
    </a></li>`).join('')}</ol>
  </section>`).join('')
}

let limite = 60

async function telaInicio(tela: HTMLElement, token: string) {
  const p = lerPeriodo(token)
  E.periodo = p.token
  const [d, cat] = await Promise.all([pedir<Periodo>('GET', `/periodo?de=${p.de}&ate=${p.ate}`), catalogo()])
  const nomeItem = new Map(cat.map((i) => [i.id, i.nome]))
  const desenhar = () => {
    tela.innerHTML = `
    ${barraPeriodo(p)}
    ${numerosPeriodo(d, p, nomeItem)}
    <h2 class="g-titulo">Atendimentos</h2>
    ${d.atendimentos.length ? listaPorDia(d.atendimentos, d.hoje, limite) : `<p class="vazio">Nenhum atendimento ${noPeriodo(p)}.</p>`}
    ${d.atendimentos.length > limite ? `<p><button type="button" class="botao botao-linha mais" data-mais>Mostrar mais</button></p>` : d.atendimentosTotal > d.atendimentos.length ? `<p class="nota">Aparecem os ${d.atendimentos.length} mais recentes. Escolha um período menor para ver os outros.</p>` : ''}
    ${E.ctx.eu.papel === 'gestao' ? '<p class="g-site"><a href="#resumo">Visitas do site e sua conta</a></p>' : ''}
    ${botaoLancar({ dia: p.tipo === 'dia' ? p.de : undefined })}`
    ligarPeriodo(tela, p, (t) => { limite = 60; E.ctx.navegar(`inicio/${t}`) })
    tela.querySelector('[data-mais]')?.addEventListener('click', () => { limite += 100; desenhar() })
  }
  desenhar()
}
