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
 *
 * Figuras (guias e serviços, ver src/lib/figuras.ts): alt descritivo e
 * legenda em toda figura com imagem; imagem livre de terceiros
 * (data-casa="nao") sem texto que a faça passar por trabalho da casa e com
 * crédito em CREDITOS-IMAGENS.md; todo ImageObject do JSON-LD com arquivo no
 * dist e URL no sitemap de imagens.
 *
 * Guias: "Guias relacionados" com 3 a 6 guias, sem o próprio e sem repetir, e
 * todo guia do sitemap listado ali por pelo menos 2 outros guias.
 *
 * Rodada 8: todo Product com image; toda página indexável com nó WebPage (ou
 * AboutPage/CollectionPage); guia com WebPage.mainEntity no Article, Article
 * com url e isPartOf, og:type article e article:modified_time; e toda URL do
 * sitemap (menos a privacidade) com link no llms.txt.
 *
 * Rodada 11: nenhum "a poucos minutos de..." (as distâncias medidas estão em
 * DISTANCIAS, em business.ts) nas páginas nem nos llms, e toda resposta de
 * "Perguntas frequentes a assistentes" do llms.txt com "Silverado" e
 * "Goiânia", para ser citada sem contexto.
 *
 * Rodada 14: /cortes com no máximo 10 guias em "Para ir mais fundo" (a lista
 * completa fica em /guias), e aviso quando o "Como é feito" de um serviço ou
 * o "O que é" de um corte repete o lead da página.
 *
 * Rodada 22: toda oferta do catálogo da casa com url (no sitemap) e Service
 * com @id; na página do serviço, o item do catálogo é o nó #servico dela; nas
 * /cortes/<id>, WebPage.mainEntity num Service com o preço do corte da tabela.
 *
 * Rodada 25: nenhum FAQPage com duas respostas parecidas (semelhança de 0,6 ou
 * mais), nenhuma resposta de "Onde ... em Goiânia?" igual em dois guias, e
 * aviso quando a mesma resposta de FAQPage aparece em 3 páginas ou mais.
 *
 * Rodada 28: nenhum endereço por extenso ("barbeariasilverado.com.br/...")
 * no texto visível fora de um <a>, e o <a> dele aponta para o mesmo caminho,
 * que está no sitemap; nenhum par de respostas "Onde fazer ... em Goiânia?"
 * de /servicos/* e /cortes/* com o miolo (sem o endereço e o horário, que
 * são de propósito iguais) de semelhança 0,6 ou mais; e o aviso de resposta
 * repetida passa a valer a partir de 2 páginas.
 *
 * Rodada 29: nenhum "Jardim Goiás" no JSON-LD, e todo bairro (Place) do
 * areaServed do HairSalon aparece no llms.txt.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

// DIST=<pasta> roda contra outro build (rodada 21: conferir um aviso novo no dist antigo).
const DIST = path.resolve(process.env.DIST ?? 'dist')
const CREDITOS = existsSync(path.resolve('CREDITOS-IMAGENS.md')) ? readFileSync(path.resolve('CREDITOS-IMAGENS.md'), 'utf8') : ''
/** contentUrl dos ImageObject das páginas indexáveis: conferidos contra o sitemap no fim. */
const imagensMarcadas = new Map()
const erros = []
const avisos = []
/** Rodada 29: bairros (Place) do areaServed do HairSalon, conferidos contra o llms.txt no fim. */
const bairrosDoGrafo = new Map()
/** Rodada 12: guias e serviços sem nenhuma figura com imagem (aviso, não falha). */
const semFigura = []
/**
 * Rodada 19: licenças aceitas para imagem de terceiros (lista do PLANO, mais a
 * "sem restrição de direitos conhecida" do Flickr Commons, usada desde a
 * rodada 5 numa ilustração de 1895, obra em domínio público).
 */
const LICENCAS_ACEITAS = [
  /^https:\/\/creativecommons\.org\/publicdomain\/(mark|zero)\/1\.0\/?$/,
  /^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/\d\.\d\/?$/,
  /^https:\/\/pixabay\.com\/service\/license-summary\/?$/,
  /^https:\/\/www\.pexels\.com\/license\/?$/,
  /^https:\/\/unsplash\.com\/license\/?$/,
  /^https:\/\/www\.flickr\.com\/commons\/usage\/?$/,
]
/** Rodada 22: url das ofertas do catálogo da casa → uma página onde aparecem (conferidas contra o sitemap no fim). */
const ofertasDoCatalogo = new Map()
/** caminho → páginas que linkam para ele */
const recebe = new Map()
/** guia → guias que o listam em "Guias relacionados" (src/lib/guias.ts, RELACIONADOS_GUIA) */
const relacionadoPor = new Map()
/** Rodada 25: resposta do FAQPage (normalizada) → páginas onde aparece. */
const respostaEmPaginas = new Map()
/** Rodada 25: resposta de "Onde ... em Goiânia?" de guia (normalizada) → [guia, pergunta]. */
const ondeDosGuias = new Map()
/** Rodada 28: [página, miolo] da resposta "Onde fazer ... em Goiânia?" de /servicos/* e /cortes/*. */
const ondeServicosCortes = []
/** Rodada 28: [página, caminho] dos links com o endereço por extenso, conferidos contra o sitemap no fim. */
const enderecosComLink = []

/**
 * Semelhança por palavras: 2 × maior subsequência comum ÷ total de palavras
 * (o cálculo do aviso da rodada 14, lead x primeiro parágrafo).
 */
