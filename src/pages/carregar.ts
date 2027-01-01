import { lazy, type ComponentType } from 'react'
import { arquivoDaRota, type ArquivoDePagina } from '@/lib/rotas-base'

/**
 * Páginas internas em arquivo próprio, carregadas sob demanda.
 *
 * Um import por arquivo, num lugar só, para o Vite gerar um chunk por arquivo
 * (Conteudo, Loja, Privacy) e não duplicar.
 *
 * `preCarregar` (chamado pelo iniciar.tsx antes do createRoot) busca o arquivo
 * da rota de entrada; com ele pronto, o `lazy` de `pagina()` resolve na hora,
 * sem suspender, e a primeira montagem do React já vem com a página inteira.
 * Numa navegação interna para uma página ainda não baixada, o `lazy` suspende
 * como antes (o App segura a altura da tela no fallback).
 */
const CARREGAR: Record<ArquivoDePagina, () => Promise<Record<string, unknown>>> = {
  conteudo: () => import('./Conteudo'),
  loja: () => import('./Loja'),
  privacidade: () => import('./Privacy'),
}

const prontos = new Map<ArquivoDePagina, Record<string, unknown>>()

export async function preCarregar(path: string): Promise<void> {
  const arquivo = arquivoDaRota(path)
  if (!arquivo) return
  try {
    prontos.set(arquivo, await CARREGAR[arquivo]())
  } catch {
    // Falhou a rede: segue sem. O lazy tenta de novo e o ErrorBoundary cuida.
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pagina<P extends Record<string, any>>(arquivo: ArquivoDePagina, nome: string) {
  return lazy<ComponentType<P>>(() => {
    const m = prontos.get(arquivo)
    // Thenable síncrono: o lazy do React lê o módulo no mesmo render, sem
    // suspender (com uma Promise o `then` só roda depois, e ele suspenderia).
    if (m) {
      return { then: (ok: (v: { default: ComponentType<P> }) => void) => ok({ default: m[nome] as ComponentType<P> }) } as unknown as Promise<{
        default: ComponentType<P>
      }>
    }
    return CARREGAR[arquivo]().then((mod) => ({ default: mod[nome] as ComponentType<P> }))
  })
}
