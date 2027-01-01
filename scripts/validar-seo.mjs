/**
 * Confere o SEO de cada HTML do dist/ depois do build. Falha o build se algo
 * quebrar, porque um erro aqui só apareceria semanas depois, no Search Console.
 *
 * Por página: um <h1> só e com texto (o conteúdo vem do pré-render), título e
 * description no tamanho que o Google mostra inteiro (110 a 155 caracteres nas
 * indexáveis), nenhum link interno quebrado, nenhuma página do sitemap sem link
 * de outra página, canonical, og:image que
 * existe de verdade, alt em toda imagem, JSON-LD que é JSON válido e cujas
 * referências (`{ "@id": … }`) apontam para nós que existem no mesmo grafo, e
 * nenhum travessão no texto visível nem nos metadados.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const DIST = path.resolve('dist')
const erros = []
const avisos = []
/** caminho → páginas que linkam para ele */
const recebe = new Map()

function htmls(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome)
    if (statSync(p).isDirectory()) return nome === 'painel' ? [] : htmls(p)
    return nome.endsWith('.html') && !nome.startsWith('google') ? [p] : []
  })
}

function referencias(no, achadas = []) {
  if (Array.isArray(no)) for (const v of no) referencias(v, achadas)
  else if (no && typeof no === 'object') {
    const chaves = Object.keys(no)
    if (chaves.length === 1 && chaves[0] === '@id') achadas.push(no['@id'])
    else for (const v of Object.values(no)) referencias(v, achadas)
  }
  return achadas
}

function ids(no, achados = new Set()) {
  if (Array.isArray(no)) for (const v of no) ids(v, achados)
  else if (no && typeof no === 'object') {
    if (no['@id'] && Object.keys(no).length > 1) achados.add(no['@id'])
    for (const v of Object.values(no)) ids(v, achados)
  }
  return achados
}

