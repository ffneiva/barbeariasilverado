/** Junta classes ignorando falsy — versão mínima do clsx, sem dependência. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Desliga um efeito pela URL, para medir o custo de cada um isolado:
 * `?sem=marca,lenis,portal`. Ferramenta de diagnóstico; não muda nada para
 * quem não usa o parâmetro.
 */
export function sem(efeito: string): boolean {
  if (typeof window === 'undefined') return false
  return (new URLSearchParams(window.location.search).get('sem') ?? '').split(',').includes(efeito)
}

/**
 * "R$ 47" sem quebra de linha entre o "R$" e o número, só no desenho da
 * página: FAQPage, llms e JSON-LD continuam com espaço comum. Replace por
 * função, nunca por string com "$" (rodada 5: o "$&" colava o #root no HTML).
 * Rodada 18: também nas respostas do FAQ da home e das listas de perguntas
 * ("R$ 45" quebrava no celular na resposta dos produtos).
 * Rodada 31: também entre o número e "mm"/"cm" ("25 mm" quebrava no lead do
 * guia do pente no celular, e o lead do buzz cut passou a ter "3 mm a 13 mm").
 */
export const precoSemQuebra = (texto: string) =>
  texto.replace(/R\$ (?=\d)/g, () => 'R$\u00a0').replace(/(\d) (?=(?:mm|cm)\b)/g, (_, d: string) => `${d}\u00a0`)
