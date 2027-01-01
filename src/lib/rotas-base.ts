import { BUSINESS } from './business.ts'

/**
 * O que as rotas têm em comum entre o build e o app: os tipos, a rota de 404,
 * a canônica, a busca por endereço e o arquivo de página de cada rota.
 *
 * Não importa guias.ts nem paginas.ts, de propósito (rodada 15 de SEO,
 * 01/01/2027). A lista completa das rotas, com título e descrição tirados do
 * texto dos guias e das páginas, fica em routes.ts, que só o build lê. O app
 * recebe a lista pronta, sem o texto (ver rotas-app.ts e o plugin
 * `silverado-rotas-do-app` em vite.config.ts).
 */

export type Route = {
  path: string
  /** `<title>` da página. */
  title: string
  description: string
  /**
   * Rótulo da conversão do Google Ads disparada ao abrir esta rota.
   *
   * O ID da conta é global (ver lib/analytics); aqui fica só a parte final do
   * `send_to`. Cada rota dispara UMA conversão — disparar as três em toda
   * página contaria três conversões por visita e inutilizaria a otimização da
   * campanha.
   */
  adsConversion?: string
  /** Mantém a página fora do índice do Google (404 e painel). */
  noindex?: boolean
  /**
   * Imagem de prévia própria (WhatsApp, Instagram, Google Imagens), com o
   * caminho relativo ao site, o texto alternativo e as medidas do arquivo.
   * Sem ela, a página usa /og.jpg (1200x630). Só o build usa: o app não
   * recebe este campo.
   */
  og?: Og
  /**
   * Endereço antigo que mostra a mesma página de outra rota: a canônica aponta
   * para ela e o endereço fica fora do sitemap. /loja continua abrindo (links
   * e anúncios antigos), mas o endereço oficial é /produtos.
   */
  canonical?: string
}

export type Og = { src: string; alt: string; largura: number; altura: number }

/**
 * Rota usada quando o endereço não existe.
 *
 * `noindex` é o ponto: sem ele, uma URL errada devolveria a home com status
 * 200 — o *soft 404* que o Google trata como sinal de site mal cuidado.
 */
export const NAO_ENCONTRADA: Route = {
  path: '/404',
  title: 'Página não encontrada · Barbearia Silverado',
  description: 'Este endereço não existe no site da Barbearia Silverado.',
  noindex: true,
}

/** Normaliza o pathname (ignora barra final e diferenças de caixa). */
function limpar(pathname: string): string {
  return pathname.replace(/\/+$/, '').toLowerCase() || '/'
}

/** A rota correspondente na lista, ou a de 404 se o endereço não existir. */
export function buscarRota(rotas: readonly Route[], pathname: string): Route {
  const alvo = limpar(pathname)
  return rotas.find((r) => r.path === alvo) ?? NAO_ENCONTRADA
}

/** `true` quando o endereço corresponde a uma rota da lista. */
export function rotaConhecida(rotas: readonly Route[], pathname: string): boolean {
  const alvo = limpar(pathname)
  return rotas.some((r) => r.path === alvo)
}

export function canonicalFor(route: Route): string {
  const path = route.canonical ?? route.path
  return path === '/' ? `${BUSINESS.url}/` : `${BUSINESS.url}${path}`
}

/**
 * Arquivo de página (chunk) que cada rota precisa, além do app.
 *
 * O App monta estas páginas com `lazy`; o iniciar.tsx espera o arquivo chegar
 * ANTES da primeira montagem, e o build põe <link rel="modulepreload"> dele no
 * HTML da rota (vite.config.ts). Sem isso o React pintava cabeçalho e rodapé
 * antes da página, o rodapé ocupava a tela e depois saltava para baixo: CLS de
 * ~1,0 em todas as internas (medido na rodada 8 de SEO, 01/01/2027).
 */
export type ArquivoDePagina = 'conteudo' | 'loja' | 'privacidade'

export function arquivoDaRota(path: string): ArquivoDePagina | null {
  if (path === '/produtos' || path === '/loja') return 'loja'
  if (path === '/politica-de-privacidade') return 'privacidade'
  if (/^\/(servicos|cortes|guias)(\/|$)/.test(path)) return 'conteudo'
  if (['/perguntas-frequentes', '/como-chegar', '/barbearia-em-goiania', '/sobre-a-barbearia'].includes(path)) {
    return 'conteudo'
  }
  return null
}
