import { BUSINESS, SERVICES } from './business.ts'
import { caminhoImagem, eIlustracao, type Figura, medidas } from './figuras.ts'
import { figurasDoGuia, GUIAS, type Guia } from './guias.ts'
import { PAGINAS_CORTE, PAGINAS_SERVICO, precoTexto } from './paginas.ts'
import { buscarRota, type Og, rotaConhecida, type Route } from './rotas-base.ts'

/**
 * As rotas do site, com os metadados de cada uma.
 *
 * Quem lê este arquivo é o build: o `vite.config.ts` (HTML estático por rota,
 * sitemap, JSON-LD por seo.ts) e os scripts. Ele não toca em `window` nem
 * importa nada de DOM.
 *
 * O app NÃO importa este arquivo (rodada 15 de SEO, 01/01/2027): importando,
 * o texto inteiro dos guias e das páginas (guias.ts e paginas.ts, que dão
 * título, descrição e og:image) ia junto no iniciar.js, cerca de 44% dele
 * comprimido, baixado até por quem só abre a home. O app recebe a mesma lista,
 * pronta e sem o texto, pelo módulo virtual do vite.config.ts (rotas-app.ts).
 *
 * Por que HTML por rota, e não só trocar o `document.title` no cliente: as
 * páginas /agendar e /produtos são destino de anúncio pago. O robô do Google Ads
 * avalia a página de destino, e um leitor de link (WhatsApp, Instagram) lê só o
 * HTML inicial — nenhum dos dois executa a aplicação inteira antes de decidir
 * o que mostrar.
 */

export type { ArquivoDePagina, Og, Route } from './rotas-base.ts'
export { arquivoDaRota, canonicalFor, NAO_ENCONTRADA } from './rotas-base.ts'

/** og:image a partir de uma imagem de /images (o WebP na maior largura). */
export function ogDe(imagem: string, alt: string): Og {
  const { largura, altura } = medidas(imagem)
  return { src: caminhoImagem(imagem), alt, largura, altura }
}

const ogDaFigura = (f: Figura): Og => ogDe(f.imagem, f.alt)

/**
 * Prévia do guia: a foto escolhida em `foto` (rodada 1: mullet e degradê),
 * senão a primeira figura do guia. Sem figura, /og.jpg.
 */
function ogDoGuia(g: Guia): Og | undefined {
  const figuras = figurasDoGuia(g)
  if (g.foto) {
    const f = figuras.find((x) => x.imagem === g.foto)
    return ogDe(g.foto, f?.alt ?? `${g.h1}: foto de corte feito na ${BUSINESS.name}`)
  }
  return figuras[0] ? ogDaFigura(figuras[0]) : undefined
}

/**
 * Conversões de "visualização de página" da conta, uma por rota.
 *
 * ┌─ COMO CONFERIR SE ESTÃO NA PÁGINA CERTA ────────────────────────────────┐
 * │ Google Ads → Metas → Conversões → clique na ação → "Configuração da     │
 * │ tag" → "Instalar a tag manualmente". O rótulo aparece dentro do         │
 * │ send_to, depois da barra. Compare com a lista abaixo.                   │
 * └─────────────────────────────────────────────────────────────────────────┘
 *
 * O mapeamento veio da ordem de criação (a ação sem número é a mais antiga),
 * porque o e-mail de configuração não diz qual rótulo é de qual meta. Se
 * estiver trocado, é uma linha aqui — nada mais no site depende disso.
 *
 * Vale dizer o que estas conversões NÃO são: sinal de otimização. Elas
 * disparam por visitar a página, e quem clicou no anúncio sempre visita — a
 * taxa é 100% e o Google não aprende nada com isso. Elas servem só para ver o
 * tráfego separado por página de destino, e devem ficar marcadas como
 * **secundárias** no Ads. A conversão principal é o clique no WhatsApp
 * (ver CONVERSIONS em lib/analytics.ts).
 */
const PAGEVIEW = {
  home: 'l1coCLmH4OIcELqWhMFE', // "Visualização de página"
  agendar: 'skq4CMXF0eIcELqWhMFE', // "Visualização de página (1)"
  loja: 'hQSYCP2w0uIcELqWhMFE', // "Visualização de página (2)"
} as const

