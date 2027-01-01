/**
 * Mede CLS, LCP e FCP de algumas páginas, no celular lento e no computador.
 *
 * Uso:
 *   node scripts/medir-cls.mjs                      (no ar)
 *   node scripts/medir-cls.mjs http://localhost:4173 (local: npm run build e npx vite preview)
 *   node scripts/medir-cls.mjs <base> /guias/mod-cut /cortes   (só essas páginas)
 *   No Git Bash, com caminhos: MSYS_NO_PATHCONV=1 node scripts/medir-cls.mjs ...
 *
 * Celular: 390x844, CPU 4x mais lenta e rede 4G lenta (150 ms, 1,6 Mbps).
 * Computador: 1366x900, sem limite. Cada página abre num contexto novo (sem
 * cache). Usa o Edge instalado (channel msedge). Meta: CLS abaixo de 0,05 em
 * todas e LCP abaixo de 2,5 s nas internas no celular.
 *
 * Criado na rodada 8 de SEO (01/01/2027): as internas tinham CLS de ~1,0,
 * porque o React montava cabeçalho e rodapé antes do arquivo da página chegar.
 */
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const base = (args[0] && args[0].startsWith('http') ? args.shift() : 'https://barbeariasilverado.com.br').replace(/\/$/, '')
const caminhos = args.length
  ? args
  : ['/', '/servicos/botox', '/servicos/selagem', '/guias/mod-cut', '/cortes/mullet', '/cortes', '/perguntas-frequentes', '/agendar', '/produtos']

const PERFIS = [
  { nome: 'celular', viewport: { width: 390, height: 844 }, mobile: true, cpu: 4, rede: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8, offline: false } },
  { nome: 'computador', viewport: { width: 1366, height: 900 }, mobile: false, cpu: 1, rede: null },
]

const browser = await chromium.launch({ channel: 'msedge' })
const linhas = []
let ruim = 0

for (const perfil of PERFIS) {
  for (const c of caminhos) {
    const ctx = await browser.newContext({ viewport: perfil.viewport, isMobile: perfil.mobile, hasTouch: perfil.mobile, deviceScaleFactor: perfil.mobile ? 3 : 1 })
    await ctx.addInitScript(() => {
      window.__m = { cls: 0, lcp: 0, lcpEl: '', fcp: 0, shifts: [] }
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          if (e.hadRecentInput) continue
          window.__m.cls += e.value
          const alvo = e.sources?.[0]?.node
          window.__m.shifts.push(`${e.value.toFixed(3)} ${alvo?.nodeName ?? ''}${alvo?.className ? '.' + String(alvo.className).split(' ')[0] : ''}`)
        }
      }).observe({ type: 'layout-shift', buffered: true })
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          window.__m.lcp = e.startTime
          const el = e.element
          window.__m.lcpEl = e.url ? e.url.split('/').pop() : `${el?.nodeName ?? ''} ${(el?.textContent ?? '').trim().slice(0, 30)}`
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime
      }).observe({ type: 'paint', buffered: true })
    })
    const page = await ctx.newPage()
    const erros = []
    page.on('pageerror', (e) => erros.push(e.message))
    const cdp = await ctx.newCDPSession(page)
    if (perfil.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: perfil.cpu })
    if (perfil.rede) {
      await cdp.send('Network.enable')
      await cdp.send('Network.emulateNetworkConditions', perfil.rede)
    }
    try {
      // O `vite preview` só acha dist/<rota>/index.html com a barra no fim;
      // sem ela devolve o HTML da home (SPA). No ar a CloudFront resolve.
      const local = !base.includes('barbeariasilverado.com.br')
      await page.goto(base + c + (local && c !== '/' ? '/' : ''), { waitUntil: 'load', timeout: 90000 })
    } catch (e) {
      erros.push(`goto: ${e.message.split('\n')[0]}`)
    }
    await page.waitForTimeout(perfil.cpu > 1 ? 5000 : 2500)
    const m = await page.evaluate(() => window.__m)
    await ctx.close()
    const interna = c !== '/'
    const falha = m.cls >= 0.05 || (interna && perfil.mobile && m.lcp >= 2500)
    if (falha) ruim++
    linhas.push(
      `${perfil.nome.padEnd(10)} ${c.padEnd(24)} CLS ${m.cls.toFixed(3)}  FCP ${(m.fcp / 1000).toFixed(2)} s  LCP ${(m.lcp / 1000).toFixed(2)} s  (${m.lcpEl})${falha ? '  <-- acima da meta' : ''}${erros.length ? `  ERRO: ${erros.join(' | ')}` : ''}`,
    )
    if (m.cls >= 0.05) linhas.push(`           saltos: ${m.shifts.slice(0, 4).join(', ')}`)
    console.log(linhas.at(-1).startsWith('           ') ? linhas.at(-2) + '\n' + linhas.at(-1) : linhas.at(-1))
  }
}

await browser.close()
console.log(ruim ? `\n${ruim} medição(ões) acima da meta.` : '\nTodas dentro da meta.')
