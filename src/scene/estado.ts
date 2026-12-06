/**
 * Onde a navalha 3D está na tela agora. A cena da marca (scene/marca.ts)
 * escreve a cada quadro; o fogo (components/FogoFixo) lê para saber de onde a
 * chama sai. Um objeto solto, sem estado do React: muda sessenta vezes por
 * segundo e ninguém precisa renderizar por causa disso.
 */
export const marcaNaTela = {
  /** Centro, de -1 (esquerda/baixo) a 1 (direita/cima). */
  x: 0,
  y: 0,
  /** Altura da peça como fração da altura da tela. */
  s: 0,
  /** Opacidade (0 = a peça não está na tela). */
  op: 0,
}
