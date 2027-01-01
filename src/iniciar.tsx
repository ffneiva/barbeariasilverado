import { StrictMode } from 'react'
import { Montado } from './components/Montado'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { routeFor } from './lib/rotas-app'
import { preCarregar } from './pages/carregar'

/**
 * Monta o React. Vem num arquivo à parte, carregado por main.tsx (ver lá).
 */

// O JSON-LD não é montado aqui: um plugin do Vite (ver vite.config.ts) o gera a
// partir de src/lib/seo.ts e o grava direto no index.html durante o build, para
// que o dado estruturado chegue no HTML mesmo a crawlers que não executam JS.

// Nas páginas internas, o arquivo da página (Conteudo, Loja, Privacy) chega
// ANTES da primeira montagem. Montando antes, o React pintava cabeçalho e
// rodapé sem a página: o rodapé ocupava a tela e saltava para baixo quando o
// texto chegava (CLS de ~1,0 nas 61 internas, rodada 8 de SEO, 01/01/2027).
// Até lá o HTML pré-renderizado segue como está. O build já pede o arquivo no
// <head> (modulepreload), então a espera é curta. Na home não há espera.
preCarregar(routeFor(window.location.pathname).path).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
        <Montado />
      </ErrorBoundary>
    </StrictMode>,
  )
})
