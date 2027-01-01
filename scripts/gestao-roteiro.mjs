/**
 * Roteiro da Gestão no navegador (Edge), no celular e no computador, com prints.
 *
 *   node scripts/gestao-roteiro.mjs [pasta-dos-prints] [--porta 4300]
 *
 * Sobe o modo de desenvolvimento (scripts/gestao-dev.mjs) com dados fictícios
 * de novembro e dezembro e faz o que o Lucas faria: ver o mês, trocar de mês
 * e de período (dia, semana, ano, de/até), lançar (com desconto, em outro
 * dia, cliente novo, duas formas), editar e apagar um atendimento, lançar
 * contas com data e o custo dos itens, abrir um cliente e o relatório. Falha
 * se a API devolver 403, 404 ou 5xx, se a página registrar erro ou se alguma
 * tela rolar para o lado.
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { iniciar } from './gestao-dev.mjs'

const args = process.argv.slice(2)
const iPorta = args.indexOf('--porta')
const PORTA_PEDIDA = iPorta >= 0 ? Number(args[iPorta + 1]) : 0
const PASTA = args.find((a, i) => !a.startsWith('--') && (iPorta < 0 || i !== iPorta + 1)) ?? 'E:/claude-tmp/silverado/gestao-v2'
const portaLivre = () => new Promise((ok, falha) => {
  const srv = createServer()
  srv.once('error', falha)
  srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => ok(port)) })
})
mkdirSync(PASTA, { recursive: true })

const TAMANHOS = {
  computador: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}
const falhas = []
const ok = (cond, msg) => { if (!cond) { falhas.push(msg); console.log('  FALHOU:', msg) } }

async function entrar(browser, url, email, tam) {
  const ctx = await browser.newContext({ ...TAMANHOS[tam], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => falhas.push(`${tam} erro na página: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) falhas.push(`${tam} console: ${m.text()}`) })
  page.on('response', (r) => {
    if (r.url().includes('/api/gestao/') && ([403, 404].includes(r.status()) || r.status() >= 500)) falhas.push(`${tam} ${r.status()} em ${r.url()}`)
  })
  page.on('dialog', (d) => d.accept())
  await page.goto(url)
  await page.fill('input[name=email]', email)
  await page.fill('input[name=senha]', 'qualquer')
  await page.click('form[data-login] button[type=submit]')
  await page.waitForSelector('.g-sub', { timeout: 15000 })
  await page.waitForLoadState('networkidle')
  return page
}

async function print(page, tam, nome, inteira = true) {
  await page.waitForTimeout(300)
  // Nenhuma tela pode rolar para o lado no celular.
  const lado = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  ok(lado <= 0, `${tam} ${nome}: rola ${lado}px para o lado`)
  await page.screenshot({ path: join(PASTA, `${tam}-${nome}.png`), fullPage: inteira })
}
const ir = async (page, hash) => {
  await page.evaluate((h) => { location.hash = h }, hash)
  await page.waitForTimeout(350)
  await page.waitForLoadState('networkidle')
}
const esperar = async (page) => { await page.waitForTimeout(350); await page.waitForLoadState('networkidle') }

async function roteiro(page, tam) {
  const P = (n, inteira) => print(page, tam, n, inteira)
  // Início: janeiro (o mês de hoje, ainda vazio), depois dezembro pela seta.
  await P('01-inicio-janeiro')
  await page.click('[data-ir="-1"]'); await esperar(page)
  ok((await page.textContent('.g-per-nome strong')).includes('Dezembro'), `${tam}: seta anterior não foi para dezembro`)
  await P('02-inicio-dezembro')
  await P('02b-inicio-dezembro-topo', false)
  // Escolher período: abre o escolhedor, semana, dia, ano, de/até.
  await page.click('[data-abrir]'); await page.waitForTimeout(200)
  await P('03-periodo-escolher', false)
  await page.click('[data-tipo="semana"]'); await esperar(page)
  await P('04-periodo-semana', false)
  await page.click('[data-abrir]'); await page.click('[data-tipo="dia"]'); await esperar(page)
  await page.click('[data-abrir]'); await page.fill('[data-c-dia]', '2026-12-19'); await esperar(page)
  await P('05-periodo-dia-19-12')
  await page.click('[data-abrir]'); await page.click('[data-tipo="ano"]'); await esperar(page)
  ok((await page.textContent('.g-per-nome strong')).trim() === '2026', `${tam}: ano não abriu 2026`)
  await P('06-periodo-ano-2026', false)
  await page.click('[data-abrir]'); await page.click('[data-tipo="outro"]')
  await page.fill('[data-c-de]', '2026-11-20'); await page.fill('[data-c-ate]', '2026-12-10'); await page.click('[data-c-ver]'); await esperar(page)
  await P('07-periodo-de-ate', false)
  await page.click('[data-abrir]'); await page.click('[data-token]:has-text("Este mês")'); await esperar(page)
  ok(await page.isHidden('[data-ir="1"]'), `${tam}: avançar aparece no mês atual`)

  // Lançar com desconto, cliente que já existe.
  await page.click('[data-lancar]'); await page.waitForSelector('[data-busca]')
  await P('08-lancar-vazio')
  await page.fill('[data-busca]', 'rafa'); await page.click('[data-cands] [data-cli] >> nth=0')
  await page.click('[data-item="corte-barba"]'); await page.click('[data-item="sobrancelha"]')
  await page.fill('[data-total-in]', '85')
  await page.click('[data-forma="dinheiro"]')
  await P('09-lancar-com-desconto')
  await page.click('[data-salvar]'); await page.waitForSelector('.g-toast'); await esperar(page)
  await P('10-depois-de-lancar', false)

  // Lançar em outro dia, cliente novo, duas formas, produto com quantidade 2.
  await page.click('[data-lancar]'); await page.waitForSelector('[data-busca]')
  await page.click('[data-d="outro"]'); await page.fill('[data-dia]', '2026-12-28')
  await page.fill('[data-busca]', 'Joaquim Teste'); await page.click('[data-cadastrar]')
  await page.fill('[data-tel]', '62 99123 4567')
  await page.click('[data-item="corte"]')
  if (await page.isHidden('[data-item="pomada-vision"]')) await page.click('[data-todos]')
  await page.click('[data-item="pomada-vision"]'); await page.click('[data-mais="1"]')
  await page.click('[data-dividir]'); await page.fill('[data-pv]', '50')
  await P('11-lancar-outro-dia')
  await page.click('[data-salvar]'); await page.waitForSelector('.g-toast'); await esperar(page)
  ok((await page.textContent('.g-per-nome strong')).includes('Dezembro'), `${tam}: depois de lançar em 28/12 não mostrou dezembro`)
  await P('12-dezembro-com-lancado', false)

  // Editar: abre o lançado de 28/12 (Joaquim), muda o dia e o total.
  await page.click('.g-linha:has-text("Joaquim Teste") >> nth=0'); await page.waitForSelector('[data-apagar]')
  await P('13-editar')
  await page.click('[data-d="ontem"]')
  await page.fill('[data-total-in]', '100')
  await page.fill('[data-pv]', '60')
  await page.click('[data-salvar]'); await esperar(page)
  await P('14-depois-de-editar', false)
  // Apagar: abre de novo e apaga.
  await ir(page, '#gestao/inicio/2026-12-31')
  await page.click('.g-linha:has-text("Joaquim Teste") >> nth=0'); await page.waitForSelector('[data-apagar]')
  await page.click('[data-apagar]'); await esperar(page)
  await P('15-depois-de-apagar', false)

  // Custos: janeiro com sugestões, lançar igual, lançar com data, editar.
  await ir(page, '#gestao/custos')
  await P('16-custos-janeiro')
  await page.click('[data-igual] >> nth=0'); await esperar(page)
  await page.click('[data-outro]:has-text("Lançar") >> nth=0'); await page.waitForTimeout(200)
  await page.fill('[data-form-custo] [name="valor"]', '112,30')
  await P('17-custos-lancar-agua')
  await page.click('[data-form-custo] button[type=submit]'); await esperar(page)
  await page.click('[data-novo-custo]'); await page.waitForTimeout(200)
  await page.click('[data-form-custo] [data-cat="outros"]')
  await page.fill('[data-form-custo] [name="descricao"]', 'Manutenção da máquina')
  await page.fill('[data-form-custo] [name="valor"]', '300')
  await page.selectOption('[data-form-custo] [name="forma"]', 'pix')
  await P('18-custos-novo-outros')
  await page.click('[data-form-custo] button[type=submit]'); await esperar(page)
  await page.click('[data-abrir-custo] >> nth=0'); await page.waitForTimeout(200)
  await P('19-custos-editar')
  await page.click('[data-form-custo] [data-fechar]')
  // Custo dos itens.
  await page.fill('[data-custo-item="corte"]', '6')
  await page.fill('[data-custo-item="corte-barba"]', '9,50')
  await page.fill('[data-custo-item="pomada-vision"]', '17')
  await page.click('[data-custos-itens] button[type=submit]'); await esperar(page)
  await page.evaluate(() => document.querySelector('#g-itens')?.scrollIntoView())
  await P('20-custos-itens', false)
  await P('20b-custos-inteira')
  await ir(page, '#gestao/custos/2026-12')
  await P('21-custos-dezembro', false)
  await ir(page, '#gestao/custos/item/corte')
  await P('22-custo-item')

  // Clientes e ficha.
  await ir(page, '#gestao/clientes')
  await P('23-clientes', false)
  await page.click('[data-sumidos="1"]'); await page.waitForTimeout(200)
  await P('24-clientes-sumidos', false)
  await page.click('[data-sumidos="0"]')
  await page.click('.g-linha >> nth=0'); await esperar(page)
  await P('25-cliente-ficha')

  // Relatório: dezembro e o ano.
  await ir(page, '#gestao/relatorio/2026-12')
  await P('26-relatorio-dezembro')
  await ir(page, '#gestao/relatorio/2026')
  await P('27-relatorio-ano')
  await ir(page, '#gestao/inicio/2027-01')
  await P('28-inicio-janeiro-final')
}

/** No computador, só as telas principais (o banco é o mesmo: já tem o que o celular lançou). */
async function computador(page) {
  const P = (n, inteira = false) => print(page, 'computador', n, inteira)
  await ir(page, '#gestao/inicio/2026-12'); await P('01-inicio-dezembro')
  await page.click('[data-abrir]'); await page.waitForTimeout(200); await P('02-periodo-escolher')
  await ir(page, '#gestao/lancar'); await page.waitForSelector('[data-busca]')
  await page.fill('[data-busca]', 'bru'); await page.click('[data-cands] [data-cli] >> nth=0')
  await page.click('[data-item="corte"]'); await page.click('[data-item="barba"]'); await page.fill('[data-total-in]', '90')
  await P('03-lancar', true)
  await page.click('[data-cancelar]')
  await ir(page, '#gestao/custos'); await P('04-custos', true)
  await ir(page, '#gestao/clientes'); await P('05-clientes')
  await ir(page, '#gestao/relatorio/2026-12'); await P('06-relatorio', true)
}

const porta = PORTA_PEDIDA || (await portaLivre())
const srv = await iniciar({ porta, comExemplo: true, silencioso: true })
const browser = await chromium.launch({ channel: 'msedge' })
try {
  for (const tam of ['celular', 'computador']) {
    console.log(`\n${tam}`)
    const page = await entrar(browser, srv.url, 'lucas@teste', tam)
    if (tam === 'celular') await roteiro(page, tam)
    else await computador(page)
    await page.context().close()
  }
} catch (e) {
  falhas.push(`parou: ${e.message.split('\n')[0]}`)
  console.log(e)
} finally {
  await browser.close()
  await srv.fechar()
}
console.log(falhas.length ? `\n${falhas.length} falha(s):\n${falhas.join('\n')}` : `\nRoteiro ok. Prints em ${PASTA}`)
process.exit(falhas.length ? 1 : 0)
