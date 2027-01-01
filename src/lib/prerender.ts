/**
 * `true` só quando a página está sendo gravada pelo scripts/prerender.mjs.
 *
 * O HTML pré-renderizado é o que os robôs de IA (ChatGPT, Perplexity) e quem
 * abre a home antes do JavaScript leem. Tudo que depende da hora ("Aberto
 * agora", "Abre amanhã às 9h", o "Hoje" da tabela de horário) ficaria
 * congelado na hora do build e viraria informação errada. Nessas partes, o
 * pré-render grava a versão fixa (o horário da casa); o visitante, com o
 * React montado, vê o estado vivo desde o primeiro quadro.
 */
export function emPreRender(): boolean {
  return typeof window !== 'undefined' && (window as { __PRERENDER__?: boolean }).__PRERENDER__ === true
}
