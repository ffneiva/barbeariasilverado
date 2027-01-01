/**
 * Mede quanto o cabeçalho das páginas muda de altura quando as fontes chegam.
 *
 * Uso:
 *   node scripts/medir-fonte.mjs                       (no ar)
 *   node scripts/medir-fonte.mjs http://localhost:4173  (local: npm run build e npx vite preview)
 *   node scripts/medir-fonte.mjs <base> /servicos/botox /cortes/mullet   (só essas páginas)
 *   No Git Bash, com caminhos: MSYS_NO_PATHCONV=1 node scripts/medir-fonte.mjs ...
 *
 * Cada página abre em 390x844 com o JavaScript de /assets bloqueado (só o HTML
 * pré-renderizado e o CSS), duas vezes: uma com os .woff2 bloqueados (o quadro
 * com a fonte reserva) e outra com eles liberados. Compara a altura do
 * cabeçalho (o <header> da textura leather) e do h1. Meta: até 4 px de
 * diferença no cabeçalho. Usa o Edge instalado (channel msedge).
 *
 * Criado na rodada 29 de SEO (01/01/2027): na primeira pintura o h1 saía na
 * reserva ('Arial Narrow', system-ui, sem size-adjust) e quebrava em mais
 * linhas; quando a Bebas Neue chegava, o cabeçalho mudava de altura, a textura
 * da remontagem do React saía maior e o Chrome registrava um segundo LCP
 * (botox 2,4 s para 2,95 s). As reservas com métricas estão em src/index.css.
 */
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const base = (args[0] && args[0].startsWith('http') ? args.shift() : 'https://barbeariasilverado.com.br').replace(/\/$/, '')
const caminhos = args.length
  ? args
  : [
      '/',
      '/servicos/botox',
      '/servicos/selagem',
      '/guias/mod-cut',
      '/guias/tendencias-cortes-masculinos-2027',
      '/guias/cabelo-flow-masculino',
      '/perguntas-frequentes',
      '/cortes/mullet',
    ]
const META = 4

const browser = await chromium.launch({ channel: 'msedge' })
const local = !base.includes('barbeariasilverado.com.br')

async function medir(caminho, comFonte) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
  await ctx.route(/\/assets\/.*\.js(\?|$)/, (r) => r.abort())
  if (!comFonte) await ctx.route(/\.woff2(\?|$)/, (r) => r.abort())
  const page = await ctx.newPage()
  await page.goto(base + caminho + (local && caminho !== '/' ? '/' : ''), { waitUntil: 'load', timeout: 60000 })
  if (comFonte) await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const m = await page.evaluate(() => {
    const textura = document.querySelector('img[src*="leather"], source[srcset*="leather"]')
    const cab = textura?.closest('header, section')
    const h1 = document.querySelector('h1')
    const fontes = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''))
    return {
      cab: cab ? Math.round(cab.getBoundingClientRect().height) : null,
      h1: h1 ? Math.round(h1.getBoundingClientRect().height) : null,
      fontes: [...new Set(fontes)].join(', '),
    }
  })
  await ctx.close()
  return m
}

let ruim = 0
for (const c of caminhos) {
  const reserva = await medir(c, false)
  const fonte = await medir(c, true)
  const dif = reserva.cab != null && fonte.cab != null ? Math.abs(reserva.cab - fonte.cab) : null
  const falha = dif == null || dif > META
  if (falha) ruim++
  console.log(
    `${c.padEnd(44)} cabeçalho ${reserva.cab} x ${fonte.cab} px (dif ${dif})  h1 ${reserva.h1} x ${fonte.h1} px${falha ? '  <-- acima da meta' : ''}`,
  )
  console.log(`${' '.repeat(44)} reserva usada: ${reserva.fontes || 'nenhuma carregada'}`)
}
await browser.close()
console.log(ruim ? `\n${ruim} página(s) acima de ${META} px.` : `\nTodas até ${META} px.`)
