// Peças comuns das telas da gestão: formatação, mensagens de erro e avisos.
import { brasilia, diasEntre, reais, NOMES_CATEGORIAS, NOMES_FORMAS } from '../../../api/gestao/calculo.mjs'
import type { Categoria, Forma } from '../../../api/gestao/calculo.mjs'
import { E, ErroGestao } from './api'
import type { Atendimento, Pagamento } from './api'

export const esc = (v: unknown) => E.ctx.util.esc(v)
export { reais }
export const hoje = () => brasilia().dia
export const nomeForma = (f: string) => NOMES_FORMAS[f as Forma] ?? f
export const nomeCategoria = (c: string) => NOMES_CATEGORIAS[c as Categoria] ?? c
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`
export const nomeMesCurto = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const diaCurto = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
export const diaSemana = (d: string) => `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${diaCurto(d)}`
/** "hoje", "ontem", "há 12 dias". */
export function haQuanto(d: string | null) {
  if (!d) return 'nunca veio'
  const n = diasEntre(d, hoje())
  return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`
}
/** 4700 → "47,00" para um campo de valor. */
export const valorCampo = (c: number | null | undefined) => (c == null ? '' : `${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')}`)
/** Nas listas cabe só o nome das formas; com valores, para a ficha e os avisos. */
export const pagamentosTexto = (ps: Pagamento[], comValores = false) => ps.map((p) => (comValores && ps.length > 1 ? `${nomeForma(p.forma)} ${reais(p.valorCentavos)}` : nomeForma(p.forma))).join(' + ')
export const itensTexto = (a: Atendimento) => a.itens.map((l) => `${l.quantidade > 1 ? `${l.quantidade}× ` : ''}${l.nome}`).join(', ')

/** "1 visita", "3 visitas", "1 item", "2 itens". */
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** O que está errado, por código da API (GESTAO.md, 5.2). */
const CAMPOS: Record<string, string> = {
  obrigatorio: 'falta preencher', centavos: 'valor inválido', quantidade: 'quantidade de 1 a 20', 'item-desconhecido': 'item que não existe',
  'item-inativo': 'item desligado no catálogo', itens: 'escolha de 1 a 20 itens', dia: 'data inválida', 'dia-futuro': 'data no futuro',
  'dia-antigo': 'data de mais de 400 dias atrás', hora: 'hora inválida', pagamento: 'forma de pagamento inválida',
  'pagamentos-soma': 'as partes não somam o total', telefone: 'DDD e 9 dígitos', nome: 'de 2 a 60 letras',
  'texto-longo': 'texto longo demais', categoria: 'categoria inválida', mes: 'mês inválido', numero: 'número fora do intervalo', 'nao-encontrado': 'não encontrado',
  cliente: 'cliente inválido', escopos: 'permissão desconhecida',
}
/** Nome do campo na frase "Confira o celular: DDD e 9 dígitos." */
const NOMES_CAMPOS: Record<string, string> = {
  telefone: 'o celular', 'cliente telefone': 'o celular', nome: 'o nome', 'cliente nome': 'o nome do cliente', cliente: 'o cliente', 'cliente id': 'o cliente',
  itens: 'os itens', 'itens precoCentavos': 'o preço', 'itens quantidade': 'a quantidade', 'itens itemId': 'o item', 'itens custoCentavos': 'o custo',
  totalCentavos: 'o total', pagamento: 'a forma de pagamento', pagamentos: 'o pagamento', 'pagamentos valorCentavos': 'o valor do pagamento', 'pagamentos forma': 'a forma de pagamento',
  dia: 'o dia', hora: 'a hora', observacao: 'a observação', valorCentavos: 'o valor', descricao: 'a descrição', categoria: 'a categoria', mes: 'o mês',
  custoCentavos: 'o custo', precoCentavos: 'o preço', desde: 'a data', texto: 'o texto', escopos: 'as permissões',
}
/** Texto para o usuário a partir de um erro da API. */
export function mensagemErro(e: unknown) {
  if (!(e instanceof ErroGestao)) return 'Algo deu errado. Tente de novo.'
  const d = e.dados
  if (e.message === 'validacao' && d.campos) {
    const partes = [...new Set(Object.entries(d.campos).map(([k, v]) => {
      const campo = k.replace(/\[\d+\]/g, '').replace(/\./g, ' ')
      return `${NOMES_CAMPOS[campo] ?? campo}: ${CAMPOS[v] ?? v}`
    }))]
    return `Confira ${partes.join('; ')}.`
  }
  if (e.message === 'rede') return String(d.mensagem)
  return String(d.mensagem ?? 'Não foi possível salvar.')
}

