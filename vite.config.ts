import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { buildJsonLd } from './src/lib/seo.ts'
import { ROUTES, NAO_ENCONTRADA, arquivoDaRota, canonicalFor } from './src/lib/routes.ts'
import { BUSINESS, CUTS, PRODUCTS } from './src/lib/business.ts'
import { caminhoImagem } from './src/lib/figuras.ts'
import { figurasDoGuia, GUIAS } from './src/lib/guias.ts'
import { PAGINAS_SERVICO } from './src/lib/paginas.ts'
import { gerarLlmsFullTxt, gerarLlmsTxt } from './src/lib/llms.ts'

/**
 * Injeta o JSON-LD no index.html em tempo de build.
 *
 * O schema é derivado de src/lib/business.ts — a mesma fonte que alimenta a
 * página —, então preço, horário e endereço não podem divergir entre o que o
 * visitante lê e o que o Google indexa. E como a injeção acontece no build, o
 * dado chega estático no HTML, sem depender de o crawler executar JavaScript.
 */
function jsonLdPlugin(): Plugin {
  return {
    name: 'silverado-jsonld',
    transformIndexHtml(_html, ctx) {
      // O painel (/painel) é página interna: sem dados estruturados.
      if (ctx.path.includes('painel')) return []
      return [
        {
          tag: 'script',
          attrs: { type: 'application/ld+json' },
          children: JSON.stringify(buildJsonLd()),
          injectTo: 'head',
        },
      ]
    },
  }
}

/**
 * Módulo virtual `virtual:silverado-rotas`: a lista das rotas para o app.
 *
 * O app (src/lib/rotas-app.ts) precisa de caminho, título, descrição,
 * canônica, noindex e conversão do Ads de cada rota. Importando routes.ts
 * direto, o texto inteiro dos guias e das páginas ia junto no iniciar.js
 * (de 418 kB na rodada 8 a 470 kB na 14, cerca de 44% dele comprimido), e
 * toda visita, inclusive à home, baixava e processava os 37 guias. No build
 * o módulo sai como JSON já calculado, só com esses campos; o texto fica no
 * arquivo da página (Conteudo), que só as internas pedem (rodada 15 de SEO,
 * 01/01/2027). No `npm run dev` ele reexporta routes.ts, para editar um guia
 * sem reiniciar o servidor.
 */
function rotasDoAppPlugin(): Plugin {
  const ID = 'virtual:silverado-rotas'
  const RESOLVIDO = `\0${ID}`
  let build = false
  return {
    name: 'silverado-rotas-do-app',
    configResolved(config) {
      build = config.command === 'build'
    },
    resolveId(id) {
      return id === ID ? RESOLVIDO : undefined
    },
    load(id) {
      if (id !== RESOLVIDO) return undefined
      if (!build) return `export { ROUTES as default } from '/src/lib/routes.ts'`
      const leves = ROUTES.map((r) => ({
        path: r.path,
        title: r.title,
        description: r.description,
        adsConversion: r.adsConversion,
        noindex: r.noindex,
        canonical: r.canonical,
      }))
      return `export default ${JSON.stringify(leves)}`
    },
  }
}

/**
 * Gera um HTML estático por rota, a partir do index.html já construído.
 *
 * Sem isto, /agendar e /loja seriam servidos com o mesmo `<head>` da home: o
 * mesmo título, a mesma description, a mesma canonical. Três consequências
 * concretas — o robô do Google Ads avalia a página de destino e veria conteúdo
 * genérico; o Search Console acusaria títulos duplicados; e o link colado no
 * WhatsApp mostraria a prévia errada.
 *
 * O truque é barato: o app continua sendo uma SPA (mesmo bundle, mesmo CSS),
 * só o `<head>` muda por arquivo. Cada rota vira `dist/<rota>/index.html`, e
 * uma CloudFront Function reescreve a URL sem extensão para esse caminho.
 */
