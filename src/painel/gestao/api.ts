// Cliente da API da gestão (/api/gestao, Lambda silverado-gestao) e o estado
// compartilhado entre as telas. Contrato em GESTAO.md, seção 5.
import type { ContextoAba } from '../config-tipo'
import type { Categoria, Custo, Forma } from '../../../api/gestao/calculo.mjs'

export type ItemCat = {
  id: string; tipo: 'servico' | 'produto'; nome: string; precoCentavos: number; aPartirDe: boolean; ativo: boolean; ordem: number
  custos: Custo[]; custoAtualCentavos: number | null; versao: number
}
export type Cliente = {
  id: string; nome: string; telefone: string; visitas: number; primeiraVisita: string | null; ultimaVisita: string | null
  totalCentavos: number; versao: number; sumido: boolean; prazoSumidoDias: number | null
}
export type Pagamento = { forma: Forma; valorCentavos: number }
export type LinhaAt = {
  itemId: string; tipo: string; nome: string; quantidade: number; precoPadraoCentavos: number; precoCentavos: number
  descontoCentavos: number; custoCentavos: number; lucroCentavos: number; semCusto: boolean; custoInformadoCentavos?: number
}
export type Aviso = { tipo: string; itens?: string[]; categorias?: { categoria: Categoria; descricao?: string; mesAnteriorCentavos: number | null }[] }
export type Atendimento = {
  id: string; dia: string; hora: string; versao: number; cliente: { id: string; nome: string; novo?: boolean } | null
  itens: LinhaAt[]; totalCentavos: number; descontoCentavos: number; custoCentavos: number; taxaCentavos: number; lucroBrutoCentavos: number
  pagamentos: Pagamento[]; observacao: string; origem: string; rascunhoId: string | null; avisos: Aviso[]
}
export type Inicio = {
  hoje: { dia: string; atendimentos: number; faturamentoCentavos: number; lucroBrutoCentavos: number; lista: Atendimento[] }
  mes: {
    mes: string; ateDia: number; atendimentos: number; faturamentoCentavos: number; lucroBrutoCentavos: number; fixosLancadosCentavos: number; lucroLiquidoAteAgoraCentavos: number
    anteriorMesmoPeriodo: { atendimentos: number; faturamentoCentavos: number; lucroBrutoCentavos: number }
  }
  rascunhosPendentes: number; avisos: Aviso[]; maisUsados: string[]
}
export type Totais = {
  tabelaCentavos: number; descontoCentavos: number; faturamentoCentavos: number; custoItensCentavos: number; taxasCentavos: number; lucroBrutoCentavos: number
  fixosCentavos: number; lucroLiquidoCentavos: number; atendimentos: number; ticketMedioCentavos: number; clientesAtendidos: number; semCadastro: number
  novos: number; voltaram: number; recorrencia: number; custoFixoPorAtendimentoCentavos: number; pontoEquilibrioAtendimentos: number | null
  intervaloMedioDias?: number | null; retornoNovosMesAnterior?: { novos: number; voltaram: number } | null
}
export type PorItem = { itemId: string; tipo: string; nome: string; quantidade: number; faturamentoCentavos: number; descontoCentavos: number; custoCentavos: number; lucroCentavos: number; semCusto: boolean }
export type Relatorio = {
  mes: string; fechado: boolean; corrente: boolean; ateDia: number; totais: Totais; porItem: PorItem[]
  porPagamento: { forma: Forma; nome: string; pagamentos: number; valorCentavos: number; taxasCentavos: number }[]
  porDia: { dia: string; atendimentos: number; faturamentoCentavos: number; lucroBrutoCentavos: number }[]
  porSemana: { semana: number; atendimentos: number; faturamentoCentavos: number }[]
  fixos: { id: string; categoria: Categoria; descricao: string; valorCentavos: number }[]
  anterior: Totais; anteriorMesmoPeriodo: Totais | null; ano: { ano: string; faturamentoCentavos: number; limiteMeiCentavos: number }; avisos: Aviso[]
}
export type Fixo = { id: string; mes: string; categoria: Categoria; descricao: string; valorCentavos: number; versao: number }
export type Sugestao = { categoria: Categoria; descricao: string; mesAnteriorCentavos: number | null }
export type Rascunho = { id: string; status: string; texto: string; origem: string; recebidoEm: string; antigo: boolean; versao: number; proposta: unknown }
export type Chave = { id: string; nome: string; escopos: string[]; final: string; criadaPor: string; criadaEm: string; ultimoUso: string | null; revogadaEm: string | null }
export type Ajustes = {
  taxas: Record<Forma, { desde: string | null; bps: number }[]>; limiteMeiCentavos: number
  sumido: { fator: number; minimoDias: number; umaVisitaDias: number }; versao: number
}

/** Estado da sessão da gestão: caches que valem enquanto a aba está aberta. */
export const E = {
  ctx: null as unknown as ContextoAba,
  catalogo: null as ItemCat[] | null,
  clientes: null as Cliente[] | null,
  inicio: null as Inicio | null,
}
export const ehAdmin = () => E.ctx.eu.papel === 'admin'

export class ErroGestao extends Error {
  status: number
  dados: Record<string, unknown> & { campos?: Record<string, string>; mensagem?: string }
  constructor(erro: string, status: number, dados: ErroGestao['dados']) {
    super(erro)
    this.status = status
    this.dados = dados
  }
}

export async function pedir<T>(metodo: 'GET' | 'POST' | 'PUT' | 'DELETE', rota: string, corpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(`${E.ctx.api}/gestao${rota}`, {
      method: metodo,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${E.ctx.token()}` },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      cache: 'no-store',
    })
  } catch {
    throw new ErroGestao('rede', 0, { mensagem: 'Sem internet. Confira a conexão e tente de novo.' })
  }
  const dados = await r.json().catch(() => ({}))
  if (r.status === 401 && dados.erro === 'sessao') {
    E.ctx.sair('Sua sessão terminou. Entre de novo.')
    throw new ErroGestao('sessao', 401, dados)
  }
  if (!r.ok) throw new ErroGestao(dados.erro ?? 'erro', r.status, dados)
  return dados as T
}

export async function catalogo(forcar = false) {
  if (!E.catalogo || forcar) E.catalogo = (await pedir<{ itens: ItemCat[] }>('GET', '/catalogo')).itens
  return E.catalogo
}
export async function clientes(forcar = false) {
  if (!E.clientes || forcar) E.clientes = (await pedir<{ clientes: Cliente[] }>('GET', '/clientes')).clientes
  return E.clientes
}
/** Depois de gravar algo que mexe em clientes ou nos números. */
export function invalidar() {
  E.clientes = null
  E.inicio = null
  E.catalogo = null
}
