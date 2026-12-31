/** Tipos da API do painel (index.mjs), para os testes em TypeScript. */
type Item = { nome: string; total: number }
type Totais = Record<string, number>
type Evento = Record<string, unknown>
export type Classificacao = { origem: string; canal: string; detalhe: string; teste: boolean }
export type Passo = { em: string; t: string; pagina: string; segundos?: number; rolagem?: number; ateClique?: number; contexto?: string; servico?: string; depois?: true }
export type IdaResumo = { inicio: string; origem: string; entrada: string; paginas: string[]; segundos: number; cliques: string[] }
export type Jornada = {
  id: string; visitante: string; em: string; tipos: string[]
  cliques: { em: string; tipo: string; pagina: string; contexto: string; servico?: string }[]
  origem: string; canal: string; detalhe: string; atribuicao: 'ida' | 'anterior'; origemIda?: string; origemPrimeira?: string
  campanha: string; fonte: string; meio: string; ref: string
  entrada: string; paginaClique: string; contextoClique: string; paginasAntes: number; segundosAntes: number
  ateContato: number; ateContatoTotal?: number; ateContatoTotalMinimo?: true; ida: number; idaMinima: boolean; novo: boolean; desde?: string; desdeMinimo?: boolean
  lugar: string; uf: string; pais: string; aparelho: string; sistema: string; navegador: string
  passos: Passo[]; passosTotal?: number; passosOmitidos?: number; anteriores: IdaResumo[]; anterioresTotal: number
}
export type JornadaCurta = Omit<Jornada, 'anteriores'> & { anterioresResumo?: { total: number; inicio: string; origem: string; paginas: number } }
export type GrupoContatos = { nome: string; canal?: string; contatos: number; pessoas: number; idas: number; taxa: number; ateContato: number; paginasAntes: number; contatosAnterior: number }
export type Agregados = {
  totais: Record<string, number>
  porOrigem: GrupoContatos[]; porCanal: GrupoContatos[]; porEntrada: GrupoContatos[]; porPaginaClique: GrupoContatos[]
  porBotao: { tipo: string; pagina: string; contexto: string; total: number }[]; porTipo: Item[]
  porRetorno: GrupoContatos[]; porAparelho: GrupoContatos[]; porCidade: GrupoContatos[]
  caminhos: { paginas: string[]; mais: boolean; tipo: string; total: number }[]
}
export type Ida = { visitante: string; sessao?: string; inicio: number; fim: number; dia: string; origem: string; canal: string; paginas: string[]; cliques: Evento[]; contatos: Evento[]; segundos: number; [k: string]: unknown }
export const CONTATOS: Set<string>
export const CLIQUES: string[]
export const CHAVES_JORNADA: Set<string>
export const CHAVES_PASSO: Set<string>
export const CHAVES_CLIQUE: Set<string>
export const CHAVES_ANTERIOR: Set<string>
export const CHAVES_ANTERIOR_RESUMO: Set<string>
export const CAMINHO: RegExp
export const HISTORICO_DIAS: number
export function diasLidos(dias: number, rota: 'resumo' | 'contatos'): number
export function idasDoPeriodo<T extends Ida>(idas: T[], de: string, ate: string): T[]
export function horaLocal(iso: string): { dia: string; hora: number; semana: number }
export function hostDe(referrer: string, hosts?: string[]): string
export function clidDe(utm?: Record<string, string>): '' | 'google' | 'microsoft' | 'meta'
export function classificar(x?: { ref?: string; fonte?: string; meio?: string; campanha?: string; clid?: string; navegador?: string; origem?: string }): Classificacao
export function origemDe(referrer: string, utm?: Record<string, string>, hosts?: string[], navegador?: string): string
export function canalDe(origem?: string): string
export function lugarDe(cab?: Record<string, string>, segredo?: string): { cidade?: string; uf?: string; regiao?: string; pais?: string }
export function lugarTexto(e?: Evento): string
export function aparelhoDe(ua?: string): string
export function validarEvento(corpo: unknown, ua: string | undefined, lugar?: Record<string, string>, agora?: string, hosts?: string[]): Evento | null
export function normalizar<T extends Evento>(e: T): T & { canal: string; detalhe: string; teste: boolean }
export function preparar(eventos: Evento[]): Evento[]
export function idas(eventos: Evento[]): Ida[]
export function analisar(eventos: Evento[]): { idas: (Ida & { n: number; nMin: boolean; credito: Ida })[]; porVisitante: Map<string, Ida[]>; doEvento: Map<Evento, Ida> }
export function jornadas(eventos: Evento[] | null, de?: string, ate?: string, analise?: ReturnType<typeof analisar>): Jornada[]
export function agregadosContatos(js: Jornada[], idas: Ida[], anteriores?: Jornada[], idasAnteriores?: Ida[]): Agregados
export function sessoes(eventos: Evento[]): { visitante: string; inicio: number; fim: number; paginas: string[]; contatos: number; segundos: number }[]
export function indicadores(
  eventos: Evento[],
  dias: number,
  hojeIso?: string,
  idasProntas?: Ida[],
): { totais: Totais; serie: unknown[]; origens: Item[]; origensContato: Item[]; [k: string]: unknown }
export function resumoCompleto(todos: Evento[], dias: number, hojeIso?: string): Record<string, unknown> & { contatosOrigem: Agregados; ultimosContatos: JornadaCurta[] }
export function contatosCompleto(todos: Evento[], dias: number, hojeIso?: string, limite?: number): { dias: number; tipos: string[]; contatos: Evento[]; jornadas: Jornada[]; jornadasTotal?: number; agregados: Agregados }
export function listaVisitantes(eventos: Evento[], limite?: number): Record<string, unknown>[]
export function assinar(dados: Record<string, unknown>, segredo?: string, horas?: number): string
export function verificar(token: string, segredo?: string): Record<string, unknown> | null
export function hashSenha(senha: string, sal?: string): { sal: string; hash: string }
export function confere(senha: string, sal: string, hash: string): boolean
export function handler(evento: unknown): Promise<{ statusCode: number; body?: string }>
export const PAPEIS: Set<string>
export function horasDoPapel(papel?: string): number
export function senhaAleatoria(n?: number): string
