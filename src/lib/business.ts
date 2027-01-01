/**
 * Fonte única de verdade do conteúdo do site.
 *
 * Tudo que a barbearia precisa mudar com frequência (preço, horário, serviço,
 * texto) mora aqui — nenhuma dessas informações fica espalhada pelos
 * componentes. Alterar um preço = editar uma linha e dar `git push`.
 */

export const BUSINESS = {
  name: 'Barbearia Silverado',
  shortName: 'Silverado',
  /** Nome da ficha no Google Maps (o "|" faz parte do nome da ficha). */
  nomeNoGoogle: 'Barbearia Silverado | Setor Bueno',
  tagline: 'O talento da lâmina',
  description:
    'Barbearia clássica no Jardim América, em Goiânia. Corte na tesoura, degradê, ' +
    'cabelo comprido e barba desenhada na navalha. Você explica o corte que quer e sai com ele. ' +
    'Agendamento pelo WhatsApp.',

  url: 'https://barbeariasilverado.com.br',

  phoneDisplay: '(62) 99857-5858',
  /** E.164 sem símbolos — formato exigido pelo wa.me */
  whatsapp: '5562998575858',
  email: 'barbeariasilverado@gmail.com',

  address: {
    street: 'Avenida C-4, nº 73, Qd. 490, Lt. 09',
    district: 'Jardim América',
    city: 'Goiânia',
    state: 'GO',
    zip: '74265-040',
    country: 'BR',
  },
  /** Coordenadas extraídas do perfil do Google Business */
  geo: { lat: -16.695983, lng: -49.283492 },
  mapsLink: 'https://www.google.com/maps/search/?api=1&query=-16.695983,-49.283492',
  mapsEmbed:
    'https://maps.google.com/maps?q=-16.695983,-49.283492&hl=pt-BR&z=17&output=embed',

  instagram: 'https://instagram.com/barbeariasilverado',
  instagramHandle: '@barbeariasilverado',
  threads: 'https://www.threads.net/@barbeariasilverado',

  /** MEI — CNAE 9602-5/01 (Cabeleireiros, manicure e pedicure) */
  legal: {
    cnpj: '68.366.916/0001-01',
    razaoSocial: '68.366.916 LUCAS HENRIQUE COSTA SILVA',
    regime: 'Microempreendedor Individual (MEI)',
    cnae: '9602-5/01, Cabeleireiros, manicure e pedicure',
  },
} as const

// ─────────────────────────────────────────────────────────────────────────────
// Horário de funcionamento
// ─────────────────────────────────────────────────────────────────────────────

export type Shift = { open: string; close: string }
/** Índice = dia da semana no padrão JS (0 = domingo). `null` = fechado. */
export type DaySchedule = { label: string; short: string; shifts: Shift[] }

export const SCHEDULE: DaySchedule[] = [
  { label: 'Domingo', short: 'Dom', shifts: [] },
  { label: 'Segunda-feira', short: 'Seg', shifts: [{ open: '09:00', close: '12:00' }, { open: '13:00', close: '19:00' }] },
  { label: 'Terça-feira', short: 'Ter', shifts: [{ open: '09:00', close: '12:00' }, { open: '13:00', close: '19:00' }] },
  { label: 'Quarta-feira', short: 'Qua', shifts: [{ open: '09:00', close: '12:00' }, { open: '13:00', close: '19:00' }] },
  { label: 'Quinta-feira', short: 'Qui', shifts: [{ open: '09:00', close: '12:00' }, { open: '13:00', close: '19:00' }] },
  { label: 'Sexta-feira', short: 'Sex', shifts: [{ open: '09:00', close: '12:00' }, { open: '13:00', close: '19:00' }] },
  { label: 'Sábado', short: 'Sáb', shifts: [{ open: '09:00', close: '12:00' }, { open: '13:00', close: '19:00' }] },
]