function perRouteHtmlPlugin(): Plugin {
  return {
    name: 'silverado-rotas-estaticas',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (!index || index.type !== 'asset') return
      const base = String(index.source)
      const preloads = modulePreloads(bundle, base)

      // A rota de 404 entra junto: vira dist/404.html, que a distribuição
      // serve com status 404 de verdade (ver CustomErrorResponses no
      // aws-setup.sh). É o que separa "página inexistente" de *soft 404*.
      for (const route of [...ROUTES, NAO_ENCONTRADA]) {
        if (route.path === '/') continue

        const html = base
          .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(route.title)}</title>`)
          .replace(
            /(<meta\s+name="description"\s+content=")[^"]*(")/,
            `$1${escapeHtml(route.description)}$2`,
          )
          .replace(
            /(<link rel="canonical" href=")[^"]*(")/,
            `$1${canonicalFor(route)}$2`,
          )
          .replace(
            /(<meta property="og:title" content=")[^"]*(")/,
            `$1${escapeHtml(route.title)}$2`,
          )
          .replace(
            /(<meta property="og:url" content=")[^"]*(")/,
            `$1${canonicalFor(route)}$2`,
          )
          .replace(
            /(<meta name="twitter:title" content=")[^"]*(")/,
            `$1${escapeHtml(route.title)}$2`,
          )
          // Faltavam: a prévia no WhatsApp de /agendar e /produtos mostrava a
          // descrição da home.
          .replace(
            /(<meta\s+property="og:description"\s+content=")[^"]*(")/,
            `$1${escapeHtml(route.description)}$2`,
          )
          .replace(
            /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,
            `$1${escapeHtml(route.description)}$2`,
          )
          .replace(
            /(<meta property="og:image" content=")[^"]*(")/,
            `$1${BUSINESS.url}${route.og?.src ?? '/og.jpg'}$2`,
          )
          // Medidas e alt da prévia: antes ficavam os 1200x630 do /og.jpg
          // também nas páginas com foto própria.
          .replace(/(<meta property="og:image:width" content=")[^"]*(")/, `$1${route.og?.largura ?? 1200}$2`)
          .replace(/(<meta property="og:image:height" content=")[^"]*(")/, `$1${route.og?.altura ?? 630}$2`)
          .replace(
            /(<meta property="og:image:alt" content=")[^"]*(")/,
            `$1${route.og ? escapeHtml(route.og.alt) : 'Barbearia Silverado, o talento da lâmina'}$2`,
          )
          .replace(
            /(<meta name="twitter:image" content=")[^"]*(")/,
            `$1${BUSINESS.url}${route.og?.src ?? '/og.jpg'}$2`,
          )
          .replace(
            /(<meta name="robots" content=")[^"]*(")/,
            `$1${route.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}$2`,
          )
          // Dados estruturados próprios: trilha de navegação em todas as
          // rotas filhas, lista de produtos em /loja, ação de reserva em
          // /agendar. Sem isto as três páginas repetiriam o JSON-LD da home.
          .replace(
            /(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/,
            `$1${JSON.stringify(buildJsonLd(route.path))}$2`,
          )

        // Guias: og:type article, com as datas do próprio guia (as mesmas do
        // Article no JSON-LD e do lastmod do sitemap). As demais, website.
        const guia = GUIAS.find((g) => g.path === route.path)
        const comTipo = guia
          ? html.replace(
              /<meta property="og:type" content="website" \/>/,
              () =>
                `<meta property="og:type" content="article" />\n    <meta property="article:published_time" content="${guia.publicado}" />\n    <meta property="article:modified_time" content="${guia.atualizado ?? guia.publicado}" />`,
            )
          : html

        // Só nas rotas cujo topo aparece antes do JavaScript (data-pre
        // 'pagina'/'pagina1', ver scripts/prerender.mjs). Nas outras ela
        // disputaria banda com o app, que é quem pinta a primeira tela.
        const fonteMono = arquivoDaRota(route.path) === 'conteudo' || ['/agendar', '/produtos', '/loja'].includes(route.path)
        // Páginas internas: o app (iniciar) e o arquivo da página começam a
        // baixar junto com o HTML, e não em fila depois do site.js (ver
        // modulePreloads). A home fica como está: lá a primeira tela é o HTML.
        let comPreload = comTipo.replace(
          /(<link rel="modulepreload"[^>]*>|<script type="module"[^>]*><\/script>)/,
          (tag) => `${tag}${preloads(arquivoDaRota(route.path))}`,
        )
        // A fonte mono (trilha, rótulo acima do título, botões) chegava
        // depois da primeira pintura: o rótulo quebrava em 2 linhas na troca,
        // o cabeçalho crescia 16 px e o LCP ia para a montagem do React
        // (rodada 8). Na home ela fica como estava.
        if (fonteMono)
          comPreload = comPreload.replace(
            /(<link rel="preload" href="\/fonts\/inter-latin-300_700\.woff2"[^>]*>)/,
            (tag) => `${tag}\n    <link rel="preload" href="/fonts/jetbrains-mono-latin-400.woff2" as="font" type="font/woff2" crossorigin />`,
          )

        // O 404 fica na raiz como 404.html, que é o caminho apontado pelo
        // CustomErrorResponse da distribuição. As demais rotas viram
        // <rota>/index.html, alcançadas pela reescrita da CloudFront Function.
        this.emitFile({
          type: 'asset',
          fileName:
            route.path === '/404' ? '404.html' : `${route.path.replace(/^\//, '')}/index.html`,
          source: comPreload,
        })
      }
    },
  }
}