for (const arquivo of htmls(DIST)) {
  const rel = path.relative(DIST, arquivo).replaceAll('\\', '/')
  const html = readFileSync(arquivo, 'utf8')
  const cabeca = html.slice(0, html.indexOf('<body'))
  const corpo = html.slice(html.indexOf('<body'))
  const falha = (msg) => erros.push(`${rel}: ${msg}`)

  const titulo = cabeca.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''
  const descricao = cabeca.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] ?? ''
  if (!titulo) falha('sem <title>')
  // Páginas indexáveis: 110 a 155 caracteres (o Google mostra inteira e ainda
  // sobra assunto). O 404, que é noindex, só precisa existir.
  const noindex = /<meta name="robots" content="noindex/.test(cabeca)
  const tituloTexto = titulo.replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  if (titulo && tituloTexto.length > 60) {
    const msg = `título com ${tituloTexto.length} caracteres (o Google corta perto de 60)`
    if (noindex) avisos.push(`${rel}: ${msg}`)
    else falha(msg)
  }
  const [min, max] = noindex ? [50, 160] : [110, 155]
  const tamanho = descricao.replace(/&amp;/g, '&').replace(/&quot;/g, '"').length
  if (tamanho < min || tamanho > max)
    falha(`description com ${tamanho} caracteres (${min} a ${max})`)
  if (!/<link rel="canonical" href="https:\/\/barbeariasilverado.com.br/.test(cabeca))
    falha('sem canonical')

  const og = cabeca.match(
    /<meta\s+property="og:image"\s+content="https:\/\/barbeariasilverado.com.br\/([^"]+)"/,
  )?.[1]
  if (!og) falha('sem og:image')
  else if (!existsSync(path.join(DIST, og))) falha(`og:image /${og} não existe no dist`)

  const h1 = (corpo.match(/<h1[\s>]/g) ?? []).length
  if (h1 !== 1) falha(`${h1} <h1> no HTML (esperado 1, vindo do pré-render)`)

  // Links internos: quem aponta para quem (para achar página órfã e link quebrado).
  const origem = rel === 'index.html' ? '/' : `/${rel.replace(/\/?index\.html$/, '')}`
  for (const [, href] of corpo.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    let alvo = href.replace(/^https:\/\/barbeariasilverado\.com\.br/, '') || '/'
    if (!alvo.startsWith('/') || alvo.startsWith('//')) continue
    alvo = alvo.split('#')[0].split('?')[0] || '/'
    if (alvo !== '/') alvo = alvo.replace(/\/$/, '')
    if (alvo.startsWith('/painel')) continue
    const existe =
      existsSync(path.join(DIST, alvo, 'index.html')) || existsSync(path.join(DIST, alvo.replace(/^\//, '')))
    if (!existe) falha(`link interno quebrado: ${alvo}`)
    if (alvo !== origem) {
      if (!recebe.has(alvo)) recebe.set(alvo, new Set())
      recebe.get(alvo).add(origem)
    }
  }

  for (const img of corpo.match(/<img\s[^>]*>/g) ?? [])
    if (!/\salt=/.test(img)) falha(`imagem sem alt: ${img.slice(0, 80)}`)

  const perguntasMarcadas = []
  for (const bloco of cabeca.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) ??
    []) {
    let dado
    try {
      dado = JSON.parse(bloco.replace(/^<script[^>]*>|<\/script>$/g, ''))
    } catch {
      falha('JSON-LD inválido')
      continue
    }
    // FAQPage: toda pergunta marcada tem de estar escrita na página (regra do
    // Google para dados estruturados: só marcar o que a pessoa vê).
    for (const no of [dado, ...(dado['@graph'] ?? [])])
      if (no?.['@type'] === 'FAQPage')
        for (const q of no.mainEntity ?? []) perguntasMarcadas.push(q.name)
    const existentes = ids(dado)
    for (const ref of referencias(dado))
      if (!existentes.has(ref)) falha(`JSON-LD aponta para ${ref}, que não existe nesta página`)
  }

  const visivel = corpo.replace(
    /<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]+>/g,
    ' ',
  )
  const visivelTexto = visivel.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, ' ')
  for (const q of perguntasMarcadas)
    if (!visivelTexto.includes(q)) falha(`pergunta do FAQPage não aparece na página: ${q}`)
  // Estado da hora do build congelado no HTML (ver src/lib/prerender.ts): um
  // robô de IA leria "Fechado · Abre amanhã" como fato.
  const congelado = visivelTexto.match(/Aberto agora|Aberto até|Abre amanhã|Abre às|Volta do almoço|Fecha às/)
  if (congelado) falha(`estado de horário congelado no HTML: "${congelado[0]}"`)
  if (/<span class="label-mono">Hoje<\/span>/.test(corpo)) falha('"Hoje" congelado na tabela de horário')
  const metas = [titulo, ...(cabeca.match(/content="[^"]*"/g) ?? [])].join(' ')
  if (/[–—]/.test(visivel + metas)) falha('travessão (— ou –) no texto visível ou nos metadados')
}

if (!existsSync(path.join(DIST, 'llms-full.txt'))) erros.push('llms-full.txt não foi gerado')

// Página órfã: está no sitemap, mas nenhuma outra página tem <a href> para ela.
const sitemap = readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8')
for (const [, loc] of sitemap.matchAll(/<loc>https:\/\/barbeariasilverado\.com\.br([^<]*)<\/loc>/g)) {
  const caminho = loc || '/'
  if (!recebe.get(caminho)?.size) erros.push(`${caminho}: no sitemap, mas nenhuma página linka para ela`)
}
if (/<lastmod>(?!\d{4}-\d{2}-\d{2}<)/.test(sitemap)) erros.push('sitemap com lastmod fora do formato AAAA-MM-DD')

for (const a of avisos) console.warn(`aviso: ${a}`)
if (erros.length) {
  for (const e of erros) console.error(`erro: ${e}`)
  process.exit(1)
}
console.log(`validar-seo: ${htmls(DIST).length} páginas conferidas, nenhum erro`)