function semelhanca(x, y) {
  const palavrasDe = (t) => t.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const a = palavrasDe(x)
  const b = palavrasDe(y)
  if (!a.length || !b.length) return 0
  let linha = new Array(b.length + 1).fill(0)
  for (const pa of a) {
    const nova = [0]
    for (let j = 0; j < b.length; j++) nova.push(pa === b[j] ? linha[j] + 1 : Math.max(linha[j + 1], nova[j]))
    linha = nova
  }
  return (2 * linha[b.length]) / (a.length + b.length)
}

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

/**
 * Rodada 18: primeira pessoa numa resposta ("Fazemos", "Vendemos", "a gente
 * encaixa"). Citada sozinha por uma IA, ela não diz que casa é. "muita gente"
 * não conta.
 */
function primeiraPessoa(texto) {
  return texto.match(/\b(Fazemos|Vendemos|não fazemos)\b/)?.[0] ?? texto.match(/(?<!muita )\b[Aa] gente\b/)?.[0] ?? null
}

for (const arquivo of htmls(DIST)) {
  const rel = path.relative(DIST, arquivo).replaceAll('\\', '/')
  const html = readFileSync(arquivo, 'utf8')
  const cabeca = html.slice(0, html.indexOf('<body'))
  const corpo = html.slice(html.indexOf('<body'))
  const falha = (msg) => erros.push(`${rel}: ${msg}`)
  // O replace com string do prerender já colou o #root vazio no meio de "R$&nbsp;47".
  if ((html.match(/id="root"/g) ?? []).length !== 1) falha('mais de um id="root" no HTML (replace do prerender?)')
  // A rodada 7 mediu o Jardim Goiás a 7 km: "poucos minutos" não é verdade, e
  // uma IA cita qualquer uma das versões (texto, FAQPage ou JSON-LD).
  if (/poucos minutos d/i.test(html)) falha('"a poucos minutos de..." no HTML (use as distâncias de DISTANCIAS)')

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

  // "Guias relacionados": poucos guias do mesmo assunto, não a lista inteira
  // (rodada 7 de SEO: a lista completa repetia quase mil palavras em cada guia).
  if (/^\/guias\/[^/]+$/.test(origem)) {
    const secao = corpo.match(/<section[^>]*aria-labelledby="guias-relacionados"[\s\S]*?<\/section>/)?.[0]
    if (!secao) falha('guia sem a seção "Guias relacionados"')
    else {
      const alvos = [...secao.matchAll(/<a\s[^>]*href="(\/guias\/[^"#?]+)"/g)].map((m) => m[1])
      if (alvos.length < 3 || alvos.length > 6) falha(`"Guias relacionados" com ${alvos.length} guias (esperado de 3 a 6)`)
      if (alvos.includes(origem)) falha('"Guias relacionados" lista o próprio guia')
      if (new Set(alvos).size !== alvos.length) falha('"Guias relacionados" com guia repetido')
      for (const alvo of alvos) {
        if (!relacionadoPor.has(alvo)) relacionadoPor.set(alvo, new Set())
        relacionadoPor.get(alvo).add(origem)
      }
    }
  }

  // Rodada 10: o lead do guia é o que o Google e as IAs tendem a usar como
  // resumo. Aviso (não falha) quando ele não tem nenhum algarismo e não traz
  // nem metade das palavras do termo do h1 (o h1 até o primeiro ":" ou ",",
  // sem artigo), como em "Tesoura é o forte da casa.": frase de efeito em vez
  // de resposta.
  if (/^\/guias\/[^/]+$/.test(origem)) {
    const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const h1Texto = (corpo.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    const depois = corpo.slice(corpo.indexOf('</h1>'))
    const lead = (depois.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
    const termo = semAcento(h1Texto.split(/[:,]/)[0]).replace(/^(o|a|os|as)\s+/, '')
    const FORA = new Set(['qual', 'como', 'para', 'quem', 'usar', 'masculino', 'masculina', 'masculinos', 'masculinas'])
    const palavras = termo.split(/[^a-z0-9]+/).filter((p) => p.length >= 4 && !FORA.has(p))
    const leadNorm = semAcento(lead)
    const faltam = palavras.filter((p) => !leadNorm.includes(p))
    // Basta metade das palavras ("Barba desenhada na navalha" com "barba desenhada").
    if (!/\d/.test(lead) && (palavras.length - faltam.length) * 2 < palavras.length) avisos.push(`${rel}: lead sem número e sem "${faltam.join('", "')}" do h1 (responde a busca logo de cara?)`)
    // Rodada 24: o lead responde, não fala do guia. Nos guias do que a casa
    // não faz, "Este guia explica o que é..." ocupava a frase que o Google e
    // as IAs usam como resumo; o molde é o aviso de que a casa não faz e, logo
    // depois, a definição.
    if (/\beste guia\b/i.test(lead)) falha(`lead fala do guia ("Este guia...") em vez de responder; depois do aviso vem a definição`)
  }

  // Rodada 17: o lead de /servicos/<id> (LEAD_SERVICO em paginas.ts) diz o
  // que é, no termo da busca, com preço, tempo e cidade. Aviso (não falha)
  // quando falta o "R$" ou metade das palavras do termo do h1 (o h1 sem o
  // "no Jardim América"), como no texto curto da tabela da home que era o lead.
  if (/^\/servicos\/[^/]+$/.test(origem)) {
    const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const h1Texto = (corpo.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    const depois = corpo.slice(corpo.indexOf('</h1>'))
    const lead = (depois.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ')
    const termo = semAcento(h1Texto.replace(/\s+no\s+.*$/, ''))
    const FORA = new Set(['masculino', 'masculina'])
    const palavras = termo.split(/[^a-z0-9]+/).filter((p) => p.length >= 4 && !FORA.has(p))
    const leadNorm = semAcento(lead)
    const faltam = palavras.filter((p) => !leadNorm.includes(p))
    if (!/R\$ \d/.test(lead)) avisos.push(`${rel}: lead do serviço sem preço ("R$")`)
    if ((palavras.length - faltam.length) * 2 < palavras.length) avisos.push(`${rel}: lead do serviço sem "${faltam.join('", "')}" do h1`)
  }

  // Rodada 14: /cortes lista só os guias de corte (GUIAS_DE_CORTE). Antes
  // listava os 35 com o lead, 85% das palavras da página, o mesmo texto de /guias.
  if (origem === '/cortes') {
    const secao = corpo.match(/<section[^>]*aria-labelledby="guias"[\s\S]*?<\/section>/)?.[0] ?? ''
    const guias = new Set([...secao.matchAll(/<a\s[^>]*href="(\/guias\/[^"#?]+)"/g)].map((m) => m[1]))
    if (guias.size > 10) falha(`/cortes lista ${guias.size} guias em "Para ir mais fundo" (máximo 10; a lista completa fica em /guias)`)
    if (!guias.size) falha('/cortes sem guias em "Para ir mais fundo"')
  }

  // Rodada 14: o primeiro parágrafo de "Como é feito" (serviços) e de "O que
  // é o <corte>" (cortes) não deve repetir o lead com outras palavras. Aviso
  // (não falha) quando a semelhança por palavras (2 × maior subsequência comum
  // ÷ total de palavras) passa de 0,5. Rodada 31: também nos guias, contra o
  // primeiro parágrafo da primeira seção (o lead ganhou prazo e preço em 8
  // guias e não pode virar cópia do parágrafo logo abaixo).
  if (/^\/(servicos|cortes|guias)\/[^/]+$/.test(origem)) {
    const limpo = (t) => t.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')
    const palavrasDe = (t) => limpo(t).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
    const depois = corpo.slice(corpo.indexOf('</h1>'))
    const lead = depois.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ''
    const marca = origem.startsWith('/servicos/') ? />Como é feito<\/h2>/ : origem.startsWith('/guias/') ? /<h2[\s>]/ : />O que é o [^<]*<\/h2>/
    // Nos guias, a primeira seção depois do h1 (o cabeçalho pode ter h2 antes).
    const base = origem.startsWith('/guias/') ? Math.max(corpo.indexOf('</h1>'), 0) : 0
    const achado = corpo.slice(base).search(marca)
    const i = achado >= 0 ? base + achado : -1
    const texto = i >= 0 ? (corpo.slice(i).match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '') : ''
    const a = palavrasDe(lead)
    const b = palavrasDe(texto)
    if (a.length && b.length) {
      let linha = new Array(b.length + 1).fill(0)
      for (const pa of a) {
        const nova = [0]
        for (let j = 0; j < b.length; j++) nova.push(pa === b[j] ? linha[j] + 1 : Math.max(linha[j + 1], nova[j]))
        linha = nova
      }
      const semelhanca = (2 * linha[b.length]) / (a.length + b.length)
      if (semelhanca > 0.5) avisos.push(`${rel}: o primeiro parágrafo repete o lead (semelhança ${semelhanca.toFixed(2)})`)
    }
  }

  for (const img of corpo.match(/<img\s[^>]*>/g) ?? [])
    if (!/\salt=/.test(img)) falha(`imagem sem alt: ${img.slice(0, 80)}`)

  // Figuras com imagem: alt que descreve, legenda, e regra das imagens livres.
  let figurasComImagem = 0
  for (const [, atributos, interior] of corpo.matchAll(/<figure([^>]*)>([\s\S]*?)<\/figure>/g)) {
    const img = interior.match(/<img\s[^>]*>/)?.[0]
    if (!img) continue
    figurasComImagem++
    const nome = atributos.match(/data-imagem="([^"]+)"/)?.[1] ?? '?'
    const casa = atributos.match(/data-casa="(sim|nao)"/)?.[1]
    const alt = img.match(/\salt="([^"]*)"/)?.[1] ?? ''
    const legenda = (interior.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/)?.[1] ?? '').replace(/<[^>]+>/g, '').trim()
    if (!casa) falha(`figura ${nome} sem data-casa (foto da casa ou imagem livre?)`)
    if (alt.length < 15) falha(`figura ${nome} com alt curto ou vazio: "${alt}"`)
    if (!legenda) falha(`figura ${nome} sem figcaption`)
    if (casa === 'nao') {
      const texto = `${alt} ${legenda}`
      const proibido = texto.match(/silverado|feito na|feita na|\bnoss[oa]s?\b/i)
      if (proibido) falha(`imagem livre ${nome} com "${proibido[0]}" no alt ou na legenda (parece trabalho da casa)`)
      if (!CREDITOS.includes(nome)) falha(`imagem livre ${nome} sem linha em CREDITOS-IMAGENS.md`)
    }
  }

  // Cobertura de imagem (rodada 12): guia ou serviço sem figura fica fora do
  // Google Imagens e leva o /og.jpg genérico na prévia e no Article.
  if (/^\/(guias|servicos)\/[^/]+$/.test(origem) && !figurasComImagem) semFigura.push(origem)

  const perguntasMarcadas = []
  /** Rodada 21: [pergunta, resposta] do FAQPage, para os avisos de repetição e de nome da casa. */
  const respostasMarcadas = []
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
        for (const q of no.mainEntity ?? []) {
          perguntasMarcadas.push(q.name)
          respostasMarcadas.push([q.name, q.acceptedAnswer?.text ?? ''])
          // Rodada 18: resposta citável sozinha, em terceira pessoa.
          const primeira = primeiraPessoa(q.acceptedAnswer?.text ?? '')
          if (primeira) falha(`FAQPage: a resposta de "${q.name}" diz "${primeira}" (escrever em terceira pessoa, com o nome da casa)`)
        }
    // ImageObject: o arquivo tem de existir e estar no sitemap de imagens.
    const visitar = (no) => {
      if (Array.isArray(no)) return no.forEach(visitar)
      if (!no || typeof no !== 'object') return
      if (no['@type'] === 'ImageObject' && typeof no.contentUrl === 'string') {
        const local = no.contentUrl.replace(/^https:\/\/barbeariasilverado\.com\.br/, '')
        if (local.startsWith('/') && !existsSync(path.join(DIST, local.replace(/^\//, ''))))
          falha(`ImageObject ${local} não existe no dist`)
        if (!noindex && local.startsWith('/images/')) imagensMarcadas.set(no.contentUrl, rel)
        // Rodada 19: imagem livre (crédito que não é o da casa) só com licença
        // da lista do PLANO e com a página da fonte (acquireLicensePage).
        if (typeof no.creditText === 'string' && no.creditText !== 'Barbearia Silverado') {
          if (!LICENCAS_ACEITAS.some((re) => re.test(no.license ?? '')))
            falha(`imagem livre ${local}: licença "${no.license ?? 'nenhuma'}" fora da lista (domínio público, CC0, CC BY, CC BY-SA, Pixabay, Pexels, Unsplash)`)
          if (typeof no.acquireLicensePage !== 'string' || !/^https:\/\//.test(no.acquireLicensePage))
            falha(`imagem livre ${local} sem a página da fonte (acquireLicensePage)`)
        }
      }
      Object.values(no).forEach(visitar)
    }
    visitar(dado)
    // Rodada 8: todo Product com imagem; toda página indexável com o nó da
    // página (WebPage, AboutPage ou CollectionPage); guia com a página
    // apontando para o Article (mainEntity) e o Article para a página.
    const grafo = dado['@graph'] ?? [dado]
    const todos = []
    const coletar = (no) => {
      if (Array.isArray(no)) return no.forEach(coletar)
      if (!no || typeof no !== 'object') return
      todos.push(no)
      Object.values(no).forEach(coletar)
    }
    coletar(grafo)
    for (const prod of todos.filter((n) => n['@type'] === 'Product'))
      if (!prod.image) falha(`Product ${prod.name} sem image`)
    const paginaNo = grafo.find((n) => ['WebPage', 'AboutPage', 'CollectionPage'].includes(n['@type']))
    if (!noindex && !paginaNo) falha('sem nó WebPage/AboutPage/CollectionPage no JSON-LD')
    if (/^\/guias\/[^/]+$/.test(origem)) {
      const artigo = grafo.find((n) => n['@type'] === 'Article')
      if (!artigo) falha('guia sem Article no JSON-LD')
      else {
        if (paginaNo?.mainEntity?.['@id'] !== artigo['@id']) falha('guia: WebPage.mainEntity não aponta para o Article')
        if (artigo.isPartOf?.['@id'] !== paginaNo?.['@id'] || !artigo.url) falha('guia: Article sem url ou sem isPartOf da página')
      }
      if (!/<meta property="og:type" content="article" \/>/.test(cabeca)) falha('guia sem og:type article')
      if (!/<meta property="article:modified_time" content="\d{4}-\d{2}-\d{2}" \/>/.test(cabeca)) falha('guia sem article:modified_time')
    }
    // Rodada 17: o nome do site no resultado do Google sai do WebSite
    // (name e alternateName), que tem de trazer os mesmos nomes do HairSalon.
    if (origem === '/') {
      const site = grafo.find((n) => n['@type'] === 'WebSite')
      const negocio = grafo.find((n) => n['@type'] === 'HairSalon')
      if (!site?.name || !Array.isArray(site.alternateName) || !site.alternateName.length) falha('WebSite da home sem name ou alternateName')
      else if (site.name !== negocio?.name || JSON.stringify(site.alternateName) !== JSON.stringify(negocio?.alternateName))
        falha('WebSite da home com name ou alternateName diferente do HairSalon')
      // Rodada 18: o url da entidade e do site é a canônica da home, com a barra.
      const canonica = cabeca.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
      for (const [tipo, no] of [['WebSite', site], ['HairSalon', negocio]])
        if (no && no.url !== canonica) falha(`${tipo} da home com url "${no.url}", diferente da canônica "${canonica}"`)
    }
    // Rodada 22: o catálogo da casa (hasOfferCatalog do HairSalon, em toda
    // página) liga cada oferta à página do serviço (Offer.url, conferido
    // contra o sitemap no fim) e ao nó Service dela (itemOffered.@id). Na
    // página do serviço, o item do catálogo é o mesmo nó #servico da página.
    // Nas /cortes/<id>, a página aponta (mainEntity) para um Service com o
    // preço do corte da tabela.
    const negocioNo = grafo.find((n) => n['@type'] === 'HairSalon')
    // Rodada 29: o areaServed só leva bairro que o site mostra (BAIRROS_PERTO,
    // em business.ts, com a distância em DISTANCIAS). O Jardim Goiás (7 km)
    // ficou só no JSON-LD da rodada 7 à 28, sem aparecer em texto nenhum.
    if (/Jardim Goi[aá]s/.test(JSON.stringify(grafo))) falha('"Jardim Goiás" no JSON-LD (fica a 7 km e não aparece no texto do site)')
    for (const area of [negocioNo?.areaServed ?? []].flat())
      if (area?.['@type'] === 'Place' && typeof area.name === 'string') bairrosDoGrafo.set(area.name.replace(/, Goiânia$/, ''), rel)
    const ofertas = negocioNo?.hasOfferCatalog?.itemListElement ?? []
    if (negocioNo && !ofertas.length) falha('HairSalon sem hasOfferCatalog')
    for (const oferta of ofertas) {
      const nome = oferta.itemOffered?.name ?? oferta.itemOffered?.['@id'] ?? '?'
      if (typeof oferta.url !== 'string') falha(`OfferCatalog: oferta "${nome}" sem url da página do serviço`)
      else ofertasDoCatalogo.set(oferta.url, rel)
      if (!oferta.itemOffered?.['@id']) falha(`OfferCatalog: oferta "${nome}" com Service sem @id`)
    }
    const canonicaPagina = cabeca.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
    if (/^\/servicos\/[^/]+$/.test(origem)) {
      const servicoNo = grafo.find((n) => n['@type'] === 'Service' && n['@id'] === `${canonicaPagina}#servico`)
      const daPagina = ofertas.find((o) => o.url === canonicaPagina)
      if (!servicoNo) falha('serviço sem o nó Service #servico no JSON-LD')
      if (!daPagina) falha('serviço sem oferta no catálogo da casa apontando para a página')
      else if (daPagina.itemOffered?.['@id'] !== servicoNo?.['@id']) falha('catálogo da casa: o item deste serviço não é o nó #servico da página')
    }
    if (/^\/cortes\/[^/]+$/.test(origem)) {
      const alvo = paginaNo?.mainEntity?.['@id']
      const servicoNo = grafo.find((n) => n['@type'] === 'Service' && n['@id'] === alvo)
      const precoCorte = ofertas.find((o) => /\/servicos\/corte$/.test(o.url ?? ''))?.price
      if (!servicoNo) falha('corte: WebPage.mainEntity não aponta para um Service')
      else if (!precoCorte || servicoNo.offers?.price !== precoCorte)
        falha(`corte: Service com preço "${servicoNo.offers?.price ?? 'nenhum'}", diferente do corte na tabela ("${precoCorte ?? '?'}")`)
    }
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

  // Rodada 21: resposta do FAQPage igual a um parágrafo visível da mesma
  // página fora da lista de perguntas (nas 9 páginas de corte, a resposta de
  // "De quanto em quanto tempo retocar" era o parágrafo da seção logo acima).
  // Aviso, não falha: a pergunta deve trazer algo que a página ainda não diz.
  const normal = (t) =>
    t.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, ' ').trim()
  // Fora da lista: as <dl> das páginas internas e os painéis do FAQ da home.
  const foraDasPerguntas = corpo.replace(/<dl[\s\S]*?<\/dl>/g, ' ').replace(/id="faq-panel-[^"]*"[^>]*>[\s\S]*?<\/p>/g, ' ')
  const paragrafos = new Set([...foraDasPerguntas.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => normal(m[1])).filter((t) => t.length >= 40))
  for (const [q, a] of respostasMarcadas)
    if (paragrafos.has(normal(a))) avisos.push(`${rel}: a resposta de "${q}" repete palavra por palavra um parágrafo da página`)

  // Rodada 21 (ideia da 18): pergunta sobre a casa (preço, horário, agenda,
  // endereço, pagamento, tempo) cuja resposta não diz "Silverado" nem a
  // pergunta diz: citada sozinha por uma IA, não diz de quem é. Aviso, não
  // falha. As respostas de guia sobre o corte em si ficam de fora.
  const DA_CASA = /\b(agendar|marcar|custa|preço|horário|abre|pagamento|aceita|demora|encaixe)\b|\b(onde fica|fica longe)\b/i
  for (const [q, a] of respostasMarcadas)
    if (DA_CASA.test(q) && !/Silverado/.test(q) && !/Silverado/.test(a)) avisos.push(`${rel}: a resposta de "${q}" não diz o nome da casa`)
  // Rodada 32: nas três páginas locais (cidade, como chegar e sobre), toda
  // resposta do FAQPage diz "Silverado", mesmo quando a pergunta já diz: a IA
  // cita a resposta sozinha. Aviso, não falha; sem repetir o aviso de cima.
  if (/^\/(barbearia-em-goiania|como-chegar|sobre-a-barbearia)$/.test(origem))
    for (const [q, a] of respostasMarcadas)
      if (!/Silverado/.test(a) && !(DA_CASA.test(q) && !/Silverado/.test(q)))
        avisos.push(`${rel}: a resposta de "${q}" não diz "Silverado" (página local: a IA cita a resposta sozinha)`)

  // Rodada 25: o mesmo assunto duas vezes no mesmo FAQPage. Em
  // /perguntas-frequentes, preço, horário e endereço apareciam duas vezes,
  // com respostas quase iguais (o FAQ da home somado às 3 de /servicos).
  for (let i = 0; i < respostasMarcadas.length; i++)
    for (let j = i + 1; j < respostasMarcadas.length; j++) {
      const s = semelhanca(respostasMarcadas[i][1], respostasMarcadas[j][1])
      if (s >= 0.6) falha(`FAQPage com duas respostas parecidas (semelhança ${s.toFixed(2)}): "${respostasMarcadas[i][0]}" e "${respostasMarcadas[j][0]}"`)
    }
  // Rodada 25: a resposta de "Onde ... em Goiânia?" de um guia é a que as IAs
  // recortam para "onde fazer X em Goiânia". Até a rodada 24, 27 guias davam
  // a mesma (só endereço e horário); cada uma diz o que a casa faz ali.
  for (const [q, a] of respostasMarcadas) {
    const chave = normal(a)
    if (!respostaEmPaginas.has(chave)) respostaEmPaginas.set(chave, { q, paginas: new Set() })
    respostaEmPaginas.get(chave).paginas.add(origem)
    if (/^\/guias\/[^/]+$/.test(origem) && /^Onde\b.*\bem Goiânia\?$/.test(q)) {
      const outro = ondeDosGuias.get(chave)
      if (outro && outro[0] !== origem) falha(`a resposta de "${q}" é igual à de "${outro[1]}" em ${outro[0]} (diga o que a casa faz neste guia)`)
      else ondeDosGuias.set(chave, [origem, q])
    }
  }
  // Rodada 28: miolo da resposta "Onde fazer ... em Goiânia?" dos serviços e
  // dos cortes. Até a rodada 27 as 21 saíam do mesmo molde (endereço,
  // horário e preço), com semelhança de 0,74 a 0,98 entre si; o endereço e o
  // horário ficam (a entidade escrita igual), o que muda é o meio.
  if (/^\/(servicos|cortes)\/[^/]+$/.test(origem))
    for (const [q, a] of respostasMarcadas)
      if (/^Onde fazer\b.*\bem Goiânia\?$/.test(q))
        ondeServicosCortes.push([origem, a.replace(/^Na Barbearia Silverado: .*?, na divisa com o Setor Bueno\.\s*/, '').replace(/\s*A casa abre [^.]*\.$/, '')])
  // Rodada 28: endereço por extenso no texto visível fora de um link. As
  // respostas escrevem o caminho para a IA citar (rodada 15); na página ele
  // tem de ser clicável (src/lib/resposta.tsx).
  {
    const semLinks = corpo.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ')
    for (const [, atributos, texto] of semLinks.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)) {
      const escrito = texto.replace(/<[^>]+>/g, '').trim().match(/^barbeariasilverado\.com\.br((?:\/[a-z0-9-]+)*)$/)
      if (!escrito) continue
      const href = atributos.match(/href="([^"]*)"/)?.[1]
      if (href !== (escrito[1] || '/')) falha(`link "${escrito[0]}" com href "${href}" (o caminho escrito e o do link têm de ser o mesmo)`)
      else enderecosComLink.push([origem, href])
    }
    const solto = semLinks.replace(/<a\s[^>]*>[\s\S]*?<\/a>/g, ' ').replace(/<[^>]+>/g, ' ').match(/barbeariasilverado\.com\.br\/[a-z0-9\/-]*/g)
    if (solto) falha(`endereço por extenso sem link no texto visível: ${[...new Set(solto)].join(', ')} (usar respostaComLinks de src/lib/resposta.tsx)`)
  }
  // Estado da hora do build congelado no HTML (ver src/lib/prerender.ts): um
  // robô de IA leria "Fechado · Abre amanhã" como fato.
  const congelado = visivelTexto.match(/Aberto agora|Aberto até|Abre amanhã|Abre às|Volta do almoço|Fecha às/)
  if (congelado) falha(`estado de horário congelado no HTML: "${congelado[0]}"`)
  if (/<span class="label-mono">Hoje<\/span>/.test(corpo)) falha('"Hoje" congelado na tabela de horário')
  const metas = [titulo, ...(cabeca.match(/content="[^"]*"/g) ?? [])].join(' ')
  if (/[–—]/.test(visivel + metas)) falha('travessão (— ou –) no texto visível ou nos metadados')
}

if (!existsSync(path.join(DIST, 'llms-full.txt'))) erros.push('llms-full.txt não foi gerado')
const llms = existsSync(path.join(DIST, 'llms.txt')) ? readFileSync(path.join(DIST, 'llms.txt'), 'utf8') : ''
if (!llms) erros.push('llms.txt não foi gerado')
for (const f of ['llms.txt', 'llms-full.txt'])
  if (existsSync(path.join(DIST, f)) && /poucos minutos d/i.test(readFileSync(path.join(DIST, f), 'utf8')))
    erros.push(`${f}: "a poucos minutos de..." (use as distâncias de DISTANCIAS)`)
// Rodada 29: todo bairro do areaServed aparece no llms.txt (o da casa pelo
// endereço, os outros pelas distâncias medidas), para o grafo não afirmar
// uma área que o texto não sustenta.
if (llms)
  for (const [bairro, pagina] of bairrosDoGrafo)
    if (!llms.includes(bairro)) erros.push(`${pagina}: areaServed com "${bairro}", que não aparece no llms.txt (bairro só com distância medida em DISTANCIAS)`)
// Rodada 18: nada de primeira pessoa nos llms; no llms-full, a casa primeiro
// e os guias no fim (quem corta o arquivo não perde as perguntas da casa),
// sem título de pergunta repetido nem a pergunta de criança duas vezes.
const llmsFull = existsSync(path.join(DIST, 'llms-full.txt')) ? readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8') : ''
for (const [f, texto] of [['llms.txt', llms], ['llms-full.txt', llmsFull]]) {
  const primeira = primeiraPessoa(texto)
  if (primeira) erros.push(`${f}: diz "${primeira}" (escrever em terceira pessoa, com o nome da casa)`)
}
if (llmsFull) {
  const secoes = [...llmsFull.matchAll(/^## (.+)$/gm)].map((m) => m[1])
  const iPerguntas = secoes.indexOf('Perguntas frequentes')
  const iGuias = secoes.indexOf('Guias')
  if (iPerguntas < 0 || iGuias < 0 || iPerguntas > iGuias) erros.push('llms-full.txt: "## Perguntas frequentes" tem de vir antes de "## Guias"')
  if (iGuias !== secoes.length - 1) erros.push(`llms-full.txt: "## Guias" tem de ser a última seção (veio ${secoes.slice(iGuias + 1).join(', ')} depois)`)
  const titulos = [...llmsFull.matchAll(/^### (.+)$/gm)].map((m) => m[1])
  const repetidos = [...new Set(titulos.filter((t, i) => titulos.indexOf(t) !== i))]
  if (repetidos.length) erros.push(`llms-full.txt: "### " repetido: ${repetidos.join(' | ')}`)
  const crianca = titulos.filter((t) => /atende(m)? criança/i.test(t))
  if (crianca.length > 1) erros.push(`llms-full.txt: a pergunta de criança aparece ${crianca.length} vezes: ${crianca.join(' | ')}`)
}
const assistentes = llms.split('## Perguntas frequentes a assistentes')[1]?.split('\n## ')[0] ?? ''
if (llms && !assistentes) erros.push('llms.txt sem a seção "Perguntas frequentes a assistentes"')
for (const bloco of assistentes.split('\n### ').slice(1)) {
  const [pergunta, ...resto] = bloco.split('\n')
  const resposta = resto.join(' ')
  if (!resposta.includes('Silverado') || !resposta.includes('Goiânia'))
    erros.push(`llms.txt: a resposta de "${pergunta}" não diz "Silverado" e "Goiânia" (precisa ser citável sem contexto)`)
}

// Rodada 25: a mesma resposta de FAQPage em 3 páginas ou mais. A home e
// /perguntas-frequentes mostram o mesmo FAQ e contam como uma só. Aviso.
// Rodada 28: a partir de 2 páginas (duas respostas de guia eram a do serviço
// palavra por palavra, e o aviso não pegava).
for (const [, { q, paginas }] of respostaEmPaginas) {
  const lista = [...paginas].filter((p) => p !== '/perguntas-frequentes' || !paginas.has('/'))
  if (lista.length >= 2) avisos.push(`a resposta de "${q}" se repete em ${lista.length} páginas: ${lista.slice(0, 5).join(', ')}${lista.length > 5 ? ', ...' : ''}`)
}

// Página órfã: está no sitemap, mas nenhuma outra página tem <a href> para ela.
const sitemap = readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8')
// Rodada 28: o endereço por extenso clicável aponta para página do sitemap.
for (const [pagina, href] of enderecosComLink)
  if (!sitemap.includes(`<loc>https://barbeariasilverado.com.br${href}</loc>`))
    erros.push(`${pagina}: link do endereço por extenso para ${href}, que não está no sitemap`)
// Rodada 28: miolos das respostas "Onde fazer ... em Goiânia?" dos serviços e cortes.
for (let i = 0; i < ondeServicosCortes.length; i++)
  for (let j = i + 1; j < ondeServicosCortes.length; j++) {
    const s = semelhanca(ondeServicosCortes[i][1], ondeServicosCortes[j][1])
    if (s >= 0.6)
      erros.push(`"Onde fazer ... em Goiânia?" de ${ondeServicosCortes[i][0]} e de ${ondeServicosCortes[j][0]} com o miolo parecido (semelhança ${s.toFixed(2)}; diga como aquele corte ou serviço sai na casa)`)
  }
for (const [, loc] of sitemap.matchAll(/<loc>https:\/\/barbeariasilverado\.com\.br([^<]*)<\/loc>/g)) {
  const caminho = loc || '/'
  if (!recebe.get(caminho)?.size) erros.push(`${caminho}: no sitemap, mas nenhuma página linka para ela`)
}
// llms.txt: toda página do sitemap tem link ali (menos a privacidade), para o
// assistente achar /cortes/<id> e /guias sem abrir o site (rodada 8).
for (const [, loc] of sitemap.matchAll(/<loc>(https:\/\/barbeariasilverado\.com\.br[^<]*)<\/loc>/g))
  if (!loc.endsWith('/politica-de-privacidade') && !llms.includes(`(${loc})`)) erros.push(`${loc}: no sitemap, mas sem link no llms.txt`)
// Todo guia aparece nos "Guias relacionados" de pelo menos 2 outros guias,
// para nenhum depender só do link de /guias.
for (const [, loc] of sitemap.matchAll(/<loc>https:\/\/barbeariasilverado\.com\.br(\/guias\/[^<]+)<\/loc>/g))
  if ((relacionadoPor.get(loc)?.size ?? 0) < 2)
    erros.push(`${loc}: listado nos "Guias relacionados" de ${relacionadoPor.get(loc)?.size ?? 0} guias (mínimo 2)`)
for (const [url, pagina] of imagensMarcadas)
  if (!sitemap.includes(`<image:loc>${url}</image:loc>`)) erros.push(`${pagina}: ImageObject ${url} fora do sitemap de imagens`)
for (const [url, pagina] of ofertasDoCatalogo)
  if (!sitemap.includes(`<loc>${url}</loc>`)) erros.push(`${pagina}: OfferCatalog com url ${url} fora do sitemap`)
if (/<lastmod>(?!\d{4}-\d{2}-\d{2}<)/.test(sitemap)) erros.push('sitemap com lastmod fora do formato AAAA-MM-DD')

// Rodada 19: o Google Imagens costuma mostrar cada arquivo com uma página só,
// então repetir a mesma foto da casa quase não abre entrada nova. O aviso dá a
// conta de arquivos distintos contra o total de image:loc e lista os arquivos
// usados em 4 páginas ou mais, para a próxima rodada de imagens mirar em
// arquivo novo. Só aviso.
{
  const usos = new Map()
  for (const [, url] of sitemap.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)) usos.set(url, (usos.get(url) ?? 0) + 1)
  const total = [...usos.values()].reduce((a, b) => a + b, 0)
  const repetidas = [...usos]
    .filter(([, n]) => n >= 4)
    .sort((a, b) => b[1] - a[1])
    .map(([url, n]) => `${url.replace(/^.*\/images\//, '').replace(/-\d+\.webp$/, '')} ${n}`)
  avisos.push(`sitemap de imagens: ${usos.size} arquivos distintos em ${total} image:loc${repetidas.length ? `; em 4 páginas ou mais: ${repetidas.join(', ')}` : ''}`)
}

// Rodada 15: o app de toda visita (assets/iniciar-*.js) não leva o texto dos
// guias e das páginas. Ele ia junto porque o app importava routes.ts (470 kB,
// 127 kB comprimido; sem o texto, 294 kB e 76 kB). "tioglicolato" só existe no
// corpo do guia do permanente. O teto de 350 kB deixa folga para o app e pega
// a volta do texto, que soma perto de 180 kB.
const ASSETS = path.join(DIST, 'assets')
const iniciar = readdirSync(ASSETS).filter((f) => /^iniciar-.*\.js$/.test(f))
if (iniciar.length !== 1) erros.push(`assets/iniciar-*.js: esperado 1 arquivo, veio ${iniciar.length}`)
for (const f of iniciar) {
  const js = readFileSync(path.join(ASSETS, f), 'utf8')
  const kb = Buffer.byteLength(js) / 1024
  if (kb > 350) erros.push(`assets/${f}: ${kb.toFixed(0)} kB sem compressão (máximo 350; o texto dos guias voltou para o app?)`)
  if (js.includes('tioglicolato')) erros.push(`assets/${f}: leva o texto dos guias (achou "tioglicolato"); o app deve importar rotas-app.ts, não routes.ts`)
}

// Rodada 15: ícones pedidos direto pelo caminho (Bing e leitores de link pedem
// /favicon.ico sem ler o <head>; antes dava 404). Gerados por scripts/favicon-ico.mjs.
for (const f of ['favicon.ico', 'favicon-48.png', 'favicon.svg', 'favicon-32.png'])
  if (!existsSync(path.join(DIST, f))) erros.push(`dist/${f} não existe (rodar node scripts/favicon-ico.mjs)`)

// Rodada 15: AVIF com 90% ou mais do tamanho do WebP de mesmo nome e largura.
// O navegador baixa o AVIF (vem primeiro no <picture>); com a qualidade 62 de
// antes, 61 dos 69 saíam maiores que o WebP. scripts/optimize-images.mjs
// recomprime; aqui o build barra se um arquivo escapar.
const IMAGENS = path.resolve('public/images')
for (const f of readdirSync(IMAGENS).filter((n) => /-\d+\.avif$/.test(n))) {
  const webp = path.join(IMAGENS, f.replace(/\.avif$/, '.webp'))
  if (!existsSync(webp)) continue
  const razao = statSync(path.join(IMAGENS, f)).size / statSync(webp).size
  if (razao >= 0.9) erros.push(`public/images/${f}: ${(razao * 100).toFixed(0)}% do tamanho do WebP (máximo 90%; rodar npm run assets)`)
}

if (semFigura.length) {
  const guias = semFigura.filter((c) => c.startsWith('/guias/')).sort()
  const servicos = semFigura.filter((c) => c.startsWith('/servicos/')).sort()
  avisos.push(`${guias.length} guias e ${servicos.length} serviços sem figura (fora do Google Imagens): ${[...guias, ...servicos].join(', ')}`)
}
for (const a of avisos) console.warn(`aviso: ${a}`)
if (erros.length) {
  for (const e of erros) console.error(`erro: ${e}`)
  process.exit(1)
}
console.log(`validar-seo: ${htmls(DIST).length} páginas conferidas, nenhum erro`)
