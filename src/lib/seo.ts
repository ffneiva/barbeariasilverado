import { BUSINESS, CUTS, FAQ, GOOGLE_PERFIL_KG, PRODUCTS, SCHEDULE, SERVICES, type Product } from './business.ts'
import { AUTORIA_CASA, caminhoImagem, imageObject, medidas } from './figuras.ts'
import { figurasDoGuia, GUIAS } from './guias.ts'
import { PAGINAS_CORTE, PAGINAS_SERVICO, PERGUNTAS_CHEGAR, PERGUNTAS_CORTES, PERGUNTAS_GERAIS, PERGUNTAS_GOIANIA, PERGUNTAS_SERVICOS, PERGUNTAS_SOBRE, type Pergunta } from './paginas.ts'
import { canonicalFor, routeFor } from './routes.ts'

/**
 * JSON-LD para o Google entender que isto é uma barbearia física em Goiânia.
 *
 * `HairSalon` é o tipo mais específico do schema.org para o ramo e herda de
 * LocalBusiness — é ele que alimenta o painel lateral da busca, o "aberto agora"
 * e o botão de rota. Serviço, FAQ e site entram como nós irmãos no mesmo @graph
 * para que o Google resolva as referências entre eles.
 *
 * Uma regra atravessa o arquivo inteiro: **um nó só é emitido na rota que
 * mostra aquele conteúdo**. Marcar FAQ numa página sem FAQ é violação explícita
 * das diretrizes de dados estruturados, e o custo não é teórico — é a página
 * perder a elegibilidade a resultado rico.
 */

const ID_NEGOCIO = `${BUSINESS.url}/#barbearia`

/** Caminho da página do serviço (/servicos/<id>), se ele tiver uma. */
function paginaDoServico(id: string): string | undefined {
  return PAGINAS_SERVICO.find((p) => p.servico.id === id)?.path
}

/**
 * O barbeiro e dono, pelo primeiro nome, como aparece nos guias e nas
 * avaliações do Google ("Lucas", "Luca"). Liga a casa a uma pessoa, que é
 * como os assistentes de IA descrevem uma barbearia de bairro. O nome completo
 * fica só na razão social (legalName), que já está no rodapé de toda página.
 */
const BARBEIRO = {
  '@type': 'Person',
  '@id': `${BUSINESS.url}/sobre-a-barbearia#lucas`,
  name: 'Lucas',
  jobTitle: 'Barbeiro',
  worksFor: { '@id': ID_NEGOCIO },
  knowsAbout: ['Corte masculino na tesoura', 'Cabelo longo masculino', 'Barba na navalha', 'Cortes clássicos masculinos'],
}

/** Rotas que renderizam a seção de produtos (ver App.tsx e pages/Loja.tsx). */
const ROTAS_COM_PRODUTOS = new Set(['/', '/produtos', '/loja'])

/**
 * Um produto como o Google espera ler.
 *
 * O erro crítico que o Search Console apontava nos seis produtos ("Especifique
 * offers, review ou aggregateRating") nascia de um detalhe de aninhamento: os
 * produtos moravam dentro do `hasOfferCatalog` do salão, como `itemOffered` de
 * uma Offer, e o preço ficava na Offer **de fora**. O validador de Product lê o
 * nó Product isolado — e ali, de fato, não havia preço nenhum.
 *
 * Aqui o Product carrega a própria oferta. `InStoreOnly` descreve a verdade: o
 * preço é firme, mas a venda é no balcão, não pelo site.
 */
function produtoJsonLd(product: Product) {
  // Âncora do próprio card (ver sections/Products.tsx), não da seção. Uma URL
  // que leva ao item exato é o que o Google espera em `Offer.url` — e de quebra
  // dá um link para mandar no WhatsApp quando alguém pergunta o preço de um.
  const url = `${BUSINESS.url}/produtos#${product.id}`

  return {
    '@type': 'Product',
    '@id': `${BUSINESS.url}/produtos#produto-${product.id}`,
    name: `${product.name} ${product.size}`,
    description: product.description,
    sku: product.id,
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    // A foto do card (a mesma do sitemap de imagens). Sem ela o Google acusa
    // "image ausente", campo obrigatório de listagem de produto (rodada 8).
    ...(product.image
      ? {
          image: {
            '@type': 'ImageObject',
            contentUrl: `${BUSINESS.url}${caminhoImagem(product.image)}`,
            width: medidas(product.image).largura,
            height: medidas(product.image).altura,
            caption: `${product.name} ${product.size}`,
          },
        }
      : {}),
    offers: {
      '@type': 'Offer',
      url,
      price: product.price.toFixed(2),
      priceCurrency: 'BRL',
      availability: 'https://schema.org/InStoreOnly',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': ID_NEGOCIO },
      areaServed: { '@type': 'City', name: 'Goiânia' },
    },
  }
}