/**
 * <link rel="modulepreload"> do app e do arquivo da página, para as internas.
 *
 * Sem isto a rede ia em fila: HTML, site.js, iniciar.js (o app) e só então
 * Conteudo.js, cada um esperando o anterior rodar (rodada 8 de SEO,
 * 01/01/2027). Os nomes saem do próprio bundle, com hash; entram também os
 * imports estáticos de cada um, menos o que o HTML já pede.
 */
function modulePreloads(bundle: Record<string, { type: string }>, html: string) {
  type Chunk = { type: 'chunk'; fileName: string; facadeModuleId: string | null; imports: string[] }
  const chunks = Object.values(bundle).filter((c): c is Chunk => c.type === 'chunk') as Chunk[]
  const achar = (fim: RegExp) => {
    const c = chunks.find((x) => x.facadeModuleId && fim.test(x.facadeModuleId))
    if (!c) throw new Error(`modulePreloads: chunk ${fim} não encontrado no bundle`)
    return c
  }
  const porNome = new Map(chunks.map((c) => [c.fileName, c]))
  const arvore = (c: Chunk, lista: string[] = []) => {
    if (lista.includes(c.fileName)) return lista
    lista.push(c.fileName)
    for (const i of c.imports) {
      const dep = porNome.get(i)
      if (dep) arvore(dep, lista)
    }
    return lista
  }
  const app = arvore(achar(/[\\/]src[\\/]iniciar\.tsx$/))
  const paginas = {
    conteudo: arvore(achar(/[\\/]src[\\/]pages[\\/]Conteudo\.tsx$/)),
    loja: arvore(achar(/[\\/]src[\\/]pages[\\/]Loja\.tsx$/)),
    privacidade: arvore(achar(/[\\/]src[\\/]pages[\\/]Privacy\.tsx$/)),
  }
  return (arquivo: ReturnType<typeof arquivoDaRota>) => {
    const lista = [...new Set([...app, ...(arquivo ? paginas[arquivo] : [])])]
    return lista
      .filter((f) => !html.includes(`/${f}"`))
      .map((f) => `\n    <link rel="modulepreload" crossorigin href="/${f}">`)
      .join('')
  }
}