export const SCHEDULE_SUMMARY = [
  { days: 'Segunda a sábado', hours: '9h às 19h', lunch: 'almoço das 12h às 13h' },
  { days: 'Domingo', hours: 'Fechado', lunch: '' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Serviços
// ─────────────────────────────────────────────────────────────────────────────

export type Service = {
  id: string
  name: string
  description: string
  /** Preço em reais. `null` quando é sob consulta. */
  price: number | null
  /** Quando true, o preço é um piso ("a partir de"), como na tabela da parede. */
  fromPrice?: boolean
  /** Duração estimada em minutos — alimenta o gerador de horários do agendamento. */
  minutes: number
  highlight?: boolean
  tag?: string
}

/**
 * A tabela de serviços da parede, transcrita.
 *
 * `minutes` é estimativa da casa, não vem da tabela — ela existe só para o
 * agendador saber se o serviço cabe no que resta do turno. Errar dez minutos
 * aqui não muda o preço nem o atendimento; mudar o preço, sim.
 */
export const SERVICES: Service[] = [
  {
    id: 'corte',
    name: 'Corte',
    description:
      'Degradê, fade, social ou o modelo da foto que você trouxer. Máquina, tesoura e o contorno finalizado na navalha.',
    price: 47,
    minutes: 40,
    tag: 'Mais pedido',
    highlight: true,
  },
  {
    id: 'barba',
    name: 'Barba',
    description: 'Aparo, desenho no formato do seu rosto e acabamento com navalha aberta.',
    price: 47,
    minutes: 30,
    highlight: true,
  },
  {
    id: 'corte-barba',
    name: 'Corte + Barba',
    description:
      'Cabelo e barba na mesma sessão, os dois terminados na lâmina. Sai R$ 14 mais barato que separado.',
    price: 80,
    minutes: 70,
    tag: 'Melhor custo',
    highlight: true,
  },
  {
    id: 'pezinho',
    name: 'Acabamento pezinho',
    description: 'Manutenção do contorno entre um corte e outro.',
    price: 15,
    minutes: 15,
  },
  {
    id: 'sobrancelha',
    name: 'Sobrancelha',
    description: 'Alinhamento no traço natural: limpa o excesso sem tirar a sua expressão.',
    price: 15,
    minutes: 15,
  },
  // "Pintura", e não "pigmentação", de propósito.
  //
  // As duas palavras descrevem o mesmo serviço, mas atraem gente diferente:
  // quem procura "pigmentação" muitas vezes quer o pó que disfarça o degradê —
  // que a casa não faz, porque o degradê aqui sai com o efeito natural. Ninguém
  // chama o pó de "pintura", então o nome já separa o público sozinho. A
  // palavra "pigmentação" fica nas descrições e no FAQ, para não perder quem
  // busca por ela.
  {
    id: 'pintura-barba',
    name: 'Pintura de barba',
    description:
      'Tinta profissional para cobrir o branco e fechar as falhas da barba. É o que muita gente chama de pigmentação.',
    price: 25,
    minutes: 30,
  },
  {
    id: 'pintura-cabelo',
    name: 'Pintura de cabelo',
    description:
      'Cobre o branco e iguala a cor sem mexer no corte. Também chamada de pigmentação.',
    price: 25,
    minutes: 30,
  },
  {
    id: 'pintura-barba-cabelo',
    name: 'Pintura de barba e cabelo',
    description: 'As duas na mesma sessão, com a cor igualada na barba e no cabelo.',
    price: 40,
    minutes: 45,
  },
  {
    id: 'hidratacao',
    name: 'Hidratação capilar',
    description: 'Repõe o que o sol, o boné e a máquina tiram. Deixa o fio mais macio de manejar.',
    price: 35,
    minutes: 30,
  },
  {
    id: 'selagem',
    name: 'Selagem / Progressiva',
    description: 'Reduz o volume e alinha o fio. O valor final depende do comprimento do cabelo.',
    price: 105,
    fromPrice: true,
    minutes: 120,
  },
  {
    id: 'botox',
    name: 'Botox capilar',
    description: 'Preenche o fio danificado e devolve brilho, sem alisar.',
    price: 80,
    minutes: 90,
  },
  {
    id: 'depilacao',
    name: 'Depilação nariz e orelha',
    description: 'Cera quente, rápido e no fim do atendimento.',
    price: 25,
    minutes: 10,
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Cortes — os 9 modelos do cardápio
// ─────────────────────────────────────────────────────────────────────────────

export type Cut = {
  id: string
  name: string
  /** Slug do arquivo em /images (sem extensão) */
  image: string
  blurb: string
  /**
   * Alt da foto (rodada 19): o que a foto mostra, só com traços que se veem
   * nela (nada de "na tesoura" nem de altura que não aparece). Vale na grade de
   * /cortes, no topo de /cortes/<id>, na home, no og:image:alt e na legenda do
   * ImageObject.
   */
  alt: string
  /** Usado no filtro da galeria */
  family: 'Fade' | 'Clássico' | 'Autoral'
}

export const CUTS: Cut[] = [
  { id: 'degrade', name: 'Degradê', image: 'corte-degrade', family: 'Fade', blurb: 'A transição limpa, da nuca ao topo, sem linha marcando. Volume em cima, névoa nas laterais.', alt: 'Corte degradê masculino com a risca marcada na lateral e o topo penteado para cima e para o lado, feito na Barbearia Silverado, em Goiânia' },
  { id: 'americano', name: 'Americano', image: 'corte-americano', family: 'Clássico', blurb: 'Risca marcada e topo penteado. O clássico que nunca sai do lugar.', alt: 'Corte americano masculino visto de lado: lateral e nuca curtas em degradê e o topo comprido penteado para trás, feito na Barbearia Silverado, em Goiânia' },
  { id: 'low-fade', name: 'Low Fade', image: 'corte-low-fade', family: 'Fade', blurb: 'Degradê baixo, discreto. Para quem quer estilo sem chamar atenção.', alt: 'Corte low fade masculino em cabelo cacheado: transição baixa em volta da orelha e os cachos do topo soltos para a frente, feito na Barbearia Silverado, em Goiânia' },
  { id: 'militar', name: 'Militar', image: 'corte-militar', family: 'Clássico', blurb: 'Máquina rente, testa desenhada. Praticidade com acabamento impecável.', alt: 'Corte militar masculino: laterais na máquina bem rente, topo curto e o contorno da testa marcado, feito na Barbearia Silverado, em Goiânia' },
  { id: 'degrade-v', name: 'Degradê com V', image: 'corte-degrade-v', family: 'Autoral', blurb: 'A nuca em V feita na lâmina livre. Detalhe que se vê de longe.', alt: 'Corte degradê com V visto de trás: nuca até a pele com um V desenhado e o topo curto com os fios em pé, feito na Barbearia Silverado, em Goiânia' },
  { id: 'skin-fade', name: 'Skin Fade', image: 'corte-skin-fade', family: 'Fade', blurb: 'Da pele ao volume sem nenhum degrau. O teste de fogo de qualquer barbeiro.', alt: 'Corte skin fade masculino em cabelo cacheado: lateral até a pele e volume de cacho no topo, feito na Barbearia Silverado, em Goiânia' },
  { id: 'mid-fade', name: 'Mid Fade', image: 'corte-mid-fade', family: 'Fade', blurb: 'O meio-termo perfeito: nem tão alto, nem tão baixo. Combina com quase todo rosto.', alt: 'Corte mid fade masculino: transição no meio da lateral, cacho curto e fechado no topo, com barba, feito na Barbearia Silverado, em Goiânia' },
  { id: 'mullet', name: 'Mullet', image: 'corte-mullet', family: 'Autoral', blurb: 'Curto na frente, solto atrás. O corte que voltou e ficou.', alt: 'Corte mullet masculino visto de lado: laterais curtas em volta da orelha e a nuca comprida e ondulada, feito na Barbearia Silverado, em Goiânia' },
  { id: 'social', name: 'Social', image: 'corte-social', family: 'Clássico', blurb: 'Discreto, alinhado e pronto para qualquer compromisso.', alt: 'Corte social masculino visto de lado: laterais aparadas e o topo médio penteado para trás, com barba curta, feito na Barbearia Silverado, em Goiânia' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Produtos — a tabela de produtos da parede
// ─────────────────────────────────────────────────────────────────────────────

export type Product = {
  id: string
  name: string
  /** Volume ou peso, como está na embalagem. */
  size: string
  price: number
  description: string
  /**
   * Marca impressa no rótulo.
   *
   * Existe para o JSON-LD: `Product` sem marca é um item genérico para o
   * Google, e é a marca que conecta a página a buscas como "pomada infinity
   * goiânia" — concorrência muito mais rala que "barbearia goiânia".
   * Só entra aqui o que está escrito na embalagem e visível na página.
   */
  brand?: string
  /**
   * Slug do arquivo em /images (sem extensão). Opcional: sem foto, o card cai
   * para um tratamento tipográfico em vez de mostrar um buraco.
   */
  image?: string
}

/** Agrupado por problema que resolve — é assim que o cliente pergunta. */
export const PRODUCT_GROUPS: Array<{ title: string; blurb: string; items: Product[] }> = [
  {
    title: 'Barba que ainda está vindo',
    blurb:
      'O combo que o barbeiro monta para quem está fazendo a barba preencher. Ele explica a rotina no atendimento.',
    items: [
      {
        id: 'minoxidil',
        brand: 'Ultra Brasil',
        name: 'Minoxidil manipulado 5%',
        size: '60 ml',
        price: 90,
        description:
          'Manipulado na farmácia Ultra Brasil, não industrializado. Uso externo, na rotina de crescimento de barba. O resultado varia de pessoa para pessoa.',
        image: 'produto-minoxidil',
      },
      {
        id: 'derma-roller',
        name: 'Derma roller',
        size: 'unidade',
        price: 45,
        description: 'Acompanha o minoxidil: prepara a pele antes da aplicação.',
        image: 'produto-derma-roller',
      },
      {
        id: 'oleo-classe-a',
        brand: 'Classe A',
        name: 'Óleo para barba Classe A',
        size: '30 ml',
        price: 40,
        description: 'Hidrata o fio e a pele por baixo, e tira a coceira da barba em crescimento.',
        image: 'produto-oleo-classe-a',
      },
    ],
  },
  {
    title: 'Para o cabelo ficar em pé em casa',
    blurb:
      'As pomadas que o barbeiro usa na finalização. Você leva a mesma lata que passou no seu cabelo.',
    items: [
      {
        id: 'pomada-vision',
        brand: 'Vision',
        name: 'Pomada Vision',
        size: '70 g',
        price: 30,
        description: 'Fixação média com brilho. Boa para o dia a dia e fácil de sair no banho.',
        image: 'produto-pomada-vision',
      },
      {
        id: 'pomada-infinity-80',
        brand: 'Classic Barber',
        name: 'Pomada Infinity Classic',
        size: '80 g',
        price: 45,
        description: 'Modeladora, para quem quer o topo firme o dia inteiro.',
        image: 'produto-pomada-infinity',
      },
      {
        id: 'pomada-infinity-160',
        brand: 'Classic Barber',
        name: 'Pomada Infinity Classic',
        size: '160 g',
        price: 80,
        description: 'A mesma pomada no pote grande: sai mais barato por grama.',
        image: 'produto-pomada-infinity',
      },
    ],
  },
]

export const PRODUCTS: Product[] = PRODUCT_GROUPS.flatMap((g) => g.items)

// ─────────────────────────────────────────────────────────────────────────────
// Diferenciais, depoimentos e FAQ
// ─────────────────────────────────────────────────────────────────────────────

export const PILLARS = [
  {
    icon: 'eye',
    title: 'Sai do jeito que você pediu',
    text: 'Você explica com uma foto, com a mão na cabeça ou do jeito que der. O que sai é o que foi combinado, não a versão que o barbeiro preferia fazer.',
  },
  {
    icon: 'blade',
    title: 'Acabamento na navalha',
    text: 'O contorno e a nuca terminam com a lâmina aberta. É o que faz o corte continuar arrumado na segunda e na terceira semana.',
  },
  {
    icon: 'clock',
    title: 'Não sabe o que quer? Tudo bem',
    text: 'A gente olha o formato do seu rosto, o seu tipo de cabelo e quanto você pretende manter, e sugere o que funciona.',
  },
  {
    icon: 'sparkles',
    title: 'O que passa no seu cabelo, você leva',
    text: 'Pomada, tônico, minoxidil e pós-barba ficam à venda na loja. É o mesmo produto que o barbeiro usou em você.',
  },
]

/**
 * Resumo do perfil do Google.
 *
 * Números conferidos manualmente na listagem de avaliações. Se o perfil mudar,
 * é aqui que se atualiza — a régua de números e o texto da seção de
 * depoimentos leem daqui.
 */
export const GOOGLE_REVIEWS = { count: 71, rating: 5 }

/**
 * As 54h/semana saem da soma do SCHEDULE acima: 9h por dia (3h de manhã +
 * 6h à tarde) × 6, de segunda a sábado (horário novo, Lucas, 24/10/2026). Não é número redondo de marketing.
 */
export const STATS = [
  { value: 9, prefix: '', suffix: '', label: 'modelos de corte no cardápio' },
  { value: 54, prefix: '', suffix: 'h', label: 'de atendimento por semana' },
  { value: 47, prefix: 'R$ ', suffix: '', label: 'a partir de' },
  // Sem número de avaliações: é dado que envelhece (fica errado em meses).
  { value: 6, prefix: '', suffix: '', label: 'dias por semana, de segunda a sábado' },
]

/**
 * Depoimentos reais, transcritos do perfil do Google da barbearia.
 *
 * Regra deste arquivo: **texto verbatim**. Nada aqui é reescrito, resumido ou
 * "melhorado" — inclusive a pontuação e as maiúsculas de quem escreveu. Um
 * depoimento editado deixa de ser depoimento.
 *
 * `handle` não é invenção: sai dos campos que o próprio Google publica junto da
 * avaliação (serviços contratados, estilo pedido, selo de Local Guide).
 *
 * O JSON-LD de propósito NÃO marca estas avaliações: as diretrizes do Google
 * excluem review coletado em outra plataforma e republicado pelo próprio
 * negócio. Elas ficam aqui como prova social para quem lê, não como rich snippet.
 */
export type Testimonial = {
  name: string
  /** De onde vem a pessoa ou o que ela contratou, conforme publicado no Google. */
  handle: string
  text: string
  /** Nota de 1 a 5, como publicada no Google. */
  rating: number
}

export const TESTIMONIALS: Testimonial[] = [
  {
    name: 'Joel Lopes',
    handle: 'Low taper · Local Guide no Google',
    rating: 5,
    text:
      'Quem diria que uma indicação do GPT fosse me surpreender tanto. O cara é incrível, te ' +
      'convence com meia dúzia de palavras, mas são coisas que vc quer ouvir, sobre o visual que ' +
      'tu quer e ainda te proporciona uma boa conversa com uma inteligência de futuro absurda. ' +
      'Nota 1000 pra esse cara e com muita certeza virei cliente.',
  },
  {
    name: 'Guilherme Andrade',
    handle: 'Corte com tesoura · Local Guide no Google',
    rating: 5,
    text:
      'Gostei muito do atendimento na Silverado! Luca é muito gente boa, ambiente agradável e ' +
      'serviço muito bem feito. Tanto o corte de cabelo quanto a barba ficaram do jeito que eu ' +
      'queria. Dá pra ver o cuidado e o capricho no trabalho. Recomendo demais!',
  },
  {
    name: 'Rafael Silva Barros',
    handle: 'Avaliação no Google',
    rating: 5,
    text:
      'Ficou muito bom ser louco barbeiro sabe entender agente e o jeito que agente quer, não ' +
      'igual a uns que só faz do jeito que eles gostam não do jeito que o cliente gosta e 5 estrelas',
  },
  {
    name: 'Emilson M O Segundo',
    handle: 'Avaliação no Google',
    rating: 5,
    text:
      'Lucas é solícito e segue o pedido conforme a gnt pede! Excelente atendimento e custo ' +
      'benefício mais que diferenciado',
  },
  {
    name: 'Tiago Silva',
    handle: 'Avaliação no Google',
    rating: 5,
    text:
      'Excelente atendimento! Fiquei muito satisfeito com o corte e com todo o profissionalismo. ' +
      'O barbeiro é extremamente atencioso, caprichoso e demonstra muita experiência no que faz. ' +
      'O ambiente é agradável, organizado e faz a gente se sentir à vontade. Sem dúvida, um dos ' +
      'melhores atendimentos que já recebi. Recomendo de olhos fechados para quem procura ' +
      'qualidade, respeito e um resultado impecável. Parabéns pelo excelente trabalho!',
  },
  {
    name: 'Gui Motta',
    handle: 'Corte, barba e navalha',
    rating: 5,
    text: 'Profissional extremamente competente! Fez um corte perfeito e um degrade perfeito! Indico demais!',
  },
  {
    name: 'Yuri Tavares',
    handle: 'Corte personalizado',
    rating: 5,
    text:
      'O cara é muito bom, o trabalho mais bem feito que já vi, sendo que já paguei caro e não ' +
      'chegou perto do que ele faz!!!',
  },
  {
    name: 'Fabio Ferreira',
    handle: 'Corte em degradê e barba',
    rating: 5,
    text: 'O melhor de Goiânia!! Só corto meu cabelo com ele!',
  },
]

/** Link direto para o perfil no Google, usado para ler e deixar avaliações. */
export const GOOGLE_PROFILE = 'https://share.google/wN91cRZ1BJSv56FWj'

/**
 * O mesmo perfil pelo identificador do Knowledge Graph (kgmid), que não muda.
 * É para onde o link curto acima redireciona (conferido em 31/12/2026). Vai no
 * sameAs do JSON-LD e no llms.txt; os botões continuam com o link curto.
 */
export const GOOGLE_PERFIL_KG = 'https://www.google.com/search?kgmid=/g/11zc0mcwr4'

/**
 * Distância de carro do centro de cada bairro até a barbearia, em km
 * arredondados. Rota no OpenStreetMap (ponto do bairro no Nominatim, rota de
 * carro no OSRM até -16.695983, -49.283492), medida em 31/12/2026: Setor
 * Bueno 1,13 km, Nova Suíça 2,75 km, Setor Oeste 3,91 km, Parque Amazônia
 * 4,35 km, Setor Marista 4,73 km. O Jardim Goiás deu 7,02 km e ficou fora de
 * propósito: não é vizinho. Sem minutos, porque a rota não conta trânsito.
 *
 * Fica aqui (e não em paginas.ts) para a resposta "Onde fica a Barbearia Silverado?"
 * do FAQ usar o mesmo texto: até a rodada 10 ela ainda dizia "a poucos
 * minutos do Marista, do Setor Oeste e do Jardim Goiás" (rodada 11).
 */
export const DISTANCIAS =
  'Pela rota de carro no mapa (OpenStreetMap), a barbearia fica a cerca de 1 km do centro do Setor Bueno, 3 km da Nova Suíça, 4 km do Setor Oeste e do Parque Amazônia e 5 km do Setor Marista.'

/**
 * Bairros do areaServed do JSON-LD: o da casa mais os 5 medidos acima, e só
 * eles (rodada 29 de SEO, 01/01/2027). Até ali o grafo dizia que a casa atende
 * o Jardim Goiás, a 7 km, que nenhum texto do site cita desde a rodada 11, e
 * deixava de fora o Parque Amazônia, que está nas distâncias. Bairro novo aqui
 * só com distância medida e visível em DISTANCIAS: scripts/validar-seo.mjs
 * falha com um bairro do areaServed que não aparece no llms.txt.
 */
export const BAIRROS_PERTO = ['Jardim América', 'Setor Bueno', 'Nova Suíça', 'Setor Oeste', 'Parque Amazônia', 'Setor Marista']

/** Preço de tabela em texto ("R$ 47"), para o FAQ não ter um segundo preço. */
const reaisServico = (id: string) => `R$ ${SERVICES.find((s) => s.id === id)!.price}`
const reaisProduto = (id: string) => `R$ ${PRODUCTS.find((p) => p.id === id)!.price}`
const minutosDe = (id: string) => SERVICES.find((s) => s.id === id)!.minutes
/** 70 -> "1h10" */
const horas = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
const PINTURA_CADA =
  reaisServico('pintura-barba') === reaisServico('pintura-cabelo')
    ? `${reaisServico('pintura-barba')} cada uma`
    : `${reaisServico('pintura-barba')} a de barba e ${reaisServico('pintura-cabelo')} a de cabelo`

/**
 * Rodada 18 de SEO (01/01/2027): toda resposta em terceira pessoa, com o nome
 * da casa. Elas vão no FAQPage da home e de /perguntas-frequentes e no
 * llms-full.txt, e um assistente cita a resposta sozinha, sem a pergunta nem
 * a página: "Vendemos." ou "a gente encaixa" não dizem que casa é.
 * scripts/validar-seo.mjs falha com "Fazemos", "Vendemos", "não fazemos" ou
 * "a gente" numa resposta de FAQPage ou nos llms.
 */
/**
 * Rodada 25 (01/01/2027): o nome da casa também na pergunta (antes, "Onde
 * fica a barbearia?", "Vocês atendem criança?"). Citada sozinha por uma IA, a
 * pergunta diz de que barbearia se fala. A do plano fica como está.
 */
export const FAQ = [
  {
    q: 'Preciso agendar ou posso chegar sem hora marcada?',
    a: 'Não precisa: na Barbearia Silverado dá para chegar e fazer o encaixe. Mandar mensagem antes só evita que você espere: o barbeiro responde com um horário livre e você chega na hora certa.',
  },
  {
    q: 'Quais formas de pagamento a Barbearia Silverado aceita?',
    a: 'A Barbearia Silverado aceita Pix, dinheiro e cartões de débito e de crédito.',
  },
  {
    q: 'Não sei explicar o corte que eu quero. Tem problema?',
    a: 'Nenhum. Na Barbearia Silverado dá para trazer uma foto de referência, ou nem isso: o barbeiro olha o formato do rosto, o tipo de cabelo e quanto você quer manter, e sugere o que combina.',
  },
  {
    q: 'Quanto tempo demora o corte na Barbearia Silverado?',
    a: `Um corte leva cerca de ${minutosDe('corte')} minutos, e corte com barba, cerca de ${minutosDe('corte-barba')} minutos (${horas(minutosDe('corte-barba'))}), porque os dois terminam no acabamento com navalha.`,
  },
  {
    q: 'A Barbearia Silverado atende criança?',
    a: 'Sim, a Barbearia Silverado atende criança. Avise ao agendar para a casa reservar um horário mais tranquilo, normalmente logo na abertura ou no começo da tarde. O guia barbeariasilverado.com.br/guias/corte-infantil-masculino explica como marcar e o primeiro corte.',
  },
  {
    q: 'Como remarcar um horário na Barbearia Silverado?',
    a: `É só avisar a Barbearia Silverado pelo WhatsApp ${BUSINESS.phoneDisplay} assim que souber, e o barbeiro encaixa você em outro horário.`,
  },
  {
    q: 'A Barbearia Silverado faz pigmentação?',
    a: `A Barbearia Silverado faz pintura de barba e de cabelo: tinta que cobre o branco e fecha as falhas. ${PINTURA_CADA}, ou ${reaisServico('pintura-barba-cabelo')} as duas na mesma sessão. O que a casa não faz é o pó que disfarça o degradê: na Silverado o degradê sai com o efeito natural, sem nada por cima.`,
  },
  {
    q: 'Vocês trabalham com plano ou mensalidade?',
    a: 'Não. Cada serviço tem o preço da tabela e você paga o que usou, quando usar.',
  },
  {
    q: 'Onde fica a Barbearia Silverado?',
    a: `A Barbearia Silverado fica na Avenida C-4, nº 73, no Jardim América, em Goiânia, na divisa com o Setor Bueno: a C-4 é a continuação da Avenida T-7. Fica a cerca de 300 metros da Igreja Videira do Setor Bueno. ${DISTANCIAS} O mapa e o caminho estão em barbeariasilverado.com.br/como-chegar.`,
  },
  {
    q: 'Tem barbearia perto da Igreja Videira do Setor Bueno?',
    a: 'Tem: a Barbearia Silverado fica a cerca de 300 metros da Videira Bueno, uns 4 minutos a pé seguindo a Avenida T-7, que vira Avenida C-4 quando entra no Jardim América. O número é o 73.',
  },
  {
    q: 'Que horas a Barbearia Silverado abre? Abre sábado e domingo?',
    a: 'A Barbearia Silverado abre de segunda a sábado, das 9h às 12h e das 13h às 19h. Domingo fica fechada.',
  },
  {
    q: 'Quanto custa o corte na Barbearia Silverado?',
    a: `Na Barbearia Silverado, o corte de cabelo sai ${reaisServico('corte')} e o corte com barba, ${reaisServico('corte-barba')}. A tabela completa, com o preço de cada serviço, está em barbeariasilverado.com.br/servicos.`,
  },
  {
    q: 'A Barbearia Silverado faz os cortes da moda, como mullet, flow e side part?',
    a: `A Barbearia Silverado faz, pelo mesmo preço do corte (${reaisServico('corte')}). Como esses cortes pedem camada e comprimento, saem na tesoura, que é o forte da casa. O guia de tendências explica cada um: barbeariasilverado.com.br/guias/tendencias-cortes-masculinos-2027.`,
  },
  {
    q: 'A Barbearia Silverado vende os produtos usados no atendimento?',
    a: `Sim. A Barbearia Silverado vende no balcão a Pomada Vision (${reaisProduto('pomada-vision')}), a Pomada Infinity (${reaisProduto('pomada-infinity-80')} ou ${reaisProduto('pomada-infinity-160')}), o óleo para barba Classe A (${reaisProduto('oleo-classe-a')}), o minoxidil manipulado (${reaisProduto('minoxidil')}) e o derma roller (${reaisProduto('derma-roller')}). A lista completa está em barbeariasilverado.com.br/produtos.`,
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// WhatsApp
// ─────────────────────────────────────────────────────────────────────────────

export function whatsappUrl(message: string): string {
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`
}

export const WHATSAPP_DEFAULT_MESSAGE =
  'Olá! Vim pelo site da Silverado e queria marcar um horário.'
