/**
 * Pré-renderização: grava o conteúdo de cada página dentro do HTML estático.
 *
 * O site é um app React: o HTML do `vite build` traz o <head> (título,
 * descrição, JSON-LD) e um <div id="root"> vazio. O Google executa JavaScript
 * com atraso; os robôs de IA (GPTBot, ClaudeBot, PerplexityBot) não executam:
 * para eles a barbearia não tinha nenhum texto.
 *
 * Cada rota é aberta num Chromium sem tela (o `vite preview`), rolada até o
 * fim para as seções sob demanda montarem, e o conteúdo do #root vai para o
 * HTML com `data-pre`. Para quem visita nada muda: o CSS esconde esse conteúdo
 * (`#root[data-pre]`) e o React, ao montar, põe o conteúdo vivo no lugar e
 * tira o atributo (ver main.tsx).
 *
 * Mesmo modelo da Abram Digital (abramdigital/scripts/prerender.mjs).
 * Sem navegador, avisa e segue; com PRERENDER_OBRIGATORIO=1 (no deploy), falha.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { preview } from 'vite'

const DIST = path.resolve(import.meta.dirname, '..', 'dist')
const obrigatorio = process.env.PRERENDER_OBRIGATORIO === '1'

function paginas(dir = DIST, saida = []) {
  for (const nome of readdirSync(dir)) {
    const c = path.join(dir, nome)
    // O painel é página interna (login): nada a gravar para robôs.
    if (statSync(c).isDirectory()) {
      if (nome !== 'painel') paginas(c, saida)
    }
    else if (nome === 'index.html') saida.push(c)
  }
  return saida
}

let browser
try {
  const { chromium } = await import('playwright')
  browser = await chromium.launch()
} catch (e) {
  const msg = `prerender: sem navegador (${e.message.split('\n')[0]}).`
  if (obrigatorio) throw new Error(msg)
  console.warn(`${msg} As páginas saem sem o conteúdo gravado.`)
  process.exit(0)
}

const servidor = await preview({ preview: { port: 4398, strictPort: false }, logLevel: 'warn' })
const base = servidor.resolvedUrls.local[0].replace(/\/$/, '')
// Movimento reduzido: sem abertura nem animações de entrada; o texto já nasce
// na posição final. ?sem=marca: o 3D não monta (o canvas sairia de qualquer jeito).
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' })
// O que depende da hora (selo "aberto agora", o "Hoje" da tabela de horário)
// sai na versão fixa, e não no estado da hora do build (ver src/lib/prerender.ts).
await ctx.addInitScript(() => {
  window.__PRERENDER__ = true
})

const alvos = [
  ...paginas().map((arquivo) => {
    const rel = path.relative(DIST, path.dirname(arquivo)).replaceAll('\\', '/')
    return { arquivo, rel, url: `${base}/${rel}${rel ? '/' : ''}?sem=marca` }
  }),
  // O preview (SPA) devolve o index.html para endereço inexistente; o app lê
  // /404 e mostra a página "não encontrada".
  { arquivo: path.join(DIST, '404.html'), rel: '404', url: `${base}/404?sem=marca` },
]

let total = 0
for (const { arquivo, rel, url } of alvos) {
  const p = await ctx.newPage()
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#root main h1, #root h1', { timeout: 20000 })
  await p.evaluate(async () => {
    for (let y = 0; y <= document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 50))
    }
    window.scrollTo(0, 0)
  })
  await p.waitForTimeout(500)
  // Páginas com o cabeçalho PageHero no começo do main: o topo aparece antes
  // do JavaScript, como na home (ver index.css e PageHero). 'pagina': trilha
  // + cabeçalho (serviços, cortes, guias, locais); 'pagina1': só o cabeçalho
  // (/agendar e /produtos, destino de anúncio).
  const topo = await p.evaluate(() => {
    if (document.querySelector('#root main > nav[aria-label="Você está em"]:first-child + header img[src*="leather"]')) return 'pagina'
    if (document.querySelector('#root main > header:first-child img[src*="leather"]')) return 'pagina1'
    return ''
  })
  const html = await p.evaluate(() => {
    const raiz = document.getElementById('root').cloneNode(true)
    // Camadas decorativas (3D, cursor, grão, abertura) e o que não é conteúdo.
    for (const el of raiz.querySelectorAll('canvas, script, iframe, div[aria-hidden].fixed')) el.remove()
    return raiz.innerHTML
  })
  await p.close()
  const original = readFileSync(arquivo, 'utf8')
  if (!original.includes('<div id="root"></div>')) throw new Error(`prerender: #root vazio não encontrado em ${arquivo}`)
  // "home": a primeira tela da home aparece antes do JavaScript (ver index.css).
  const pre = rel === '' ? 'home' : rel === '404' ? '' : topo
  // Função, não string: com string, o "$&" de "R$&nbsp;47" no HTML vira o padrão do replace.
  writeFileSync(arquivo, original.replace('<div id="root"></div>', () => `<div id="root" data-pre="${pre}">${html}</div>`))
  const palavras = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  console.log(`prerender: /${rel}${rel && rel !== '404' ? '/' : ''} (${palavras} palavras)`)
  // A tela de erro do ErrorBoundary tem ~40 palavras e um <h1>: passava pelo
  // validar-seo. Já aconteceu com o build rodado de `d:\` minúsculo no Windows
  // (o Vite carrega duas cópias do React). Página rala assim não é conteúdo.
  if (palavras < 100) throw new Error(`prerender: /${rel} saiu com ${palavras} palavras; o app quebrou ao renderizar?`)
  total++
}

await browser.close()
await new Promise((r) => servidor.httpServer.close(r))
console.log(`prerender: ${total} páginas gravadas.`)
