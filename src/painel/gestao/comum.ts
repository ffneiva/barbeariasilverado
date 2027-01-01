// Peças comuns das telas da gestão: formatação, mensagens de erro e avisos.
import { brasilia, diasEntre, reais, somarDias, NOMES_CATEGORIAS, NOMES_FORMAS } from '../../../api/gestao/calculo.mjs'
import type { Categoria, Forma } from '../../../api/gestao/calculo.mjs'
import { E, ErroGestao } from './api'
import type { Pagamento } from './api'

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
const SEMANA_M = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
/** "Hoje", "Ontem", "Quinta, 14/01" (com o ano se for outro). */
export function nomeDia(d: string, h = hoje()) {
  if (d === h) return 'Hoje'
  if (d === somarDias(h, -1)) return 'Ontem'
  return `${SEMANA_M[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${diaCurto(d)}${d.slice(0, 4) !== h.slice(0, 4) ? `/${d.slice(2, 4)}` : ''}`
}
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
/** "Corte + Barba, 2× Pomada Vision": linhas do mesmo item (o desconto pode dividir uma) aparecem juntas. */
export function itensTexto(a: { itens: { itemId: string; nome: string; quantidade: number }[] }, sep = ', ') {
  const q = new Map<string, { nome: string; n: number }>()
  for (const l of a.itens) q.set(l.itemId, { nome: l.nome, n: (q.get(l.itemId)?.n ?? 0) + l.quantidade })
  return [...q.values()].map((x) => `${x.n > 1 ? `${x.n}× ` : ''}${x.nome}`).join(sep)
}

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

/** Barra ‹ Janeiro de 2027 › de uma tela que é sempre por mês (Custos). Sem avançar depois de max. */
export function seletorMes(mes: string, base: string, max?: string) {
  const [a, m] = mes.split('-').map(Number)
  const ant = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
  const prox = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
  const nome = nomeMes(mes)
  return `<div class="g-mes"><a class="botao-icone" href="#gestao/${base}/${ant}" aria-label="Mês anterior">‹</a><strong>${nome.charAt(0).toUpperCase()}${nome.slice(1)}</strong>${!max || prox <= max ? `<a class="botao-icone" href="#gestao/${base}/${prox}" aria-label="Próximo mês">›</a>` : '<span class="botao-icone vazio" aria-hidden="true"></span>'}</div>`
}

/** Botão de lançar, fixo no rodapé (ao alcance do polegar). dia: lançar já nesse dia. */
export function botaoLancar(opc: { cliente?: string; dia?: string } = {}) {
  const partes = [opc.dia && opc.dia !== hoje() ? `dia/${opc.dia}` : '', opc.cliente ? `cliente/${opc.cliente}` : ''].filter(Boolean).join('/')
  const texto = opc.dia && opc.dia !== hoje() ? `Lançar atendimento em ${diaCurto(opc.dia)}` : 'Lançar atendimento'
  return `<div class="g-rodape-fixo"><a class="botao" href="#gestao/lancar${partes ? `/${partes}` : ''}" data-lancar>${texto}</a></div>`
}