/**
 * Gera o sitemap.xml a partir das rotas, no build.
 *
 * Saem `loc`, `lastmod` e, nas páginas com foto da casa, `image:image`.
 * `priority` e `changefreq` estão no protocolo, mas o Google declara
 * publicamente que os ignora.
 *
 * `lastmod` é por página e diz quando o CONTEÚDO dela mudou:
 * · guias: a data escrita no próprio guia (`atualizado`, senão `publicado`);
 * · /guias: o dia em que entrou o guia mais novo da lista;
 * · demais rotas: o último commit que tocou os arquivos de onde aquela página
 *   tira o texto (git log -- <arquivos>).
 * Antes era a data do último commit do repositório para todas as URLs: um
 * commit só do painel marcava as 54 páginas como alteradas, e um sitemap que
 * diz isso toda semana é um sitemap que o Google aprende a desconsiderar.
 * O deploy.yml faz checkout com o histórico inteiro (fetch-depth: 0) para
 * isto funcionar no CI.
 *
 * Segunda etapa, no deploy (rodada 29 de SEO): serviços, cortes, home e
 * páginas fixas dividem business.ts, paginas.ts e Conteudo.tsx, então um
 * commit em um serviço dá a data do dia a todas. O scripts/lastmod-do-ar.py
 * roda no deploy.yml depois do indexnow-mudadas.py e devolve a data do ar a
 * toda página cujo HTML não mudou; a que mudou fica com a data do build (ou a
 * do deploy, se a do build for mais antiga). Os guias ficam com a data deles.
 * O `npm run build` local não faz essa etapa: o sitemap do dist local sai só
 * com as datas do git.
 */
const hoje = () => new Date().toISOString().slice(0, 10)

function dataGit(arquivos: string[] = []): string {
  try {
    const data = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...arquivos], { encoding: 'utf8' })
      .trim()
      .slice(0, 10)
    // Arquivo nunca commitado (ou build fora de um clone): data de hoje.
    return data || hoje()
  } catch {
    return hoje()
  }
}

/** Arquivos de onde sai o texto de cada grupo de páginas. */
const FONTES = {
  conteudo: ['src/lib/business.ts', 'src/lib/paginas.ts', 'src/pages/Conteudo.tsx'],
  home: ['src/lib/business.ts', 'src/sections'],
  agendar: ['src/lib/business.ts', 'src/pages/Agendar.tsx', 'src/lib/booking.ts', 'src/lib/hours.ts'],
  produtos: ['src/lib/business.ts', 'src/pages/Loja.tsx', 'src/sections/Products.tsx'],
  privacidade: ['src/pages/Privacy.tsx'],
}

function lastmodDe(caminho: string, cache: Map<string, string>): string {
  const git = (chave: keyof typeof FONTES) => {
    if (!cache.has(chave)) cache.set(chave, dataGit(FONTES[chave]))
    return cache.get(chave)!
  }
  const guia = GUIAS.find((g) => g.path === caminho)
  if (guia) return guia.atualizado ?? guia.publicado
  if (caminho === '/guias') return GUIAS.map((g) => g.publicado).sort().at(-1)!
  if (caminho === '/') return git('home')
  if (caminho === '/agendar') return git('agendar')
  if (caminho === '/produtos') return git('produtos')
  if (caminho === '/politica-de-privacidade') return git('privacidade')
  // Serviços, cortes, /servicos, /cortes, perguntas, como chegar, Goiânia.
  return git('conteudo')
}

/**
 * Imagens que aparecem na página: fotos da casa e dos produtos, e as figuras
 * dos guias e dos serviços (inclusive as imagens livres com crédito). A URL é
 * a mesma do contentUrl do JSON-LD.
 */
function imagensDe(caminho: string): string[] {
  const corte = (c: (typeof CUTS)[number]) => `/images/${c.image}-1280.webp`
  const produtos = [...new Set(PRODUCTS.flatMap((p) => (p.image ? [`/images/${p.image}-720.webp`] : [])))]
  if (caminho === '/')
    return ['/images/cliente-degrade-1440.webp', '/images/cliente-barba-1440.webp', ...CUTS.map(corte), ...produtos]
  if (caminho === '/cortes') return CUTS.map(corte)
  if (caminho === '/produtos') return produtos
  const c = CUTS.find((x) => `/cortes/${x.id}` === caminho)
  if (c) return [corte(c)]
  const g = GUIAS.find((x) => x.path === caminho)
  if (g) return [...new Set(figurasDoGuia(g).map((f) => caminhoImagem(f.imagem)))]
  const s = PAGINAS_SERVICO.find((x) => x.path === caminho)
  if (s?.figura) return [caminhoImagem(s.figura.imagem)]
  return []
}

