/** Tipos das contas puras da gestão (calculo.mjs), usadas pelo painel. */
export type Forma = 'pix' | 'dinheiro' | 'debito' | 'credito' | 'outro'
export type Categoria = 'aluguel' | 'agua' | 'energia' | 'internet' | 'mei' | 'outros'
export type Vigencia = { desde: string | null }
export type Custo = Vigencia & { custoCentavos: number }
export type Linha = { itemId: string; tipo?: string; nome?: string; quantidade: number; precoPadraoCentavos: number; precoCentavos: number; custoInformadoCentavos?: number }
export const FORMAS: Forma[]
export const NOMES_FORMAS: Record<Forma, string>
export const CATEGORIAS: Categoria[]
export const NOMES_CATEGORIAS: Record<Categoria, string>
export const VARIAVEIS: Categoria[]
export const ESCOPOS: Record<string, string>
export const ESCOPOS_PADRAO: string[]
export function brasilia(data?: Date): { dia: string; hora: string; mes: string }
export function mesDe(dia: string): string
export function somarDias(dia: string, n: number): string
export function diasEntre(a: string, b: string): number
export function somarMeses(mes: string, n: number): string
export function diasNoMes(mes: string): number
export function semanaDe(dia: string): number
export function normalizar(s: unknown): string
export function normalizarTelefone(v: unknown): string | null
export function slug(s: string): string
export function vigente<T extends Vigencia>(lista: T[] | undefined, dia: string): T | undefined
export function custoVigente(item: { custos?: Custo[] } | undefined, dia: string): number | null
export function taxa(valor: number, bps: number): number
export function ratear<T extends Linha>(linhas: T[], total: number): T[]
export function reais(c: number | null | undefined, opc?: { sinal?: boolean }): string
export function lerReais(texto: unknown): number | null
