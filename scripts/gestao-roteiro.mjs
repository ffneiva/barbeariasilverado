/**
 * Roteiro da Gestão no navegador (Edge), no computador e no celular, com prints.
 *
 *   node scripts/gestao-roteiro.mjs [pasta-dos-prints] [--porta 4300]
 *
 * Sobe o modo de desenvolvimento (scripts/gestao-dev.mjs) com dados fictícios
 * de novembro e dezembro, sem custos, e faz o que o Lucas e o Felipe fariam:
 * configurar custos, lançar 5 atendimentos (vários itens, desconto, cliente
 * novo, pagamento dividido), lançar custos fixos, ver o lucro do mês, abrir o
 * histórico de um cliente, gerar uma chave de API e lançar com ela, mandar um
 * texto livre e confirmar o rascunho. Falha se alguma resposta da API vier 403
 * ou 404 (o CloudFront trocaria por HTML) ou se a página registrar erro.
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { iniciar } from './gestao-dev.mjs'

const args = process.argv.slice(2)
const iPorta = args.indexOf('--porta')
const PORTA_PEDIDA = iPorta >= 0 ? Number(args[iPorta + 1]) : 0
const PASTA = args.find((a, i) => !a.startsWith('--') && (iPorta < 0 || i !== iPorta + 1)) ?? 'E:/claude-tmp/silverado/gestao'
/** Porta livre (ou a pedida com --porta): o roteiro não quebra se outra coisa estiver na 4196. */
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
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {})
  const page = await ctx.newPage()
  page.on('pageerror', (e) => falhas.push(`${tam} erro na página: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) falhas.push(`${tam} console: ${m.text()}`) })
  page.on('response', (r) => {
    if (r.url().includes('/api/gestao/') && ([403, 404].includes(r.status()) || r.status() >= 500)) falhas.push(`${tam} ${r.status()} em ${r.url()}`)
    // Resumo, Visitantes e Contatos não têm dados no modo de desenvolvimento (400 do simulador).
    else if (r.status() >= 400 && !r.url().includes('/api/resumo')) console.log(`  (${email}) ${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`)
  })
  page.on('dialog', (d) => d.accept())
  await page.goto(url)
  await page.fill('input[name=email]', email)
  await page.fill('input[name=senha]', 'qualquer')
  await page.click('form[data-login] button[type=submit]')
  await page.waitForSelector('.g-sub, nav', { timeout: 15000 })
  return page
}

async function print(page, tam, nome, inteira = true) {
  await page.waitForTimeout(250)
  await page.screenshot({ path: join(PASTA, `${tam}-${nome}.png`), fullPage: inteira })
}

const ir = async (page, hash) => {
  if ((await page.evaluate(() => location.hash)) === hash) { await page.evaluate(() => { location.hash = '#gestao' }); await page.waitForTimeout(300) }
  await page.evaluate((h) => { location.hash = h }, hash)
  await page.waitForTimeout(400)
  await page.waitForLoadState('networkidle')
}

async function lancar(page, { busca, cliente = 'existe', itens, precos = {}, total, forma, dividir, obs }) {
  await ir(page, '#gestao/lancar')
  await page.waitForSelector('[data-busca]')
  if (busca) {
    await page.fill('[data-busca]', busca)
    if (cliente === 'novo') await page.click('[data-cadastrar]')
    else await page.click('[data-cands] [data-cli] >> nth=0')
  } else await page.click('[data-sem]')
  for (const it of itens) {
    const [id, qtd = 1] = Array.isArray(it) ? it : [it]
    await marcar(page, id)
    for (let i = 1; i < qtd; i++) await page.click(`[data-sec="resumo"] li:has-text("") [data-mais] >> nth=${itens.findIndex((x) => (Array.isArray(x) ? x[0] : x) === id)}`)
  }
  for (const [idx, valor] of Object.entries(precos)) await page.fill(`[data-preco="${idx}"]`, valor)
  if (total) { await page.click('[data-outro]'); await page.fill('[data-total-in]', total) }
  if (dividir) {
    await page.click('[data-dividir]')
    await page.selectOption('[data-pf="0"]', dividir[0])
    await page.fill('[data-pv]', dividir[1])
    await page.selectOption('[data-pf="1"]', dividir[2])
  } else if (forma) await page.click(`[data-forma="${forma}"]`)
  if (obs) { await page.click('.g-mais summary'); await page.fill('[data-obs]', obs) }
}

/** Toca no item; se ele estiver entre os menos usados (escondidos), abre "Mostrar todos" antes. */
async function marcar(page, id) {
  const b = page.locator(`[data-item="${id}"]`)
  if (!(await b.isVisible())) await page.click('[data-todos]')
  await b.click()
}

async function salvar(page) {
  await page.evaluate(() => document.querySelectorAll('.g-toast').forEach((t) => t.remove()))
  await page.click('[data-salvar]')
  await page.waitForSelector('.g-toast', { timeout: 8000 })
  await page.waitForFunction(() => !document.querySelector('[data-salvar]'), null, { timeout: 8000 })
  await page.waitForLoadState('networkidle')
  return (await page.textContent('.g-toast'))?.trim()
}

async function roteiro(browser, tam, porta) {
  console.log(`\n${tam}`)
  const srv = await iniciar({ porta, comExemplo: true, silencioso: true })
  const lucas = await entrar(browser, srv.url, 'lucas@teste', tam)

  // 0. O Lucas cai direto na Gestão > Hoje.
  await lucas.waitForSelector('.g-sub')
  ok(await lucas.locator('[data-aba="gestao"][aria-current="page"]').count() === 1, `${tam}: Lucas não caiu na gestão`)
  await print(lucas, tam, '01-hoje-inicio')

  // 1. Configurar custos: dois pelo formulário (um com a calculadora), o resto pela API do painel.
  await ir(lucas, '#gestao/catalogo')
  await print(lucas, tam, '02-catalogo-sem-custos')
  await ir(lucas, '#gestao/catalogo/corte')
  await lucas.fill('[data-pago]', '89,90')
  await lucas.fill('[data-rende]', '30')
  await lucas.click('[data-calcular]')
  ok((await lucas.inputValue('[name="custo"]')) === '3,00', `${tam}: calculadora de custo`)
  await lucas.fill('[name="custo"]', '6,50')
  await print(lucas, tam, '03-custo-do-corte')
  await lucas.click('[data-custo] button[type=submit]')
  await lucas.waitForSelector('.g-toast')
  await ir(lucas, '#gestao/catalogo/pomada-vision')
  await lucas.fill('[name="custo"]', '22')
  await lucas.click('[data-custo] button[type=submit]')
  await lucas.waitForSelector('.g-toast')
  const custos = { 'corte-barba': 950, barba: 400, sobrancelha: 150, pezinho: 200, 'pintura-barba': 900, 'pintura-barba-cabelo': 1600, 'pintura-cabelo': 1100, hidratacao: 800, selagem: 3500, botox: 3000, depilacao: 300, 'pomada-infinity-80': 2100, 'pomada-infinity-160': 3200, 'oleo-classe-a': 1800, minoxidil: 4200, 'derma-roller': 2500 }
  await lucas.evaluate(async (custos) => {
    const t = localStorage.getItem(Object.keys(localStorage).find((k) => /token|sessao/i.test(k)) ?? '')
    const token = t?.startsWith('{') ? JSON.parse(t).token : t
    for (const [id, c] of Object.entries(custos)) {
      await fetch(`/api/gestao/catalogo/${id}/custos`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ custoCentavos: c }) })
    }
  }, custos)
  // Taxas da maquininha.
  await ir(lucas, '#gestao/catalogo')
  await lucas.evaluate(() => { const d = document.querySelector('details.g-sec, details'); if (d) d.open = true })
  const taxa = async (forma, v) => { const el = lucas.locator(`[data-ajustes] [name="taxa-${forma}"]`); if (await el.count()) await el.fill(v) }
  await taxa('debito', '1,37'); await taxa('credito', '3,15')
  if (await lucas.locator('[data-ajustes] button[type=submit]').count()) {
    await lucas.click('[data-ajustes] button[type=submit]')
    await lucas.waitForSelector('.g-toast')
  }
  await ir(lucas, '#gestao/catalogo')
  await print(lucas, tam, '04-catalogo-com-custos')

  // 2. Cinco atendimentos.
  await lancar(lucas, { busca: 'Rafael', itens: ['corte-barba', 'sobrancelha'], forma: 'pix' })
  await print(lucas, tam, '05-lancar-preenchido')
  let t = await salvar(lucas)
  ok(/Lançado: .*R\$ 95,00.*Pix/.test(t), `${tam}: toast do 1º lançamento (${t})`)
  await print(lucas, tam, '06-depois-de-lancar-desfazer', false)

  await lancar(lucas, { busca: 'Bruno', itens: ['corte', 'barba', 'pomada-vision'], total: '95', forma: 'credito' })
  await print(lucas, tam, '07-lancar-com-desconto')
  t = await salvar(lucas)
  ok(/R\$ 95,00/.test(t), `${tam}: desconto no total (${t})`)

  await lancar(lucas, { busca: 'Joaquim Teste', cliente: 'novo', itens: ['corte', 'pezinho'], precos: { 0: '40' }, forma: 'dinheiro', obs: 'Gosta de máquina 2 nas laterais' })
  await lucas.fill('[data-tel]', '(62) 9 9812-3456')
  await print(lucas, tam, '08-lancar-cliente-novo')
  t = await salvar(lucas)
  ok(/Lançado/.test(t), `${tam}: cliente novo (${t})`)

  await lancar(lucas, { itens: ['corte', 'oleo-classe-a'], dividir: ['pix', '50', 'dinheiro'] })
  await print(lucas, tam, '09-lancar-dividido')
  t = await salvar(lucas)
  ok(/Pix \+ Dinheiro/.test(t), `${tam}: pagamento dividido (${t})`)

  await lancar(lucas, { busca: 'Thiago', itens: ['corte-barba', 'pintura-barba', 'pomada-infinity-80'], total: '120', forma: 'debito' })
  t = await salvar(lucas)
  ok(/R\$ 120,00/.test(t), `${tam}: 5º lançamento (${t})`)
  await lucas.waitForTimeout(600)
  await ir(lucas, '#gestao')
  await print(lucas, tam, '10-hoje-com-5-atendimentos')
  const nHoje = await lucas.locator('.g-hoje-lista li, [data-hoje] li, ol.g-linhas li').count()
  ok(nHoje >= 5, `${tam}: lista de hoje tem ${nHoje} linhas`)

  // 2b. Lançamento interrompido: "outro valor" volta para a soma quando os itens
  // mudam, o preço do último item fica no rodapé, o voltar não perde o que foi
  // marcado e Cancelar pergunta antes de descartar.
  await ir(lucas, '#gestao/lancar')
  await lucas.click('[data-sem]')
  await marcar(lucas, 'corte')
  await lucas.click('[data-outro]')
  await lucas.fill('[data-total-in]', '40')
  await marcar(lucas, 'barba')
  ok((await lucas.textContent('[data-salvar]')).includes('R$ 94,00'), `${tam}: total não voltou para a soma depois de mexer nos itens`)
  ok(/voltou para a soma/.test(await lucas.textContent('[data-voltou]')), `${tam}: sem aviso de total que voltou para a soma`)
  await marcar(lucas, 'pomada-vision')
  ok(await lucas.locator('[data-preco-rapido="pomada-vision"]').isVisible(), `${tam}: preço do último item não aparece no rodapé`)
  await lucas.fill('[data-preco-rapido="pomada-vision"]', '25')
  ok((await lucas.textContent('[data-salvar]')).includes('R$ 119,00'), `${tam}: preço do rodapé não entrou no total`)
  await print(lucas, tam, '09b-lancar-rodape-com-preco', false)
  await ir(lucas, '#gestao')
  await ir(lucas, '#gestao/lancar')
  ok(await lucas.locator('[data-recuperado]').count() === 1, `${tam}: lançamento interrompido não voltou`)
  ok(await lucas.locator('[data-item="barba"][aria-pressed="true"]').count() === 1, `${tam}: itens do lançamento interrompido`)
  await lucas.click('[data-cancelar]')
  await lucas.waitForTimeout(300)
  await ir(lucas, '#gestao/lancar')
  ok(await lucas.locator('[data-recuperado]').count() === 0, `${tam}: Cancelar não descartou o lançamento guardado`)
  await ir(lucas, '#gestao')

  // 3. Custos fixos de dezembro: sugestões do mês anterior + água com outro valor + outros.
  await ir(lucas, '#gestao/fixos')
  await print(lucas, tam, '11-fixos-sugestoes')
  for (let i = 0; i < 3; i++) {
    const b = lucas.locator('[data-igual]').first()
    if (!(await b.count())) break
    await b.click()
    await lucas.waitForSelector('.g-toast')
    await lucas.waitForTimeout(300)
  }
  const outro = lucas.locator('[data-outro]').first()
  if (await outro.count()) {
    await outro.click()
    await lucas.locator('[data-form-sug]:not([hidden]) input').fill('112,40')
    await lucas.locator('[data-form-sug]:not([hidden]) button[type=submit], [data-form-sug]:not([hidden]) button').first().click()
    await lucas.waitForTimeout(500)
  }
  await lucas.click('[data-cat="outros"]')
  await lucas.fill('[data-novo] [name="valor"]', '35')
  await lucas.fill('[data-novo] [name="descricao"]', 'Café e água mineral')
  await lucas.click('[data-novo] button[type=submit]')
  await lucas.waitForTimeout(600)
  await print(lucas, tam, '12-fixos-lancados')

  // 4. Lucro do mês.
  await ir(lucas, '#gestao/lucro')
  await print(lucas, tam, '13-lucro-dezembro')
  const texto = await lucas.textContent('main, body')
  ok(/Lucro líquido/i.test(texto), `${tam}: tela de lucro sem "Lucro líquido"`)
  await ir(lucas, '#gestao/lucro/2026-11')
  await print(lucas, tam, '14-lucro-novembro')

  // 5. Histórico de um cliente.
  await ir(lucas, '#gestao/clientes')
  await print(lucas, tam, '15-clientes')
  await lucas.click('[data-sumidos]').catch(() => {})
  await lucas.waitForTimeout(300)
  await print(lucas, tam, '16-clientes-sumidos')
  await lucas.click('[data-sumidos]').catch(() => {})
  await lucas.fill('[data-busca]', 'Bruno')
  await lucas.waitForTimeout(300)
  await lucas.locator('a[href^="#gestao/clientes/c-"]').first().click()
  await lucas.waitForTimeout(600)
  await print(lucas, tam, '17-cliente-historico')
  ok(/Pomada Vision|pomada/i.test(await lucas.textContent('body')), `${tam}: histórico do Bruno sem a pomada`)

  // 6. Chave de API (admin) e lançamento por API.
  const felipe = await entrar(browser, srv.url, 'felipe@teste', tam)
  await ir(felipe, '#gestao/chaves')
  await felipe.fill('[data-nova] [name="nome"]', 'WhatsApp do Lucas')
  await felipe.click('[data-nova] button[type=submit]')
  await felipe.waitForSelector('[data-chave]')
  const chave = (await felipe.textContent('[data-chave]')).trim()
  ok(/^slvg_[a-z0-9]{8}_[A-Za-z0-9_-]{43}$/.test(chave), `${tam}: formato da chave`)
  await felipe.evaluate(() => { const c = document.querySelector('[data-chave]'); if (c) c.textContent = 'slvg_xxxxxxxx_(a chave aparece aqui só uma vez)' })
  await print(felipe, tam, '18-chave-criada')
  const base = srv.url.replace('/painel/', '/api/gestao')
  const api = async (rota, corpo, auth = chave) => {
    const r = await fetch(base + rota, { method: 'POST', headers: { authorization: `Bearer ${auth}`, 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
    return { status: r.status, corpo: await r.json().catch(() => null) }
  }
  let r = await api('/atendimentos', { idExterno: 'wa-1001', cliente: { nome: 'Marcos Paulo', telefone: '62 99123-4567' }, itens: [{ itemId: 'corte-barba', precoCentavos: 7000 }, { itemId: 'minoxidil' }], pagamento: 'pix' })
  ok(r.status === 201, `${tam}: POST /atendimentos com chave devolveu ${r.status}`)
  ok(r.corpo?.atendimento && !('lucroCentavos' in r.corpo.atendimento), `${tam}: chave não pode ver lucro`)
  const repetido = await api('/atendimentos', { idExterno: 'wa-1001', cliente: { nome: 'Marcos Paulo' }, itens: [{ itemId: 'corte-barba' }], pagamento: 'pix' })
  ok(repetido.status === 200 && repetido.corpo?.atendimento?.id === r.corpo?.atendimento?.id, `${tam}: idempotência (${repetido.status})`)
  const ruim = await api('/atendimentos', { itens: [{ itemId: 'nao-existe' }], pagamento: 'boleto' })
  ok(ruim.status === 422 && ruim.corpo?.campos, `${tam}: validação 422 (${ruim.status})`)
  const semChave = await api('/atendimentos', { itens: [{ itemId: 'corte' }], pagamento: 'pix' }, 'slvg_aaaaaaaa_' + 'b'.repeat(43))
  ok(semChave.status === 401, `${tam}: chave inválida (${semChave.status})`)
  const relatorioComChave = await fetch(base + '/relatorio', { headers: { authorization: `Bearer ${chave}` } })
  ok(relatorioComChave.status === 401, `${tam}: chave lendo relatório (${relatorioComChave.status})`)
  console.log('  API:', r.status, repetido.status, ruim.status, semChave.status, relatorioComChave.status, JSON.stringify(ruim.corpo))

  // 7. Texto livre: chega como rascunho, o Lucas confere e confirma.
  r = await api('/rascunhos', { texto: 'gustavo lima corte e barba 75 no pix, deu 5 de desconto', origem: 'whatsapp', idExterno: 'wa-1002' })
  ok(r.status === 202, `${tam}: POST /rascunhos devolveu ${r.status}`)
  await ir(lucas, '#gestao')
  await print(lucas, tam, '19-hoje-com-rascunho')
  await ir(lucas, '#gestao/rascunhos')
  await print(lucas, tam, '20-rascunhos')
  await lucas.click('a[href^="#gestao/conferir/"]')
  await lucas.waitForSelector('[data-busca]')
  await lucas.fill('[data-busca]', 'Gustavo')
  await lucas.click('[data-cands] [data-cli] >> nth=0')
  await marcar(lucas, 'corte-barba')
  await lucas.click('[data-outro]')
  await lucas.fill('[data-total-in]', '75')
  await lucas.click('[data-forma="pix"]')
  await print(lucas, tam, '21-conferir-rascunho')
  t = await salvar(lucas)
  ok(/R\$ 75,00/.test(t), `${tam}: rascunho confirmado (${t})`)
  await ir(lucas, '#gestao/rascunhos')
  ok(/Nenhuma mensagem/.test(await lucas.textContent('body')), `${tam}: rascunho continua pendente`)

  // Fecho: lucro final, chave revogada recusa.
  await ir(felipe, '#gestao/chaves')
  await felipe.click('[data-revogar]')
  await felipe.waitForTimeout(500)
  await print(felipe, tam, '22-chave-revogada')
  const depois = await api('/rascunhos', { texto: 'teste depois de revogar' })
  ok(depois.status === 401, `${tam}: chave revogada ainda aceita (${depois.status})`)
  await ir(lucas, '#gestao/lucro')
  await print(lucas, tam, '23-lucro-final')

  // Quem é só leitura não vê a Gestão.
  const leitura = await entrar(browser, srv.url, 'leitura@teste', tam)
  ok(!(await leitura.locator('[data-aba="gestao"]').count()), `${tam}: leitura vê a aba Gestão`)
  await leitura.context().close()

  await lucas.context().close()
  await felipe.context().close()
  await srv.fechar()
}

const browser = await chromium.launch({ channel: 'msedge' })
try {
  await roteiro(browser, 'computador', PORTA_PEDIDA || (await portaLivre()))
  await roteiro(browser, 'celular', PORTA_PEDIDA ? PORTA_PEDIDA + 1 : await portaLivre())
} catch (e) {
  for (const ctx of browser.contexts()) for (const [i, p] of ctx.pages().entries()) await p.screenshot({ path: join(PASTA, `erro-${i}.png`), fullPage: true }).catch(() => {})
  throw e
} finally {
  await browser.close()
}
console.log(falhas.length ? `\n${falhas.length} falha(s):\n${falhas.join('\n')}` : `\nRoteiro completo, sem falhas. Prints em ${PASTA}`)
process.exit(falhas.length ? 1 : 0)