function sitemapPlugin(): Plugin {
  return {
    name: 'silverado-sitemap',
    apply: 'build',
    generateBundle() {
      const cache = new Map<string, string>()
      const urls = ROUTES.filter((route) => !route.noindex && !route.canonical)
        .map((route) => {
          const imagens = imagensDe(route.path)
            .map((src) => `\n    <image:image>\n      <image:loc>${BUSINESS.url}${src}</image:loc>\n    </image:image>`)
            .join('')
          return `  <url>\n    <loc>${canonicalFor(route)}</loc>\n    <lastmod>${lastmodDe(route.path, cache)}</lastmod>${imagens}\n  </url>`
        })
        .join('\n')

      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`,
      })
    },
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * robots.txt, llms.txt e llms-full.txt gerados no build, da mesma fonte que a
 * página (business.ts / paginas.ts): preço e horário nunca divergem.
 *
 * Os robôs de IA são liberados de propósito: quem pergunta ao ChatGPT ou ao
 * Perplexity "barbearia no Jardim América" só recebe a Silverado como resposta
 * se o robô deles puder ler o site. O painel fica fora de tudo.
 */
function arquivosParaRobosPlugin(): Plugin {
  const IAS = [
    'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
    'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'meta-externalagent',
  ]
  return {
    name: 'silverado-robos',
    apply: 'build',
    generateBundle() {
      const robots = [
        '# Barbearia Silverado: buscadores e assistentes de IA são bem-vindos.',
        'User-agent: *',
        'Allow: /',
        'Disallow: /painel/',
        '',
        ...IAS.flatMap((ia) => [`User-agent: ${ia}`, 'Allow: /', 'Disallow: /painel/', '']),
        `Sitemap: ${BUSINESS.url}/sitemap.xml`,
        `# Resumo para IAs: ${BUSINESS.url}/llms.txt`,
        '',
      ].join('\n')
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: gerarLlmsTxt() })
      this.emitFile({ type: 'asset', fileName: 'llms-full.txt', source: gerarLlmsFullTxt() })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    rotasDoAppPlugin(),
    jsonLdPlugin(),
    perRouteHtmlPlugin(),
    sitemapPlugin(),
    arquivosParaRobosPlugin(),
  ],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    // O único chunk acima de 500 kB é o do three.js, e ele é carregado sob
    // demanda depois que a página já está interativa. O aviso padrão do Vite
    // aqui seria ruído — mas o teto continua existindo para pegar regressões.
    chunkSizeWarningLimit: 950,
    rollupOptions: {
      // Duas páginas: o site e o painel administrativo (/painel).
      input: {
        site: path.resolve(import.meta.dirname, 'index.html'),
        painel: path.resolve(import.meta.dirname, 'painel/index.html'),
      },
      output: {
        // O three.js NÃO entra aqui de propósito.
        //
        // Declará-lo como manualChunk o promove a chunk compartilhado, e o Vite
        // passa a emitir <link rel="modulepreload"> para ele no index.html — ou
        // seja, os ~890 kB seriam baixados no primeiro paint, exatamente o que o
        // lazy import do Hero existe para evitar. Deixando o Rollup decidir, o
        // three fica dentro do chunk dinâmico do BladeScene e só é buscado quando
        // a cena é realmente montada.
        //
        // O gsap é o oposto: é usado pela navegação e pelas revelações desde o
        // primeiro quadro, então isolá-lo num chunk estável melhora o cache entre
        // deploys (ele muda muito menos que o código do site).
        manualChunks(id) {
          if (id.includes('node_modules/gsap')) return 'gsap'
        },
      },
    },
  },
})
