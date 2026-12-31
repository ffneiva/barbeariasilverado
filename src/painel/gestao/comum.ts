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

const CAMPOS: Record<string, string> = {
  obrigatorio: 'obrigatório', centavos: 'valor inválido', quantidade: 'quantidade de 1 a 20', 'item-desconhecido': 'item que não existe',
  'item-inativo': 'item desligado no catálogo', itens: 'escolha de 1 a 20 itens', dia: 'data inválida', 'dia-futuro': 'data no futuro',
  'dia-antigo': 'data de mais de 400 dias atrás', hora: 'hora inválida', pagamento: 'forma de pagamento inválida',
  'pagamentos-soma': 'as partes do pagamento não somam o total', telefone: 'celular com DDD (11 dígitos)', nome: 'nome de 2 a 60 letras',
  'texto-longo': 'texto longo demais', categoria: 'categoria inválida', mes: 'mês inválido', numero: 'número fora do intervalo', 'nao-encontrado': 'não encontrado',
}
/** Texto para o usuário a partir de um erro da API. */
export function mensagemErro(e: unknown) {
  if (!(e instanceof ErroGestao)) return 'Algo deu errado. Tente de novo.'
  const d = e.dados
  if (e.message === 'validacao' && d.campos) return `Confira: ${Object.entries(d.campos).map(([k, v]) => `${k.replace(/\[\d+\]/g, '').replace(/\./g, ' ')} (${CAMPOS[v] ?? v})`).join('; ')}.`
  if (e.message === 'rede') return String(d.mensagem)
  return String(d.mensagem ?? 'Não foi possível salvar.')
}

/** Mensagem no rodapé por alguns segundos, com ação opcional (Desfazer). */
let toastTimer = 0
export function aviso(texto: string, acao?: { rotulo: string; fazer: () => void }, segundos = 10) {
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

/** Botão de lançar, fixo no rodapé (ao alcance do polegar). */
export const botaoLancar = (alvoCliente?: string) => `<div class="g-rodape-fixo"><a class="botao" href="#gestao/lancar${alvoCliente ? `/${alvoCliente}` : ''}" data-lancar>Lançar atendimento</a></div>`
