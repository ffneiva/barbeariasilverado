import { createContext } from 'react'

/**
 * `true`: Reveal e SplitHeading já nascem na posição final, sem entrada.
 * Usado pelo PageHero quando o cabeçalho da página já apareceu pelo HTML
 * pré-renderizado (`data-pre='pagina'`, ver index.css): animar a entrada por
 * cima faria o título sumir e voltar. Mesmo motivo do JA_PINTADO do Hero da
 * home (rodada 8 de SEO, 01/01/2027).
 */
export const SemEntrada = createContext(false)
