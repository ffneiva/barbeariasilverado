import ROTAS from 'virtual:silverado-rotas'
import { buscarRota, rotaConhecida, type Route } from './rotas-base.ts'

/**
 * As rotas do lado do app (o que o React usa para título, descrição,
 * canônica, conversão do Ads e o arquivo de cada página).
 *
 * A lista vem pronta do build, pelo módulo virtual `virtual:silverado-rotas`
 * (plugin `silverado-rotas-do-app` em vite.config.ts): a mesma `ROUTES` de
 * routes.ts, só com os campos que o app lê. Antes o app importava routes.ts,
 * e com ele o texto inteiro dos guias e das páginas, que ia no iniciar.js de
 * toda visita, inclusive da home (rodada 15 de SEO, 01/01/2027). No
 * `npm run dev` o módulo virtual reexporta routes.ts, para a edição de um
 * guia aparecer sem reiniciar.
 */

export type { ArquivoDePagina, Route } from './rotas-base.ts'
export { arquivoDaRota, canonicalFor, NAO_ENCONTRADA } from './rotas-base.ts'

export const ROUTES: readonly Route[] = ROTAS

/** Devolve a rota correspondente, ou a de 404 se o endereço não existir. */
export function routeFor(pathname: string): Route {
  return buscarRota(ROUTES, pathname)
}

/** `true` quando o endereço corresponde a uma página real. */
export function isKnownRoute(pathname: string): boolean {
  return rotaConhecida(ROUTES, pathname)
}