export const ROUTES: Route[] = [
  {
    path: '/',
    title: 'Barbearia Jardim América e Setor Bueno, Goiânia · Silverado',
    description:
      'Barbearia clássica no Jardim América, Goiânia: corte na tesoura, degradê e barba na navalha. Corte R$ 47. Seg a sáb, 9h às 19h. Agende pelo WhatsApp.',
    adsConversion: PAGEVIEW.home,
  },
  {
    path: '/agendar',
    title: 'Agendar horário · Barbearia Silverado, Goiânia',
    description:
      'Escolha o serviço, o dia e a hora, e a mensagem chega pronta no WhatsApp da Barbearia Silverado. Corte R$ 47, corte + barba R$ 80. Jardim América, Goiânia.',
    adsConversion: PAGEVIEW.agendar,
  },
  {
    path: '/produtos',
    title: 'Produtos: pomadas, minoxidil e óleo · Barbearia Silverado',
    description:
      'Pomadas Vision e Infinity, minoxidil manipulado 5%, derma roller e óleo de barba Classe A, com preço fechado, na Silverado, Jardim América, Goiânia.',
    adsConversion: PAGEVIEW.loja,
  },
  {
    path: '/loja',
    title: 'Produtos: pomadas, minoxidil e óleo · Barbearia Silverado',
    description:
      'Pomadas Vision e Infinity, minoxidil manipulado 5%, derma roller e óleo de barba Classe A, com preço fechado, na Silverado, Jardim América, Goiânia.',
    adsConversion: PAGEVIEW.loja,
    canonical: '/produtos',
  },
  {
    path: '/servicos',
    // Preço no título (rodada 10 de SEO); o ":" mantém a trilha do JSON-LD
    // como "Serviços e preços" (seo.ts corta no primeiro ":").
    title: `Serviços e preços: corte ${precoTexto(SERVICES.find((s) => s.id === 'corte')!)} em Goiânia · Silverado`,
    description:
      // Rodada 21: preços de SERVICES, não escritos à mão.
      `Tabela de serviços e preços da Barbearia Silverado no Jardim América, Goiânia: corte ${precoTexto(SERVICES.find((s) => s.id === 'corte')!)}, barba ${precoTexto(SERVICES.find((s) => s.id === 'barba')!)}, corte + barba ${precoTexto(SERVICES.find((s) => s.id === 'corte-barba')!)}, sobrancelha, pintura e mais.`,
    // Rodada 19: prévia com foto da casa (corte e barba), no lugar do /og.jpg.
    og: ogDe('cliente-degrade', 'Cliente na cadeira da Barbearia Silverado, com degradê e barba recém-feitos'),
  },
  ...PAGINAS_SERVICO.map((p) => ({
    path: p.path,
    title: p.titulo,
    description: limitar(p.descricao),
    // Rodada 26: só foto da casa vira prévia de serviço. A micrografia do
    // fio (botox e selagem) confundiria na prévia do WhatsApp; fica o /og.jpg.
    // Rodada 33: o esquema do pezinho é da casa, mas não é foto de trabalho:
    // também fica o /og.jpg.
    ...(p.figura?.casa && !eIlustracao(p.figura) ? { og: ogDaFigura(p.figura) } : {}),
  })),
  {
    path: '/cortes',
    title: 'Tipos de corte masculino: nomes e fotos · Silverado, Goiânia',
    // Rodada 17: "com nome e foto", o degradê com V e o preço (a busca é
    // "tipos de corte masculino nomes e fotos"). Sem número de cortes.
    description: `Tipos de corte masculino com nome e foto: degradê, low, mid e skin fade, degradê com V, militar, social, americano e mullet. Corte ${precoTexto(SERVICES[0])} em Goiânia.`,
    // Rodada 19: prévia com a foto do primeiro corte da grade, no lugar do /og.jpg.
    og: ogDe('corte-degrade', `Corte degradê masculino feito na ${BUSINESS.name}, em Goiânia`),
  },
  ...PAGINAS_CORTE.map((p) => ({
    path: p.path,
    title: p.titulo,
    description: limitar(p.descricao),
    og: ogDe(p.corte.image, p.corte.alt),
  })),
  {
    path: '/guias',
    title: 'Guias de corte, barba e cabelo masculino · Silverado',
    description:
      'Tipos de degradê, mullet, flow, cortes clássicos, tipos de barba, cabelo longo e de quanto em quanto tempo cortar, explicados por uma barbearia de Goiânia.',
  },
  ...GUIAS.map((g) => ({
    path: g.path,
    title: g.titulo,
    description: g.descricao,
    ...(ogDoGuia(g) ? { og: ogDoGuia(g) } : {}),
  })),
  {
    path: '/perguntas-frequentes',
    title: 'Perguntas frequentes · Barbearia Silverado, Goiânia',
    description:
      'Preço do corte, horário, se precisa agendar, onde fica, formas de pagamento: as respostas diretas sobre a Barbearia Silverado, no Jardim América.',
  },
  {
    path: '/barbearia-em-goiania',
    title: 'Onde cortar cabelo masculino em Goiânia · Silverado',
    description:
      'Barbearia em Goiânia para degradê, fade, social e barba, com acabamento na navalha. Corte R$ 47, seg a sáb. Na divisa do Jardim América com o Setor Bueno.',
  },
  {
    path: '/sobre-a-barbearia',
    title: 'Sobre a Barbearia Silverado: barbearia clássica em Goiânia',
    description:
      'Quem é a Barbearia Silverado: barbearia clássica do Lucas no Jardim América, Goiânia. O que faz, o que não faz, endereço, horário, telefone e preços.',
  },
  {
    path: '/como-chegar',
    title: 'Barbearia perto do Setor Bueno e da Videira · Silverado',
    description:
      'A Barbearia Silverado fica na Avenida C-4, 73, na divisa do Jardim América com o Setor Bueno, a 300 metros da Igreja Videira Bueno. Veja o caminho no mapa.',
  },
  {
    path: '/politica-de-privacidade',
    title: 'Política de privacidade · Barbearia Silverado',
    description:
      'Como a Barbearia Silverado trata dados neste site: o que é coletado, quais serviços de terceiros são acionados e como exercer seus direitos pela LGPD.',
  },
]

export const HOME = ROUTES[0]

/** Meta description cabe em ~160 caracteres; corta na última palavra inteira. */
function limitar(texto: string, max = 155): string {
  if (texto.length <= max) return texto
  return `${texto.slice(0, texto.lastIndexOf(' ', max - 1)).replace(/[,.:;]$/, '')}.`
}

/** Devolve a rota correspondente, ou a de 404 se o endereço não existir. */
export function routeFor(pathname: string): Route {
  return buscarRota(ROUTES, pathname)
}

/** `true` quando o endereço corresponde a uma página real. */
export function isKnownRoute(pathname: string): boolean {
  return rotaConhecida(ROUTES, pathname)
}