/** Mensagem no rodapé por alguns segundos, com ação opcional (Desfazer). */
let toastTimer = 0
export function aviso(texto: string, acao?: { rotulo: string; fazer: () => void }, segundos = 10) {
  // Sem ação (Desfazer), a mensagem não precisa ficar mais que 5 s por cima da tela.
  if (!acao) segundos = Math.min(segundos, 5)
  document.querySelector('.g-toast')?.remove()
  clearTimeout(toastTimer)
  const t = document.createElement('div')
  t.className = 'g-toast'
  t.setAttribute('role', 'status')
  const s = document.createElement('span')
  s.textContent = texto
  t.append(s)
  if (acao) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = acao.rotulo
    b.addEventListener('click', () => { t.remove(); acao.fazer() })
    t.append(b)
  }
  document.body.append(t)
  toastTimer = window.setTimeout(() => t.remove(), segundos * 1000)
}

/** Seletor de mês (← dezembro de 2026 →). */
export function seletorMes(mes: string, base: string, max?: string) {
  const [a, m] = mes.split('-').map(Number)
  const ant = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
  const prox = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
  return `<div class="g-mes"><a class="botao-icone" href="#gestao/${base}/${ant}" aria-label="Mês anterior">‹</a><strong>${nomeMes(mes)}</strong>${!max || prox <= max ? `<a class="botao-icone" href="#gestao/${base}/${prox}" aria-label="Próximo mês">›</a>` : '<span class="botao-icone vazio" aria-hidden="true"></span>'}</div>`
}

/** Variação contra um valor anterior, no estilo do painel. */
export const variacao = (atual: number, anterior: number, bomSobe = true) => E.ctx.util.delta(atual, anterior, bomSobe, (n) => reais(n))

/**
 * Variação de um valor que pode ser negativo (lucro): (atual − anterior) ÷
 * |anterior|. De +R$ 1.000 para −R$ 3.000 é queda de 400%; de −R$ 1.000 para
 * −R$ 200 é melhora de 80%. Mesmas classes e dica do delta do painel.
 */
export function variacaoComSinal(atual: number, anterior: number) {
  const dica = `No período anterior: ${reais(anterior)}&#10;Agora: ${reais(atual)}`
  if (!anterior && !atual) return '<span class="delta neutro">sem mudança</span>'
  if (!anterior) return '<span class="delta neutro" tabindex="0" data-tip-l="No período anterior: R$ 0,00">antes: 0</span>'
  const d = (atual - anterior) / Math.abs(anterior)
  if (Math.abs(d) < 0.005) return `<span class="delta neutro" tabindex="0" data-tip-l="${dica}">igual</span>`
  const pct = Math.round(Math.abs(d) * 100).toLocaleString('pt-BR')
  return `<span class="delta ${d > 0 ? 'bom' : 'ruim'}" tabindex="0" data-tip-l="${dica}"><span aria-hidden="true">${d > 0 ? '▲' : '▼'}</span> ${pct}%</span>`
}

/** Botão de lançar, fixo no rodapé (ao alcance do polegar). */
export const botaoLancar = (alvoCliente?: string) => `<div class="g-rodape-fixo"><a class="botao" href="#gestao/lancar${alvoCliente ? `/${alvoCliente}` : ''}" data-lancar>Lançar atendimento</a></div>`
