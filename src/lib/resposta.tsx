import type { ReactNode } from 'react'
import { precoSemQuebra } from './utils'

/**
 * Resposta de pergunta desenhada na página com o endereço por extenso
 * clicável (rodada 28 de SEO, 01/01/2027).
 *
 * Desde a rodada 15 as respostas escrevem o caminho por extenso
 * ("barbeariasilverado.com.br/guias/low-taper"), para a IA que recorta a
 * resposta levar o endereço junto. Na página, porém, era texto morto: 39
 * endereços em 21 páginas, 5 deles na home, sem link para quem lê nem para o
 * robô seguir. Aqui só o desenho muda: o texto visível continua o mesmo, e o
 * FAQPage, o llms.txt e o llms-full.txt seguem com o texto puro.
 *
 * O ponto final colado no endereço fica fora do link (o caminho só aceita
 * letra minúscula, número, hífen e barra entre partes). scripts/validar-seo.mjs
 * falha se sobrar endereço por extenso fora de um <a>.
 */
const ENDERECO_POR_EXTENSO = /barbeariasilverado\.com\.br((?:\/[a-z0-9-]+)*)/g

/** O sublinhado das outras frases com link nas páginas de conteúdo. */
export const CLASSE_LINK =
  'text-steel-200 underline decoration-steel-700 underline-offset-4 transition-colors hover:text-steel-50 hover:decoration-steel-300'

/**
 * `focavel: false` na sanfona fechada da home: o texto fica no HTML para a
 * busca, mas o Tab não para num link escondido.
 */
export function respostaComLinks(texto: string, { classe = CLASSE_LINK, focavel = true } = {}): ReactNode {
  const t = precoSemQuebra(texto)
  const partes: ReactNode[] = []
  let depois = 0
  for (const m of t.matchAll(ENDERECO_POR_EXTENSO)) {
    const inicio = m.index ?? 0
    if (inicio > depois) partes.push(t.slice(depois, inicio))
    partes.push(
      <a key={inicio} href={m[1] || '/'} className={classe} tabIndex={focavel ? undefined : -1}>
        {m[0]}
      </a>,
    )
    depois = inicio + m[0].length
  }
  if (!partes.length) return t
  if (depois < t.length) partes.push(t.slice(depois))
  return partes
}