/**
 * Nós extras de cada rota.
 *
 * A home carrega o perfil do negócio inteiro; /agendar e /loja ganham o que é
 * específico delas. Duas coisas em jogo:
 *
 * · **BreadcrumbList** diz ao Google que a página é filha da home. Sem isso,
 *   /agendar e /loja aparecem na busca como URLs soltas, sem a trilha que
 *   ajuda a entender a estrutura do site.
 *
 * · **ItemList de produtos** transforma seis itens com preço em entidades que o
 *   Google consegue ler — em vez de um bloco de texto onde ele teria que
 *   adivinhar o que é nome e o que é valor.
 */
function nosDaRota(caminho: string) {
  const rota = routeFor(caminho)

  const produtos = ROTAS_COM_PRODUTOS.has(rota.path)
    ? [
        {
          '@type': 'ItemList',
          '@id': `${BUSINESS.url}/produtos#produtos`,
          name: 'Produtos à venda na Barbearia Silverado',
          numberOfItems: PRODUCTS.length,
          itemListOrder: 'https://schema.org/ItemListUnordered',
          itemListElement: PRODUCTS.map((product, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            item: produtoJsonLd(product),
          })),
        },
      ]
    : []

  // Home: o nó da página, como nas demais (rodada 8). A foto principal é a do
  // cliente na cadeira, a primeira foto da casa na home e no sitemap.
  if (rota.path === '/') {
    const foto = 'cliente-degrade'
    return [
      {
        '@type': 'WebPage',
        '@id': `${BUSINESS.url}/#pagina`,
        url: `${BUSINESS.url}/`,
        name: rota.title,
        description: rota.description,
        inLanguage: 'pt-BR',
        isPartOf: { '@id': `${BUSINESS.url}/#site` },
        about: { '@id': ID_NEGOCIO },
        primaryImageOfPage: { '@id': `${BUSINESS.url}/#foto` },
      },
      {
        '@type': 'ImageObject',
        '@id': `${BUSINESS.url}/#foto`,
        contentUrl: `${BUSINESS.url}${caminhoImagem(foto)}`,
        width: medidas(foto).largura,
        height: medidas(foto).altura,
        caption: 'Cliente na cadeira da Barbearia Silverado, com degradê e barba recém-feitos',
        ...AUTORIA_CASA,
      },
      ...produtos,
    ]
  }

  const trilha = {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalFor(rota)}#trilha`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${BUSINESS.url}/` },
      { '@type': 'ListItem', position: 2, name: rota.title.split('·')[0].split(':')[0].trim(), item: canonicalFor(rota) },
    ],
  }

  // Páginas de conteúdo: cada uma marca o que mostra (serviço com preço,
  // corte com foto, perguntas abertas na tela).
  const url = canonicalFor(rota)
  const pagina = (extra: Record<string, unknown> = {}) => ({
    '@type': 'WebPage',
    '@id': `${url}#pagina`,
    url,
    name: rota.title,
    description: rota.description,
    inLanguage: 'pt-BR',
    isPartOf: { '@id': `${BUSINESS.url}/#site` },
    about: { '@id': ID_NEGOCIO },
    breadcrumb: { '@id': `${url}#trilha` },
    ...extra,
  })
  // /produtos (e /loja, que tem canônica para /produtos): a página é a lista.
  if (rota.path === '/produtos' || rota.path === '/loja')
    return [trilha, pagina({ '@type': 'CollectionPage', mainEntity: { '@id': `${BUSINESS.url}/produtos#produtos` } }), ...produtos]

  const faq = (itens: Pergunta[]) => ({
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: itens.map((p) => ({ '@type': 'Question', name: p.q, acceptedAnswer: { '@type': 'Answer', text: p.a } })),
  })
  const trilha3 = (meio: [string, string], fim: string) => ({
    '@type': 'BreadcrumbList',
    '@id': `${url}#trilha`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${BUSINESS.url}/` },
      { '@type': 'ListItem', position: 2, name: meio[0], item: `${BUSINESS.url}${meio[1]}` },
      { '@type': 'ListItem', position: 3, name: fim, item: url },
    ],
  })

  const ps = PAGINAS_SERVICO.find((p) => p.path === rota.path)
  if (ps) {
    const s = ps.servico
    // Foto da casa em "Como é feito", quando o serviço tem uma (paginas.ts).
    const foto = ps.figura ? imageObject(ps.figura, `${url}#foto`) : undefined
    return [
      trilha3(['Serviços', '/servicos'], s.name),
      pagina({ mainEntity: { '@id': `${url}#servico` }, ...(foto ? { primaryImageOfPage: { '@id': `${url}#foto` } } : {}) }),
      ...(foto ? [foto] : []),
      {
        '@type': 'Service',
        '@id': `${url}#servico`,
        name: s.name,
        serviceType: s.name,
        description: ps.detalhe,
        url,
        ...(foto ? { image: { '@id': `${url}#foto` } } : {}),
        provider: { '@id': ID_NEGOCIO },
        areaServed: { '@type': 'City', name: 'Goiânia' },
        ...(s.price !== null && {
          offers: {
            '@type': 'Offer',
            url,
            priceCurrency: 'BRL',
            ...(s.fromPrice
              ? { priceSpecification: { '@type': 'PriceSpecification', minPrice: s.price.toFixed(2), priceCurrency: 'BRL' } }
              : { price: s.price.toFixed(2) }),
            seller: { '@id': ID_NEGOCIO },
          },
        }),
      },
      faq(ps.perguntas),
    ]
  }

  const pc = PAGINAS_CORTE.find((p) => p.path === rota.path)
  if (pc) {
    // Rodada 22: o corte como serviço da casa, com o preço do corte da tabela
    // (o mesmo que o lead mostra). Antes a página só tinha WebPage, foto e
    // FAQ, e o preço existia só no texto.
    const servicoCorte = SERVICES.find((s) => s.id === 'corte')
    return [
      trilha3(['Cortes', '/cortes'], pc.corte.name),
      pagina({ mainEntity: { '@id': `${url}#servico` }, primaryImageOfPage: { '@id': `${url}#foto` } }),
      {
        '@type': 'Service',
        '@id': `${url}#servico`,
        name: pc.h1,
        serviceType: 'Corte de cabelo masculino',
        description: pc.lead,
        url,
        image: { '@id': `${url}#foto` },
        // O serviço "Corte" da tabela, que o catálogo da casa descreve nesta página.
        ...(paginaDoServico('corte') ? { isRelatedTo: { '@id': `${BUSINESS.url}${paginaDoServico('corte')}#servico` } } : {}),
        provider: { '@id': ID_NEGOCIO },
        areaServed: { '@type': 'City', name: 'Goiânia' },
        ...(servicoCorte?.price != null && {
          offers: {
            '@type': 'Offer',
            url,
            price: servicoCorte.price.toFixed(2),
            priceCurrency: 'BRL',
            seller: { '@id': ID_NEGOCIO },
          },
        }),
      },
      {
        '@type': 'ImageObject',
        '@id': `${url}#foto`,
        contentUrl: `${BUSINESS.url}${caminhoImagem(pc.corte.image)}`,
        width: medidas(pc.corte.image).largura,
        height: medidas(pc.corte.image).altura,
        // Rodada 19: a legenda descreve o que a foto mostra (o mesmo alt da página).
        caption: pc.corte.alt,
        ...AUTORIA_CASA,
      },
      faq(pc.perguntas),
    ]
  }

  if (rota.path === '/servicos') {
    return [
      trilha,
      pagina(),
      {
        '@type': 'ItemList',
        '@id': `${url}#lista`,
        name: 'Serviços da Barbearia Silverado',
        itemListElement: PAGINAS_SERVICO.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${BUSINESS.url}${p.path}`,
          name: p.servico.name,
        })),
      },
      faq(PERGUNTAS_SERVICOS),
    ]
  }

  if (rota.path === '/cortes') {
    // Rodada 19: as 9 fotos da grade no JSON-LD (ImageObject da casa), a
    // primeira como imagem principal da página, e cada item da lista com a foto.
    const fotos = PAGINAS_CORTE.map((p) => ({
      '@type': 'ImageObject',
      '@id': `${url}#foto-${p.corte.id}`,
      contentUrl: `${BUSINESS.url}${caminhoImagem(p.corte.image)}`,
      width: medidas(p.corte.image).largura,
      height: medidas(p.corte.image).altura,
      caption: p.corte.alt,
      ...AUTORIA_CASA,
    }))
    return [
      trilha,
      pagina({ primaryImageOfPage: { '@id': `${url}#foto-${PAGINAS_CORTE[0].corte.id}` } }),
      ...fotos,
      {
        '@type': 'ItemList',
        '@id': `${url}#lista`,
        name: 'Cortes feitos na Barbearia Silverado',
        itemListElement: PAGINAS_CORTE.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${BUSINESS.url}${p.path}`,
          name: p.corte.name,
          image: { '@id': `${url}#foto-${p.corte.id}` },
        })),
      },
      faq(PERGUNTAS_CORTES),
    ]
  }

  if (rota.path === '/guias') {
    return [
      trilha,
      pagina(),
      {
        '@type': 'ItemList',
        '@id': `${url}#lista`,
        name: 'Guias da Barbearia Silverado',
        itemListElement: GUIAS.map((g, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${BUSINESS.url}${g.path}`,
          name: g.h1,
        })),
      },
    ]
  }

  const guia = GUIAS.find((g) => g.path === rota.path)
  if (guia) {
    const figuras = figurasDoGuia(guia)
    const imagens = figuras.map((f, i) => imageObject(f, `${url}#figura-${i + 1}`))
    return [
      trilha3(['Guias', '/guias'], guia.h1),
      pagina({
        mainEntity: { '@id': `${url}#artigo` },
        ...(imagens.length ? { primaryImageOfPage: { '@id': `${url}#figura-1` } } : {}),
      }),
      ...imagens,
      {
        '@type': 'Article',
        '@id': `${url}#artigo`,
        headline: guia.h1,
        description: guia.descricao,
        inLanguage: 'pt-BR',
        url,
        isPartOf: { '@id': `${url}#pagina` },
        mainEntityOfPage: url,
        datePublished: guia.publicado,
        dateModified: guia.atualizado ?? guia.publicado,
        // As figuras que aparecem no guia (fotos da casa e imagens livres com
        // crédito e licença); sem figura, a imagem de prévia do site.
        image: imagens.length
          ? imagens.map((_, i) => ({ '@id': `${url}#figura-${i + 1}` }))
          : {
              '@type': 'ImageObject',
              contentUrl: `${BUSINESS.url}/og.jpg`,
              width: 1200,
              height: 630,
            },
        author: { '@id': ID_NEGOCIO },
        publisher: { '@id': ID_NEGOCIO },
      },
      faq(guia.perguntas),
    ]
  }

  if (rota.path === '/barbearia-em-goiania') return [trilha, pagina(), faq(PERGUNTAS_GOIANIA)]

  if (rota.path === '/perguntas-frequentes') return [trilha, pagina(), faq(PERGUNTAS_GERAIS)]

  // A ficha da casa: AboutPage cujo assunto principal é o próprio negócio.
  if (rota.path === '/sobre-a-barbearia')
    return [trilha, pagina({ '@type': 'AboutPage', mainEntity: { '@id': ID_NEGOCIO } }), faq(PERGUNTAS_SOBRE)]

  if (rota.path === '/como-chegar') return [trilha, pagina(), faq(PERGUNTAS_CHEGAR)]

  if (rota.path === '/agendar') {
    return [
      trilha,
      {
        '@type': 'WebPage',
        '@id': `${canonicalFor(rota)}#pagina`,
        url: canonicalFor(rota),
        name: rota.title,
        description: rota.description,
        inLanguage: 'pt-BR',
        isPartOf: { '@id': `${BUSINESS.url}/#site` },
        about: { '@id': ID_NEGOCIO },
        breadcrumb: { '@id': `${canonicalFor(rota)}#trilha` },
        // Declara que daqui se marca horário, e por qual canal. É o que
        // permite ao Google entender a página como ponto de agendamento.
        potentialAction: {
          '@type': 'ReserveAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `https://wa.me/${BUSINESS.whatsapp}`,
            inLanguage: 'pt-BR',
            actionPlatform: [
              'https://schema.org/DesktopWebPlatform',
              'https://schema.org/MobileWebPlatform',
            ],
          },
          result: { '@type': 'Reservation', name: 'Horário na Barbearia Silverado' },
          provider: { '@id': ID_NEGOCIO },
        },
      },
    ]
  }

  if (rota.path === '/politica-de-privacidade') return [trilha, pagina()]

  return [trilha]
}

export function buildJsonLd(caminho = '/') {
  const rota = routeFor(caminho)

  const openingHoursSpecification = SCHEDULE.flatMap((day, index) =>
    day.shifts.map((shift) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: `https://schema.org/${
        ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][index]
      }`,
      opens: shift.open,
      closes: shift.close,
    })),
  )

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'HairSalon',
        '@id': ID_NEGOCIO,
        // schema.org não tem um tipo "barbearia"; HairSalon é o mais próximo.
        // O identificador do Wikidata desfaz a ambiguidade e liga o negócio à
        // entidade "barbershop" no grafo de conhecimento do Google.
        additionalType: 'https://www.wikidata.org/wiki/Q1075443',
        name: BUSINESS.name,
        // O segundo nome é o da ficha no Google Maps: o mesmo nome nos dois
        // lugares ajuda buscadores e IAs a tratar site e ficha como uma casa só.
        alternateName: [BUSINESS.shortName, BUSINESS.nomeNoGoogle],
        legalName: BUSINESS.legal.razaoSocial,
        taxID: BUSINESS.legal.cnpj,
        employee: BARBEIRO,
        slogan: BUSINESS.tagline,
        description: BUSINESS.description,
        // Rodada 18: igual à canônica da home (com a barra), como os @id.
        url: `${BUSINESS.url}/`,
        // E.164 legível: +55 62 99857-5858.
        telephone: `+${BUSINESS.whatsapp.slice(0, 2)} ${BUSINESS.whatsapp.slice(2, 4)} ${BUSINESS.whatsapp.slice(4, 9)}-${BUSINESS.whatsapp.slice(9)}`,
        email: BUSINESS.email,
        image: [
          `${BUSINESS.url}/og.jpg`,
          `${BUSINESS.url}/images/cliente-degrade.jpg`,
          ...CUTS.slice(0, 3).map((c) => `${BUSINESS.url}/images/${c.image}-1280.webp`),
        ],
        logo: `${BUSINESS.url}/images/logo-wordmark.png`,
        priceRange: 'R$ 15 a R$ 105',
        currenciesAccepted: 'BRL',
        paymentAccepted: 'Pix, Dinheiro, Cartão de débito, Cartão de crédito',
        address: {
          '@type': 'PostalAddress',
          // Com o bairro, como no rodapé, no llms.txt e na ficha do Maps: sem
          // ele, o JSON-LD era o único lugar com o endereço sem o Jardim América.
          streetAddress: `${BUSINESS.address.street}, ${BUSINESS.address.district}`,
          addressLocality: BUSINESS.address.city,
          addressRegion: BUSINESS.address.state,
          postalCode: BUSINESS.address.zip,
          addressCountry: BUSINESS.address.country,
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: BUSINESS.geo.lat,
          longitude: BUSINESS.geo.lng,
        },
        hasMap: BUSINESS.mapsLink,
        openingHoursSpecification,
        // Perfil do Google pelo identificador estável (kgmid), não pelo link
        // curto de compartilhar, que é um redirecionamento.
        sameAs: [BUSINESS.instagram, BUSINESS.threads, GOOGLE_PERFIL_KG],
        // O bairro entra junto com a cidade: quase toda busca que importa aqui
        // é "barbearia + bairro", e "Goiânia" sozinho é largo demais para dizer
        // alguma coisa sobre uma barbearia de rua.
        areaServed: [
          { '@type': 'City', name: 'Goiânia' },
          { '@type': 'Place', name: 'Jardim América, Goiânia' },
          { '@type': 'Place', name: 'Setor Bueno, Goiânia' },
          { '@type': 'Place', name: 'Nova Suíça, Goiânia' },
          { '@type': 'Place', name: 'Setor Marista, Goiânia' },
          { '@type': 'Place', name: 'Setor Oeste, Goiânia' },
          { '@type': 'Place', name: 'Jardim Goiás, Goiânia' },
        ],
        // Os termos que o cliente digita e que a página de fato cobre. Sai da
        // lista de serviços para não virar uma segunda fonte de verdade que
        // envelhece sozinha.
        knowsAbout: [
          ...SERVICES.map((service) => service.name),
          'Degradê',
          'Fade',
          'Acabamento na navalha',
          'Corte de cabelo masculino',
          'Pigmentação de barba',
          'Corte masculino na tesoura',
          'Cabelo longo masculino',
          'Barba na navalha',
          'Cortes clássicos masculinos',
        ],
        knowsLanguage: 'pt-BR',
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Serviços da Barbearia Silverado',
          itemListElement: SERVICES.map((service) => ({
            '@type': 'Offer',
            // Rodada 22: cada oferta liga à página do serviço (url) e ao nó
            // Service daquela página (@id), em vez de um Service anônimo. Na
            // própria página do serviço o item vira só a referência, para o
            // nó #servico dela (com o "Como é feito") não ganhar uma segunda
            // description.
            ...(paginaDoServico(service.id) ? { url: `${BUSINESS.url}${paginaDoServico(service.id)}` } : {}),
            itemOffered: paginaDoServico(service.id) === rota.path
              ? { '@id': `${BUSINESS.url}${rota.path}#servico` }
              : {
                  '@type': 'Service',
                  ...(paginaDoServico(service.id)
                    ? { '@id': `${BUSINESS.url}${paginaDoServico(service.id)}#servico`, url: `${BUSINESS.url}${paginaDoServico(service.id)}` }
                    : {}),
                  name: service.name,
                  description: service.description,
                  serviceType: service.name,
                  provider: { '@id': ID_NEGOCIO },
                },
            ...(service.price !== null && {
              price: service.price.toFixed(2),
              priceCurrency: 'BRL',
              // A tabela marca a selagem como piso; o schema tem um campo
              // próprio para isso, e usá-lo evita anunciar um preço que pode subir.
              ...(service.fromPrice
                ? {
                    priceSpecification: {
                      '@type': 'PriceSpecification',
                      minPrice: service.price.toFixed(2),
                      priceCurrency: 'BRL',
                    },
                  }
                : {}),
            }),
          })),
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${BUSINESS.url}/#site`,
        url: `${BUSINESS.url}/`,
        name: BUSINESS.name,
        // Rodada 17: o Google monta o nome do site no resultado pelo WebSite
        // (name e alternateName). Os mesmos nomes do HairSalon, sem nome novo.
        alternateName: [BUSINESS.shortName, BUSINESS.nomeNoGoogle],
        inLanguage: 'pt-BR',
        publisher: { '@id': ID_NEGOCIO },
      },
      // FAQ e galeria de cortes só na home, que é a única página que os mostra.
      ...(rota.path === '/'
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${BUSINESS.url}/#faq`,
              mainEntity: FAQ.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: { '@type': 'Answer', text: item.a },
              })),
            },
            {
              '@type': 'ImageGallery',
              '@id': `${BUSINESS.url}/#cortes`,
              name: 'Cortes feitos na Barbearia Silverado',
              associatedMedia: CUTS.map((cut) => ({
                '@type': 'ImageObject',
                name: cut.name,
                caption: cut.blurb,
                // Só existem as versões otimizadas (o .jpg nunca foi publicado).
                contentUrl: `${BUSINESS.url}/images/${cut.image}-1280.webp`,
                url: `${BUSINESS.url}/cortes/${cut.id}`,
                ...AUTORIA_CASA,
              })),
            },
          ]
        : []),
      ...nosDaRota(caminho),
    ],
  }
}
