import { BUSINESS, PRODUCT_GROUPS, PRODUCTS, SERVICES } from './business.ts'
import { daCasa, type Figura, ILUSTRACOES, LIVRES } from './figuras.ts'
import { type Pergunta, precoTexto } from './paginas.ts'

/**
 * Guias: os assuntos em que a casa é mais forte, escritos para quem ainda
 * está pesquisando antes de escolher onde cortar.
 *
 * A pauta vem do Lucas (dono e barbeiro), em 04/12/2026: tesoura, cabelo
 * comprido, barba e barbearia clássica. É o trabalho que ele mais gosta de
 * fazer e o que poucas casas fazem bem. Duas palavras ficam de fora de
 * propósito, a pedido dele: "visagismo" (a casa conversa sobre rosto e cabelo
 * como todo barbeiro faz, sem chamar disso) e plano de assinatura, que a casa
 * não tem.
 *
 * Importado também pelo vite.config.ts (rotas, sitemap, llms.txt): nada de
 * `window` aqui.
 */

export type Guia = {
  id: string
  path: string
  /** `<title>`: até 60 caracteres. */
  titulo: string
  h1: string
  /** Meta description: 110 a 155 caracteres (scripts/validar-seo.mjs). */
  descricao: string
  /** Abre a página e resume a resposta. */
  lead: string
  /**
   * `figuras`: imagens da seção, mostradas depois dos parágrafos, com legenda
   * (ver lib/figuras.ts). Vão também no JSON-LD do Article e no sitemap.
   */
  secoes: { titulo: string; paragrafos: string[]; figuras?: Figura[] }[]
  perguntas: Pergunta[]
  /** Para onde seguir: [rótulo, caminho]. */
  links: [string, string][]
  /** Data em que o guia entrou no ar (AAAA-MM-DD), tirada do git. */
  publicado: string
  /** Última mudança de texto ou de links (AAAA-MM-DD). Vai no JSON-LD e no sitemap. */
  atualizado?: string
  /**
   * Foto da casa que vai na prévia de link (og:image), quando há um corte
   * equivalente fotografado (slug em /images, sem extensão). Sem ela, a
   * prévia usa a primeira figura do guia, e sem figura, /og.jpg.
   */
  foto?: string
}

const corte = SERVICES.find((s) => s.id === 'corte')!
const servico = (id: string) => SERVICES.find((s) => s.id === id)!
const selagem = servico('selagem')
const botox = servico('botox')
const hidratacao = servico('hidratacao')
const pinturaBarba = servico('pintura-barba')
const pinturaCabelo = servico('pintura-cabelo')
const pinturaAmbas = servico('pintura-barba-cabelo')
const barba = servico('barba')
const corteBarba = servico('corte-barba')
const pezinho = servico('pezinho')
const produto = (id: string) => PRODUCTS.find((p) => p.id === id)!
/** Preço de produto na legenda da figura, com espaço fixo depois do R$ (como precoNaLegenda dos serviços). */
const precoProduto = (id: string) => `R$\u00a0${produto(id).price}`
/** O grupo de /produtos para quem está fazendo a barba preencher (minoxidil, derma roller e óleo). */
const grupoBarba = PRODUCT_GROUPS.find((g) => g.items.some((p) => p.id === 'minoxidil'))!
/** As pomadas à venda (faixa de preço no lead do guia de pomada). */
const POMADAS = PRODUCTS.filter((p) => p.id.startsWith('pomada-'))
const ENDERECO = `${BUSINESS.address.street}, ${BUSINESS.address.district}, ${BUSINESS.address.city}/${BUSINESS.address.state}`
const HORARIO = 'de segunda a sábado, das 9h às 12h e das 13h às 19h'
const ONDE_ENDERECO = `Na ${BUSINESS.name}: ${ENDERECO}, na divisa com o Setor Bueno.`
/** Endereço e horário, para as respostas que já seguem com o que a casa faz ali. */
const ONDE = `${ONDE_ENDERECO} A casa abre ${HORARIO}.`
/**
 * Rodada 25 (01/01/2027): a resposta de "Onde ... em Goiânia?" de um guia.
 * Antes, 27 guias fechavam o FAQ com ONDE puro: o mesmo endereço e horário em
 * 27 FAQPage, e a IA que recortava a resposta não sabia se a casa fazia aquele
 * corte, como nem por quanto. O trecho diz isso em uma frase, só com fatos
 * das seções do próprio guia ou de SERVICES, preço por precoTexto e sem
 * repetir o lead nem um parágrafo da página. scripts/validar-seo.mjs falha
 * com a mesma resposta dessa pergunta em dois guias.
 */
const onde = (trecho: string) => `${ONDE_ENDERECO} ${trecho} A casa abre ${HORARIO}.`

const guia = (g: Omit<Guia, 'path'>): Guia => ({ ...g, path: `/guias/${g.id}` })

export const GUIAS: Guia[] = [
  guia({
    id: 'corte-na-tesoura',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    // Rodada 31: título em pergunta, a que a primeira seção responde (era
    // "Corte masculino na tesoura em Goiânia · Silverado"; Goiânia segue na
    // descrição e na resposta "Onde").
    titulo: 'Corte masculino na tesoura ou na máquina? · Silverado',
    h1: 'Corte masculino na tesoura',
    descricao:
      'O que muda entre o corte na tesoura e o corte na máquina, para quem ele serve, quanto tempo leva e onde fazer em Goiânia. Corte R$ 47 na Silverado.',
    lead: `Corte masculino na tesoura é o corte mecha por mecha, sem a altura fixa do pente da máquina: não deixa degrau e perde a forma aos poucos. Serve para cabelo médio, comprido, ondulado e cacheado e para o social sem degradê; o médio volta à cadeira a cada 4 a 6 semanas. É o forte da Silverado e sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que muda em relação à máquina',
        // Rodada 26: foto de ferramenta (Pexels), arquivo próprio deste guia.
        figuras: [LIVRES.tesouraToalha],
        paragrafos: [
          'A máquina corta todos os fios na mesma altura, definida pelo pente. A tesoura corta mecha por mecha, e o barbeiro decide o comprimento de cada uma olhando o caimento, o redemoinho e o volume daquele cabelo.',
          'Por isso o corte na tesoura não tem degrau nem linha marcada: uma mecha se conecta na outra. Quando cresce, ele perde a forma aos poucos, em vez de ficar com a lateral "estourada" depois de duas semanas.',
        ],
      },
      {
        titulo: 'Para quem ele serve',
        figuras: [
          daCasa(
            'corte-social',
            'Corte social masculino visto de lado, feito na Barbearia Silverado, Jardim América, Goiânia',
            'Corte social feito na Barbearia Silverado, em Goiânia: laterais curtas e o topo com comprimento para pentear.',
          ),
        ],
        paragrafos: [
          'Para quem usa o cabelo médio ou comprido, para quem quer um corte social ou clássico sem degradê, e para quem tem cabelo ondulado ou cacheado e quer manter o movimento. No liso, que mostra qualquer degrau, é a tesoura que evita o corte chapado; o guia de corte para cabelo liso mostra os modelos.',
          'Também é o caminho para quem está deixando o cabelo crescer: a tesoura tira o peso e arruma o formato sem perder comprimento.',
        ],
      },
      {
        titulo: 'Por que nem toda barbearia faz bem',
        paragrafos: [
          'Degradê na máquina se aprende rápido. Tesoura leva anos, porque depende de saber dividir o cabelo e conectar as mechas. O Lucas, barbeiro e dono da Silverado, cresceu dentro de barbearia tradicional e nunca largou a tesoura.',
          'Na prática, isso aparece no tempo de cadeira: um corte na tesoura leva mais do que um corte só na máquina, e não dá para apressar.',
        ],
      },
      {
        titulo: 'Como pedir',
        paragrafos: [
          'Diga quanto quer tirar em dedos ou centímetros, mostre onde o cabelo incomoda (franja, lateral, nuca) e como você costuma pentear. Foto ajuda, mas neste corte a conversa pesa mais que a foto.',
          'No social, a lateral na tesoura sobre o pente, a nuca afinada ou quadrada e a altura da costeleta são escolhas do taper clássico, que tem guia próprio.',
          `Na Silverado o corte na tesoura sai pelo preço do corte, ${precoTexto(corte)}, com a nuca e o contorno terminados na navalha.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Corte na tesoura é mais caro que na máquina?',
        a: `Na Silverado, não. Qualquer modelo sai pelo preço do corte, ${precoTexto(corte)}.`,
      },
      {
        q: 'Dá para fazer degradê e tesoura no mesmo corte?',
        a: 'Dá, e é o mais comum: laterais e nuca em degradê na máquina e o topo trabalhado na tesoura.',
      },
      {
        q: 'De quanto em quanto tempo cortar na tesoura?',
        a: 'De 4 a 6 semanas para cabelo médio. Cabelo comprido aguenta de 2 a 3 meses entre um corte e outro.',
      },
      {
        q: 'Onde fazer corte masculino na tesoura em Goiânia?',
        a: onde(`Cada mecha é cortada na tesoura pelo Lucas, barbeiro e dono, do social sem degradê ao cabelo comprido e cacheado, e o corte custa ${precoTexto(corte)}, qualquer que seja o modelo.`),
      },
    ],
    links: [
      ['Corte social', '/cortes/social'],
      ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
      ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
      ['Shag masculino', '/guias/shag-masculino'],
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Corte para cabelo liso', '/guias/corte-cabelo-liso-masculino'],
    ],
  }),

  guia({
    id: 'cabelo-longo-masculino',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    // Rodada 31: título, descrição e lead com o prazo e o preço (eram
    // "Cabelo longo masculino: corte e cuidado · Silverado" e "Como cortar,
    // cuidar e finalizar cabelo médio e comprido de homem: de quanto em quanto
    // tempo aparar, que produto usar e onde cortar em Goiânia.").
    titulo: 'Cabelo longo masculino: corte na tesoura e aparo · Silverado',
    h1: 'Cabelo longo masculino',
    descricao: `Cabelo longo masculino se corta na tesoura e, com o comprimento feito, pede aparo a cada 2 ou 3 meses. Como deixar crescer e cuidar. Em Goiânia: ${precoTexto(corte)}.`,
    lead: `Cabelo longo masculino se corta na tesoura, com as mechas ligadas para não armar nem fazer degrau. Com o comprimento feito, o aparo é a cada 2 ou 3 meses; quem ainda está deixando crescer apara a lateral e a nuca a cada 6 a 8 semanas. Na Silverado, sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'Deixar crescer não é parar de cortar',
        paragrafos: [
          'Quem some da barbearia por seis meses passa pela fase em que o cabelo não tem forma nenhuma. Aparar na tesoura a cada 6 a 8 semanas no caminho resolve: tira o peso das laterais, alinha a nuca e mantém o comprimento do topo. Com o comprimento feito, o aparo passa a ser a cada 2 ou 3 meses.',
          'O corte acompanha o crescimento. O barbeiro decide o que sai pensando em como o cabelo vai estar daqui a dois meses, e não só em como fica na hora.',
        ],
      },
      {
        titulo: 'Os formatos mais pedidos',
        figuras: [
          daCasa(
            'corte-mullet',
            'Mullet masculino de perfil, com a nuca comprida, feito na Barbearia Silverado, Goiânia',
            'Mullet feito na Barbearia Silverado, em Goiânia: curto na frente e solto atrás.',
          ),
        ],
        paragrafos: [
          'Médio penteado para trás, que funciona bem em cabelo liso e ondulado. Médio repartido ao meio ou de lado, com a frente na altura do queixo. Comprido em camadas, que dá movimento ao ondulado e ao cacheado. E o mullet, curto na frente e solto atrás.',
          'Em todos eles as mechas precisam se conectar: é o que impede o cabelo de armar ou de ficar com um degrau quando seca.',
        ],
      },
      {
        titulo: 'Cuidado em casa',
        // Rodada 33: micrografia da ponta dupla (Wellcome Collection, CC BY 4.0),
        // ao lado do parágrafo que explica a ponta dupla.
        figuras: [LIVRES.pontaDupla],
        paragrafos: [
          'Cabelo comprido mostra ressecamento que o curto esconde. Hidratação a cada 15 dias segura o brilho, e a finalização muda tudo: pomada para segurar o penteado para trás, pouco produto e bem espalhado para o cabelo não pesar.',
          'O sinal mais visível é a ponta dupla: o fio se abre na ponta, e o jeito de tirar é cortar. Ela sai no aparo, e é por isso que o cabelo comprido, mesmo com o comprimento feito, volta à cadeira a cada 2 ou 3 meses.',
          'As pomadas que o barbeiro usa na cadeira ficam à venda no balcão, e ele mostra a quantidade certa para o seu comprimento.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Cabelo médio e comprido é corte de tesoura, o forte da casa. Sai pelo preço do corte, ${precoTexto(corte)}. Para recuperar fio ressecado há hidratação capilar, R$ 35, e botox capilar, R$ 80.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'De quanto em quanto tempo cortar cabelo longo masculino?',
        a: 'A cada 2 ou 3 meses, só para tirar o peso e alinhar. Quem está deixando crescer pode aparar a nuca e as laterais no meio do caminho.',
      },
      {
        q: 'Barbearia corta cabelo comprido de homem?',
        a: 'Corta, desde que o barbeiro trabalhe bem na tesoura. Na Silverado é o tipo de corte que a casa mais gosta de fazer.',
      },
      {
        q: 'Que produto usar em cabelo médio ou comprido?',
        a: 'Pomada para dar forma e segurar o penteado, em pouca quantidade. Para cabelo ressecado, hidratação a cada 15 dias.',
      },
      {
        q: 'Onde cortar cabelo longo masculino em Goiânia?',
        a: onde(`Cabelo médio e comprido é corte de tesoura na casa, com uma mecha ligada na outra, por ${precoTexto(corte)}, e quem já chegou ao comprimento volta à cadeira a cada 2 ou 3 meses.`),
      },
    ],
    links: [
      ['Corte na tesoura', '/guias/corte-na-tesoura'],
      ['Cabelo flow masculino', '/guias/cabelo-flow-masculino'],
      ['Mullet moderno e baby mullet', '/guias/mullet-moderno'],
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Como deixar o cabelo crescer', '/guias/como-deixar-o-cabelo-crescer'],
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Botox capilar', '/servicos/botox'],
      ['Selagem, progressiva ou botox', '/guias/selagem-botox-progressiva-masculina'],
      ['Pomadas e produtos', '/produtos'],
    ],
  }),

  guia({
    id: 'cortes-classicos-masculinos',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    titulo: 'Cortes clássicos masculinos: nomes e origem · Silverado',
    h1: 'Cortes clássicos masculinos',
    descricao: `Social, side part, americano, slicked back, militar e pompadour: o que é cada corte clássico masculino e a origem. Na Silverado, em Goiânia: ${precoTexto(corte)}.`,
    lead: `Cortes clássicos masculinos são os de lateral curta e acabamento limpo que não dependem de moda: social, side part (risca lateral), americano, slicked back (penteado para trás), militar e pompadour. Pedem retoque a cada 3 a 4 semanas e, na Silverado, saem pelo preço do corte: ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que faz um corte ser clássico',
        figuras: [
          daCasa(
            'corte-social',
            'Corte social feito na Barbearia Silverado, Jardim América, Goiânia',
            'Corte social feito na Barbearia Silverado: laterais curtas sem pele aparecendo e o topo proporcional.',
          ),
          // Rodada 26: as ferramentas do segundo parágrafo (Pexels). Fica em
          // segundo para a prévia do guia continuar sendo a foto da casa.
          LIVRES.navalhaTesouraPente,
        ],
        paragrafos: [
          'Proporção. As laterais são curtas, mas não raspadas; o topo tem comprimento para pentear; a transição entre os dois é suave. Nada no corte chama mais atenção que o rosto.',
          'São cortes feitos principalmente na tesoura, com a nuca e o contorno fechados na navalha.',
          'A lateral e a nuca seguem o taper clássico: o cabelo vai ficando mais curto de cima para baixo até o contorno, e a nuca pode ser afinada, quadrada ou redonda. O guia de taper clássico explica a nuca, a costeleta e de onde vem esse corte.',
        ],
      },
      {
        titulo: 'Os principais',
        figuras: [
          daCasa(
            'corte-americano',
            'Corte americano feito na Barbearia Silverado, Jardim América, Goiânia',
            'Corte americano feito na Barbearia Silverado: laterais e nuca curtas na máquina, com transição suave para o topo mais comprido.',
          ),
          daCasa(
            'corte-militar',
            'Corte militar feito na Barbearia Silverado, Jardim América, Goiânia',
            'Corte militar feito na Barbearia Silverado: máquina rente e a testa desenhada.',
          ),
        ],
        paragrafos: [
          'Social: laterais curtas e alinhadas, topo proporcional penteado de lado. É o mais discreto e o que cresce melhor.',
          'Risca lateral: o social com a divisão marcada, no pente ou na navalha. Pede cabelo liso ou levemente ondulado.',
          'Americano: laterais e nuca curtas na máquina, com transição suave para um topo mais comprido.',
          'Penteado para trás (slicked back): topo médio levado para trás com pomada, laterais mais baixas. Valoriza quem tem bastante cabelo. Com a lateral curta por igual e a linha marcada até o topo, vira o undercut. Tem guia próprio, o do slicked back, com a origem e as laterais que ele aceita.',
          'Militar: rente na cabeça toda, com a testa desenhada. É o clássico de quem não quer pentear.',
          'Pompadour: o topete alto na frente e penteado para trás, com as laterais curtas, que ficou famoso no rock dos anos 1950. Tem guia próprio, com a origem do nome.',
          'Crew cut, Ivy League e flat top: os curtos clássicos de origem americana, com o topo mais comprido que a lateral. Também têm guia próprio, com a origem de cada um.',
        ],
      },
      {
        titulo: 'De onde vêm',
        paragrafos: [
          'O pompadour leva o nome de Madame de Pompadour, mas virou corte de homem no rock dos anos 1950. O crew cut vem das equipes de remo das universidades americanas e foi popular nos anos 1920 e 1930.',
          'O undercut era o corte dos rapazes da classe trabalhadora até os anos 1920, como os Peaky Blinders, de Birmingham, segundo a Wikipedia em inglês. O ducktail, penteado para trás e dividido no meio da nuca, teria sido criado em 1940 pelo barbeiro Joe Cirello, de Filadélfia, segundo ele mesmo contava.',
          'A linha do tempo completa, década por década, está no guia de cortes masculinos por década. A história do ofício, do barbeiro-cirurgião ao poste listrado, está no guia de história da barbearia.',
        ],
      },
      {
        titulo: 'Clássico ou degradê',
        paragrafos: [
          'Não são opostos. Um social com as laterais em degradê baixo continua sendo um corte clássico. A diferença é o contraste: no degradê alto a lateral vira o assunto do corte; no clássico, ela só acompanha.',
          'Quem precisa de um corte que dure entre uma visita e outra costuma se dar melhor com os clássicos: eles perdem a forma devagar.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Corte clássico é o que a casa faz desde sempre: tesoura, pente e navalha. Todos saem pelo preço do corte, ${precoTexto(corte)}.`,
          'O prazo de retoque de cada corte, do clássico ao degradê, está no guia de quanto em quanto tempo cortar o cabelo.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual o corte masculino mais clássico?',
        a: 'O social: laterais curtas na tesoura, topo proporcional e penteado de lado. Serve para qualquer idade e ambiente.',
      },
      {
        q: 'Corte clássico combina com barba?',
        a: 'Combina. A barba desenhada na navalha, com o contorno limpo, segue a mesma lógica do corte: alinhada e sem exagero.',
      },
      {
        q: 'De quanto em quanto tempo retocar um corte clássico?',
        a: 'De 3 a 4 semanas. Como não há degradê marcado, ele cresce sem perder a forma de uma vez.',
      },
      {
        q: 'Qual a origem dos cortes clássicos masculinos?',
        a: 'A maioria vem do começo do século 20 e das décadas seguintes: o undercut e o crew cut já eram populares nos anos 1920, e o pompadour e o ducktail ficaram famosos nos anos 1950. O guia de cortes masculinos por década conta a origem de cada um.',
      },
      {
        q: 'O que é o corte slicked back?',
        a: `É o penteado para trás, com o nome em inglês: o cabelo do topo deitado da testa à nuca com pomada, sobre uma lateral mais baixa. Na Barbearia Silverado sai pelo preço do corte, ${precoTexto(corte)}; o guia do slicked back explica de onde vem e como pedir.`,
      },
      {
        q: 'Onde fazer corte clássico masculino em Goiânia?',
        a: onde(`Do social ao pompadour, todo corte clássico sai por ${precoTexto(corte)}, feito principalmente na tesoura, com a nuca e o contorno fechados na navalha, e o retoque fica a cada 3 a 4 semanas.`),
      },
    ],
    links: [
      ['Corte social', '/cortes/social'],
      ['Corte americano', '/cortes/americano'],
      ['Corte militar', '/cortes/militar'],
      ['Cortes masculinos por década', '/guias/cortes-masculinos-por-decada'],
      ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
      ['Undercut e corte Peaky Blinders', '/guias/undercut'],
      ['Side part', '/guias/side-part'],
      ['Pompadour', '/guias/pompadour-masculino'],
      ['Slicked back, o penteado para trás', '/guias/slicked-back-masculino'],
      ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
      ['História da barbearia', '/guias/historia-da-barbearia'],
      ['Corte na tesoura', '/guias/corte-na-tesoura'],
      ['De quanto em quanto tempo cortar', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
    ],
  }),

  guia({
    id: 'barbearia-classica',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    titulo: 'Barbearia clássica em Goiânia: o que é · Silverado',
    h1: 'Barbearia clássica',
    descricao:
      'O que é uma barbearia clássica: tesoura, navalha, conversa antes do corte e preço de tabela. Como é o atendimento na Silverado, em Goiânia.',
    lead: 'Barbearia clássica é a casa de tesoura e navalha, em que o barbeiro conversa antes de começar e fecha nuca, contorno e barba na lâmina. A máquina entra de apoio, e cada serviço tem o preço da tabela: você paga o que fez, quando fez.',
    secoes: [
      {
        titulo: 'O que define uma barbearia clássica',
        figuras: [
          LIVRES.barbeiroMercado,
          LIVRES.baciaNavalha,
        ],
        paragrafos: [
          'Três coisas. A ferramenta: tesoura e navalha, com a máquina de apoio. A conversa: o barbeiro pergunta o que você quer, olha o seu cabelo e diz o que funciona. E o acabamento: nuca, contorno e barba fechados na lâmina.',
          'O resto é cenário. Cadeira bonita e máquina nova não fazem o corte.',
          'A história do ofício, do barbeiro-cirurgião ao poste listrado, está no guia História da barbearia.',
        ],
      },
      {
        titulo: 'O que você não encontra',
        paragrafos: [
          'Corte feito do jeito que o barbeiro gosta, em vez do jeito que você pediu. Técnica da moda aplicada em todo mundo. Venda de plano mensal na porta.',
          'Na barbearia clássica cada serviço tem o preço da tabela, e você paga o que fez, quando fez.',
        ],
      },
      {
        titulo: 'A Silverado',
        figuras: [
          daCasa(
            'cliente-degrade',
            'Cliente na cadeira da Barbearia Silverado, com degradê e barba recém-feitos',
            'Degradê e barba terminados na lâmina, na cadeira da Barbearia Silverado, no Jardim América, em Goiânia.',
          ),
        ],
        paragrafos: [
          'O Lucas, barbeiro e dono da casa, cresceu dentro de barbearia tradicional e trabalha do mesmo jeito até hoje. O forte dele é tesoura e barba: cabelo médio e comprido, cortes clássicos e barba desenhada na navalha. Degradê também sai da casa todos os dias.',
          `A tabela é uma só: corte ${precoTexto(corte)}, barba R$ 47, os dois juntos R$ 80.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre barbearia clássica e barbearia moderna?',
        a: 'A clássica gira em torno do ofício: tesoura, navalha e conversa. O que se chama de moderna costuma girar em torno do ambiente e do degradê na máquina. Uma boa casa pode ter os dois.',
      },
      {
        q: 'Barbearia clássica faz degradê?',
        a: 'Faz. Degradê é mais uma técnica do barbeiro. A diferença é que ele não é a única.',
      },
      {
        q: 'A Silverado tem plano ou mensalidade?',
        a: 'Não. Cada serviço tem o preço da tabela e você paga o que usou.',
      },
      {
        q: 'Onde tem barbearia clássica em Goiânia?',
        a: onde(`Quem atende é o Lucas, barbeiro e dono, com tesoura e navalha e a máquina só de apoio, e nuca, contorno e barba terminam na lâmina; o corte sai por ${precoTexto(corte)} e, com a barba, ${precoTexto(corteBarba)}.`),
      },
    ],
    links: [
      ['História da barbearia', '/guias/historia-da-barbearia'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Barba desenhada', '/guias/barba-desenhada'],
      ['Sobre a Barbearia Silverado', '/sobre-a-barbearia'],
      ['Barba na navalha e preço', '/servicos/barba'],
      ['Corte e barba', '/servicos/corte-barba'],
      ['Serviços e preços', '/servicos'],
      ['Como chegar', '/como-chegar'],
    ],
  }),

  guia({
    id: 'barba-desenhada',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    // Rodada 31: título, descrição e lead com quanto dura e o preço (eram
    // "Barba desenhada: formatos e cuidados · Silverado" e "Como é feita a
    // barba desenhada na navalha, que formato combina com cada rosto, de quanto
    // em quanto tempo refazer e como cuidar em casa. Goiânia.").
    titulo: 'Barba desenhada: formatos, linhas e quanto dura · Silverado',
    h1: 'Barba desenhada na navalha',
    descricao: `Barba desenhada tem as linhas da bochecha e do pescoço feitas na navalha e dura de 10 a 15 dias. Formato para cada rosto e cuidados. Em Goiânia: ${precoTexto(barba)}.`,
    lead: `Barba desenhada é a barba com o volume aparado e as linhas da bochecha e do pescoço definidas na navalha aberta, a do pescoço cerca de dois dedos acima do pomo de adão. O desenho dura de 10 a 15 dias e, na Silverado, a barba sai por ${precoTexto(barba)}, em cerca de ${barba.minutes} minutos.`,
    secoes: [
      {
        titulo: 'O que é desenhar a barba',
        // Rodada 26: a navalha de lâmina trocável (Pexels) ao lado da gravura,
        // na seção que fala da navalha aberta.
        figuras: [LIVRES.barbeiroGravura, LIVRES.navalhaMadeira],
        paragrafos: [
          'É aparar o volume e definir duas linhas: a de cima, na bochecha, e a de baixo, no pescoço. As duas são fechadas na navalha aberta, que deixa o contorno mais limpo e por mais tempo do que a máquina.',
          'A linha do pescoço é onde mais se erra em casa. Alta demais, a barba parece um queixo postiço; baixa demais, vira pescoço peludo. O ponto certo fica cerca de dois dedos acima do pomo de adão.',
        ],
      },
      {
        titulo: 'Formato para cada rosto',
        paragrafos: [
          'Rosto redondo pede barba mais curta nas laterais e com mais comprimento no queixo, para alongar. Rosto comprido pede o contrário: volume dos lados e queixo curto.',
          'Maxilar marcado combina com barba baixa, que mostra a linha do rosto. Para quem tem falhas, a barba mais curta e bem desenhada disfarça melhor do que deixar crescer. O guia de barba falhada junta o que disfarça, a rotina em casa e quando procurar o dermatologista.',
          'O nome de cada estilo, do cavanhaque ao Van Dyke, e qual combina com cada rosto estão no guia de tipos de barba.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'O desenho dura de 10 a 15 dias. Em casa, o que mantém a barba boa é lavar, secar e passar óleo, que amacia o fio e tira a coceira da fase de crescimento.',
          'Para falhas e fios brancos há dois caminhos na barbearia: a pintura de barba, que cobre o branco e fecha as falhas na hora, e o tratamento com minoxidil, que é de longo prazo.',
          'Se o pescoço costuma ficar com bolinhas depois da navalha, avise o barbeiro antes. O guia de pelo encravado na barba e na nuca explica por que isso acontece, como barbear sem irritar e quando procurar o dermatologista.',
        ],
      },
      {
        titulo: 'Na Silverado',
        figuras: [
          daCasa(
            'cliente-barba',
            'Barba desenhada na navalha, na cadeira da Barbearia Silverado',
            'Barba desenhada na Barbearia Silverado, em Goiânia: volume aparado e as linhas da bochecha e do pescoço fechadas na navalha.',
          ),
        ],
        paragrafos: [
          `Barba é um dos fortes da casa. Custa R$ 47, ou R$ 80 junto com o corte (${precoTexto(corte)} separado). O óleo para barba usado na cadeira fica à venda no balcão.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'De quanto em quanto tempo fazer a barba na barbearia?',
        // Rodada 28: era a resposta de /servicos/barba palavra por palavra.
        a: 'Entre 10 e 15 dias, que é quanto dura o desenho das linhas da bochecha e do pescoço feito na navalha. Com a barba mais cheia, dá para esperar até 3 semanas.',
      },
      {
        q: 'Navalha machuca ou irrita a pele?',
        a: 'Bem feita, não. A pele é preparada antes de a lâmina encostar. Quem tem pele sensível deve avisar o barbeiro logo no começo.',
      },
      {
        q: 'Como disfarçar falha na barba?',
        a: 'Barba mais curta e bem desenhada disfarça na hora. A pintura de barba cobre as falhas por alguns dias, e o minoxidil trata no longo prazo.',
      },
      {
        q: 'Onde fazer barba na navalha em Goiânia?',
        a: onde(`A barba é aparada, desenhada no formato do rosto e fechada na navalha aberta por ${precoTexto(barba)}, ou ${precoTexto(corteBarba)} junto com o corte, e o desenho aguenta de 10 a 15 dias.`),
      },
    ],
    links: [
      ['Serviço de barba e preço', '/servicos/barba'],
      ['Corte + barba', '/servicos/corte-barba'],
      ['Pintura de barba', '/servicos/pintura-barba'],
      ['Tipos de barba e de bigode', '/guias/tipos-de-barba'],
      ['Barba falhada', '/guias/barba-falhada'],
      ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
      ['Óleo e produtos', '/produtos'],
      ['Pelo encravado na barba e na nuca', '/guias/pelo-encravado-barba-e-nuca'],
    ],
  }),

  guia({
    id: 'low-taper',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    titulo: 'Low taper: o que é e diferença do fade · Silverado',
    h1: 'Low taper',
    // Rodada 31: descrição com o prazo e o preço (era "Low taper é o degradê só
    // na costeleta e na nuca. Veja a diferença para low fade, para quem
    // combina, quanto dura e onde fazer em Goiânia.").
    descricao: `Low taper é o degradê só na costeleta e na nuca, sem contornar a orelha, e fica nítido por 2 a 3 semanas. Diferença do low fade e preço em Goiânia: ${precoTexto(corte)}.`,
    lead: `Low taper é o degradê que aparece só na costeleta e na nuca, baixo e curto, sem dar a volta por cima da orelha como o low fade. Fica nítido por 2 a 3 semanas, e na Silverado sai pelo preço do corte: ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'No taper o cabelo diminui até a pele em dois pontos: na frente da orelha (costeleta) e na nuca. A lateral em volta da orelha continua com cabelo. No low taper essa transição é baixa e curta, de poucos centímetros.',
        ],
      },
      {
        titulo: 'Taper ou fade',
        figuras: [
          daCasa(
            'corte-low-fade',
            'Low fade em cabelo cacheado, visto de lado, feito na Barbearia Silverado, Goiânia',
            'Low fade feito na Barbearia Silverado, para comparar com o low taper: no fade a transição dá a volta na cabeça; no taper ela fica só na costeleta e na nuca.',
          ),
          // Rodada 33: esquema próprio, em segundo para a prévia seguir a foto da casa.
          ILUSTRACOES.taperFade,
        ],
        paragrafos: [
          'No fade o degradê dá a volta na cabeça inteira, da costeleta até a nuca, passando por cima da orelha. No taper ele aparece só nas duas pontas.',
          'O resultado é um corte limpo de perto e discreto de longe. É o que muita gente quer quando pede "um degradê bem baixinho".',
          'O low taper também não é o taper clássico do corte social, em que a lateral e a nuca inteiras afinam de cima para baixo até o contorno. O guia de taper clássico mostra essa diferença e as escolhas de nuca e de costeleta.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Para quem usa o topo médio ou comprido, para cabelo cacheado e crespo com volume, e para quem trabalha em ambiente formal. Como mantém a lateral, é um corte que conversa com tesoura: a máquina faz as pontas e a tesoura faz o resto.',
        ],
      },
      {
        titulo: 'Quanto dura e como pedir',
        paragrafos: [
          'A parte raspada é pequena e cresce disfarçada: de 2 a 3 semanas para manter nítido, e quem aceita que a transição cresça estica até 4 ou 5. O prazo dos outros cortes está no guia de quanto em quanto tempo cortar o cabelo. Na cadeira, peça "taper baixo na costeleta e na nuca" e diga se a base vai na pele ou na máquina.',
          `Na Silverado o low taper sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre low taper e low fade?',
        a: 'O low fade contorna a cabeça toda, por cima da orelha. O low taper some só na costeleta e na nuca e deixa a lateral com cabelo.',
      },
      {
        q: 'Low taper funciona em cabelo cacheado?',
        a: 'Funciona muito bem: limpa o contorno e mantém o volume dos cachos na lateral e no topo.',
      },
      {
        q: 'Quanto tempo dura um low taper?',
        a: 'De 2 a 3 semanas com a transição nítida. Como a área raspada é pequena, ele cresce de forma discreta, e quem aceita que a transição cresça estica até 4 ou 5 semanas.',
      },
      {
        q: 'Onde fazer low taper em Goiânia?',
        a: onde(`O low taper sai por ${precoTexto(corte)}, com a máquina nas pontas e a tesoura no resto, e fica nítido por 2 a 3 semanas; para o contorno entre um corte e outro, o acabamento pezinho custa ${precoTexto(pezinho)}.`),
      },
    ],
    links: [
      // Rodada 28: a página do corte, com foto e preço (o texto fala do degradê como corte).
      ['Corte degradê com foto', '/cortes/degrade'],
      ['Low fade', '/cortes/low-fade'],
      ['Mid fade', '/cortes/mid-fade'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
      ['De quanto em quanto tempo cortar', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
      ['Tipos de corte masculino', '/cortes'],
    ],
  }),

  guia({
    id: 'corte-para-cada-rosto',
    publicado: '2026-12-06',
    atualizado: '2027-01-01',
    titulo: 'Qual corte combina com seu rosto · Silverado, Goiânia',
    h1: 'Qual corte combina com o seu rosto',
    descricao:
      'Como escolher o corte masculino pelo formato do rosto e pelo tipo de cabelo: redondo, quadrado, oval, comprido; liso, ondulado, cacheado e crespo.',
    lead: 'O corte que combina com rosto redondo tem laterais baixas e volume no topo, para alongar; no rosto comprido, menos altura no topo encurta; o quadrado e o oval aceitam quase tudo. Depois do formato, pesam o tipo de cabelo e a rotina.',
    secoes: [
      {
        titulo: 'Pelo formato do rosto',
        // Rodada 26: esquema feito para o site, com os 4 formatos desta seção.
        figuras: [ILUSTRACOES.formatosDeRosto],
        paragrafos: [
          'Rosto redondo: laterais baixas e volume no topo, para alongar. Evite corte rente por igual, que arredonda mais.',
          'Rosto quadrado: quase tudo funciona. Laterais curtas mostram o maxilar; topo com textura suaviza.',
          'Rosto comprido: menos altura no topo e um pouco mais de lateral. Franja ou topo penteado para o lado encurtam o rosto.',
          'Rosto oval: é o mais equilibrado e aceita de militar a cabelo comprido. Aqui quem decide é o tipo de cabelo.',
        ],
      },
      {
        titulo: 'Pelo tipo de cabelo',
        paragrafos: [
          'Liso e fino: cortes com camadas na tesoura dão volume. Comprimento demais deixa o fio escorrido. O guia de corte para cabelo liso mostra os cortes do fino e do grosso.',
          'Ondulado: é o mais versátil. Segura bem o médio penteado para trás e os cortes clássicos. O guia de corte para cabelo ondulado mostra os cortes e como não deixar armar.',
          'Cacheado e crespo: laterais em degradê ou taper com o topo solto valorizam o cacho. O corte é feito pensando no cabelo seco, que encolhe. Os guias de corte para cabelo cacheado e para cabelo crespo mostram os cortes de cada um.',
          'Entradas e cabelo ralo: cortes mais curtos disfarçam melhor do que tentar cobrir com comprimento. O guia de corte para entradas mostra o que funciona, o que piora e quando raspar.',
        ],
      },
      {
        titulo: 'O que mais pesa',
        paragrafos: [
          'Rotina. Um corte que pede secador e pomada todo dia não serve para quem sai de casa em cinco minutos. E a frequência: degradê pede retoque a cada 2 ou 3 semanas; um corte clássico na tesoura aguenta um mês.',
          'Na Silverado essa conversa acontece na cadeira, antes de ligar qualquer máquina. Se você não souber explicar o que quer, o barbeiro sugere, e quem decide é você.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual corte masculino combina com rosto redondo?',
        a: 'Os que alongam: laterais baixas e volume no topo, como degradê com topo alto ou um social com mais altura.',
      },
      {
        q: 'Qual o melhor corte para quem tem entradas?',
        a: 'Cortes mais curtos, como o militar ou um degradê com topo baixo. Comprimento para cobrir a entrada costuma chamar mais atenção para ela.',
      },
      {
        q: 'Não sei que corte pedir. O barbeiro ajuda?',
        a: 'Ajuda. Leve fotos do que você gosta e conte como é a sua rotina. O barbeiro olha o rosto e o tipo de cabelo e diz o que funciona.',
      },
      {
        q: 'Onde escolher o corte pelo formato do rosto em Goiânia?',
        a: onde(`A conversa vem antes da máquina: o barbeiro olha o rosto, o tipo de cabelo e a sua rotina, sugere um corte e a escolha final é sua. Qualquer modelo sai por ${precoTexto(corte)}.`),
      },
    ],
    links: [
      ['Corte social com foto', '/cortes/social'],
      ['Corte militar com foto', '/cortes/militar'],
      ['Degradê com foto', '/cortes/degrade'],
      ['Tipos de corte masculino', '/cortes'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Corte para cabelo liso', '/guias/corte-cabelo-liso-masculino'],
      ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
      ['Barba para cada rosto', '/guias/barba-desenhada'],
      ['Corte para cabelo crespo', '/guias/corte-cabelo-crespo-masculino'],
    ],
  }),

  // ── Tendências 2027 ──────────────────────────────────────────────────────
  // Lista do Macoy (08/12/2026), conferida antes de virar texto. Ficaram de
  // fora os nomes sem nenhuma fonte que diga o que são ("Jit Fade", "Mood
  // Cutz", "Autum Cut"): descrever corte inventado seria pior que não falar.
  // Maracá, surf flow, slick flow e flow cut são o mesmo cabelo médio com
  // movimento e viraram uma página só.

  guia({
    id: 'tendencias-cortes-masculinos-2027',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Tendências de cortes masculinos 2027 · Silverado',
    h1: 'Tendências de cortes masculinos para 2027',
    descricao:
      'Os cortes masculinos em alta para 2027, dos mais novos a quem passou dos 30: textura, flow, mullet, side part, shag e tesoura. Onde fazer em Goiânia.',
    lead: `Em alta para 2027: cortes de comprimento médio, com textura e movimento, como flow, shag, mod cut, mullet moderno, curto com textura e side part, e o jit fade entre os mais novos. O degradê desce para o taper baixo. Na Silverado, em Goiânia, todos saem pelo preço do corte: ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que muda',
        figuras: [
          daCasa(
            'corte-skin-fade',
            'Corte skin fade feito na Barbearia Silverado, Jardim América, Goiânia',
            'Skin fade feito na Barbearia Silverado: a transição alta até a pele, que agora divide espaço com o taper baixo.',
          ),
        ],
        paragrafos: [
          'Depois de anos de skin fade com o topo curto, o corte masculino está ganhando comprimento. Os modelos em alta têm camadas, fios que se mexem e caimento natural, e pedem menos produto para ficar em pé.',
          'O degradê não some: ele desce. Em vez da transição alta até a pele, aparece o taper baixo, só na costeleta e na nuca, deixando a lateral com cabelo para conversar com o topo.',
          'Na prática, isso devolve o corte para a tesoura. Camada, franja desfiada e mullet discreto não saem de pente de máquina: saem de barbeiro que sabe cortar mecha por mecha, que é o forte da casa.',
        ],
      },
      {
        titulo: 'Os mais pedidos pelos mais novos',
        paragrafos: [
          'Curto com textura: topo picotado, com os fios separados, e lateral baixa. É o curto que não parece capacete.',
          'Baby mullet: a versão curta do mullet, com a nuca só um pouco mais comprida. É o primeiro passo de quem quer o mullet sem o susto.',
          'Side part: o corte com risca lateral, o clássico de barbearia que voltou com lateral mais baixa e topo com textura.',
          'Surf flow e maracá: cabelo médio, solto e ondulado, com cara de quem acabou de sair do mar.',
          'Jit fade: degradê alto e bem marcado, contorno reto na navalha e o topo cheio, com textura ou cacho.',
          'Mod cut (que aparece também como mood cut): médio com franja cheia e camadas, todo na tesoura.',
          'Nevou e platinado: o cabelo descolorido até o branco ou o loiro bem claro, quase sempre com corte curto. Continuam aparecendo, mas a Silverado não faz descoloração; o guia de nevou e platinado explica o que é e o que a casa faz de mais próximo.',
        ],
      },
      {
        titulo: 'A partir dos 30',
        figuras: [
          daCasa(
            'corte-mullet',
            'Mullet moderno de perfil, com a nuca comprida, feito na Barbearia Silverado, Goiânia',
            'Mullet moderno feito na Barbearia Silverado: a nuca mais longa, com transição suave e lateral discreta.',
          ),
        ],
        paragrafos: [
          'Undercut: lateral curta por igual e topo comprido, penteado para trás ou para o lado, sem degradê no meio.',
          'Shag masculino: médio todo em camadas, com franja desfiada. Corte de tesoura do começo ao fim.',
          'French crop texturizado: topo curto e picotado, franja curta caindo para a frente. Pouca manutenção e disfarça bem as entradas leves; o guia de corte para entradas compara as outras opções.',
          'Raspado sob medida (buzz cut): máquina por igual, na altura certa para a sua cabeça, com o contorno fechado na navalha.',
          'Slick flow e flow cut: o médio penteado para trás, com brilho, ou solto com caimento. Pede paciência para crescer.',
          'Mullet moderno e volume médio com mullet: a nuca mais longa, agora com transição suave e lateral discreta.',
          'Social na tesoura: o corte de sempre, feito todo na tesoura, que cresce sem perder a forma. Nunca saiu de moda e segue no topo da lista.',
        ],
      },
      {
        titulo: 'Como pedir na barbearia',
        paragrafos: [
          'Leve foto. Nome de corte muda de uma barbearia para outra, e "flow" para um pode ser "médio" para outro; a foto não deixa dúvida. Diga também quanto do comprimento você quer manter e quanto tempo gasta arrumando o cabelo de manhã.',
          `Na Silverado qualquer um desses sai pelo preço do corte, ${precoTexto(corte)}. Se você ainda não sabe qual combina, o barbeiro olha o tipo de cabelo e o formato do rosto e sugere, e quem decide é você.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual corte masculino vai estar em alta em 2027?',
        a: 'Os que deixam o cabelo crescer, com camadas, fios soltos e caimento natural: o flow, o shag, o mod cut, o mullet moderno, o curto com textura e o side part. Quem é mais novo pede também o jit fade. O degradê não some, mas fica baixo, no taper da costeleta e da nuca.',
      },
      {
        q: 'O degradê vai sair de moda?',
        a: 'Não. Ele fica mais discreto: a transição desce para a costeleta e a nuca e a lateral mantém cabelo. O skin fade alto perde espaço para o taper baixo.',
      },
      {
        q: 'Qual corte combina com homem de 30 ou 40 anos?',
        a: 'Os que crescem bem e pedem pouco esforço: social na tesoura, side part, french crop texturizado, undercut penteado e o raspado sob medida para quem tem entradas.',
      },
      {
        q: 'Esses cortes custam mais caro?',
        a: `Não na Silverado: todos saem pelo preço do corte, ${precoTexto(corte)}.`,
      },
      {
        q: 'Onde fazer os cortes da moda em Goiânia?',
        a: onde(`Flow, shag, mod cut, mullet moderno, curto com textura e jit fade saem pelo preço do corte, ${precoTexto(corte)}, e os de camada e comprimento são feitos na tesoura, mecha por mecha.`),
      },
    ],
    links: [
      // Rodada 28: a página do corte, com foto e preço (o texto fala do degradê como corte).
      ['Corte degradê com foto', '/cortes/degrade'],
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Corte social com foto', '/cortes/social'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Cabelo flow masculino', '/guias/cabelo-flow-masculino'],
      ['Mullet moderno e baby mullet', '/guias/mullet-moderno'],
      ['Side part', '/guias/side-part'],
      ['Jit fade', '/guias/jit-fade'],
      ['Mod cut', '/guias/mod-cut'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Nevou e platinado (a casa não faz)', '/guias/nevou-platinado-masculino'],
    ],
  }),

  guia({
    id: 'cabelo-flow-masculino',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Cabelo flow masculino: o que é e como chegar lá · Silverado',
    h1: 'Cabelo flow masculino',
    // Rodada 31: "alguns meses" virou o prazo do guia de como deixar crescer
    // (5 a 6 meses saindo de um degradê) no lead, na descrição, em "Como
    // chegar lá" e no FAQ. Descrição antiga: "Flow é o cabelo masculino médio,
    // com movimento e caimento natural. Surf flow, slick flow, flow cut e
    // maracá: diferenças, como deixar crescer e manter."
    descricao:
      'Flow é o cabelo masculino médio, em camadas na tesoura, que leva de 5 a 6 meses saindo do degradê. Surf flow, slick flow e maracá: diferenças e manutenção.',
    lead: `Flow é o cabelo médio que cai sozinho, com movimento e sem armar, cortado em camadas na tesoura. Saindo de um degradê, são de 5 a 6 meses de crescimento, com aparo a cada 6 a 8 semanas no caminho; pronto, ele volta à cadeira no mesmo prazo e, na Silverado, sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'É o cabelo masculino na altura da orelha até a nuca, cortado em camadas para tirar o peso das pontas. O peso fora é o que faz o fio balançar em vez de abrir para os lados.',
          'Não tem lateral raspada: tudo é tesoura. A máquina, quando entra, é só para limpar a nuca e o contorno da orelha.',
        ],
      },
      {
        titulo: 'As variações',
        paragrafos: [
          'Surf flow e maracá: o mais solto. Os fios ficam bagunçados de propósito, com onda, como cabelo seco ao sol depois do mar. Vai bem em cabelo ondulado e liso com corpo.',
          'Slick flow: o mesmo comprimento, penteado para trás com pomada de brilho. É a versão de quem trabalha de camisa e quer o cabelo no lugar o dia inteiro.',
          'Flow cut: o nome geral. Na cadeira, "flow" quer dizer médio com caimento; a foto de referência decide se fica mais solto ou mais penteado.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Liso com corpo e ondulado são os cabelos em que o flow fica mais bonito: com o peso tirado das pontas, o fio balança em vez de abrir. Em liso muito fino, o comprimento médio tende a deixar o fio escorrido, e um curto com textura costuma funcionar melhor. Os guias de corte para cabelo ondulado e para cabelo liso tratam de cada um.',
          'Em cacheado o flow muda de desenho. O cacho encolhe quando seca e ganha volume, então o corte é pensado no cabelo seco, com camadas que deixam o cacho cair em vez de armar.',
        ],
      },
      {
        titulo: 'Como pedir na barbearia',
        paragrafos: [
          'Leve uma foto do flow que você quer e diga se prefere solto, como o surf flow, ou penteado para trás, como o slick. Mostre até onde quer o comprimento: na altura da orelha, no meio da nuca ou encostando no colarinho.',
          'Se você ainda está deixando crescer, diga isso logo no começo. Aí o barbeiro apara só a lateral, a nuca e as pontas e não tira comprimento do topo. Dá para mandar a foto antes pelo WhatsApp e perguntar se o seu cabelo já tem comprimento para o corte.',
        ],
      },
      {
        titulo: 'Como chegar lá',
        figuras: [LIVRES.tesouraPente],
        paragrafos: [
          'Saindo de um degradê, são de 5 a 6 meses de crescimento, porque o fio cresce perto de 1 centímetro por mês, e no meio existe a fase em que o cabelo não tem forma nenhuma. Quem desiste costuma desistir ali.',
          'O que resolve é aparar na tesoura a cada 6 a 8 semanas: tira o volume que estufa em cima da orelha e na nuca e mantém um desenho enquanto o comprimento chega. Aparar não é cortar curto: sai o mínimo.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'Pronto, o flow aguenta de 6 a 8 semanas entre um corte e outro. Em casa, lavar, secar com a toalha sem esfregar e usar pouco produto: um creme leve para o surf flow, pomada para o slick.',
          `Na Silverado o corte sai pelo preço do corte, ${precoTexto(corte)}, e a pomada que o barbeiro usa na finalização fica à venda no balcão.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é corte flow masculino?',
        a: 'É o cabelo médio, da orelha até a nuca, cortado em camadas na tesoura para cair com movimento. Surf flow é a versão solta; slick flow, a penteada para trás.',
      },
      {
        q: 'O que é o corte maracá?',
        a: 'É um dos nomes do cabelo médio solto e ondulado, inspirado no visual de surfista. Na prática, é o mesmo que o surf flow.',
      },
      {
        q: 'Quanto tempo leva para o cabelo ficar flow?',
        a: 'Depende do ponto de partida: saindo de um degradê, de 5 a 6 meses até o comprimento médio, da orelha à nuca. Aparar na tesoura a cada 6 a 8 semanas no caminho evita a fase sem forma.',
      },
      {
        q: 'Cabelo cacheado fica flow?',
        a: 'Fica com outro desenho: o cacho encolhe e ganha volume. O corte é feito pensando no cabelo seco, com camadas que deixam o cacho cair em vez de armar.',
      },
      {
        q: 'Qual produto usar no cabelo flow?',
        a: 'Pouco produto. No surf flow, um creme leve ou uma pomada sem brilho; no slick flow, pomada com brilho para o cabelo ficar penteado para trás.',
      },
      {
        q: 'Qual a diferença entre flow e mullet?',
        a: 'No flow o comprimento é parecido em volta da cabeça e o cabelo cai com movimento. No mullet a nuca fica bem mais comprida que o resto.',
      },
      {
        q: 'Onde cortar cabelo flow em Goiânia?',
        a: onde(`O flow é cortado em camadas na tesoura por ${precoTexto(corte)} e, depois de pronto, volta à cadeira a cada 6 a 8 semanas; quem ainda está deixando crescer apara só a lateral, a nuca e as pontas.`),
      },
    ],
    links: [
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
      ['Como deixar o cabelo crescer', '/guias/como-deixar-o-cabelo-crescer'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
      ['Corte para cabelo liso', '/guias/corte-cabelo-liso-masculino'],
    ],
  }),

  guia({
    id: 'mullet-moderno',
    foto: 'corte-mullet',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Mullet moderno e baby mullet: diferenças · Silverado',
    h1: 'Mullet moderno e baby mullet',
    // Rodada 31: descrição e lead com o prazo do baby mullet e o preço (a
    // descrição era "Mullet moderno, baby mullet e volume médio com mullet: o
    // que muda entre eles, para quem combina, manutenção e como pedir o mullet
    // em Goiânia.").
    descricao: `Mullet moderno liga a nuca comprida à lateral sem degrau; o baby mullet aparece em 2 a 4 meses. Diferenças, retoque e preço em Goiânia: ${precoTexto(corte)}.`,
    lead: `Mullet moderno é o mullet sem degrau: nuca mais comprida que o resto, ligada na tesoura à lateral curta ou em taper baixo. O baby mullet, a versão curta, aparece em 2 a 4 meses saindo do curto. A lateral volta à cadeira a cada 3 ou 4 semanas e, na Silverado, qualquer versão sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'Mullet moderno',
        figuras: [
          daCasa(
            'corte-mullet',
            'Corte mullet feito na Barbearia Silverado, Jardim América, Goiânia',
            'Mullet moderno feito na Barbearia Silverado, em Goiânia: topo com textura, lateral baixa e a nuca mais comprida que o resto.',
          ),
        ],
        paragrafos: [
          'Lateral curta ou em taper baixo, topo com textura e a nuca mais comprida que o resto. A diferença para o mullet dos anos 80 está na ligação: em vez de um degrau entre a nuca e a lateral, uma passagem gradual, feita na tesoura.',
        ],
      },
      {
        titulo: 'Baby mullet',
        paragrafos: [
          'É o mullet curto. A nuca passa só alguns centímetros do resto, o suficiente para aparecer de perfil e sumir de frente. Serve para quem quer experimentar ou trabalha em lugar mais formal.',
          'Também é o caminho para o mullet maior: deixa a nuca crescer aos poucos, aparando a lateral.',
        ],
      },
      {
        titulo: 'Volume médio com mullet',
        paragrafos: [
          'Para quem já tem cabelo médio: o comprimento fica em tudo, com camadas, e a nuca um pouco mais longa. É o mullet de quem passou dos 30, sem lateral raspada, e combina bem com cabelo ondulado.',
        ],
      },
      {
        titulo: 'Manutenção e como pedir',
        paragrafos: [
          'A lateral pede retoque a cada 3 ou 4 semanas; a nuca, bem menos, só para acertar as pontas. Na cadeira, leve foto de perfil e diga quanto a nuca deve passar do resto.',
          `Na Silverado o mullet, em qualquer versão, sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre mullet e baby mullet?',
        a: 'O comprimento da nuca. No baby mullet ela passa só alguns centímetros do resto; no mullet moderno, bem mais. O baby é a versão discreta.',
      },
      {
        q: 'Mullet combina com cabelo cacheado?',
        a: 'Combina muito: o cacho na nuca dá o volume que o mullet pede. O corte é pensado com o cabelo seco, que encolhe.',
      },
      {
        q: 'Quanto tempo leva para crescer um mullet?',
        a: 'Do curto, de 2 a 4 meses para um baby mullet aparecer. No meio do caminho, aparar a lateral e o topo mantém a forma.',
      },
      {
        q: 'Onde fazer mullet em Goiânia?',
        a: onde(`Mullet moderno, baby mullet e volume médio com mullet saem por ${precoTexto(corte)}, com a nuca ligada à lateral na tesoura, sem degrau, e a lateral retocada a cada 3 ou 4 semanas.`),
      },
    ],
    links: [
      ['Mullet', '/cortes/mullet'],
      ['Cabelo flow masculino', '/guias/cabelo-flow-masculino'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
    ],
  }),

  guia({
    id: 'side-part',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Side part: corte social com risca lateral · Silverado',
    h1: 'Side part, o corte com risca lateral',
    // Rodada 31: descrição e lead com o retoque e o preço (a descrição era
    // "Side part é o corte social com risca lateral. O que é, a versão clássica
    // e a moderna, para quem combina, como pentear e onde fazer em Goiânia.").
    descricao: `Side part é o corte social com risca lateral, clássico na tesoura ou moderno em taper baixo, com retoque a cada 3 a 4 semanas. Na Silverado: ${precoTexto(corte)}.`,
    lead: `Side part é o corte social com risca lateral: lateral curta, topo penteado para um lado e a risca marcando a divisão, só penteada ou desenhada na navalha. O clássico aguenta de 3 a 4 semanas; o moderno, com taper baixo, de 2 a 3 semanas. Na Silverado, sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Side part quer dizer risca do lado. A lateral é curta, o topo fica com comprimento para pentear e a risca marca onde um termina e o outro começa. A risca pode ser só penteada ou desenhada com a navalha, para ficar marcada mesmo despenteada.',
        ],
      },
      {
        titulo: 'Clássico ou moderno',
        figuras: [
          daCasa(
            'corte-degrade',
            'Corte masculino com risca lateral marcada e degradê, feito na Barbearia Silverado, Goiânia',
            'Risca lateral marcada com a lateral em degradê, feita na Barbearia Silverado: a versão moderna do side part, com o topo penteado de lado.',
          ),
        ],
        paragrafos: [
          'O clássico tem a lateral na tesoura, curta mas sem pele aparecendo, e o topo penteado com pomada de brilho. É o corte que se via em barbearia antiga e segue o mesmo. A lateral dele é um taper clássico, afinando de cima para baixo até o contorno; o guia de taper clássico explica como escolher a nuca e a costeleta.',
          'O moderno desce a lateral em taper baixo e deixa o topo com textura, penteado com a mão e pomada sem brilho. Mais solto, mas a risca continua lá.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Cabelo liso e ondulado, que obedecem ao pente. Rosto redondo e quadrado ganham linha com a risca. É escolha comum de quem trabalha em ambiente formal e, cada vez mais, dos mais novos. Os guias de corte para cabelo liso e para cabelo ondulado mostram os outros cortes de cada um.',
          'A risca vai do lado em que o cabelo já se divide sozinho, o do redemoinho. Brigar com ele é pentear de novo a cada hora.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'O clássico aguenta de 3 a 4 semanas; o moderno com taper, de 2 a 3 para a lateral continuar limpa. Em casa, pente e pomada: dois minutos.',
          `Na Silverado o side part sai pelo preço do corte, ${precoTexto(corte)}, com o contorno fechado na navalha.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é corte side part?',
        a: 'É o corte com risca lateral: lateral curta, topo com comprimento penteado para um lado e a risca separando os dois.',
      },
      {
        q: 'Side part e corte social são a mesma coisa?',
        a: 'Quase. O social é o corte discreto, curto dos lados e mais longo em cima; o side part é o social com a risca lateral marcada.',
      },
      {
        q: 'De que lado fica a risca?',
        a: 'Do lado em que o cabelo já se divide sozinho, o do redemoinho. O barbeiro mostra na cadeira.',
      },
      {
        q: 'Onde fazer side part em Goiânia?',
        a: onde(`O side part sai por ${precoTexto(corte)}, no clássico com a lateral na tesoura ou no moderno com taper baixo, e a risca pode ser desenhada na navalha para ficar marcada.`),
      },
    ],
    links: [
      ['Americano', '/cortes/americano'],
      ['Social', '/cortes/social'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
      ['Corte para cabelo liso', '/guias/corte-cabelo-liso-masculino'],
      ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
    ],
  }),

  guia({
    id: 'french-crop',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'French crop texturizado: o que é e como pedir · Silverado',
    h1: 'French crop texturizado',
    // Rodada 31: descrição e lead com quanto dura e o preço; saiu "fica com
    // cara de corte recém-feito" (a descrição era "French crop é o corte curto
    // com franja reta e topo texturizado. Para quem combina, como pedir, quanto
    // dura e onde fazer o french crop em Goiânia.").
    descricao: `French crop é o corte curto de franja reta e topo texturizado, que fica no lugar por 3 a 4 semanas. Como pedir e preço na Silverado, em Goiânia: ${precoTexto(corte)}.`,
    lead: `French crop é o corte curto de topo picotado e penteado para a frente, com a franja curta acima da testa e a lateral em taper ou degradê baixo. A franja fica no lugar por 3 a 4 semanas e, na Silverado, o corte sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'O cabelo do topo é penteado para a frente e cortado curto, com uma franja reta acima da testa. A lateral desce em taper ou degradê baixo. É um corte de origem clássica que voltou com o topo texturizado.',
        ],
      },
      {
        titulo: 'O texturizado',
        paragrafos: [
          'A textura é o topo picotado: a tesoura corta as pontas em alturas diferentes para os fios se separarem em vez de ficarem lisos como um capacete. A franja também sai irregular, sem linha de régua.',
        ],
      },
      {
        titulo: 'French crop e corte César',
        paragrafos: [
          'O corte César é o parente clássico do french crop. Segundo o verbete "Caesar cut" da Wikipedia em inglês, ele tem a franja curta, cortada reta na horizontal, e o cabelo em camadas de 2 a 5 cm na cabeça toda, e leva o nome do imperador romano Augusto, retratado com o cabelo assim.',
          'O french crop parte da mesma franja para a frente, mas deixa o topo mais comprido que a lateral, picotado na tesoura, com a lateral em taper ou degradê baixo. O guia de corte para cabelo crespo mostra o César com a foto de um busto de Augusto.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Para quem tem entradas leves: a franja para a frente disfarça. Para cabelo grosso, liso ou ondulado, e rosto oval ou comprido. Quem tem o rosto redondo costuma preferir o topo com um pouco mais de altura.',
          'Em entrada mais funda, o guia de corte para entradas mostra os cortes que funcionam melhor.',
        ],
      },
      {
        titulo: 'Manutenção e como pedir',
        paragrafos: [
          'Dura de 3 a 4 semanas. Em casa, pomada sem brilho ou pó na ponta dos dedos, mexendo o topo para a frente. Na cadeira, peça "french crop com topo texturizado" e diga a altura da lateral.',
          `Na Silverado sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é french crop?',
        a: 'É o corte curto com o topo penteado para a frente, franja reta acima da testa e lateral baixa. O texturizado tem o topo picotado.',
      },
      {
        q: 'French crop disfarça entradas?',
        a: 'Disfarça as leves: a franja para a frente cobre a linha da testa. Em entrada mais funda, um corte mais curto costuma funcionar melhor.',
      },
      {
        q: 'Quanto tempo dura um french crop?',
        a: 'De 3 a 4 semanas com a franja no lugar. Depois ela começa a cair nos olhos.',
      },
      {
        q: 'Qual a diferença entre french crop e corte César?',
        a: 'Os dois têm a franja curta para a frente. No César, o cabelo fica em camadas curtas e parecidas na cabeça toda, com a franja reta; no french crop, o topo é mais comprido e picotado, e a lateral desce em taper ou degradê.',
      },
      {
        q: 'Onde fazer french crop em Goiânia?',
        a: onde(`O french crop sai por ${precoTexto(corte)}, com o topo picotado na tesoura e a lateral em taper ou degradê baixo, e segura a franja no lugar por 3 a 4 semanas.`),
      },
    ],
    links: [
      ['Low fade com foto', '/cortes/low-fade'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Corte para cabelo crespo e corte César', '/guias/corte-cabelo-crespo-masculino'],
      ['Corte curto com textura', '/guias/curto-com-textura'],
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Qual corte combina com o seu rosto', '/guias/corte-para-cada-rosto'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
    ],
  }),

  guia({
    id: 'undercut',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Undercut e corte Peaky Blinders: o que é · Silverado',
    h1: 'Undercut e corte Peaky Blinders',
    descricao:
      'Undercut é a lateral curta por igual e o topo comprido, sem transição. De onde vem, o corte Peaky Blinders, como pedir e onde fazer em Goiânia.',
    lead: `Undercut é o corte de lateral e nuca curtas por igual e topo comprido, separados por uma linha, sem degradê no meio. O corte Peaky Blinders é um undercut com a lateral bem curta e o topo penteado para trás ou de lado com pomada. Na Silverado sai pelo preço do corte, ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'A lateral e a nuca vão na máquina, na mesma altura, e o topo fica com comprimento: de alguns centímetros até a altura do queixo. A separação entre os dois é uma linha, sem transição.',
        ],
      },
      // Rodada 13 (01/01/2027): origem conferida no verbete "Undercut
      // (hairstyle)" da Wikipedia em inglês. Ficam de fora de propósito os
      // trechos do verbete sobre o exército alemão, a extrema direita e os
      // apelidos políticos do corte.
      {
        titulo: 'De onde vem',
        paragrafos: [
          'Segundo o verbete "Undercut (hairstyle)" da Wikipedia em inglês, da virada do século 20 até os anos 1920 o undercut era comum entre os rapazes da classe trabalhadora e as gangues de rua, como os Peaky Blinders, de Birmingham, na Inglaterra: cabelo comprido era desvantagem numa briga. O mesmo verbete conta que o corte era associado a quem não podia pagar um barbeiro que fizesse a transição da lateral.',
          'Foi moda dos anos 1910 aos anos 1940 e seguiu comum até os anos 1960, quando o cabelo mais comprido dos mods e das bandas britânicas tomou o lugar dele. Voltou no começo dos anos 2010, na versão dos anos 1930 e 1940, com pomada e o topo penteado para trás ou de lado, e ficou associado a personagens de séries de época como Boardwalk Empire e Peaky Blinders.',
        ],
      },
      {
        titulo: 'Undercut ou degradê',
        figuras: [
          daCasa(
            'corte-degrade',
            'Corte degradê feito na Barbearia Silverado, Jardim América, Goiânia',
            'Degradê feito na Barbearia Silverado: a lateral vai diminuindo até sumir. No undercut ela fica curta por igual, separada do topo por uma linha.',
          ),
        ],
        paragrafos: [
          'No degradê a lateral vai diminuindo até sumir. No undercut ela é curta por igual e o contraste com o topo é o próprio desenho do corte. Também existe o undercut com taper baixo, para quem quer a nuca mais limpa.',
        ],
      },
      {
        titulo: 'Como usar o topo',
        paragrafos: [
          'Penteado para trás com pomada, que é a versão mais pedida a partir dos 30; de lado, com risca; ou solto, caindo sobre a lateral. O mesmo corte vira três, dependendo de como você penteia.',
          'O penteado para trás tem guia próprio, o do slicked back, que também serve com a lateral em degradê, em taper ou na tesoura.',
        ],
      },
      {
        titulo: 'Corte Peaky Blinders: como pedir',
        paragrafos: [
          'O corte Peaky Blinders é um undercut: lateral e nuca bem curtas na máquina, por igual, e a linha marcada onde começa o topo, sem transição. É o que muitas listas chamam de undercut desconectado.',
          'O topo fica com comprimento para pentear para trás ou de lado. Com pomada de brilho, o acabamento fica alinhado, como na versão dos anos 1930 e 1940; com pomada sem brilho, fica mais solto. Leve uma foto de frente e de perfil e diga a altura da lateral.',
        ],
      },
      {
        titulo: 'Para quem combina e manutenção',
        paragrafos: [
          'Para cabelo grosso e com muito volume na lateral, que o undercut elimina. Funciona em liso e ondulado. A lateral pede retoque a cada 3 semanas; o topo, a cada 6 a 8.',
          `Na Silverado sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre undercut e degradê?',
        a: 'No degradê a lateral diminui aos poucos. No undercut ela é curta por igual, e a linha entre a lateral e o topo fica marcada.',
      },
      {
        q: 'Undercut é para homem de 30 anos?',
        a: 'É um dos mais pedidos a partir dos 30, na versão com o topo penteado para trás: fica arrumado o dia inteiro com pouca pomada.',
      },
      {
        q: 'De quanto em quanto tempo manter o undercut?',
        a: 'A lateral a cada 3 semanas, para a linha continuar nítida. O topo dura de 6 a 8 semanas.',
      },
      {
        q: 'O que é o corte Peaky Blinders?',
        a: 'É um undercut: lateral e nuca bem curtas por igual, a linha marcada onde começa o topo e o topo penteado para trás ou de lado com pomada. O nome vem da gangue de Birmingham do começo do século 20, que usava esse tipo de corte, e da série de TV sobre ela.',
      },
      {
        q: 'Qual a origem do undercut?',
        a: 'Da virada do século 20 até os anos 1920, era o corte dos rapazes da classe trabalhadora e de gangues de rua, como os Peaky Blinders, de Birmingham. Foi moda até os anos 1940 e voltou no começo dos anos 2010, com pomada no topo.',
      },
      {
        q: 'Onde fazer undercut ou corte Peaky Blinders em Goiânia?',
        a: `${ONDE} O undercut, com o topo para trás ou de lado, sai pelo preço do corte, ${precoTexto(corte)}.`,
      },
    ],
    links: [
      ['Degradê', '/cortes/degrade'],
      ['Side part', '/guias/side-part'],
      ['Cortes masculinos por década', '/guias/cortes-masculinos-por-decada'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Slicked back, o penteado para trás', '/guias/slicked-back-masculino'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
    ],
  }),

  guia({
    id: 'shag-masculino',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Shag masculino: o que é e como pedir o corte · Silverado',
    h1: 'Shag masculino',
    descricao:
      'O shag masculino é o corte médio em camadas, com franja desfiada e movimento. Como é feito na tesoura, para quem combina e onde fazer em Goiânia.',
    lead: `Shag masculino é o corte médio todo em camadas, curtas no alto da cabeça e longas nas pontas, com franja desfiada, feito na tesoura. Fica melhor no ondulado e no liso grosso, dura de 6 a 8 semanas e, na Silverado, sai pelo preço do corte: ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Camadas curtas no alto da cabeça, que dão volume, e camadas mais longas embaixo, que deixam as pontas leves. A franja é desfiada e se junta ao resto. O efeito é de cabelo despenteado com intenção.',
        ],
      },
      {
        titulo: 'Por que é corte de tesoura',
        paragrafos: [
          'Não existe pente de máquina para camada. Cada mecha é levantada e cortada num ângulo, e o desfiado das pontas é feito com a tesoura ou a navalha. É o tipo de corte em que a mão do barbeiro aparece mais.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Para cabelo ondulado, que é onde o shag fica mais bonito, e para liso grosso. Pede pelo menos comprimento médio. Vai bem em rosto comprido e oval, porque o volume nas laterais equilibra. O guia de corte para cabelo ondulado mostra os outros cortes que deixam a onda aparecer.',
        ],
      },
      {
        titulo: 'Como pedir na barbearia',
        paragrafos: [
          'Leve foto e diga quanto comprimento quer manter. Três coisas mudam o shag de uma versão para outra: onde começam as camadas (mais alto dá mais volume no topo), o tamanho da franja e quanto cabelo fica na nuca.',
          'Se o seu cabelo é liso fino, avise: o barbeiro usa menos camadas para o corte não ficar ralo. E se o cabelo ainda está curto, o shag espera. Primeiro ele precisa chegar ao comprimento médio, com aparos no caminho, como explica o guia de como deixar o cabelo crescer.',
        ],
      },
      {
        titulo: 'Shag, wolf cut, mod cut e mullet',
        figuras: [
          daCasa(
            'corte-mullet',
            'Mullet de perfil, com a lateral curta, o topo com textura e a nuca mais longa, feito na Barbearia Silverado, Goiânia',
            'Mullet feito na Barbearia Silverado, em Goiânia: a nuca mais longa se destaca e a lateral fica curta. No shag as camadas se espalham pela cabeça toda, sem uma parte que se destaque.',
          ),
        ],
        paragrafos: [
          'São parentes, todos de tesoura e com camadas, e os nomes se misturam nas listas de tendência. No shag as camadas estão na cabeça toda, sem uma parte que se destaque.',
          'O wolf cut junta o shag com o mullet: o volume fica no topo e a nuca é mais longa, mas as camadas descem sem degrau. No mullet a nuca se destaca do resto do cabelo. O mod cut fica do outro lado: comprimento parecido em volta da cabeça e a franja cheia como destaque.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'Dura de 6 a 8 semanas. Em casa, secar com a mão amassando os fios e um creme leve; quanto menos pente, melhor.',
          `Na Silverado sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é shag masculino?',
        a: 'É o corte médio em camadas, mais curtas no topo e mais longas nas pontas, com franja desfiada e movimento.',
      },
      {
        q: 'Shag combina com cabelo liso?',
        a: 'Combina com liso grosso. Em liso fino as camadas somem; nesse caso o barbeiro ajusta para menos camadas.',
      },
      {
        q: 'Qual a diferença entre shag e mullet?',
        a: 'No mullet a nuca é bem mais longa que o resto. No shag as camadas estão na cabeça toda, sem uma parte que se destaque.',
      },
      {
        q: 'Qual a diferença entre shag e wolf cut?',
        a: 'O wolf cut é um shag com a nuca mais longa e o volume concentrado no topo. No shag as camadas ficam espalhadas pela cabeça toda.',
      },
      {
        q: 'Shag masculino precisa de produto?',
        a: 'Pouco. Secar amassando os fios com a mão faz boa parte do trabalho, e um creme leve ajuda a separar as camadas.',
      },
      {
        q: 'Onde fazer shag masculino em Goiânia?',
        a: onde(`O shag é feito todo na tesoura, camada por camada, por ${precoTexto(corte)}; funciona melhor no ondulado e no liso grosso e volta à cadeira a cada 6 a 8 semanas.`),
      },
    ],
    links: [
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Cabelo flow masculino', '/guias/cabelo-flow-masculino'],
      ['Mullet moderno e baby mullet', '/guias/mullet-moderno'],
      ['Wolf cut masculino', '/guias/wolf-cut-masculino'],
      ['Mod cut masculino', '/guias/mod-cut'],
      ['Como deixar o cabelo crescer', '/guias/como-deixar-o-cabelo-crescer'],
      ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
    ],
  }),

  guia({
    id: 'buzz-cut',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Buzz cut: o que é e números do pente · Silverado',
    h1: 'Buzz cut, o raspado sob medida',
    // Rodada 31: descrição e lead com os milímetros que o título promete, o
    // retoque e o preço (a descrição era "Buzz cut é o cabelo raspado na
    // máquina, com a mesma altura em tudo ou quase. Números de pente, para
    // quem combina, manutenção e onde fazer em Goiânia.").
    descricao: `Buzz cut é o raspado na máquina do pente 1 ao 4, de 3 mm a 13 mm, igual em tudo ou com o topo maior. Retoque a cada 2 a 3 semanas; em Goiânia, ${precoTexto(corte)}.`,
    lead: `Buzz cut é o cabelo todo raspado na máquina, entre 3 mm e 13 mm (do pente 1 ao 4 na numeração mais usada), por igual ou com o topo um pente acima. O que deixa sob medida é a altura pensada para a sua cabeça e o contorno fechado na navalha; o retoque é a cada 2 a 3 semanas, por ${precoTexto(corte)} na Silverado.`,
    secoes: [
      {
        titulo: 'O que é',
        figuras: [
          daCasa(
            'corte-militar',
            'Corte militar feito na Barbearia Silverado, Jardim América, Goiânia',
            'Corte militar feito na Barbearia Silverado, em Goiânia: máquina rente e a testa desenhada na navalha.',
          ),
          LIVRES.maquinaMetal,
        ],
        paragrafos: [
          'É o cabelo inteiro na máquina, do pente 1 ao 4 (de 3 mm a 13 mm na numeração mais citada, a da Wahl), com a mesma altura na cabeça toda ou com o topo um número acima. Sem franja, sem pomada, sem secador. A tabela de todos os pentes em milímetros está no guia dos números do pente.',
        ],
      },
      {
        titulo: 'O que deixa sob medida',
        paragrafos: [
          'Três detalhes. A altura: o número certo depende do formato da cabeça e da cor do couro cabeludo. O contorno da testa, da orelha e da nuca, fechado na navalha. E a nuca, que pode ser quadrada, arredondada ou com um taper baixo.',
          'É isso que separa um raspado de barbearia de um raspado feito em casa.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Para quem tem entradas ou cabelo fino, que no raspado deixam de aparecer. Para quem quer rotina zero, e para o calor de Goiânia. Rosto oval e quadrado ficam bem; com barba, o conjunto fica mais equilibrado ainda.',
          'Quem está em dúvida entre raspar e manter um pouco de cabelo encontra as outras opções no guia de corte para entradas.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'De 2 a 3 semanas: como é curto, qualquer centímetro aparece. O contorno é o primeiro a sair do lugar.',
          `Na Silverado sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é buzz cut?',
        a: 'É o cabelo raspado na máquina, com a mesma altura na cabeça toda ou com o topo um número acima, e o contorno fechado.',
      },
      {
        q: 'Qual a diferença entre buzz cut e militar?',
        a: 'São parentes. O militar costuma ter a lateral mais curta que o topo e a testa desenhada; o buzz cut tende a ser por igual.',
      },
      {
        q: 'Raspado disfarça entradas?',
        a: 'Disfarça: com o cabelo todo curto, a diferença entre a entrada e o resto quase não aparece.',
      },
      {
        q: 'Onde fazer buzz cut em Goiânia?',
        a: onde(`O buzz cut sai por ${precoTexto(corte)}, do pente 1 ao 4 na altura escolhida para a sua cabeça, com testa, orelha e nuca fechadas na navalha, e pede retoque a cada 2 a 3 semanas.`),
      },
    ],
    links: [
      ['Militar', '/cortes/militar'],
      ['Números do pente da máquina em mm', '/guias/numeros-do-pente-da-maquina'],
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
      ['Barba desenhada', '/guias/barba-desenhada'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
    ],
  }),

  guia({
    id: 'curto-com-textura',
    publicado: '2026-12-08',
    atualizado: '2027-01-01',
    titulo: 'Corte curto com textura: o que é e finalização · Silverado',
    h1: 'Corte curto com textura',
    descricao:
      'O corte curto com textura tem topo picotado, com movimento, e lateral baixa. O que é, para quem combina, como finalizar e onde fazer em Goiânia.',
    lead: `Corte curto com textura é o curto que não parece capacete: topo picotado para os fios se separarem e lateral em taper ou degradê baixo. Dura de 3 a 4 semanas, finaliza com pomada sem brilho ou pó e sai por ${precoTexto(corte)} na Silverado.`,
    secoes: [
      {
        titulo: 'O que é',
        figuras: [
          daCasa(
            'corte-degrade-v',
            'Cabelo masculino visto de trás, com o topo curto de fios separados e em pé e o degradê com um V na nuca, feito na Barbearia Silverado, Goiânia',
            'Degradê com V na nuca feito na Barbearia Silverado, em Goiânia, visto de trás: o topo curto sai com os fios separados e em pé, e a lateral desce até a pele.',
          ),
        ],
        paragrafos: [
          'Topo de 3 a 6 centímetros, cortado na tesoura em alturas diferentes, e lateral baixa. Os fios ficam separados, com movimento, em vez de deitados todos para o mesmo lado.',
        ],
      },
      {
        titulo: 'Como sai a textura',
        paragrafos: [
          'A tesoura entra na ponta da mecha, em pé, e tira pedacinhos em vez de cortar reto. Em cabelo grosso, a navalha ajuda a tirar o volume por dentro. O resultado aparece mesmo sem produto.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'É o curto mais pedido pelos mais novos e serve para quase todo mundo que quer praticidade. Fica melhor em liso grosso e ondulado; em cacheado, a textura já vem do próprio cacho.',
        ],
      },
      {
        titulo: 'Finalização e manutenção',
        paragrafos: [
          'Pomada sem brilho ou pó, espalhado com a ponta dos dedos, mexendo o topo. Dura de 3 a 4 semanas.',
          `Na Silverado sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é corte curto com textura?',
        a: 'É o corte curto com o topo picotado na tesoura, para os fios se separarem e ganharem movimento, e a lateral baixa.',
      },
      {
        q: 'Que produto usar no cabelo texturizado?',
        a: 'Pomada sem brilho ou pó modelador, em pouca quantidade, nas pontas. O brilho deixa o fio pesado e a textura some.',
      },
      {
        q: 'Corte texturizado funciona em cabelo fino?',
        a: 'Funciona com o topo mais curto: a textura dá volume. Comprido demais, o fio fino deita.',
      },
      {
        q: 'Onde fazer corte texturizado em Goiânia?',
        a: onde(`O topo é picotado na tesoura, com a navalha tirando volume por dentro no cabelo grosso, e o corte sai por ${precoTexto(corte)}, com retoque a cada 3 a 4 semanas.`),
      },
    ],
    links: [
      ['Low fade com foto', '/cortes/low-fade'],
      ['Degradê com V com foto', '/cortes/degrade-v'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['French crop texturizado', '/guias/french-crop'],
      ['Low taper', '/guias/low-taper'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
    ],
  }),

  // 14/12/2026: mais dois nomes da lista do Macoy ("Jit Fade" e "Mood Cutz",
  // que nas fontes aparece como mod cut) e guias para buscas frequentes que
  // conversam com a pauta do Lucas (tesoura, cabelo comprido, cacheado).
  // "Autum Cut" segue de fora: nenhuma fonte diz que corte é esse.

  guia({
    id: 'jit-fade',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Jit fade: o que é, manutenção e como pedir · Silverado',
    h1: 'Jit fade',
    descricao:
      'Jit fade é o degradê alto e bem marcado, com contorno reto e topo com textura ou cachos. O que é, para quem combina, manutenção e onde fazer em Goiânia.',
    lead: `Jit fade é o degradê alto que viralizou no TikTok: lateral e nuca bem curtas subindo rápido até o topo, contorno da testa reto e topo com textura, cacho ou twist. Perde o contraste em 2 a 3 semanas e, na Silverado, sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'De onde vem o nome',
        paragrafos: [
          '"Jit" é gíria americana, da Flórida, para garoto novo. O corte ganhou esse nome porque virou o degradê da molecada por lá e se espalhou pelos vídeos de barbeiro nas redes.',
          'Na prática, é um high fade: a transição começa bem baixa, quase na pele, e sobe até perto da linha onde a cabeça faz a curva. O que dá a cara do jit é o contraste entre a lateral limpa e o topo cheio.',
        ],
      },
      {
        titulo: 'Como é feito',
        paragrafos: [
          'A lateral sai na máquina, em passos curtos de pente para a transição não fazer degrau; quanto cada número deixa de cabelo está no guia dos números do pente da máquina. A testa e as têmporas são fechadas na navalha, com o contorno reto, que é o detalhe que mais aparece no corte.',
          'O topo depende do cabelo: em cacheado e crespo, os cachos ficam soltos ou em twist; em liso, o topo é picotado na tesoura para ganhar textura e não deitar.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Fica melhor em cabelo cacheado e crespo, que segura volume em cima sem produto. Em liso fino, o topo tende a deitar e o contraste some. O guia de corte para cabelo crespo mostra os outros cortes que funcionam nesse cabelo.',
          'É um corte que chama atenção. Quem prefere algo mais discreto costuma ficar mais feliz com o low taper, que mantém cabelo na lateral.',
        ],
      },
      {
        titulo: 'Jit fade, high fade e skin fade',
        figuras: [
          daCasa(
            'corte-skin-fade',
            'Skin fade com a lateral até a pele e o topo cacheado, de perfil, feito na Barbearia Silverado, Goiânia',
            'Skin fade feito na Barbearia Silverado, em Goiânia: a transição desce até a pele e o topo cacheado fica cheio. É esse acabamento na pele que o jit fade costuma usar, somado à altura do degradê e ao contorno reto na testa.',
          ),
        ],
        paragrafos: [
          'High fade é o nome da altura: o degradê que sobe até perto da curva da cabeça. Skin fade é o acabamento: a transição desce até a pele. O jit fade costuma juntar os dois, alto e com a parte de baixo quase na pele, e soma o contorno reto e o topo cheio.',
          'Para comparar: o mid fade para no meio da lateral e fica menos marcado, e o low taper, só na costeleta e na nuca, é a opção mais discreta. O guia de tipos de degradê mostra cada altura com foto.',
        ],
      },
      {
        titulo: 'Como pedir na barbearia',
        paragrafos: [
          'Leve foto. Jit fade é nome de rede social, e nem todo barbeiro chama o corte assim. O que define o corte na cadeira é a altura do degradê, se ele desce até a pele ou para na máquina, como fica o contorno da testa e o que acontece com o topo: cachos soltos, twist ou textura na tesoura.',
          'Diga também se quer o contorno bem reto, que é a marca do jit, ou mais natural, e quanto do topo quer manter. Em cabelo cacheado, o barbeiro corta o topo pensando no cacho seco, que encolhe.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'Degradê alto cresce rápido no olho: em 2 a 3 semanas a lateral já perde o contraste. Para manter o jit sempre marcado, o acabamento da lateral e do contorno resolve entre um corte e outro.',
          `Na Silverado o jit fade sai pelo preço do corte, ${precoTexto(corte)}. Degradê é o corte mais pedido da casa, em todas as alturas e também na pele, e a foto de referência pode ir antes pelo WhatsApp.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é jit fade?',
        a: 'É um degradê alto e bem marcado, com contorno da testa reto na navalha e o topo cheio, com textura, cacho ou twist. O nome vem da gíria americana para garoto novo.',
      },
      {
        q: 'Qual a diferença entre jit fade e mid fade?',
        a: 'A altura: no mid fade a transição termina no meio da lateral; no jit ela sobe até perto do topo e o contorno é mais marcado.',
      },
      {
        q: 'De quanto em quanto tempo refazer o jit fade?',
        a: 'Entre 2 e 3 semanas para manter a lateral bem limpa.',
      },
      {
        q: 'Qual a diferença entre jit fade e skin fade?',
        a: 'Skin fade é o degradê que desce até a pele, em qualquer altura. O jit fade é um degradê alto, quase sempre com a parte de baixo na pele, mais o contorno reto da testa e o topo cheio.',
      },
      {
        q: 'Jit fade funciona em cabelo liso?',
        a: 'Funciona com o topo picotado na tesoura para ganhar textura. Em liso fino o topo tende a deitar e o contraste com a lateral diminui.',
      },
      {
        q: 'Onde fazer jit fade em Goiânia?',
        a: onde(`O jit fade custa ${precoTexto(corte)}, como qualquer corte, com a lateral subindo em passos curtos de pente e a testa fechada reta na navalha; mandar a foto antes pelo WhatsApp ${BUSINESS.phoneDisplay} ajuda a combinar a altura.`),
      },
    ],
    links: [
      // Rodada 28: a página do corte, com foto e preço (o texto fala do degradê como corte).
      ['Corte degradê com foto', '/cortes/degrade'],
      ['Mid fade com foto', '/cortes/mid-fade'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Números do pente da máquina em mm', '/guias/numeros-do-pente-da-maquina'],
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['Tendências de cortes para 2027', '/guias/tendencias-cortes-masculinos-2027'],
      ['Low taper', '/guias/low-taper'],
      ['Corte para cabelo crespo', '/guias/corte-cabelo-crespo-masculino'],
    ],
  }),

  guia({
    id: 'mod-cut',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Mod cut (mood cut) masculino na tesoura · Silverado',
    h1: 'Mod cut masculino',
    descricao:
      'O mod cut, também escrito mood cut, é o corte médio com franja cheia e camadas, feito na tesoura. O que é, para quem combina e onde fazer em Goiânia.',
    lead: `Mod cut, que nas listas brasileiras aparece como mood cut, é o corte médio com franja cheia e camadas, da Inglaterra dos anos 1960. Pede de 8 a 12 centímetros no topo e corte a cada 4 a 6 semanas; na Silverado, sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Cabelo médio, com a franja cheia caindo na testa, camadas que se conectam do topo até a nuca e a lateral cobrindo a parte de cima da orelha. Nada de lateral raspada: o cabelo tem o mesmo peso em volta da cabeça.',
          'O nome vem dos "mods", a juventude britânica dos anos 1960. A versão de hoje é mais solta, com textura nas pontas, e costuma ganhar um taper bem baixo na nuca para não pesar.',
        ],
      },
      {
        titulo: 'Corte de tesoura',
        figuras: [LIVRES.tesourasEstojo],
        paragrafos: [
          'É um corte feito quase todo na tesoura. A franja e as camadas precisam ser cortadas mecha por mecha, olhando o caimento, senão o cabelo fica em formato de cuia. É o tipo de corte em que a casa é mais forte.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Liso e ondulado com volume médio a grosso. Funciona bem para quem tem testa alta, porque a franja cobre. Em cabelo muito fino, as camadas ficam ralas e vale um modelo mais curto.',
          'Precisa de comprimento: em média 8 a 12 centímetros no topo. Quem vem de um degradê leva de 5 a 6 meses deixando crescer, com aparos no caminho, porque o cabelo cresce em média 1 centímetro por mês.',
        ],
      },
      {
        titulo: 'Mod cut, shag e mullet',
        paragrafos: [
          'Os três são cortes de tesoura com camadas, e os nomes se misturam nas listas. No mod cut o comprimento é parecido em volta da cabeça e o destaque é a franja cheia. No shag as camadas são mais marcadas, curtas no topo e longas nas pontas, com a franja desfiada. No mullet a nuca é bem mais comprida que o resto.',
        ],
      },
      {
        titulo: 'Como pedir na barbearia',
        paragrafos: [
          'Leve foto de frente e de lado. No mod cut, o que mais muda de uma versão para outra é a franja: diga onde ela deve parar (na sobrancelha, um pouco acima ou caindo perto dos olhos), se a lateral cobre a orelha e se quer a nuca limpa com um taper bem baixo ou com cabelo.',
          'Se o topo ainda não tem comprimento, conte isso ao barbeiro. Ele corta já pensando no formato final e tira só o que cresce para fora, na lateral e na nuca, até o cabelo chegar lá.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'O corte inteiro segue o ritmo do cabelo médio na tesoura: de 4 a 6 semanas entre um corte e outro. A franja costuma pedir acerto antes, porque é a primeira parte a cair nos olhos.',
        ],
      },
      {
        titulo: 'Finalização',
        paragrafos: [
          'Secar com os dedos, jogando a franja para a frente, e um pouco de pomada sem brilho ou spray de sal para a textura. Pomada pesada tira o movimento das camadas; o guia de pomadas explica qual usar em cada corte.',
          `Na Silverado o mod cut sai pelo preço do corte, ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é mod cut?',
        a: 'É o corte masculino médio, com franja cheia e camadas conectadas, que vem da moda britânica dos anos 1960. É feito na tesoura.',
      },
      {
        q: 'Mood cut e mod cut são o mesmo corte?',
        a: 'Sim. O nome certo é mod cut, de "mods"; "mood cut" é a forma como ele aparece escrito em muitas listas de tendência.',
      },
      {
        q: 'Qual a diferença entre mod cut e mullet?',
        a: 'No mullet a nuca é bem mais comprida que o resto. No mod cut o comprimento é parecido em volta da cabeça e o destaque é a franja.',
      },
      {
        q: 'Mod cut e shag são a mesma coisa?',
        a: 'Não. Os dois são de tesoura e têm camadas, mas no mod cut o destaque é a franja cheia e o comprimento parecido em volta da cabeça. No shag as camadas são mais marcadas, curtas no topo e longas nas pontas.',
      },
      {
        q: 'De quanto em quanto tempo aparar o mod cut?',
        a: 'O corte inteiro, de 4 a 6 semanas, como todo cabelo médio na tesoura. A franja pode pedir um acerto antes.',
      },
      {
        q: 'Onde fazer mod cut em Goiânia?',
        a: onde(`O mod cut é cortado quase todo na tesoura por ${precoTexto(corte)}, pede de 8 a 12 centímetros no topo e volta à cadeira a cada 4 a 6 semanas, com a franja acertada antes se começar a cair nos olhos.`),
      },
    ],
    links: [
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Shag masculino', '/guias/shag-masculino'],
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Como deixar o cabelo crescer', '/guias/como-deixar-o-cabelo-crescer'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
    ],
  }),

  guia({
    id: 'wolf-cut-masculino',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Wolf cut masculino: o que é e como pedir · Silverado',
    h1: 'Wolf cut masculino',
    descricao:
      'Wolf cut é o corte com volume no topo, camadas desfiadas e nuca mais longa, misturando shag e mullet. Para quem combina e onde fazer em Goiânia.',
    lead: `Wolf cut é o shag com a nuca do mullet: volume e camadas no topo, franja desfiada e nuca mais longa, sem degrau. O nome vem do visual de juba. A manutenção é a cada 6 a 8 semanas e, na Silverado, sai pelo preço do corte: ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        figuras: [
          daCasa(
            'corte-mullet',
            'Mullet com a lateral curta, franja desfiada e a nuca mais comprida, de perfil, feito na Barbearia Silverado, Goiânia',
            'Mullet feito na Barbearia Silverado, em Goiânia: a lateral curta e a nuca que se destaca do resto do cabelo. No wolf cut a lateral fica com cabelo e as camadas descem do topo até a nuca sem esse degrau.',
          ),
        ],
        paragrafos: [
          'Camadas curtas no alto da cabeça, que dão volume, e camadas mais longas caindo na nuca. A lateral fica com cabelo, mais curta que a nuca, e a franja é desfiada.',
          'A diferença para o mullet é a transição: no mullet a nuca se destaca do resto; no wolf as camadas descem sem degrau e o volume fica concentrado no topo.',
        ],
      },
      {
        titulo: 'Para quem combina',
        paragrafos: [
          'Ondulado e cacheado, que já têm movimento próprio. Em liso grosso também funciona, com um pouco de spray de sal. Em liso fino, o volume não se sustenta.',
          'Pede pelo menos 10 centímetros no topo e um pouco mais na nuca.',
        ],
      },
      {
        titulo: 'Como é cortado',
        paragrafos: [
          'Na tesoura, camada por camada, com a navalha para desfiar as pontas. A máquina entra no máximo para limpar o pescoço.',
          `Na Silverado sai pelo preço do corte, ${precoTexto(corte)}. A manutenção é a cada 6 a 8 semanas, só para tirar o peso e acertar a franja.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é wolf cut masculino?',
        a: 'É um corte com camadas e volume no topo, franja desfiada e nuca mais longa, entre o shag e o mullet.',
      },
      {
        q: 'Qual a diferença entre wolf cut e mullet?',
        a: 'No mullet a nuca se destaca do resto do cabelo. No wolf cut as camadas descem sem degrau e o volume fica em cima.',
      },
      {
        q: 'Wolf cut funciona em cabelo liso?',
        a: 'Em liso grosso, sim, com um produto de textura. Em liso fino o volume cai e o corte perde a forma.',
      },
      {
        q: 'Onde fazer wolf cut em Goiânia?',
        a: onde(`O wolf cut é feito na tesoura, com a navalha desfiando as pontas, por ${precoTexto(corte)}, e pede pelo menos 10 centímetros no topo; a manutenção é a cada 6 a 8 semanas.`),
      },
    ],
    links: [
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Shag masculino', '/guias/shag-masculino'],
      ['Mullet moderno e baby mullet', '/guias/mullet-moderno'],
      ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
    ],
  }),

  guia({
    id: 'corte-cabelo-cacheado-masculino',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Corte para cabelo cacheado masculino · Silverado',
    h1: 'Corte para cabelo cacheado masculino',
    descricao:
      'Como cortar cabelo cacheado masculino sem perder o cacho: tesoura, camadas, degradê baixo e finalização. Cortes que combinam e onde fazer em Goiânia.',
    lead: 'Cabelo cacheado masculino se corta na tesoura, mecha por mecha, com o comprimento decidido no cacho formado, porque ele encolhe ao secar: um centímetro tirado com o cabelo molhado pode virar três a menos no seco. O volume sai com camadas, não com desbaste.',
    secoes: [
      {
        titulo: 'Por que o cacheado é diferente',
        paragrafos: [
          'O cacho encolhe quando seca. Um centímetro cortado molhado pode virar três a menos depois de seco, e cada mecha encolhe diferente da outra. Por isso o barbeiro olha o cacho formado antes de decidir o comprimento.',
          'Desbastar demais com navalha ou tesoura de desbaste abre o cacho e deixa a ponta arrepiada. O volume se tira com camada, não arrancando fio por dentro.',
          'No cabelo crespo, de espiral mais fechada, o encolhimento é ainda maior. O guia de corte para cabelo crespo trata dele e dos cortes que funcionam, do low fade ao corte César. Na onda mais aberta, a do cabelo ondulado, a diferença entre molhado e seco é menor; o guia de corte para cabelo ondulado mostra os cortes dela.',
        ],
      },
      {
        titulo: 'Cortes que combinam',
        figuras: [
          daCasa(
            'corte-low-fade',
            'Low fade em cabelo cacheado, com os cachos do topo caindo para a frente, visto de lado, feito na Barbearia Silverado, Goiânia',
            'Low fade em cabelo cacheado feito na Barbearia Silverado, em Goiânia: a transição baixa, atrás da orelha e na nuca, e os cachos do topo soltos para a frente.',
          ),
          daCasa(
            'corte-mid-fade',
            'Mid fade com o topo curto cacheado e barba, visto de lado, feito na Barbearia Silverado, Goiânia',
            'Mid fade feito na Barbearia Silverado, em Goiânia: a transição termina no meio da lateral e o cacho fica curto e fechado no topo.',
          ),
          daCasa(
            'corte-skin-fade',
            'Skin fade com o topo cacheado mais volumoso, de perfil, feito na Barbearia Silverado, Goiânia',
            'Skin fade feito na Barbearia Silverado, em Goiânia: a lateral desce até a pele e o cacho fica com volume no topo, o contraste de quem pede degradê mais marcado.',
          ),
        ],
        paragrafos: [
          'Topo cacheado com taper baixo: a lateral limpa só na costeleta e na nuca e o cacho livre em cima. É o mais pedido e o mais fácil de manter.',
          'Médio em camadas: o cacho cai até perto da orelha, com camadas para não armar. Fica perto do shag e do wolf cut.',
          'Jit fade: degradê alto com o topo cheio, para quem quer contraste.',
        ],
      },
      {
        titulo: 'Finalização em casa',
        paragrafos: [
          'Lavar com menos frequência que cabelo liso, não pentear seco e aplicar creme ou gel com o cabelo ainda molhado, apertando as mechas de baixo para cima. Secar sem esfregar a toalha.',
          'Cabelo cacheado ressecado perde a definição. Uma hidratação de tempos em tempos ajuda, e a casa faz no salão.',
          'Cacho feito com química, o permanente, a Silverado não faz. O guia do permanente masculino explica o que é, e o cabelo com permanente feito em outro lugar se corta aqui do mesmo jeito, na tesoura.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'Cabelo cacheado masculino se corta seco ou molhado?',
        a: 'O comprimento é decidido com o cacho formado, porque ele encolhe ao secar. Muitos barbeiros cortam o topo a seco e a lateral molhada.',
      },
      {
        q: 'Como tirar o volume do cabelo cacheado sem estragar o cacho?',
        a: 'Com camadas na tesoura. Desbastar com navalha abre o cacho e deixa as pontas arrepiadas.',
      },
      {
        q: 'Qual degradê combina com cabelo cacheado?',
        a: 'O taper baixo é o mais versátil. Para mais contraste, mid fade ou jit fade, com o topo cheio.',
      },
      {
        q: 'Onde cortar cabelo cacheado masculino em Goiânia?',
        a: onde(`O cacho é cortado na tesoura, com o comprimento decidido no cabelo seco e o volume tirado com camadas, por ${precoTexto(corte)}, e a casa também faz hidratação capilar, ${precoTexto(hidratacao)}.`),
      },
    ],
    links: [
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Low fade com foto', '/cortes/low-fade'],
      ['Mid fade com foto', '/cortes/mid-fade'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Low taper', '/guias/low-taper'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Wolf cut masculino', '/guias/wolf-cut-masculino'],
      ['Permanente masculino (a casa não faz)', '/guias/permanente-masculino'],
      ['Corte para cabelo crespo', '/guias/corte-cabelo-crespo-masculino'],
      ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
    ],
  }),

  guia({
    id: 'tipos-de-degrade',
    foto: 'corte-degrade',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Tipos de degradê: low, mid, high, skin e taper · Silverado',
    h1: 'Tipos de degradê masculino',
    // Rodada 31: descrição com quanto dura e o preço (era "A diferença entre
    // low fade, mid fade, high fade, skin fade e taper: onde começa cada
    // degradê, para quem combina e quanto tempo dura. Onde fazer em Goiânia.").
    // O lead fica como a rodada 17 deixou.
    descricao: `Low, mid, high, skin fade e taper: onde termina cada degradê e quanto dura (2 semanas no skin fade alto, 2 a 3 semanas no taper). Em Goiânia: ${precoTexto(corte)}.`,
    lead: 'Os tipos de degradê se separam pela altura e pelo acabamento: o low fade termina baixo, acima da orelha; o mid fade, na altura das têmporas; o high fade, perto do alto da cabeça; o skin fade leva a parte de baixo até a pele; e o taper encurta só a costeleta e a nuca.',
    secoes: [
      {
        titulo: 'Pela altura',
        figuras: [
          daCasa(
            'corte-low-fade',
            'Corte low fade feito na Barbearia Silverado, Jardim América, Goiânia',
            'Low fade feito na Barbearia Silverado: a transição baixa, logo acima da orelha e na nuca.',
          ),
          daCasa(
            'corte-mid-fade',
            'Corte mid fade feito na Barbearia Silverado, Jardim América, Goiânia',
            'Mid fade feito na Barbearia Silverado: a transição termina no meio da lateral.',
          ),
        ],
        paragrafos: [
          'Low fade: a transição fica baixa, logo acima da orelha e na nuca. É o mais discreto e o que cresce melhor.',
          'Mid fade: termina no meio da lateral, mais ou menos na altura das têmporas. É o meio-termo e o mais pedido.',
          'High fade: sobe até perto da curva da cabeça e deixa pouco cabelo na lateral. Dá contraste forte com o topo; o jit fade é uma versão dele.',
        ],
      },
      {
        titulo: 'Pelo acabamento',
        figuras: [
          daCasa(
            'corte-skin-fade',
            'Corte skin fade feito na Barbearia Silverado, Jardim América, Goiânia',
            'Skin fade feito na Barbearia Silverado: a parte mais baixa chega na pele.',
          ),
          daCasa(
            'corte-degrade-v',
            'Degradê com a nuca em V desenhada na lâmina, feito na Barbearia Silverado, Goiânia',
            'Degradê com a nuca em V, desenhada na lâmina na Barbearia Silverado.',
          ),
        ],
        paragrafos: [
          'Skin fade: a parte mais baixa chega na pele, com navalha ou lâmina. Pode ser low, mid ou high. Quando a base é fechada na navalha, muita gente chama de degradê navalhado.',
          'Quando a base para na máquina, fica o pente mais baixo ou a lâmina sem pente, que ainda deixa menos de 1 mm de cabelo. Os milímetros de cada número estão no guia dos números do pente da máquina.',
          'Taper: só a costeleta e a nuca ficam curtas, e o resto da lateral mantém cabelo. É o degradê que acompanha a volta do cabelo médio.',
          'Degradê com desenho: a nuca em V ou uma risca feita na lâmina. Detalhe que exige mão firme.',
        ],
      },
      {
        titulo: 'Qual escolher',
        figuras: [
          daCasa(
            'corte-degrade',
            'Corte degradê feito na Barbearia Silverado, Jardim América, Goiânia',
            'Degradê feito na Barbearia Silverado, com o topo penteado de lado: a transição pensada junto com o comprimento de cima.',
          ),
          // Rodada 33: as três alturas em esquema próprio. Fica aqui, e não em
          // "Pela altura", para não virar um trio de figuras (mudança de layout).
          ILUSTRACOES.alturasDegrade,
        ],
        paragrafos: [
          'Quanto mais alto e mais perto da pele, mais o corte chama atenção e mais rápido ele cresce no olho: um skin fade alto pede retoque a cada 2 semanas; um taper baixo fica nítido por 2 a 3 semanas, e quem aceita que a transição cresça estica até 4 ou 5. O prazo de cada corte está no guia de quanto em quanto tempo cortar o cabelo.',
          'Rosto mais redondo ganha com o degradê mais alto, que afina a lateral; rosto mais fino fica melhor com low fade ou taper, que mantêm volume dos lados.',
          'Em fio crespo ou grosso, o degradê raspado até a pele pode fazer o pelo da nuca encravar. O guia de pelo encravado na barba e na nuca explica por que e o que pedir na cadeira.',
          `Na Silverado todos saem pelo preço do corte, ${precoTexto(corte)}. A casa faz degradê, mas o forte é o corte que conversa com o topo: a transição pensada junto com a tesoura.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre low fade, mid fade e high fade?',
        a: 'A altura em que a transição termina: logo acima da orelha no low, no meio da lateral no mid e perto do topo no high.',
      },
      {
        q: 'Qual a diferença entre taper e degradê?',
        a: 'O taper só encurta a costeleta e a nuca; o degradê leva a transição para a lateral inteira.',
      },
      {
        q: 'Qual degradê dura mais?',
        a: 'O taper e o low fade: ficam nítidos por 2 a 3 semanas, e quem aceita que a transição cresça estica até 4 ou 5. O skin fade alto precisa de retoque a cada 2 semanas.',
      },
      // Rodada 32: os nomes que as pessoas usam na busca e no ChatGPT
      // ("disfarce", "degradê navalhado"), que o site não tinha em lugar nenhum.
      {
        q: 'Degradê, fade, disfarce e navalhado são a mesma coisa?',
        a: 'Degradê e fade são o mesmo corte: um nome em português e outro em inglês. Disfarce, ou corte disfarçado, é como muita gente chama o degradê de transição suave, sem marca entre uma altura e outra. Navalhado é o degradê com a parte mais baixa raspada na navalha até a pele: é o skin fade feito na navalha.',
      },
      {
        q: 'Onde fazer degradê em Goiânia?',
        a: onde(`Low fade, mid fade, high fade, skin fade e taper saem todos por ${precoTexto(corte)}, com a transição pensada junto com o topo na tesoura; o skin fade alto pede retoque a cada 2 semanas.`),
      },
    ],
    links: [
      ['Degradê', '/cortes/degrade'],
      ['Low fade', '/cortes/low-fade'],
      ['Mid fade', '/cortes/mid-fade'],
      ['Skin fade', '/cortes/skin-fade'],
      ['Degradê com V', '/cortes/degrade-v'],
      ['Low taper', '/guias/low-taper'],
      ['Jit fade', '/guias/jit-fade'],
      ['Números do pente da máquina em mm', '/guias/numeros-do-pente-da-maquina'],
      ['De quanto em quanto tempo cortar', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
      ['Pelo encravado na barba e na nuca', '/guias/pelo-encravado-barba-e-nuca'],
    ],
  }),

  guia({
    id: 'como-deixar-o-cabelo-crescer',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Como deixar o cabelo masculino crescer · Silverado',
    h1: 'Como deixar o cabelo masculino crescer',
    descricao:
      'O cabelo cresce cerca de 1 cm por mês: 3 meses até um curto com textura e 5 a 6 meses até um médio. Como passar pela fase estranha e quando aparar.',
    lead: 'Saindo de um degradê, são cerca de 3 meses até um curto com textura e de 5 a 6 meses até um médio como o flow, porque o fio cresce perto de 1 centímetro por mês. No caminho, aparar a lateral e a nuca a cada 6 a 8 semanas evita a fase desleixada.',
    secoes: [
      {
        titulo: 'Quanto tempo leva',
        paragrafos: [
          'O cabelo cresce em média 1 centímetro por mês. Saindo de um degradê, dá uns 3 meses para um curto com textura, 5 a 6 meses para um médio como o flow ou o mod cut e um ano ou mais para passar do ombro.',
        ],
      },
      {
        titulo: 'A fase estranha',
        paragrafos: [
          'Lá pelo segundo ou terceiro mês, a lateral e a nuca alcançam o topo e o cabelo arma, abre em cima da orelha e enrola no pescoço. É aqui que a maioria desiste.',
          'O que resolve é aparar só o que cresce para fora: a lateral em cima da orelha e a nuca. O topo continua crescendo. Assim o cabelo tem forma em todas as fases.',
        ],
      },
      {
        titulo: 'O passo a passo',
        figuras: [LIVRES.tesourasPenduradas],
        paragrafos: [
          'Primeiro mês: decida onde quer chegar e leve uma foto. O barbeiro corta já pensando no formato final.',
          'A cada 6 a 8 semanas: aparo de lateral, nuca e pontas, sem tirar comprimento do topo.',
          'Do terceiro mês em diante: entram as camadas, na tesoura, para o cabelo cair em vez de armar.',
        ],
      },
      {
        titulo: 'Cuidados',
        paragrafos: [
          'Cabelo comprido resseca nas pontas. Condicionador a cada lavagem e uma hidratação de vez em quando seguram o fio. Prender sempre no mesmo lugar e muito apertado quebra o cabelo.',
          `Na Silverado o aparo de quem está deixando crescer sai pelo preço do corte, ${precoTexto(corte)}. Cabelo comprido é um dos fortes da casa.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Cortar o cabelo faz ele crescer mais rápido?',
        a: 'Não. O que o aparo faz é tirar pontas quebradas e manter a forma, para o cabelo parecer arrumado enquanto cresce.',
      },
      {
        q: 'Quanto tempo leva para o cabelo masculino ficar médio?',
        a: 'De 5 a 6 meses saindo de um degradê, com o cabelo crescendo cerca de 1 centímetro por mês.',
      },
      {
        q: 'Como passar pela fase estranha do cabelo crescendo?',
        a: 'Aparando a lateral e a nuca a cada 6 a 8 semanas e deixando o topo crescer. Assim o cabelo não arma em cima da orelha.',
      },
      {
        q: 'Onde aparar cabelo comprido masculino em Goiânia?',
        a: onde(`Quem está deixando crescer apara a lateral, a nuca e as pontas na tesoura, sem perder o topo, por ${precoTexto(corte)}, a cada 6 a 8 semanas até chegar ao comprimento que quer.`),
      },
    ],
    links: [
      ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
      ['Cabelo flow masculino', '/guias/cabelo-flow-masculino'],
      ['Mod cut masculino', '/guias/mod-cut'],
      ['De quanto em quanto tempo cortar', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
      ['Hidratação capilar', '/servicos/hidratacao'],
    ],
  }),

  guia({
    id: 'qual-pomada-usar',
    publicado: '2026-12-14',
    atualizado: '2027-01-01',
    titulo: 'Qual pomada de cabelo masculino usar · Silverado',
    h1: 'Qual pomada usar no cabelo masculino',
    descricao:
      'Pomada com brilho ou sem brilho, pasta, pó e óleo para barba: o que cada um faz, para qual corte serve e quanto usar. Produtos à venda em Goiânia.',
    lead: `Para penteado alinhado, como o side part, a pomada com brilho; para curto com textura, french crop ou flow com cara natural, a pomada sem brilho (matte); para cabelo fino que deita, o pó modelador. Na Silverado as pomadas vão de R$ ${Math.min(...POMADAS.map((p) => p.price))} a R$ ${Math.max(...POMADAS.map((p) => p.price))}.`,
    secoes: [
      {
        titulo: 'Os tipos',
        paragrafos: [
          'Pomada com brilho: fixa e deixa o fio molhado. É para penteados alinhados, como o side part, o slick flow e o social penteado para trás.',
          'Pomada sem brilho (matte): fixa sem aparecer, com cara de cabelo natural. É a mais versátil e serve para curto com textura, french crop, flow e mod cut.',
          'Pó modelador: dá volume na raiz e textura leve. Bom para cabelo fino, que deita com pomada pesada.',
          'Óleo para barba: amacia o fio e a pele embaixo dele. Não é para o cabelo da cabeça.',
        ],
      },
      // Rodada 27 (01/01/2027): a história do produto que define a barbearia
      // clássica. Fatos dos verbetes "Pomade", "Brilliantine" e "Brylcreem"
      // da Wikipedia em inglês, conferidos em 01/01/2027. Brylcreem citado
      // como fato histórico, sem foto de embalagem.
      {
        titulo: 'De onde vem a pomada',
        paragrafos: [
          'O nome vem do italiano pomata, de pomo, maçã. No começo da Idade Moderna, pomada era um unguento de gordura para a pele e o rosto, perfumado com maçã amassada, segundo o verbete "Pomade" da Wikipedia em inglês. Nos séculos 18 e 19, a pomada de cabelo era feita principalmente de gordura de urso ou de porco; no começo do século 20, a vaselina, a cera de abelha e a banha já eram mais comuns.',
          'A brilhantina tem nome francês. Segundo o verbete "Brilliantine", um produto chamado Brillantine, de brillant, brilhante, foi apresentado na Exposição Universal de Paris de 1900: um líquido oleoso, perfumado e colorido, para amaciar o cabelo, a barba e o bigode e deixá-los com brilho. Em 1928, em Birmingham, na Inglaterra, surgiu o Brylcreem, um creme de água e óleo mineral com cera de abelha, cujo nome junta brilliantine e cream, segundo o verbete dele.',
          'A pomada foi muito mais usada dos anos 1920 aos 1950, a época do cabelo penteado para trás e do pompadour, e voltou nos anos 2010, junto com o undercut. Hoje há as pomadas à base de óleo, mais brilhantes quanto mais óleo levam, e as à base de água, que saem mais fácil na lavagem, segundo o mesmo verbete "Pomade". Os guias do slicked back e do pompadour mostram os dois penteados clássicos que dependem dela.',
        ],
      },
      {
        titulo: 'Quanto usar',
        paragrafos: [
          'Uma porção do tamanho de uma ervilha basta para cabelo curto; cabelo médio pede um pouco mais. Esquente entre as palmas, espalhe primeiro por trás e por baixo e só depois pela frente. Começar pela franja deixa a frente pesada.',
          'Cabelo levemente úmido espalha melhor e dá acabamento mais natural; cabelo seco segura mais.',
        ],
      },
      {
        titulo: 'O que a casa vende',
        paragrafos: [
          'Na Silverado tem a Pomada Vision e a Pomada Infinity Classic, em pote de 80 g e de 160 g, além do óleo para barba Classe A. O barbeiro mostra no seu cabelo, depois do corte, qual funciona melhor e quanto usar.',
        ],
        figuras: [
          daCasa(
            'produto-pomada-vision',
            'Três potes da Pomada Vision, com rótulos vermelho, amarelo e azul, pomada de cabelo masculino à venda na Barbearia Silverado, Goiânia',
            `Pomada Vision, à venda na Barbearia Silverado, em Goiânia: fixação média com brilho, boa para o dia a dia. Pote de ${produto('pomada-vision').size}, ${precoProduto('pomada-vision')}.`,
          ),
          daCasa(
            'produto-pomada-infinity',
            'Potes da Pomada Infinity Classic, pomada modeladora de cabelo masculino à venda na Barbearia Silverado, Goiânia',
            `Pomada Infinity Classic, à venda na Barbearia Silverado: modeladora, para o topo firme o dia inteiro. Pote de ${produto('pomada-infinity-80').size} por ${precoProduto('pomada-infinity-80')} e de ${produto('pomada-infinity-160').size} por ${precoProduto('pomada-infinity-160')}.`,
          ),
          daCasa(
            'produto-oleo-classe-a',
            'Frascos conta-gotas do óleo para barba Classe A, à venda na Barbearia Silverado, Goiânia',
            `Óleo para barba Classe A, à venda na Barbearia Silverado: hidrata o fio e a pele por baixo. É para a barba, não para o cabelo. ${precoProduto('oleo-classe-a')}.`,
          ),
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre pomada com brilho e sem brilho?',
        a: 'A com brilho deixa o fio com aparência molhada, para penteados alinhados. A sem brilho fixa sem aparecer, com cara de cabelo natural.',
      },
      {
        q: 'Pomada faz mal ao cabelo?',
        a: 'Não, desde que seja lavada. Dormir com pomada todo dia acumula produto no couro cabeludo.',
      },
      {
        q: 'Qual pomada usar em cabelo fino?',
        a: 'Pomada leve sem brilho ou pó modelador, em pouca quantidade. Produto pesado deita o fio fino.',
      },
      {
        q: 'O que é brilhantina?',
        a: 'É um produto oleoso de cabelo, de fixação leve e muito brilho, que deixa o fio com aparência molhada. Com o nome Brillantine, apareceu na Exposição Universal de Paris de 1900; hoje, segundo o verbete "Pomade" da Wikipedia em inglês, também se chama assim a pomada à base de óleo de fixação leve.',
      },
      {
        q: 'Onde comprar pomada de cabelo masculino em Goiânia?',
        a: `Na Barbearia Silverado: ${ENDERECO}. A lista de produtos está em barbeariasilverado.com.br/produtos.`,
      },
    ],
    links: [
      ['Corte social com foto', '/cortes/social'],
      ['Produtos à venda', '/produtos'],
      ['Curto com textura', '/guias/curto-com-textura'],
      ['Side part', '/guias/side-part'],
      ['Slicked back, o penteado para trás', '/guias/slicked-back-masculino'],
      ['Pompadour', '/guias/pompadour-masculino'],
    ],
  }),

  // 31/12/2026 (rodada 2 de SEO): química e pintura, que trazem gente do
  // Google e viram WhatsApp mas não tinham guia; o que a casa NÃO faz (nevou,
  // platinado, luzes), deixando isso claro no começo e no fim; e o primeiro
  // corte clássico com história (pompadour). Preço e tempo só de business.ts.
  // Nada de afirmar o produto que a casa usa na selagem: falta o Lucas dizer.

  guia({
    id: 'selagem-botox-progressiva-masculina',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'Selagem, botox ou progressiva masculina? · Silverado',
    h1: 'Selagem, progressiva ou botox capilar masculino',
    descricao: `Selagem e progressiva reduzem o volume; o botox capilar preenche o fio sem alisar. Na Silverado, em Goiânia: selagem ${precoTexto(selagem)} e botox ${precoTexto(botox)}.`,
    lead: `Selagem e progressiva servem para baixar o volume e alinhar o fio; o botox capilar faz outra coisa: preenche o fio e devolve o brilho sem alisar. Na Silverado, em Goiânia, o botox custa ${precoTexto(botox)} e a selagem, ${precoTexto(selagem)}, fechada pelo comprimento do cabelo antes de começar.`,
    secoes: [
      {
        titulo: 'O que cada um faz',
        // Rodada 26: micrografia do fio (Wellcome, CC BY 4.0), com legenda
        // própria (a da página do botox é outra). Não mostra cabelo tratado.
        figuras: [
          {
            ...LIVRES.fioMicroscopio,
            legenda:
              'A cutícula, camada de fora do fio de cabelo, vista no microscópio eletrônico de varredura: escamas sobrepostas, num fio humano de cerca de 95 micrômetros de largura, em aumento de cerca de 750 vezes. Foto: Lauren Holden, Wellcome Collection, CC BY 4.0.',
          },
        ],
        paragrafos: [
          `Selagem e progressiva reduzem o volume e alinham o fio. Os nomes mudam de um salão para outro e de um produto para outro; na tabela da Silverado são um serviço só, ${precoTexto(selagem)}, com o valor final pelo comprimento do cabelo, combinado antes de começar.`,
          `O botox capilar não alisa. Ele preenche o fio danificado e devolve o brilho, mantendo o formato e o movimento do cabelo. Na Silverado custa ${precoTexto(botox)}.`,
          `A hidratação é o passo mais leve: repõe o que o sol, o boné e a máquina tiram e deixa o fio mais macio de arrumar. Custa ${precoTexto(hidratacao)}.`,
        ],
      },
      {
        titulo: 'Qual escolher',
        paragrafos: [
          'Cabelo armado, com volume demais ou que não obedece ao pente: selagem. É o caso de quem quer o cabelo mais baixo e alinhado.',
          'Fio opaco e áspero, mas com vontade de manter o volume, a onda ou o cacho: botox. Ele trata o fio sem mudar o formato.',
          'Fio só ressecado, sem problema de volume: hidratação. Na dúvida, o barbeiro olha o cabelo na cadeira e diz qual dos três faz sentido.',
          'Quem quer o contrário, formar onda ou cacho no cabelo liso, está procurando o permanente, que a Silverado não faz. O guia do permanente masculino explica o que é.',
        ],
      },
      {
        titulo: 'Quanto tempo leva na cadeira',
        paragrafos: [
          `A selagem leva cerca de ${selagem.minutes} min, o botox cerca de ${botox.minutes} min e a hidratação cerca de ${hidratacao.minutes} min. Cabelo mais comprido pede mais tempo, por isso vale avisar o comprimento quando for marcar.`,
        ],
      },
      {
        titulo: 'Quanto tempo dura',
        paragrafos: [
          'Não existe um número único: depende do produto, do tipo de cabelo, de quantas vezes você lava e de quanto o cabelo cresce. O efeito vai saindo aos poucos com as lavagens.',
          'Na selagem e na progressiva, a raiz nova cresce sem o tratamento. Quem corta curto perde a parte tratada mais rápido, porque ela sai junto com o corte.',
        ],
      },
      {
        titulo: 'Cuidados depois',
        paragrafos: [
          'Shampoo suave e condicionador ajudam o efeito a durar mais. Sol forte, piscina e água do mar ressecam o fio e encurtam o tratamento; boné no sol ajuda.',
        ],
      },
      {
        titulo: 'Formol',
        paragrafos: [
          'A Anvisa só permite formol em cosmético como conservante, em até 0,2%, e proíbe o uso dele como alisante em qualquer concentração. A agência repetiu o alerta em julho de 2025, como noticiou a Agência Brasil.',
          'Antes de fazer selagem ou progressiva em qualquer lugar, vale perguntar qual produto vai ser usado e se ele tem registro na Anvisa.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'Selagem é a mesma coisa que progressiva?',
        a: `Os dois reduzem o volume e alinham o fio, e os nomes variam de um lugar para outro. Na Silverado são o mesmo serviço, ${precoTexto(selagem)}, com o valor final pelo comprimento do cabelo.`,
      },
      {
        q: 'Botox capilar alisa o cabelo?',
        a: 'Não. O botox preenche o fio danificado e devolve o brilho, mas mantém o formato do cabelo. Quem quer reduzir o volume procura a selagem.',
      },
      {
        q: 'Quanto custa selagem masculina em Goiânia?',
        a: `Na Silverado, ${precoTexto(selagem)}. O valor final depende do comprimento do cabelo e é combinado antes de começar. O botox capilar custa ${precoTexto(botox)} e a hidratação, ${precoTexto(hidratacao)}.`,
      },
      {
        q: 'Pode usar formol na progressiva?',
        a: 'Não como alisante. A Anvisa só permite formol em cosmético como conservante, em até 0,2%, e proíbe o uso para alisar em qualquer concentração.',
      },
      {
        q: 'Onde fazer selagem ou botox masculino em Goiânia?',
        a: onde(`A selagem leva cerca de ${selagem.minutes} minutos e sai ${precoTexto(selagem)}, e o botox capilar, cerca de ${botox.minutes} minutos, ${precoTexto(botox)}; na dúvida entre os dois, o barbeiro olha o fio na cadeira e diz qual faz sentido.`),
      },
    ],
    links: [
      ['Selagem / Progressiva', '/servicos/selagem'],
      ['Botox capilar', '/servicos/botox'],
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['Permanente masculino (a casa não faz)', '/guias/permanente-masculino'],
    ],
  }),

  guia({
    id: 'cabelo-branco-masculino',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'Cabelo e barba brancos: pintar ou deixar? · Silverado',
    h1: 'Cabelo e barba brancos: pintar, pigmentar ou assumir o grisalho',
    descricao:
      'Pintura de barba e cabelo, pigmentação e grisalho: o que cobre o branco, o que disfarça falha, por que o branco volta e preço na Silverado, em Goiânia.',
    lead: `Cabelo e barba brancos se cobrem com pintura, que escurece e iguala a cor; o fio que nasce depois vem branco de novo, e na barba isso aparece antes. Assumir o grisalho também é escolha. Na Silverado a pintura de barba sai por ${precoTexto(pinturaBarba)}, e o pó escuro no degradê a casa não faz.`,
    secoes: [
      {
        titulo: 'Pintura e pigmentação',
        paragrafos: [
          'Na Silverado o serviço se chama pintura: tinta profissional que cobre o branco e iguala a cor. É o que muita gente procura como pigmentação de barba ou de cabelo.',
          'Na barba, a tinta também disfarça as falhas, porque escurece os fios em volta e o contorno fica mais cheio. Ela não faz nascer pelo novo: para isso existe o tratamento de longo prazo com minoxidil, que o barbeiro explica no atendimento. O guia de barba falhada junta as outras saídas.',
          'No cabelo, a pintura cobre o branco sem mexer no corte. Ela escurece ou iguala a cor; não serve para clarear nem para cor fantasia, como azul ou rosa, que a casa não faz; o guia de cabelo colorido explica como ela é feita.',
        ],
      },
      {
        titulo: 'O pó no degradê, que a casa não faz',
        paragrafos: [
          'Em algumas barbearias, "pigmentação" é um pó escuro passado por cima do degradê e do contorno para a transição parecer mais marcada. A Silverado não faz: aqui o degradê sai com o efeito natural, sem nada por cima.',
        ],
      },
      {
        titulo: 'Por que o branco volta',
        paragrafos: [
          'O fio branco já nasce sem pigmento, na raiz, dentro da pele. A tinta age só no fio que está do lado de fora; o que cresce depois vem branco de novo.',
          'Por isso a pintura pede retoque. Na barba, que cresce rápido e é aparada com frequência, o branco aparece antes do que no cabelo.',
        ],
      },
      {
        titulo: 'Assumir o grisalho',
        figuras: [LIVRES.grisalhoTesoura],
        paragrafos: [
          'Também é uma escolha, e pede o mesmo cuidado de qualquer corte: barba grisalha bem desenhada, com o contorno fechado na navalha, e cabelo cortado em dia.',
          'Os cortes clássicos, como o social e o side part, combinam bem com cabelo grisalho porque não dependem de contraste de cor nas laterais.',
        ],
      },
      {
        titulo: 'Preço e tempo',
        paragrafos: [
          `Na Silverado a pintura de barba custa ${precoTexto(pinturaBarba)} e leva cerca de ${pinturaBarba.minutes} min. A de cabelo custa ${precoTexto(pinturaCabelo)}, cerca de ${pinturaCabelo.minutes} min. As duas na mesma sessão saem ${precoTexto(pinturaAmbas)}, cerca de ${pinturaAmbas.minutes} min, com a cor igualada na barba e no cabelo.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Pigmentação e pintura de barba são a mesma coisa?',
        a: 'Para a maioria das pessoas, sim: tinta que cobre o branco e fecha as falhas. Na Silverado o serviço se chama pintura de barba. O que a casa não faz é o pó escuro passado por cima do degradê, que algumas barbearias também chamam de pigmentação.',
      },
      {
        q: 'A pintura de barba disfarça falha?',
        // Rodada 28: era a resposta de /servicos/pintura-barba palavra por palavra.
        a: 'Disfarça: a tinta escurece os fios que estão em volta da falha, e a barba parece mais fechada. Pelo novo ela não faz nascer; para isso existe o minoxidil, um tratamento de longo prazo.',
      },
      {
        q: 'Vocês fazem o pó no degradê?',
        a: 'Não. Na Silverado o degradê sai com o efeito natural, sem nada por cima.',
      },
      {
        q: 'Quanto custa pintar a barba na Silverado?',
        a: `A pintura de barba custa ${precoTexto(pinturaBarba)}, a de cabelo ${precoTexto(pinturaCabelo)} e as duas juntas ${precoTexto(pinturaAmbas)}.`,
      },
      {
        q: 'Onde pintar a barba em Goiânia?',
        a: onde(`A pintura de barba custa ${precoTexto(pinturaBarba)} e leva cerca de ${pinturaBarba.minutes} minutos, e barba e cabelo na mesma sessão saem ${precoTexto(pinturaAmbas)}; a tinta escurece ou iguala a cor, não clareia.`),
      },
    ],
    links: [
      ['Pintura de barba', '/servicos/pintura-barba'],
      ['Pintura de cabelo', '/servicos/pintura-cabelo'],
      ['Pintura de barba e cabelo', '/servicos/pintura-barba-cabelo'],
      ['Micropigmentação capilar', '/guias/micropigmentacao-capilar-masculina'],
      ['Cabelo colorido (a casa não faz)', '/guias/cabelo-colorido-masculino'],
      ['Barba desenhada', '/guias/barba-desenhada'],
      ['Barba falhada', '/guias/barba-falhada'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Corte social com foto', '/cortes/social'],
    ],
  }),

  guia({
    id: 'nevou-platinado-masculino',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'Nevou e platinado masculino: o que é · Silverado',
    h1: 'Nevou, platinado e luzes no cabelo masculino',
    descricao:
      'Nevou é o cabelo descolorido até o branco; platinado, o loiro quase prateado; luzes clareiam parte dos fios. Como é feito e cuidados. A Silverado não faz.',
    lead: 'A Silverado não faz nevou, platinado, luzes nem descoloração: é uma barbearia clássica, de tesoura, barba e navalha. Nevou é o cabelo todo descolorido até o branco; platinado, o loiro bem claro, quase prateado; luzes e mechas clareiam só parte dos fios.',
    secoes: [
      {
        titulo: 'O que é',
        figuras: [LIVRES.toucaLuzes],
        paragrafos: [
          'Nevou é o cabelo todo descolorido até ficar branco, como neve. Costuma vir com o cabelo curto ou raspado, o que deixa a cor ainda mais evidente.',
          'Platinado é o loiro bem claro, perto do prateado. Luzes e mechas clareiam só parte dos fios, em vez do cabelo inteiro.',
          'Cabelo azul, rosa, verde ou roxo é outra coisa, a cor fantasia, mas começa do mesmo jeito, pela descoloração. A casa também não faz, e o guia de cabelo colorido explica como ela é feita.',
        ],
      },
      {
        titulo: 'Como é feito',
        figuras: [LIVRES.pincelTinta],
        paragrafos: [
          'A base dos três é a descoloração: pó descolorante misturado com oxidante, aplicado no fio para tirar a cor natural. Antes, o profissional costuma fazer o teste de mecha, para ver como aquele cabelo reage.',
          'Cabelo escuro pode precisar de mais de uma sessão até chegar no branco ou no loiro claro. No fim vem a matização, que tira o tom amarelado que a descoloração deixa.',
        ],
      },
      {
        titulo: 'Cuidados depois',
        paragrafos: [
          'Esperar alguns dias para a primeira lavagem e não lavar todo dia. Shampoo e máscara hidratantes entram na rotina, porque o fio descolorido resseca.',
          'O shampoo matizador segura o branco, mas usado demais deixa o cabelo arroxeado. Boné no sol e cuidado com piscina e mar. Quando a raiz escura aparece, é hora do retoque.',
        ],
      },
      {
        titulo: 'Riscos',
        paragrafos: [
          'A descoloração abre o fio para tirar a cor. Feita sem cuidado, o cabelo perde a elasticidade e fica com aquele efeito "chiclete", que estica e quebra.',
          'Por isso é trabalho para colorista ou salão com experiência em descoloração, que sabe avaliar o fio antes e dividir o processo em etapas quando precisa.',
        ],
      },
      {
        titulo: 'O que a Silverado faz de mais próximo',
        paragrafos: [
          `O corte. O nevou quase sempre vai com cabelo raspado ou curto, como o buzz cut e o curto com textura, e quem descoloriu em outro lugar corta normalmente aqui, pelo preço do corte, ${precoTexto(corte)}.`,
          `A hidratação capilar, ${precoTexto(hidratacao)}, para o fio ressecado do dia a dia. Ela ajuda no toque e no brilho, mas não desfaz o dano de uma descoloração.`,
          'A pintura de cabelo, que na casa serve para cobrir o branco e igualar a cor. Ela escurece; não clareia.',
          'Nevou, platinado, luzes e qualquer descoloração ficam de fora: a casa não descolore.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'A Silverado faz nevou ou platinado?',
        a: 'Não. A Silverado é uma barbearia clássica e não faz descoloração. Para nevou e platinado, procure um colorista ou salão com experiência em descoloração.',
      },
      {
        q: 'Vocês fazem luzes masculinas?',
        a: 'Não. Luzes e mechas também são descoloração, e a casa não descolore.',
      },
      {
        q: 'Posso cortar aí com o cabelo descolorido?',
        a: `Pode. O corte sai normalmente, pelo preço de qualquer corte: ${precoTexto(corte)}.`,
      },
      {
        q: 'O que é cabelo nevou?',
        a: 'É o cabelo todo descolorido até o branco, como neve, quase sempre com o corte curto ou raspado.',
      },
      {
        q: 'Onde cortar o cabelo curto ou raspado em Goiânia?',
        a: `A ${BUSINESS.name} não faz nevou, platinado, luzes nem descoloração. ${onde(`O buzz cut e o curto com textura, os cortes que costumam ir com o nevou, saem por ${precoTexto(corte)}, e o cabelo descolorido em outro lugar também é cortado, pelo mesmo preço.`)}`,
      },
    ],
    links: [
      ['Buzz cut', '/guias/buzz-cut'],
      ['Corte curto com textura', '/guias/curto-com-textura'],
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Pintura de cabelo', '/servicos/pintura-cabelo'],
      ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
      ['Cabelo colorido (a casa não faz)', '/guias/cabelo-colorido-masculino'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // Pompadour: origem conferida na Wikipedia em inglês ("Pompadour
  // (hairstyle)", lida em 31/12/2026): o nome homenageia Madame de Pompadour,
  // mas ela não usava o cabelo alto; o nome é do século 20. Moda masculina nos
  // anos 1950 (Elvis Presley, Johnny Cash) e de volta a partir de 2011.

  guia({
    id: 'pompadour-masculino',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'Pompadour masculino: origem e como pedir · Silverado',
    h1: 'Pompadour, o topete clássico',
    descricao: `De onde vem o pompadour, como virou corte masculino nos anos 1950, como pedir ao barbeiro e qual pomada segura o topete. Corte ${precoTexto(corte)} na Silverado.`,
    lead: `Pompadour é o topete alto na frente, penteado para trás, com as laterais curtas: o clássico do rock dos anos 1950. A lateral é acertada a cada 3 a 4 semanas e, na Silverado, o pompadour custa ${precoTexto(corte)}, como qualquer corte.`,
    secoes: [
      {
        titulo: 'De onde vem o nome',
        figuras: [
          LIVRES.pompadour,
        ],
        paragrafos: [
          'O nome homenageia Madame de Pompadour (1721 a 1764), da corte do rei Luís XV, na França. Segundo a enciclopédia, o penteado não tem quase nada a ver com o dela, que usava o cabelo puxado para trás, sem altura no topo: o nome foi dado bem depois, já no século 20.',
        ],
      },
      {
        titulo: 'Como virou corte de homem',
        paragrafos: [
          'Nos anos 1950 o pompadour virou a marca dos músicos de rockabilly e de rock, como Elvis Presley, Johnny Cash e Chuck Berry, e de atores como James Dean.',
          'Depois de décadas como corte "de época", voltou a partir dos anos 2010 numa versão moderna, com as laterais mais baixas e o topo com mais textura.',
        ],
      },
      {
        titulo: 'Pompadour, quiff e topete',
        paragrafos: [
          'O quiff é o parente mais próximo. Segundo o verbete "Quiff" da Wikipedia em inglês, ele junta o pompadour e o flat top dos anos 1950, às vezes com moicano, e nasceu como reação aos cortes curtos e rígidos do pós-guerra. Foi marca dos Teddy Boys britânicos, voltou na Europa no começo dos anos 1980 e de novo nos anos 1990.',
          'A origem do nome é incerta: pode vir do francês coiffe, que quer dizer penteado, ou do holandês kuif, que quer dizer crista. Na cadeira, a diferença é a direção: o pompadour vai para trás, e o quiff fica mais para cima e para a frente, com o cabelo mais comprido na frente e mais curto atrás.',
          'Sem o topete, com o topo deitado rente à cabeça da testa à nuca, o penteado vira o slicked back, que tem guia próprio.',
        ],
      },
      {
        titulo: 'Como é feito',
        paragrafos: [
          'O topo fica comprido e é cortado na tesoura, mais longo na frente do que atrás, para o topete subir e cair para trás. As laterais ficam curtas, na tesoura ou em taper ou degradê baixo, e o contorno é fechado na navalha.',
          'O volume vem do corte e da escova: secar o topo puxando para cima e para trás antes de pôr o produto faz o topete durar o dia.',
        ],
      },
      {
        titulo: 'Como pedir',
        paragrafos: [
          'Diga a altura que você quer no topete, se a lateral vai na tesoura, em taper ou em degradê baixo, e se quer risca lateral, que deixa o corte mais perto do side part. Foto de referência resolve o resto.',
          'Avise também quanto tempo você gasta arrumando de manhã: o pompadour alto pede secador e produto todo dia; o mais baixo se arruma só com pomada e pente.',
        ],
      },
      {
        titulo: 'Pomada',
        paragrafos: [
          'O pompadour pede fixação forte. A pomada com brilho dá o acabamento clássico, de cabelo molhado, como nos anos 1950; a sem brilho deixa o topete com cara mais natural. O guia de pomadas explica a diferença e quanto usar.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          `A lateral pede retoque de 3 a 4 semanas; em taper baixo, de 2 a 3 semanas. Na Silverado o pompadour sai pelo preço do corte, ${precoTexto(corte)}, com o contorno na navalha.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Pompadour e topete são a mesma coisa?',
        a: 'O pompadour é um tipo de topete: alto na frente, penteado para trás e com as laterais curtas. Topete é o nome geral para qualquer cabelo levantado na frente.',
      },
      {
        q: 'Qual a diferença entre pompadour e quiff?',
        a: 'O pompadour é o topete alto penteado para trás. O quiff fica mais para cima e para a frente, com o cabelo mais comprido na frente e mais curto atrás; segundo o verbete "Quiff" da Wikipedia em inglês, ele junta o pompadour e o flat top dos anos 1950. Na Barbearia Silverado os dois saem pelo preço do corte.',
      },
      {
        q: 'Pompadour funciona em cabelo ondulado?',
        a: 'Funciona, e o ondulado ajuda no volume. O liso fino é o que mais precisa de secador e pomada para o topete ficar de pé.',
      },
      {
        q: 'Quanto custa um pompadour na Silverado?',
        a: `Sai pelo preço do corte, ${precoTexto(corte)}, como qualquer modelo.`,
      },
      {
        q: 'Onde fazer pompadour em Goiânia?',
        a: onde(`O pompadour sai por ${precoTexto(corte)}, com o topo comprido cortado na tesoura, mais longo na frente, e o contorno fechado na navalha; a lateral volta à cadeira a cada 3 a 4 semanas.`),
      },
    ],
    links: [
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Side part', '/guias/side-part'],
      ['Slicked back, o penteado para trás', '/guias/slicked-back-masculino'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Corte social', '/cortes/social'],
      ['História da barbearia', '/guias/historia-da-barbearia'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),
  // História da barbearia: fatos conferidos em 31/12/2026 na Wikipedia em
  // inglês (verbetes "Barber", "Barber surgeon", "Barber's pole" e "Straight
  // razor") e na reportagem do Jornal Opção de 10/10/2026 ("De
  // cirurgiões-barbeiros às barbershops"). A fonte vai no texto onde o fato
  // pode ser discutido. Nada de "a mais antiga", "há X anos" ou número de
  // barbearias.

  guia({
    id: 'historia-da-barbearia',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'História da barbearia e do barbeiro · Silverado, Goiânia',
    h1: 'História da barbearia e do barbeiro',
    descricao:
      'Do Egito ao barbeiro-cirurgião, o poste listrado e a navalha de Sheffield: a história do ofício e como ele segue numa barbearia clássica em Goiânia.',
    lead: 'O barbeiro é um dos ofícios mais antigos que existem: já havia navalha no Egito da Idade do Bronze, o barbeiro fez sangria e tirou dente na Idade Média, e a barbearia é ponto de conversa desde a Antiguidade.',
    secoes: [
      {
        titulo: 'Na Antiguidade',
        paragrafos: [
          'Segundo o verbete "Barber" da Wikipedia em inglês, foram encontradas navalhas entre os objetos da Idade do Bronze no Egito, por volta de 3500 a.C. Na Grécia antiga, o barbeiro aparava cabelo, barba e unhas na ágora, a praça do mercado, que também era lugar de debate e de fofoca.',
          'Em Roma, a barbearia chegou em 296 a.C., levada pelas colônias gregas da Sicília. A tonstrina, como os romanos chamavam a barbearia, virou ponto de notícia e de conversa. A ida ao barbeiro pela manhã entrou na rotina, como a ida às termas, e a primeira barba feita marcava a passagem do menino para a vida adulta.',
        ],
      },
      {
        titulo: 'O barbeiro-cirurgião',
        figuras: [LIVRES.barbeirosCirurgioes],
        paragrafos: [
          'Da Idade Média em diante, o barbeiro também cuidava do corpo. Os primeiros barbeiros-cirurgiões reconhecidos como tal trabalhavam em mosteiros por volta do ano 1000 e faziam sangria, pequenas cirurgias e extração de dente, além do cabelo e da barba (verbete "Barber surgeon" da Wikipedia em inglês).',
          'Em Londres, em 1540, a companhia dos barbeiros se uniu aos cirurgiões e formou a Company of Barber-Surgeons. A separação veio em 1745, quando os cirurgiões saíram para formar a própria companhia; a dos barbeiros existe até hoje. Na França do século 16, o cirurgião Ambroise Paré trabalhou numa época em que os barbeiros também operavam.',
          'Em Portugal, a profissão também tinha regras: segundo reportagem do Jornal Opção, de Goiânia, no século 16 já havia regulamentação própria em partes da Europa, como o regimento feito pelo Senado de Lisboa.',
        ],
      },
      {
        titulo: 'O poste listrado',
        figuras: [LIVRES.posteListrado],
        paragrafos: [
          'O poste com listras em espiral é o sinal mais conhecido da barbearia. A explicação mais repetida vem da sangria: o vermelho seria o sangue e o branco, as ataduras. O verbete "Barber surgeon" registra essa leitura como tradição, e o verbete "Barber\'s pole" acrescenta que o poste original tinha uma bacia de latão no alto e outra embaixo, a que recebia o sangue.',
          'O azul tem explicação menos segura. Uma versão liga o azul às cores da bandeira nos Estados Unidos, onde o poste de três cores é comum; outra, que a própria enciclopédia chama de fantasiosa, diz que o vermelho é o sangue das artérias, o azul o das veias e o branco a atadura. O poste pode ser fixo ou girar, muitas vezes com motor elétrico.',
        ],
      },
      {
        titulo: 'No Brasil',
        paragrafos: [
          'Segundo a mesma reportagem do Jornal Opção, o ofício chegou ao Brasil no período colonial, com os padres jesuítas, que ensinaram o trabalho a indígenas e a pessoas escravizadas. Foi nesse contexto que surgiram os primeiros barbeiros ambulantes.',
          'Com a especialização da medicina, o barbeiro deixou a sangria e a extração de dente e passou a se concentrar no cabelo e na barba.',
        ],
      },
      {
        titulo: 'A navalha e o aparelho de barbear',
        figuras: [LIVRES.afiacaoNavalha, LIVRES.navalhaAberta],
        paragrafos: [
          'As primeiras navalhas com fio de aço foram feitas em Sheffield, na Inglaterra, em 1680 (verbete "Straight razor" da Wikipedia em inglês). Depois, Benjamin Huntsman passou a fazer lâminas de aço fundido, por um processo que ele mesmo inventou.',
          'A navalha aberta pede cuidado: a lâmina é afiada na pedra e, de tempos em tempos, passada no couro, que endireita o fio microscópico do corte. Em algumas regiões, por motivo de saúde, a lei passou a exigir do barbeiro a navalha de lâmina trocável, o navalhete.',
          'O aparelho de segurança, de lâmina descartável, apareceu no fim do século 19 e tomou o mercado; o barbeador elétrico ganhou espaço sobretudo a partir dos anos 1950. O barbear de todo dia saiu da barbearia, e o barbeiro passou a trabalhar principalmente o cabelo.',
          'O ofício também ganhou escola: em 1893, A. B. Moler abriu em Chicago uma escola de barbeiros, a primeira do tipo, segundo o verbete "Barber".',
        ],
      },
      {
        titulo: 'O que ficou',
        paragrafos: [
          'Tesoura, pente, navalha e conversa. A barbearia deixou a sangria e o barbear de todo dia, mas continua sendo o lugar onde o homem senta, explica o que quer e sai com o cabelo e a barba terminados na lâmina. Os cortes que saíram dessas cadeiras, do undercut dos anos 1920 ao mullet dos anos 80, estão no guia de cortes masculinos por década.',
          `Na Barbearia Silverado, no Jardim América, em Goiânia, o Lucas, barbeiro e dono, cresceu dentro de barbearia tradicional e trabalha do mesmo jeito até hoje: tesoura, barba desenhada na navalha e cortes clássicos. O corte custa ${precoTexto(corte)}, a barba ${precoTexto(barba)} e os dois juntos ${precoTexto(corteBarba)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Por que o poste da barbearia é listrado?',
        a: 'A explicação mais repetida vem da época do barbeiro-cirurgião, que fazia sangria: o vermelho seria o sangue e o branco, as ataduras. O azul, comum nos Estados Unidos, tem origem incerta.',
      },
      {
        q: 'O barbeiro já foi cirurgião?',
        a: 'Já. Da Idade Média em diante, o barbeiro-cirurgião fazia sangria, pequenas cirurgias e extração de dente, além do cabelo e da barba. Em Londres, barbeiros e cirurgiões formaram uma só companhia em 1540 e se separaram em 1745.',
      },
      {
        q: 'Desde quando existe barbearia?',
        a: 'Foram encontradas navalhas da Idade do Bronze no Egito, por volta de 3500 a.C. Em Roma, a barbearia chegou em 296 a.C. e virou ponto de notícia e de conversa.',
      },
      {
        q: 'Onde surgiu a navalha de aço?',
        a: 'Em Sheffield, na Inglaterra, onde as primeiras navalhas com fio de aço foram feitas em 1680.',
      },
      {
        q: 'Onde tem barbearia tradicional em Goiânia?',
        a: onde(`O ofício segue como nas cadeiras antigas, com o Lucas, barbeiro e dono: conversa antes de começar, tesoura e pente no cabelo e a barba desenhada na navalha aberta. O corte custa ${precoTexto(corte)}.`),
      },
    ],
    links: [
      ['Barbearia clássica', '/guias/barbearia-classica'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Cortes masculinos por década', '/guias/cortes-masculinos-por-decada'],
      ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
      ['Pompadour', '/guias/pompadour-masculino'],
      ['Barba desenhada', '/guias/barba-desenhada'],
      ['Barba na navalha e preço', '/servicos/barba'],
      ['Corte e barba', '/servicos/corte-barba'],
      ['Sobre a Barbearia Silverado', '/sobre-a-barbearia'],
    ],
  }),

  // Crew cut, Ivy League e flat top: conferidos em 31/12/2026 na Wikipedia em
  // inglês ("Crew cut", "Ivy League (haircut)" e "Flattop"). "Regulation cut"
  // fica de fora: não há fonte sólida para o nome. As fotos são do militar e
  // do americano da casa, com legenda que diz o que elas mostram: nenhuma é
  // um flat top.

  guia({
    id: 'crew-cut-ivy-league-flat-top',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'Crew cut, Ivy League e flat top: os clássicos · Silverado',
    h1: 'Crew cut, Ivy League e flat top',
    descricao:
      'O que é o crew cut, o Ivy League e o flat top, de onde vêm esses cortes clássicos e como pedir ao barbeiro. Na Silverado, em Goiânia, pelo preço do corte.',
    lead: 'Três cortes curtos de origem americana: o crew cut vai diminuindo da frente para a coroa, o Ivy League deixa o topo da frente com comprimento para a risca e o flat top deixa o topo em pé e cortado reto, como uma plataforma.',
    secoes: [
      {
        titulo: 'Crew cut',
        figuras: [
          daCasa(
            'corte-militar',
            'Corte militar feito na Barbearia Silverado, Jardim América, Goiânia, com a máquina rente',
            'Corte militar feito na Barbearia Silverado: máquina rente e a testa desenhada. É da mesma família do crew cut, que deixa o topo da frente um pouco mais comprido.',
          ),
        ],
        paragrafos: [
          'O crew cut tem as laterais e a nuca curtas e o topo graduado: mais comprido na frente, onde forma um pequeno topete, e mais curto no alto da cabeça, na coroa. De perfil, a linha de cima fica quase reta.',
          'Segundo o verbete "Crew cut" da Wikipedia em inglês, o nome vem das equipes de remo (em inglês, crew) de universidades como Harvard, Yale, Princeton e Cornell. O corte foi popular entre os universitários americanos nos anos 1920 e 1930, e na Segunda Guerra Mundial os recrutas americanos recebiam o corte do exército, entre eles o crew cut, que muitos mantiveram depois. A máquina elétrica com o motor no cabo é de 1921.',
          'Perdeu espaço a partir da metade dos anos 1960, com a moda do cabelo comprido, e voltou no fim dos anos 1970 e no começo dos anos 1980.',
          'Crew cut ou butch: no butch, o topo tem o mesmo comprimento em tudo; no crew cut, ele vai diminuindo da frente para trás.',
        ],
      },
      {
        titulo: 'Ivy League',
        figuras: [
          daCasa(
            'corte-americano',
            'Corte americano feito na Barbearia Silverado, Jardim América, Goiânia, com laterais curtas e topo mais comprido',
            'Corte americano feito na Barbearia Silverado: laterais e nuca curtas na máquina e o topo mais comprido. O Ivy League segue a mesma ideia, com o topo da frente penteado de lado.',
          ),
        ],
        paragrafos: [
          'É um crew cut com o topo da frente comprido o bastante para fazer risca de lado, enquanto a coroa continua curta. Também é chamado de Harvard clip ou de Princeton, segundo o verbete "Ivy League (haircut)" da Wikipedia em inglês. O nome vem da Ivy League, o grupo de universidades do nordeste dos Estados Unidos.',
          'É o passo entre o crew cut e o side part: serve para quem quer a lateral curta, mas ainda quer pentear de lado.',
        ],
      },
      {
        titulo: 'Flat top',
        paragrafos: [
          'No flat top, as laterais e a nuca ficam curtas e o topo fica curto, em pé e cortado reto em cima, como uma plataforma. Segundo o verbete "Flattop" da Wikipedia em inglês, foi popular no começo e no meio do século 20, e nos anos 1950 era arrumado com a cera que os americanos chamavam de butch wax. Nos anos 1980, foi a versão mais usada do crew cut.',
          'O topo costuma ser feito na máquina, passada sobre o pente, e também à mão livre. Alguns barbeiros usam um pente largo, de cerca de 10 cm, feito para o flat top. Na versão dos militares americanos, chamada de horseshoe (ferradura), a lateral e a nuca são raspadas e sobra uma faixa curva de cabelo no topo.',
          'Pede retoque a cada 2 a 3 semanas: a linha reta do topo é a primeira coisa que sai do lugar.',
          'Segundo o mesmo verbete, quem tem o fio bem grosso às vezes mantém o topo em pé sem produto. O guia de corte para cabelo crespo mostra o flat top ao lado dos outros cortes para esse cabelo.',
        ],
      },
      {
        titulo: 'Como pedir',
        paragrafos: [
          'Diga o nome do corte e leve uma foto, porque os três são parecidos e cada barbeiro chama de um jeito. Diga também a altura do topo, em centímetros ou pelo número do pente, se a lateral vai por igual ou em degradê e, no Ivy League, de que lado fica a risca. O guia dos números do pente da máquina dá os milímetros de cada um.',
          'No flat top, o topo em pé depende de produto de fixação firme, pomada ou cera, aplicado com o cabelo seco e penteado para cima.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Os três saem pelo preço do corte, ${precoTexto(corte)}, como qualquer modelo feito pela foto de referência, com o contorno e a nuca terminados na navalha. O corte militar e o americano, os parentes mais próximos, têm página própria com foto.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre crew cut e buzz cut?',
        a: 'No buzz cut a máquina passa com a mesma altura na cabeça toda, ou quase. No crew cut o topo fica mais comprido que a lateral e vai diminuindo da frente para a coroa.',
      },
      {
        q: 'O que é corte Ivy League?',
        a: 'É um crew cut com o topo da frente comprido o bastante para fazer risca de lado, e a coroa curta. Também é chamado de Harvard clip.',
      },
      {
        q: 'Flat top precisa de muito produto?',
        a: 'Precisa de um produto de fixação firme, pomada ou cera, para o topo ficar em pé e reto. Nos anos 1950 se usava a butch wax, uma cera para isso. O guia de pomadas explica qual escolher.',
      },
      {
        q: 'De quanto em quanto tempo retocar o flat top?',
        a: 'A cada 2 a 3 semanas, porque a linha reta do topo é a primeira a sair do lugar.',
      },
      {
        q: 'Onde fazer flat top ou crew cut em Goiânia?',
        a: `Na Barbearia Silverado: ${ENDERECO}, na divisa com o Setor Bueno. Os dois saem pelo preço do corte, ${precoTexto(corte)}, e a casa abre ${HORARIO}.`,
      },
    ],
    links: [
      ['Corte militar', '/cortes/militar'],
      ['Corte americano', '/cortes/americano'],
      ['Buzz cut', '/guias/buzz-cut'],
      ['Side part', '/guias/side-part'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['História da barbearia', '/guias/historia-da-barbearia'],
      ['Corte para cabelo crespo', '/guias/corte-cabelo-crespo-masculino'],
      ['Números do pente da máquina em mm', '/guias/numeros-do-pente-da-maquina'],
    ],
  }),

  // Micropigmentação capilar: conteúdo do que a casa NÃO faz (PLANO.md,
  // 31/12/2026), no molde do guia do nevou. Fatos do verbete "Scalp
  // micropigmentation" da Wikipedia em inglês. Sem indicar profissional, sem
  // preço de terceiros e sem foto de cabeça tratada.

  guia({
    id: 'micropigmentacao-capilar-masculina',
    publicado: '2026-12-31',
    atualizado: '2027-01-01',
    titulo: 'Micropigmentação capilar masculina: o que é · Silverado',
    h1: 'Micropigmentação capilar masculina',
    descricao:
      'Micropigmentação capilar é tatuagem cosmética no couro cabeludo que imita o fio raspado: como é feita, quantas sessões e quem faz. A Silverado não faz.',
    lead: 'A Silverado não faz micropigmentação capilar: é uma barbearia clássica, de tesoura, barba e navalha. Micropigmentação capilar é pigmento aplicado na pele do couro cabeludo, em pontos que imitam a raiz do fio raspado, como uma tatuagem superficial, em 3 a 4 sessões de cerca de 2 horas.',
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'É uma tatuagem cosmética superficial no couro cabeludo: o pigmento é depositado na pele em pontinhos que imitam a raiz do fio raspado. De longe, a cabeça calva parece ter um raspado rente, ou o cabelo ralo no alto parece mais cheio.',
          'Segundo o verbete "Scalp micropigmentation" da Wikipedia em inglês, o pigmento fica mais perto da superfície da pele do que numa tatuagem comum, para o ponto não ficar grande nem marcado.',
        ],
      },
      {
        titulo: 'Para quem',
        paragrafos: [
          'Para quem tem calvície e quer o efeito de cabeça raspada, para quem tem o cabelo ralo no alto da cabeça e para disfarçar cicatriz no couro cabeludo, como a do transplante capilar ou a de queimadura. O transplante a Silverado também não faz; o guia dele explica quando dá para voltar a cortar depois da cirurgia.',
        ],
      },
      {
        titulo: 'Como é feita',
        paragrafos: [
          'Em várias sessões: a enciclopédia fala em três a quatro, de cerca de 2 horas cada. A cor do pigmento é escolhida para combinar com a do cabelo, e alguns profissionais fazem antes um teste numa área pequena do couro cabeludo, para descartar alergia à tinta.',
          'É permanente, mas pode ser removida com laser. O desenho da linha da testa é a parte mais delicada: feito sem cuidado, o resultado pode ficar artificial.',
        ],
      },
      {
        titulo: 'Quem faz',
        paragrafos: [
          'O micropigmentador, em estúdio ou clínica. Para entender a causa da queda de cabelo e as opções de tratamento, quem orienta é o dermatologista.',
        ],
      },
      {
        titulo: 'O que ela não é',
        paragrafos: [
          'Não é a pintura de cabelo da tabela da casa. A pintura é tinta no fio, que cobre o branco e vai embora com o crescimento e o corte; a micropigmentação é pigmento na pele e não sai com o corte.',
          'Também não é o pó escuro que algumas barbearias passam por cima do degradê, que a Silverado também não faz.',
          'Nem é a prótese capilar, a peça de fios colada por cima da área calva, sem cirurgia, que a Silverado também não faz; o guia da prótese explica como ela é presa e os cuidados.',
        ],
      },
      {
        titulo: 'O que a Silverado faz de mais próximo',
        figuras: [
          daCasa(
            'corte-militar',
            'Corte militar feito na Barbearia Silverado, Jardim América, Goiânia, com a máquina rente e a testa desenhada',
            'Corte militar feito na Barbearia Silverado: máquina rente e a testa desenhada na navalha. É corte de cabelo, não micropigmentação.',
          ),
        ],
        paragrafos: [
          `O raspado sob medida. No buzz cut e no corte militar, a altura é escolhida para a sua cabeça e o contorno é fechado na navalha; com o cabelo todo curto, a entrada aparece menos. Sai pelo preço do corte, ${precoTexto(corte)}.`,
          `A pintura de cabelo, ${precoTexto(pinturaCabelo)}, para quem quer cobrir o branco no fio.`,
          'Nenhum dos dois disfarça a calvície como a micropigmentação, e a casa não promete isso. O guia de corte para entradas compara os cortes que deixam a entrada menos aparente. A micropigmentação capilar fica de fora: a Silverado não faz.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'A Silverado faz micropigmentação capilar?',
        a: 'Não. A Silverado é uma barbearia clássica e não faz micropigmentação. Quem faz é o micropigmentador, em estúdio ou clínica.',
      },
      {
        q: 'Micropigmentação é a mesma coisa que pintura de cabelo?',
        a: 'Não. A pintura é tinta no fio, que cobre o branco e sai com o crescimento e o corte. A micropigmentação é pigmento na pele do couro cabeludo e é permanente.',
      },
      {
        q: 'Micropigmentação capilar sai?',
        a: 'É permanente, mas pode ser removida com laser.',
      },
      {
        q: 'O que a barbearia faz para quem tem entrada ou calvície?',
        a: `O corte. O raspado e o militar, com a altura certa e o contorno na navalha, deixam a entrada menos aparente. Sai pelo preço do corte, ${precoTexto(corte)}.`,
      },
      {
        q: 'Onde fazer raspado sob medida em Goiânia?',
        a: `A ${BUSINESS.name} não faz micropigmentação capilar. ${onde(`No lugar da micropigmentação, a casa faz o corte rente: buzz cut ou militar, com o número do pente pensado para a sua cabeça e testa, orelha e nuca terminadas na navalha, por ${precoTexto(corte)}.`)}`,
      },
    ],
    links: [
      ['Buzz cut', '/guias/buzz-cut'],
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Corte militar', '/cortes/militar'],
      ['Pintura de cabelo masculino', '/servicos/pintura-cabelo'],
      ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
      ['Nevou e platinado', '/guias/nevou-platinado-masculino'],
      ['Transplante capilar e o corte', '/guias/transplante-capilar-e-corte'],
      ['Prótese capilar (a casa não faz)', '/guias/protese-capilar-masculina'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // ── Rodada 9 de SEO (01/01/2027) ─────────────────────────────────────────
  // Tipos de barba: nomes e origens conferidos no verbete "List of facial hair
  // styles" da Wikipedia em inglês (01/01/2027). Italo Balbo fica sem
  // biografia de propósito: o estilo é descrito, o político não aparece. O
  // serviço de barba da tabela é "aparo, desenho no formato do seu rosto e
  // acabamento com navalha aberta": o guia não afirma que a casa faz cada
  // estilo (cavanhaque, bigode só) até o Lucas confirmar. Nada de toalha
  // quente nem navalhete, que também seguem sem confirmação.

  guia({
    id: 'tipos-de-barba',
    publicado: '2027-01-01',
    titulo: 'Tipos de barba: nomes, estilos e como pedir · Silverado',
    h1: 'Tipos de barba e de bigode',
    descricao:
      'Cavanhaque, Van Dyke, barba cheia, por fazer, costeletas e bigode: o que é cada estilo de barba, de onde vem o nome e como pedir na barbearia.',
    lead: `Os estilos de barba se separam por três coisas: onde fica o pelo (queixo, bochecha, costeleta), se o bigode se liga ou não ao queixo e o comprimento. Na Silverado, a barba é aparada e desenhada no formato do rosto, com o contorno na navalha aberta: ${precoTexto(barba)}.`,
    secoes: [
      {
        titulo: 'Barba cheia, curta e por fazer',
        paragrafos: [
          'A barba cheia ocupa tudo o que cresce no rosto: bigode, queixo, bochecha e costeleta. É a definição do verbete "List of facial hair styles" da Wikipedia em inglês, que serve de base para os nomes deste guia. Ela pode ser curta, aparada rente, ou longa. A barba por fazer é o pelo que já aparece, mas ainda não cobre a pele.',
          'Entre as longas, a Garibaldi é a barba cheia que desce por igual abaixo do queixo, até cerca de 20 centímetros, e leva o nome de Giuseppe Garibaldi.',
          'O que muda a cara de qualquer barba cheia são duas linhas: a da bochecha, que pode ficar natural ou ser baixada, e a do pescoço. Esta fica cerca de dois dedos acima do pomo de adão, como explica o guia de barba desenhada; mais alta, parece um queixo postiço.',
          'Para quem tem pelo encravado, a barba curta aparada costuma incomodar menos que o rosto raspado rente: deixar a barba crescer é a prevenção mais eficiente, como explica o guia de pelo encravado na barba e na nuca.',
        ],
      },
      {
        titulo: 'Cavanhaque e as variações',
        figuras: [LIVRES.vanDyck],
        paragrafos: [
          'O cavanhaque (goatee, em inglês) é a barba só no queixo, sem pelo na bochecha. Quando o bigode se liga ao queixo e forma um círculo em volta da boca, o nome em inglês é circle beard; no Brasil muita gente chama de cavanhaque fechado.',
          'O Van Dyke é o cavanhaque com o bigode separado do queixo, sem pelo entre os dois. O nome vem do pintor flamengo Anthony van Dyck, do século 17. O Balbo é uma versão maior do Van Dyke, que contorna a boca. O Verdi, com o nome do compositor Giuseppe Verdi, é uma barba curta com o bigode separado do resto.',
          'A barba em ponta, que em inglês se chama ducktail (rabo de pato), desce do queixo e termina pontuda. Diferente do cavanhaque comprido, ela inclui as costeletas.',
        ],
      },
      {
        titulo: 'Barba sem bigode e costeletas',
        paragrafos: [
          'A chin curtain é a barba cheia sem bigode e sem pelo no pescoço, que em inglês também chamam de "juba de leão". A chinstrap é uma linha fina de pelo ao longo do maxilar, ligando uma costeleta à outra, como a alça de um capacete presa no queixo.',
          'As costeletas são o pelo na frente da orelha, que liga o cabelo à barba. O nome em inglês, sideburns, começou como "burnsides", por causa do general americano Ambrose Burnside, do século 19, cujas costeletas deram origem à palavra.',
          'As mutton chops são costeletas grandes que se alargam em direção ao queixo, no formato de uma costeleta de carneiro com o osso. O estilo é inglês e já aparecia nos Estados Unidos no começo do século 19.',
        ],
      },
      {
        titulo: 'Bigodes',
        paragrafos: [
          'Chevron: bigode cheio, que cobre o espaço entre o nariz e o lábio e vai até os cantos da boca, sem passar deles.',
          'Guidão (handlebar): as pontas crescem bem mais compridas e se abrem para fora, como o guidão de uma bicicleta.',
          'Ferradura: bigode cheio com as pontas descendo em linha reta dos lados da boca até o maxilar, como um U de cabeça para baixo.',
          'Morsa: grosso e volumoso, caindo por cima da boca, como os bigodes do animal.',
          'Lápis: uma linha fina logo acima do lábio, estreita a ponto de parecer desenhada a lápis.',
        ],
      },
      {
        titulo: 'Como escolher pelo rosto',
        paragrafos: [
          'A lógica é a mesma do corte de cabelo: o pelo dá o que falta no rosto. Rosto redondo pede laterais curtas e mais comprimento no queixo, para alongar, e por isso combina com o cavanhaque, o Van Dyke e a barba em ponta. Rosto comprido pede o contrário: volume dos lados e queixo curto, como uma barba cheia curta. Maxilar marcado combina com barba baixa, que mostra a linha do rosto.',
          `Para quem tem falhas, a barba curta e bem desenhada disfarça melhor do que deixar crescer, e os estilos que usam só o queixo e o bigode, como o cavanhaque, dispensam a bochecha. A pintura de barba, ${precoTexto(pinturaBarba)}, escurece os fios em volta e deixa o contorno mais cheio, mas não faz nascer pelo novo. O guia de barba falhada explica as outras saídas e quando a falha é caso de médico.`,
        ],
      },
      {
        titulo: 'Como pedir na barbearia',
        paragrafos: [
          'Leve foto de frente e de lado. Os nomes mudam de uma pessoa para outra, e o que um chama de cavanhaque outro chama de Van Dyke; a foto não deixa dúvida.',
          'Diga três coisas: se o bigode se liga ao queixo, até onde vai a linha da bochecha e a altura da linha do pescoço. Se a ideia é trocar de estilo, chegue com a barba um pouco maior do que o desejado: é mais fácil tirar pelo do que esperar ele voltar.',
        ],
      },
      {
        titulo: 'Na Silverado',
        figuras: [
          daCasa(
            'cliente-barba',
            'Barba cheia aparada, com a linha da bochecha marcada, em cliente deitado na cadeira da Barbearia Silverado',
            'Barba cheia aparada na Barbearia Silverado, em Goiânia: a linha da bochecha marcada e a do pescoço fechada embaixo do maxilar.',
          ),
        ],
        paragrafos: [
          `Barba é um dos fortes da casa: o barbeiro apara, desenha no formato do rosto e fecha o contorno na navalha aberta. Custa ${precoTexto(barba)}, ou ${precoTexto(corteBarba)} junto com o corte. Para um estilo específico, leve a foto e combine na cadeira.`,
          'O desenho dura de 10 a 15 dias. Em casa, lavar, secar e passar óleo mantém o fio macio; o óleo para barba usado na cadeira está na página de produtos.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre cavanhaque e Van Dyke?',
        a: 'O cavanhaque é a barba só no queixo, ligada ou não ao bigode. O Van Dyke é o cavanhaque com o bigode separado, sem pelo entre os dois. O nome vem do pintor flamengo Anthony van Dyck, do século 17.',
      },
      {
        q: 'Barba sem bigode tem nome?',
        a: 'Tem. A barba cheia sem bigode e sem pelo no pescoço se chama chin curtain, em inglês. Se for só uma linha fina ao longo do maxilar, ligando as costeletas, é a chinstrap.',
      },
      {
        q: 'Que barba combina com rosto redondo?',
        a: 'A que alonga: laterais curtas e mais comprimento no queixo, como o cavanhaque, o Van Dyke ou a barba em ponta.',
      },
      {
        q: 'De quanto em quanto tempo refazer o desenho da barba?',
        a: 'A cada 10 a 15 dias para manter o contorno. Barba mais cheia aguenta até 3 semanas.',
      },
      {
        q: 'Onde fazer o desenho da barba em Goiânia?',
        a: `${ONDE} A barba custa ${precoTexto(barba)}, com o contorno fechado na navalha aberta.`,
      },
    ],
    links: [
      ['Serviço de barba e preço', '/servicos/barba'],
      ['Corte + barba', '/servicos/corte-barba'],
      ['Pintura de barba', '/servicos/pintura-barba'],
      ['Barba desenhada na navalha', '/guias/barba-desenhada'],
      ['Barba falhada', '/guias/barba-falhada'],
      ['Óleo para barba e produtos', '/produtos'],
      ['Pelo encravado na barba e na nuca', '/guias/pelo-encravado-barba-e-nuca'],
    ],
  }),

  // De quanto em quanto tempo cortar: nenhum prazo novo. Junta os que já
  // estavam em GUIA_CORTE.manutencao (paginas.ts) e nas perguntas dos guias.
  // Nesta rodada o taper baixo foi alinhado (2 a 3 semanas nítido, até 4 ou 5
  // para quem aceita que cresça) no low-taper e no tipos-de-degrade.

  guia({
    id: 'de-quanto-em-quanto-tempo-cortar-o-cabelo',
    publicado: '2027-01-01',
    titulo: 'De quanto em quanto tempo cortar o cabelo · Silverado',
    h1: 'De quanto em quanto tempo cortar o cabelo masculino',
    descricao:
      'De quanto em quanto tempo cortar cada corte masculino: degradê, taper, social, tesoura, cabelo longo e barba, com o prazo de retoque de cada um.',
    lead: 'Quanto mais curto e mais marcado o corte, mais cedo ele pede retoque: de 10 a 15 dias no skin fade, de 3 a 4 semanas nos clássicos e de 2 a 3 meses no cabelo comprido, só para tirar o peso.',
    secoes: [
      {
        titulo: 'Degradês e fades',
        figuras: [
          daCasa(
            'corte-skin-fade',
            'Skin fade alto em cabelo cacheado, visto de perfil, feito na Barbearia Silverado, Goiânia',
            'Skin fade feito na Barbearia Silverado, em Goiânia: a lateral raspada até a pele e o topo cacheado. É o degradê que mais cedo mostra o crescimento.',
          ),
        ],
        paragrafos: [
          'O degradê é o corte que mais cedo mostra que cresceu, porque a parte rente à pele é a primeira a mudar. O skin fade, que chega na pele, perde a nitidez em 10 a 15 dias; quando é alto, o retoque vem a cada 2 semanas.',
          'O degradê comum e o mid fade pedem retoque a cada 2 a 3 semanas, porque a transição começa a perder a nitidez em 15 a 20 dias. O degradê com V começa a fechar o desenho em cerca de 2 semanas. O jit fade, degradê alto e marcado, o flat top, com a linha reta do topo, e o buzz cut, em que qualquer centímetro aparece, ficam na mesma faixa de 2 a 3 semanas.',
          'O low fade e o low taper crescem mais disfarçados, porque a parte raspada é pequena: de 2 a 3 semanas com a transição nítida, e quem aceita que ela cresça estica até 4 ou 5 semanas.',
        ],
      },
      {
        titulo: 'Clássicos',
        paragrafos: [
          'Os cortes sem degradê marcado perdem a forma devagar. Social, americano, side part clássico e french crop seguram de 3 a 4 semanas. No americano e no side part, a risca marcada na navalha pede acerto antes disso. O side part moderno, com taper na lateral, volta a cada 2 a 3 semanas. No pompadour, a lateral pede retoque de 3 a 4 semanas, ou de 2 a 3 quando é em taper baixo.',
          'O militar cresce por igual e dura de 3 a 4 semanas, mas o contorno da testa e da nuca perde o desenho antes, em cerca de 15 dias. O curto com textura também fica entre 3 e 4 semanas. No undercut, a lateral pede retoque a cada 3 semanas e o topo, a cada 6 a 8.',
        ],
      },
      {
        titulo: 'Médio e comprido na tesoura',
        paragrafos: [
          'O cabelo médio na tesoura segue um ritmo de 4 a 6 semanas, como o mod cut e o mullet; no mullet, as laterais em degradê pedem retoque antes. O flow, o shag e o wolf cut, com mais peso solto, aguentam de 6 a 8 semanas.',
          'Cabelo comprido aguenta de 2 a 3 meses entre um corte e outro, só para tirar o peso e alinhar as pontas. Quem está deixando crescer apara a lateral e a nuca a cada 6 a 8 semanas e deixa o topo seguir, para o cabelo não armar em cima da orelha.',
        ],
      },
      {
        titulo: 'Barba e pezinho',
        paragrafos: [
          'O desenho da barba dura de 10 a 15 dias; barba mais cheia estica até 3 semanas.',
          `Entre um corte e outro existe o acabamento pezinho: nuca, lateral e costeleta alinhadas de novo, em cerca de ${pezinho.minutes} minutos, por ${precoTexto(pezinho)}. É o que mantém o degradê e o militar com cara de recém-feitos até o próximo corte.`,
        ],
      },
      {
        titulo: 'Cortar faz crescer mais rápido?',
        paragrafos: [
          'Não. O cabelo cresce em média 1 centímetro por mês, com corte ou sem. O que o corte faz é tirar as pontas quebradas e manter a forma. Por isso quem deixa crescer continua indo à barbearia, só que com intervalos maiores e tirando menos.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Qualquer corte sai por ${precoTexto(corte)}, com o contorno terminado na navalha, e a barba por ${precoTexto(barba)}. Dá para agendar pelo WhatsApp ou pelo site, ou chegar e fazer o encaixe.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'De quanto em quanto tempo cortar o degradê?',
        a: 'A cada 2 a 3 semanas para manter a transição nítida. O skin fade, que chega na pele, pede de 10 a 15 dias; o low fade e o taper baixo esticam até 4 ou 5 semanas para quem aceita que a transição cresça.',
      },
      {
        q: 'De quanto em quanto tempo cortar o cabelo social?',
        a: 'De 3 a 4 semanas. Sem degradê marcado, ele cresce sem perder a forma de uma vez.',
      },
      {
        q: 'Cabelo comprido precisa cortar?',
        a: 'Precisa, com menos frequência: a cada 2 a 3 meses, só para tirar o peso e as pontas quebradas. Quem está deixando crescer apara a lateral e a nuca a cada 6 a 8 semanas.',
      },
      {
        q: 'Cortar sempre faz o cabelo crescer mais rápido?',
        a: 'Não. O cabelo cresce cerca de 1 centímetro por mês de qualquer jeito. O corte mantém a forma e tira as pontas quebradas.',
      },
      {
        q: 'Onde manter o corte em dia em Goiânia?',
        a: `${ONDE} Corte ${precoTexto(corte)} e acabamento pezinho ${precoTexto(pezinho)}; dá para agendar pelo WhatsApp ou chegar e fazer o encaixe.`,
      },
    ],
    links: [
      // Rodada 28: a página do corte, com foto e preço (o texto fala do degradê como corte).
      ['Corte degradê com foto', '/cortes/degrade'],
      ['Tipos de corte masculino', '/cortes'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Acabamento pezinho', '/servicos/pezinho'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Corte social com foto', '/cortes/social'],
      ['Low fade com foto', '/cortes/low-fade'],
      ['Mid fade com foto', '/cortes/mid-fade'],
      ['Corte americano com foto', '/cortes/americano'],
      ['Corte militar com foto', '/cortes/militar'],
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Agendar horário', '/agendar'],
    ],
  }),

  // Corte para entradas: só o que os outros guias já dizem (corte para cada
  // rosto, french crop, buzz cut, curto com textura, pomada, /cortes/militar),
  // mais um fato conferido: raspar não muda espessura, cor nem ritmo do fio
  // (estudo de Mildred Trotter, 1928, citado em textos de divulgação).
  // O minoxidil da loja fica de fora: em business.ts ele é para a rotina de
  // crescimento de barba, não para o couro cabeludo.

  guia({
    id: 'corte-masculino-para-entradas',
    publicado: '2027-01-01',
    titulo: 'Corte masculino para entradas e calvície · Silverado',
    h1: 'Corte masculino para quem tem entradas',
    descricao:
      'Qual corte masculino disfarça entradas e calvície, o que piora, quando raspar e o que a barbearia não resolve: tratamento é com dermatologista.',
    lead: 'Para entradas, o corte que funciona é o mais curto, e não o que tenta cobrir: laterais baixas e topo curto ou texturizado deixam a entrada menos visível. Corte disfarça, não trata.',
    secoes: [
      {
        titulo: 'O que funciona',
        figuras: [
          daCasa(
            'corte-militar',
            'Corte militar com topo curto na máquina e lateral descendo até a pele, visto de lado, feito na Barbearia Silverado, Goiânia',
            'Corte militar feito na Barbearia Silverado, em Goiânia: topo curto na máquina e a lateral descendo até a pele.',
          ),
        ],
        paragrafos: [
          'Cortes curtos. Com o cabelo todo mais baixo, a diferença entre a entrada e o resto da cabeça quase não aparece. Por isso o militar e o buzz cut, o raspado na máquina, são os primeiros da lista: no raspado, a entrada e o cabelo fino deixam de chamar atenção.',
          'Para quem não quer raspar, há o degradê com o topo baixo e o curto com textura, em que a tesoura picota o topo e os fios se separam. O french crop texturizado, com a franja curta penteada para a frente, disfarça as entradas leves; em entrada mais funda, um corte mais curto funciona melhor.',
        ],
      },
      {
        titulo: 'O que costuma piorar',
        paragrafos: [
          'Deixar o cabelo crescer para cobrir a entrada. O comprimento puxado para a frente ou para o lado costuma chamar mais atenção justamente para a área que se quer esconder.',
        ],
      },
      {
        titulo: 'Cabelo fino e ralo no topo',
        paragrafos: [
          'Com o fio fino, comprimento demais deixa o cabelo escorrido, e o fio deita. O topo mais curto e texturizado ganha volume, e camadas na tesoura ajudam o cabelo a parecer mais cheio.',
          'No produto, pouco: pomada leve sem brilho ou pó modelador, espalhados com a ponta dos dedos. Produto pesado deita o fio fino. O guia de pomadas explica cada tipo.',
        ],
      },
      {
        titulo: 'Raspar tudo',
        paragrafos: [
          'Quando a entrada já foi longe ou o topo está ralo, o raspado costuma ser a saída mais limpa. Vale conversar com o barbeiro antes, porque o raspado mostra o formato da cabeça. A altura do pente é escolhida pelo formato da cabeça e pela cor do couro cabeludo, e o contorno é fechado na navalha.',
          'Raspar não trata e não piora a queda: o corte atua só no fio que está fora da pele. Os estudos sobre o barbear, desde o de Mildred Trotter, de 1928, não encontraram mudança na espessura, na cor nem na velocidade de crescimento do fio.',
        ],
      },
      {
        titulo: 'O que a barbearia não resolve',
        paragrafos: [
          'A causa da queda e o tratamento são com o dermatologista. Corte nenhum faz o cabelo nascer de novo, e a Silverado não promete disfarçar calvície avançada.',
          'A Silverado também não faz micropigmentação capilar, a tatuagem no couro cabeludo que imita a raiz do fio raspado. O guia de micropigmentação explica o que é e quem faz.',
          'Nem transplante capilar, que é cirurgia feita por médico. O guia de transplante explica o que é e quando dá para voltar a cortar depois dele.',
          'Nem prótese capilar, a peça de fios colada sobre a área calva. O guia de prótese explica como ela é presa e os cuidados com a peça.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `O corte sai por ${precoTexto(corte)}, qualquer que seja o modelo, com o contorno terminado na navalha. Leve uma foto do que você gosta: o barbeiro olha a entrada, o tipo de fio e o formato da cabeça antes de sugerir, e quem decide é você.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Que corte disfarça entradas?',
        a: 'Os curtos: militar, buzz cut, degradê com topo baixo e curto com textura. O french crop disfarça as entradas leves com a franja para a frente.',
      },
      {
        q: 'Cabelo comprido esconde entrada?',
        a: 'Costuma fazer o contrário: o comprimento puxado para cobrir a entrada chama mais atenção para ela. Corte mais curto disfarça melhor.',
      },
      {
        q: 'Raspar o cabelo piora a calvície?',
        a: 'Não. Raspar não trata e não piora a queda: atua só no fio fora da pele, sem mudar a espessura nem o ritmo de crescimento. A causa da queda e o tratamento são com o dermatologista.',
      },
      {
        q: 'A barbearia faz micropigmentação capilar?',
        a: 'A Silverado não faz. Quem faz é o micropigmentador, em estúdio ou clínica; o guia de micropigmentação capilar do site explica o que é.',
      },
      {
        q: 'Onde cortar cabelo com entradas em Goiânia?',
        a: `${ONDE} O corte custa ${precoTexto(corte)}.`,
      },
    ],
    links: [
      ['Corte militar com foto', '/cortes/militar'],
      ['Low fade com foto', '/cortes/low-fade'],
      ['Serviço de corte e preço', '/servicos/corte'],
      ['Buzz cut', '/guias/buzz-cut'],
      ['French crop', '/guias/french-crop'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Micropigmentação capilar (a casa não faz)', '/guias/micropigmentacao-capilar-masculina'],
      ['Transplante capilar e o corte (a casa não faz)', '/guias/transplante-capilar-e-corte'],
      ['Prótese capilar (a casa não faz)', '/guias/protese-capilar-masculina'],
    ],
  }),

  // ── Rodada 13 de SEO (01/01/2027) ────────────────────────────────────────
  // Cortes por década: fatos conferidos em 01/01/2027 na Wikipedia em inglês,
  // verbetes "Undercut (hairstyle)", "Ducktail", "Cultural impact of the
  // Beatles" (para onde "Mop-top" redireciona), "Mullet (haircut)", "Hair
  // clipper" e "Permanent wave", mais o que os guias do crew cut, do pompadour
  // e do mod cut já diziam com fonte. A fonte vai no texto onde o fato pode
  // ser discutido. Sem data que não esteja nos verbetes, sem foto de
  // celebridade nem de série, e sem afirmar que o Lucas faz flat top
  // (pendência aberta desde a rodada 6).

  guia({
    id: 'cortes-masculinos-por-decada',
    publicado: '2027-01-01',
    titulo: 'Cortes masculinos por década: dos anos 20 aos 90 · Silverado',
    h1: 'Cortes masculinos por década',
    descricao:
      'Do undercut dos anos 1920 ao mullet dos anos 80: os cortes masculinos de cada década, de onde vieram e como pedir numa barbearia clássica em Goiânia.',
    lead: `Anos 1920: undercut e crew cut. Anos 1950: pompadour, ducktail e flat top. Anos 1960: mod cut e o cabelo dos Beatles. Anos 1980: mullet. Os cortes de época voltam de tempos em tempos e, na Silverado, saem pelo preço do corte: ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'Anos 1900 a 1930: undercut, curto atrás e dos lados e crew cut',
        figuras: [LIVRES.maquinaManual],
        paragrafos: [
          'Segundo o verbete "Undercut (hairstyle)" da Wikipedia em inglês, da virada do século 20 até os anos 1920 o undercut, com o topo comprido e a lateral e a nuca bem curtas, era o corte dos rapazes da classe trabalhadora e das gangues de rua, como os Peaky Blinders, de Birmingham: cabelo comprido era desvantagem numa briga. Nos anos 1920 e 1930, esse tipo de corte já era moda comum.',
          'Depois da Primeira Guerra Mundial, o curto atrás e dos lados (em inglês, short back and sides), que os barbeiros militares faziam depressa e quase igual em todos os soldados, virou o padrão no Reino Unido, segundo o mesmo verbete.',
          'O crew cut vem das equipes de remo (crew) das universidades americanas e foi popular nos anos 1920 e 1930. A máquina manual de cortar cabelo, que os barbeiros usavam para cortar rente e rápido, é de cerca de 1855; a elétrica foi patenteada em 1921, segundo o verbete "Hair clipper".',
        ],
      },
      {
        titulo: 'Anos 1940 e 1950: ducktail, pompadour e flat top',
        paragrafos: [
          'O ducktail é o cabelo com pomada, penteado para trás nas laterais e dividido no meio da nuca, como o rabo de um pato. Segundo o verbete "Ducktail" da Wikipedia em inglês, o barbeiro Joe Cirello, de Filadélfia, dizia ter criado o corte em 1940. Nos anos 1950 ele virou marca dos jovens rebeldes nos países de língua inglesa e, no Reino Unido, dos teddy boys e dos rockers.',
          'O pompadour, o topete alto penteado para trás, virou a marca do rock dos anos 1950, com Elvis Presley e Johnny Cash. O flat top, com o topo curto, em pé e reto, era arrumado nessa época com a butch wax, uma cera feita para isso.',
          'Os cortes dessas décadas dependiam de produto: o ducktail, por exemplo, pedia bastante pomada para ficar no lugar o dia todo. O slicked back, o topo inteiro penteado para trás com pomada, é da mesma família; o guia dele conta a ligação com a pomada e com o ator Rudolph Valentino, dos anos 1920.',
        ],
      },
      {
        titulo: 'Anos 1960: mod cut, o cabelo dos Beatles e o fim do curto',
        figuras: [LIVRES.salao1960],
        paragrafos: [
          'O mod cut, cabelo médio com franja cheia e camadas, vem dos mods, a juventude britânica dos anos 1960.',
          'Os Beatles, que provocaram a beatlemania em 1963, foram chamados de "moptops" por tabloides britânicos por causa do cabelo, de comprimento médio para a época e muito criticado pelos adultos, segundo o verbete "Cultural impact of the Beatles" da Wikipedia em inglês.',
          'Com o cabelo mais comprido dos mods e das bandas da chamada invasão britânica, o undercut perdeu espaço, e o crew cut também, a partir da metade da década.',
        ],
      },
      {
        titulo: 'Anos 1970 e 1980: shag, mullet e a volta do curto',
        figuras: [
          daCasa(
            'corte-mullet',
            'Mullet de perfil, com a lateral curta e a nuca mais comprida, feito na Barbearia Silverado, Goiânia',
            'Mullet feito na Barbearia Silverado, em Goiânia: lateral curta e a nuca mais comprida que o resto, a mesma ideia do mullet dos anos 80.',
          ),
        ],
        paragrafos: [
          'Nos anos 1970 o cabelo desceu. Segundo o verbete "Mullet (haircut)" da Wikipedia em inglês, o shag, todo em camadas, ficou conhecido com cantores como David Cassidy e Rod Stewart, e no começo da década David Bowie e Paul McCartney já usavam o cabelo mais comprido atrás. O crew cut voltou no fim da década.',
          'Nos anos 1980 o mullet, curto na frente e nas laterais e comprido atrás, estava em toda parte nos Estados Unidos, no Reino Unido e na Austrália. O nome é mais novo que o corte: segundo o Oxford English Dictionary, citado pelo mesmo verbete, foi popularizado pelo grupo Beastie Boys numa música de 1994. O flat top foi, nessa década, a versão mais usada do crew cut.',
          'Os anos 1970 e 1980 também foram uma época forte do permanente, o cacho feito com química, segundo o verbete "Permanent wave". Esse a Silverado não faz; o guia do permanente masculino explica o que é.',
        ],
      },
      {
        titulo: 'Anos 1990: o repartido ao meio',
        paragrafos: [
          'Segundo o verbete do undercut, no fim dos anos 1980 voltou o corte repartido ao meio, que vem do corte em cuia, e no começo dos anos 1990 a versão na altura da gola, chamada em inglês de curtained hair (cabelo em cortina), chegou ao grande público.',
          'É o médio repartido ao meio, com a frente caindo dos dois lados do rosto. Sai na tesoura, como todo cabelo médio.',
        ],
      },
      {
        titulo: 'Anos 2010 e 2020: a volta dos clássicos',
        figuras: [
          daCasa(
            'corte-degrade',
            'Corte masculino com risca lateral marcada e lateral em degradê, feito na Barbearia Silverado, Goiânia',
            'Risca lateral marcada e lateral em degradê, feitas na Barbearia Silverado, em Goiânia: o corte penteado de lado, clássico de barbearia, com a lateral mais baixa da versão moderna.',
          ),
        ],
        paragrafos: [
          'No começo dos anos 2010 o undercut voltou na versão dos anos 1930 e 1940, com pomada e o topo penteado para trás ou de lado, e ficou associado a personagens de séries de época como Boardwalk Empire e Peaky Blinders. É o corte que muita gente pede pelo nome da série.',
          'O pompadour voltou na mesma época, com as laterais mais baixas e o topo com mais textura. Nos anos 2020 foi a vez do mullet, agora com taper ou degradê na lateral, no lugar do degrau dos anos 80.',
        ],
      },
      {
        titulo: 'Como pedir um corte de época',
        paragrafos: [
          'Leve uma foto, de frente e de perfil, e diga o nome do corte: os nomes de época mudam de um lugar para outro, e a foto tira a dúvida. Diga também a altura da lateral, se quer a linha marcada do undercut ou a transição do degradê, e como penteia o topo.',
          'Os cortes com pomada, como o pompadour, o ducktail e o undercut penteado para trás, pedem produto de fixação: com brilho para o acabamento de época, sem brilho para um ar mais natural. O guia de pomadas explica qual escolher.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Qualquer corte de época sai pelo preço do corte, ${precoTexto(corte)}, como todo modelo feito pela foto de referência, com a nuca e o contorno terminados na navalha. O prazo de retoque de cada corte está no guia de quanto em quanto tempo cortar o cabelo.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual era o corte masculino dos anos 20?',
        a: 'O undercut, com o topo comprido e a lateral e a nuca bem curtas, e o curto atrás e dos lados, que virou o padrão no Reino Unido depois da Primeira Guerra. O crew cut, das equipes de remo das universidades americanas, também era popular nos anos 1920 e 1930.',
      },
      {
        q: 'Qual o corte masculino dos anos 50?',
        a: 'O pompadour, topete alto penteado para trás; o ducktail, penteado para trás e dividido no meio da nuca; e o flat top, com o topo curto, em pé e reto. Os três pediam pomada ou cera.',
      },
      {
        q: 'Qual o corte masculino dos anos 80?',
        a: 'O mullet, curto na frente e nas laterais e comprido atrás, e o flat top, a versão mais usada do crew cut na década. O permanente também teve a sua época.',
      },
      {
        q: 'O que é o corte ducktail?',
        a: 'É o cabelo com pomada, penteado para trás nas laterais e dividido no meio da nuca, como o rabo de um pato. Virou marca dos teddy boys e dos rockers nos anos 1950. Na barba, ducktail é outra coisa: a barba que termina em ponta no queixo.',
      },
      {
        q: 'Onde fazer corte masculino de época em Goiânia?',
        a: `Na Barbearia Silverado: ${ENDERECO}, na divisa com o Setor Bueno. Qualquer corte de época sai pelo preço do corte, ${precoTexto(corte)}, pela foto de referência, e a casa abre ${HORARIO}.`,
      },
    ],
    links: [
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Undercut e corte Peaky Blinders', '/guias/undercut'],
      ['Pompadour', '/guias/pompadour-masculino'],
      ['Slicked back, o penteado para trás', '/guias/slicked-back-masculino'],
      ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
      ['Mod cut', '/guias/mod-cut'],
      ['Mullet moderno e baby mullet', '/guias/mullet-moderno'],
      ['Corte mullet com foto', '/cortes/mullet'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Permanente masculino (a casa não faz)', '/guias/permanente-masculino'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // Permanente masculino: conteúdo do que a casa NÃO faz (PLANO.md, 31/12/2026),
  // no molde do nevou e da micropigmentação. A base para dizer que a casa não
  // faz: o PLANO ("não faz o que não for clássico") e a tabela de business.ts,
  // cuja química só reduz volume, trata ou cobre o branco. Fatos do verbete
  // "Permanent wave" da Wikipedia em inglês (01/01/2027). Sem indicar
  // profissional, sem preço de terceiros e sem foto de cabelo tratado.

  guia({
    id: 'permanente-masculino',
    publicado: '2027-01-01',
    titulo: 'Permanente masculino: o que é e como é feito · Silverado',
    h1: 'Permanente masculino',
    descricao:
      'Permanente masculino é a química que deixa onda ou cacho por meses, com o fio enrolado em bigudinhos: como é feito e cuidados. A Silverado não faz.',
    lead: 'A Silverado não faz permanente: é uma barbearia clássica, e a química da casa (selagem, progressiva, botox e pintura) não forma cacho. Permanente masculino é a química feita com o fio enrolado em bigudinhos, que muda o formato dele e deixa onda ou cacho por alguns meses.',
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Permanente é a química que muda o formato do fio e deixa o cabelo com onda ou cacho. O nome vem da duração: o cacho fica por meses, segundo o verbete "Permanent wave" da Wikipedia em inglês.',
          'Em inglês ele também é chamado de perm ou curly perm, para não confundir com o alisamento químico, que usa o mesmo tipo de reação com o fio esticado em vez de enrolado.',
        ],
      },
      {
        titulo: 'Como é feito',
        figuras: [LIVRES.maquinaPermanente],
        paragrafos: [
          'O cabelo é dividido em mechas, e cada mecha é enrolada numa haste, o bigudinho. Por cima vai uma loção à base de tioglicolato, que abre as ligações da queratina, a proteína do fio. Depois vem o neutralizante, com água oxigenada, que fecha essas ligações de novo, agora no formato da haste.',
          'O tamanho da haste decide o cacho: haste menor faz cacho menor e mais fechado e deixa o cabelo com cara de mais curto. O permanente alcalino é o clássico para fio grosso; o ácido, mais lento e mais suave, é o usado em fio fino ou mais frágil e pede calor, normalmente debaixo do secador.',
          'Esse permanente a frio, sem máquina, é de 1938. Antes dele, o cabelo era enrolado e aquecido em máquinas elétricas, como a da foto.',
        ],
      },
      {
        titulo: 'Quanto dura',
        paragrafos: [
          'Alguns meses. O cacho fica só no trecho do fio que recebeu a química: o cabelo que nasce depois vem com a textura natural, e o cacho vai saindo aos poucos com os cortes.',
        ],
      },
      {
        titulo: 'Cuidados e riscos',
        paragrafos: [
          'A química mexe na estrutura do fio. Quem já tem descoloração, selagem, progressiva ou outra química precisa contar antes ao profissional, que avalia se o fio aguenta mais uma.',
          'Existem kits para fazer em casa, mas o erro não tem volta até o cabelo crescer. É trabalho para quem tem experiência em química.',
        ],
      },
      {
        titulo: 'Quem faz',
        paragrafos: [
          'Cabeleireiro ou salão com experiência em química e em permanente. Como em qualquer química, vale perguntar qual produto vai ser usado e se ele tem registro na Anvisa.',
        ],
      },
      {
        titulo: 'O que a Silverado faz de mais próximo',
        paragrafos: [
          `O corte de cabelo cacheado, para quem já tem cacho natural: na tesoura, mecha por mecha, com o comprimento decidido no cacho formado. Sai pelo preço do corte, ${precoTexto(corte)}.`,
          'O curto com textura, em que a tesoura picota o topo e os fios se separam, com pomada sem brilho ou pó na ponta dos dedos para dar movimento ao cabelo liso.',
          `A hidratação capilar, ${precoTexto(hidratacao)}, para o fio ressecado. Ela trata o fio, mas não faz cacho.`,
          'A química da casa vai no sentido contrário do permanente: a selagem e a progressiva reduzem o volume e alinham o fio, e o botox preenche o fio sem mudar o formato. Permanente e qualquer química que forme cacho ficam de fora: a Silverado não faz.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'A Silverado faz permanente masculino?',
        a: 'Não. A Barbearia Silverado, em Goiânia, é uma barbearia clássica e não faz permanente nem outra química que forme cacho. Quem faz é o cabeleireiro ou salão com experiência em química.',
      },
      {
        q: 'Qual a diferença entre permanente e selagem?',
        a: `O permanente forma onda ou cacho. A selagem faz o contrário: reduz o volume e alinha o fio. Na Silverado a selagem custa ${precoTexto(selagem)}, com o valor final pelo comprimento do cabelo; o permanente a casa não faz.`,
      },
      {
        q: 'Permanente estraga o cabelo?',
        a: 'A química abre e fecha de novo as ligações da proteína do fio, então o cabelo fica mais sensível, principalmente se já tem descoloração ou outra química. O permanente ácido é o mais suave e o usado em fio fino. Quem avalia se o seu fio aguenta é o profissional de química.',
      },
      {
        q: 'Quanto tempo dura o permanente masculino?',
        a: 'Alguns meses. O cacho fica só no fio que recebeu a química: o cabelo novo nasce com a textura natural, e o cacho sai aos poucos com os cortes.',
      },
      {
        q: 'Posso cortar aí com o cabelo com permanente?',
        a: `Pode. ${ONDE} O corte sai pelo preço de qualquer corte, ${precoTexto(corte)}, na tesoura, com o comprimento decidido no cacho formado.`,
      },
    ],
    links: [
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['Corte curto com textura', '/guias/curto-com-textura'],
      ['Selagem, progressiva ou botox', '/guias/selagem-botox-progressiva-masculina'],
      ['Selagem / Progressiva', '/servicos/selagem'],
      ['Botox capilar', '/servicos/botox'],
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Cortes masculinos por década', '/guias/cortes-masculinos-por-decada'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // ── Rodada 16 de SEO (01/01/2027) ────────────────────────────────────────
  // Barba falhada: junta o que já estava espalhado em barba-desenhada,
  // tipos-de-barba e cabelo-branco-masculino e o grupo "Barba que ainda está
  // vindo" de /produtos (preço e tamanho saem de PRODUCTS, nunca à mão).
  // Fatos conferidos em 01/01/2027 na Wikipedia em inglês: "Beard"
  // (di-hidrotestosterona, ritmo genético), "Shaving" (mito do fio mais
  // grosso), "Alopecia areata" (placas redondas ou ovais, alopecia areata
  // barbae, não contagiosa) e "Hair transplantation" (barba). Sem prazo de
  // resultado, sem dosagem e sem promessa: o barbeiro explica a rotina.

  guia({
    id: 'barba-falhada',
    publicado: '2027-01-01',
    titulo: 'Barba falhada: o que fazer e como disfarçar · Silverado',
    h1: 'Barba falhada',
    descricao:
      'Por que a barba falha, o que disfarça na cadeira, a rotina com óleo e minoxidil e quando procurar o dermatologista. Barba na Silverado, em Goiânia.',
    lead: `Barba falhada se disfarça na cadeira, com a barba curta e bem desenhada ou com a pintura de barba; fazer o pelo nascer é rotina de longo prazo, e falha redonda que aparece de repente é caso de dermatologista. Na Silverado a barba sai por ${precoTexto(barba)}.`,
    foto: 'cliente-barba',
    secoes: [
      {
        titulo: 'Por que a barba falha',
        paragrafos: [
          'A barba aparece na puberdade, e o crescimento dela depende do estímulo da di-hidrotestosterona, um hormônio feito a partir da testosterona, nos folículos do rosto. Esse estímulo continua depois da puberdade, e o ritmo de crescimento da barba também é genético. É o que diz o verbete "Beard" da Wikipedia em inglês.',
          'Por isso a maior parte das falhas é do jeito de cada barba: a bochecha que fecha devagar, o espaço entre o bigode e o queixo, o pelo mais ralo perto da costeleta. Não é falta de cuidado, e não se resolve na hora.',
        ],
      },
      {
        titulo: 'O que disfarça na cadeira',
        figuras: [
          daCasa(
            'cliente-barba',
            'Barba aparada e desenhada na navalha, com a linha da bochecha marcada, na cadeira da Barbearia Silverado',
            'Barba aparada na Barbearia Silverado, em Goiânia: volume baixo e as linhas da bochecha e do pescoço fechadas na navalha.',
          ),
        ],
        paragrafos: [
          'Barba curta e bem desenhada. Com o volume baixo e as linhas da bochecha e do pescoço fechadas na navalha, o espaço vazio aparece menos do que numa barba comprida e irregular. Deixar crescer para cobrir a falha costuma mostrá-la ainda mais.',
          'Um estilo que dispensa a bochecha. O cavanhaque e o Van Dyke usam só o queixo e o bigode, e a linha da bochecha pode ser baixada até onde o pelo fecha. O guia de tipos de barba explica cada estilo e qual combina com cada rosto.',
          `A pintura de barba, ${precoTexto(pinturaBarba)}. A tinta escurece os fios em volta da falha, e o contorno fica mais cheio por alguns dias. Ela não faz nascer pelo: cobre o que já existe.`,
        ],
      },
      {
        titulo: 'Rotina em casa',
        figuras: [
          daCasa(
            'produto-minoxidil',
            `Frasco de ${produto('minoxidil').name.toLowerCase()}, à venda na Barbearia Silverado`,
            `${produto('minoxidil').name}, à venda na Barbearia Silverado, em Goiânia: frasco de ${produto('minoxidil').size}, ${precoProduto('minoxidil')}. Uso externo, na rotina de crescimento de barba.`,
          ),
          daCasa(
            'produto-derma-roller',
            'Derma roller, o rolo de microagulhas usado antes do minoxidil, à venda na Barbearia Silverado',
            `Derma roller, à venda na Barbearia Silverado: prepara a pele antes da aplicação do minoxidil. ${precoProduto('derma-roller')}.`,
          ),
          daCasa(
            'produto-oleo-classe-a',
            'Frasco de óleo para barba Classe A, à venda na Barbearia Silverado',
            `Óleo para barba Classe A, à venda na Barbearia Silverado: hidrata o fio e a pele por baixo. Frasco de ${produto('oleo-classe-a').size}, ${precoProduto('oleo-classe-a')}.`,
          ),
        ],
        paragrafos: [
          `Na loja da casa, o grupo "${grupoBarba.title}" junta os três itens que o barbeiro monta para quem está fazendo a barba preencher. Ele explica a rotina no atendimento.`,
          `O ${produto('minoxidil').name.toLowerCase()} (${produto('minoxidil').size}, ${precoProduto('minoxidil')}) é manipulado na farmácia, de uso externo, e entra na rotina de crescimento de barba. É tratamento de longo prazo, e o resultado varia de pessoa para pessoa. O derma roller (${precoProduto('derma-roller')}) acompanha o minoxidil e prepara a pele antes da aplicação.`,
          `O óleo para barba Classe A (${produto('oleo-classe-a').size}, ${precoProduto('oleo-classe-a')}) hidrata o fio e a pele por baixo e tira a coceira da barba em crescimento, a fase em que muita gente desiste e raspa.`,
          'Quem tem doença de pele ou faz algum tratamento médico pergunta ao médico antes de começar o minoxidil.',
        ],
      },
      {
        titulo: 'Raspar faz a barba engrossar?',
        paragrafos: [
          'Não. O fio que nunca foi cortado sai da pele com a ponta fina; depois de raspado, ele volta com a ponta reta, e por isso parece mais grosso e fica mais áspero ao toque. É a explicação do verbete "Shaving" da Wikipedia em inglês para o mito.',
          'Os estudos sobre o barbear, desde o de Mildred Trotter, de 1928, não encontraram mudança na espessura, na cor nem na velocidade de crescimento do fio. Raspar não faz a falha fechar.',
          'Raspar rente tem outro efeito em quem tem o pelo crespo ou grosso: o fio pode voltar a entrar na pele e formar bolinhas. O guia de pelo encravado na barba e na nuca explica por que isso acontece e como barbear sem irritar.',
        ],
      },
      {
        titulo: 'Quando procurar o dermatologista',
        paragrafos: [
          'Quando a falha aparece de repente, numa barba que antes fechava, em placa redonda ou oval com a pele lisa por baixo. Pode ser alopecia areata. Segundo o verbete "Alopecia areata" da Wikipedia em inglês, ela atinge mais o couro cabeludo e a barba, as placas costumam ser redondas ou ovais, não é contagiosa, e quando fica só na barba se chama alopecia areata barbae.',
          'Nesse caso, quem avalia e trata é o dermatologista, antes de qualquer produto. O implante de barba, em que fios de outra parte da cabeça são transplantados para o rosto, é cirurgia feita por médico: a Silverado não faz.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `A barba custa ${precoTexto(barba)}, ou ${precoTexto(corteBarba)} junto com o corte: o barbeiro apara, desenha no formato do rosto e fecha o contorno na navalha aberta. Mostre onde a barba falha e como você quer que ela fique.`,
          `A pintura de barba, ${precoTexto(pinturaBarba)}, pode ser pedida junto, e os produtos da rotina em casa ficam no balcão e na página de produtos.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Barba falhada tem solução?',
        a: 'Depende da causa. A falha que é do jeito da barba se disfarça na cadeira, com a barba curta e desenhada ou com a pintura, e o minoxidil é tratamento de longo prazo, com resultado que varia de pessoa para pessoa. Falha redonda que aparece de repente é caso de dermatologista.',
      },
      {
        q: 'Como disfarçar barba falhada?',
        a: 'Com a barba mais curta e as linhas fechadas na navalha, com um estilo que use só o queixo e o bigode, como o cavanhaque, ou escurecendo os fios em volta com a pintura de barba. O guia de barba desenhada mostra o formato para cada rosto.',
      },
      {
        q: 'Raspar a barba faz ela crescer mais grossa?',
        a: 'Não. O fio raspado volta com a ponta reta e por isso parece mais grosso, mas os estudos sobre o barbear, desde o de Mildred Trotter, de 1928, não encontraram mudança na espessura, na cor nem na velocidade de crescimento.',
      },
      {
        q: 'Quando a falha na barba é caso de médico?',
        a: 'Quando aparece de repente, em placa redonda ou oval com a pele lisa, numa barba que antes fechava. Pode ser alopecia areata, que o dermatologista avalia e trata.',
      },
      {
        q: 'Onde arrumar barba falhada em Goiânia?',
        a: `${ONDE} A barba custa ${precoTexto(barba)}, com o contorno fechado na navalha aberta, e a pintura de barba, ${precoTexto(pinturaBarba)}.`,
      },
    ],
    links: [
      ['Serviço de barba e preço', '/servicos/barba'],
      ['Corte + barba', '/servicos/corte-barba'],
      ['Pintura de barba', '/servicos/pintura-barba'],
      ['Barba desenhada na navalha', '/guias/barba-desenhada'],
      ['Tipos de barba e de bigode', '/guias/tipos-de-barba'],
      ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
      ['Minoxidil, óleo e produtos', '/produtos'],
      ['Pelo encravado na barba e na nuca', '/guias/pelo-encravado-barba-e-nuca'],
    ],
  }),

  // Corte infantil: o fato da casa é o do FAQ (business.ts e PERGUNTAS_SOBRE):
  // atende criança, avisar ao agendar, horário mais tranquilo na abertura ou
  // no começo da tarde. A tabela não tem linha de corte infantil: o guia não
  // dá preço de criança nem diz que a casa corta bebê (pendência do Lucas).
  // Primeiro corte: pediatra ouvida pelo Bem Paraná (14/10/2021), conferido
  // em 01/01/2027. Modelos e prazos só os que o site já tem. Nenhuma foto de
  // criança: as figuras são cortes da casa, com legenda só do corte.

  guia({
    id: 'corte-infantil-masculino',
    publicado: '2027-01-01',
    titulo: 'Corte de cabelo infantil masculino em Goiânia · Silverado',
    h1: 'Corte de cabelo infantil masculino',
    descricao:
      'Como marcar o corte de criança na Silverado, em Goiânia, quando fazer o primeiro corte, os modelos que funcionam em menino e o prazo de cada um.',
    lead: 'A Barbearia Silverado, no Jardim América, em Goiânia, atende criança: avise ao agendar para a casa reservar um horário mais tranquilo, normalmente logo na abertura, às 9h, ou no começo da tarde, a partir das 13h.',
    foto: 'corte-low-fade',
    secoes: [
      {
        titulo: 'Como marcar',
        paragrafos: [
          'Pelo WhatsApp ou pela página de agendamento, dizendo que o corte é de criança. Com o aviso, a casa reserva um horário mais tranquilo, normalmente logo na abertura ou no começo da tarde.',
          `A casa abre ${HORARIO}. O pagamento é por Pix, dinheiro ou cartão de débito e de crédito.`,
        ],
      },
      {
        titulo: 'Primeiro corte',
        paragrafos: [
          'Não existe idade certa. Numa matéria do Bem Paraná de 2021, uma pediatra explica que o ideal é esperar o bebê ter controle do pescoço, o que pode acontecer a partir do terceiro ou quarto mês, e que nesses primeiros meses o corte deve ser só simples e higiênico, sem modelo. Deixar para mais tarde também não traz prejuízo.',
          'Para bebê, pergunte pelo WhatsApp antes de marcar.',
        ],
      },
      {
        titulo: 'Cortes que funcionam em menino',
        figuras: [
          daCasa(
            'corte-low-fade',
            'Low fade visto de lado, com a lateral raspada só na parte de baixo, feito na Barbearia Silverado, Goiânia',
            'Low fade feito na Barbearia Silverado, em Goiânia: a parte raspada fica pequena, perto da orelha e da nuca.',
          ),
          daCasa(
            'corte-social',
            'Corte social masculino visto de lado, com laterais curtas e topo para pentear, feito na Barbearia Silverado',
            'Corte social feito na Barbearia Silverado: laterais curtas e o topo com comprimento para pentear.',
          ),
        ],
        paragrafos: [
          'Na criança, o que mais pesa é quanto o corte aguenta entre uma ida e outra e quanto trabalho ele dá em casa.',
          'O low fade e o degradê baixo têm a parte raspada pequena e crescem mais disfarçados: de 2 a 3 semanas com a transição nítida, e até 4 ou 5 para quem aceita que ela cresça.',
          'O social, com as laterais curtas e o topo para pentear, é o mais discreto dos cortes clássicos e o que cresce melhor. O militar e o buzz cut deixam tudo curto na máquina, sem nada para pentear; o militar cresce por igual.',
          'O curto com textura tem o topo picotado na tesoura, e o french crop, a franja curta penteada para a frente. No cabelo cacheado, o corte é na tesoura, com o comprimento decidido no cacho formado.',
        ],
      },
      {
        titulo: 'No dia',
        paragrafos: [
          'Se a criança ou a família tiver uma foto do corte, leve. Se não tiver, o barbeiro olha o tipo de cabelo e quanto se quer manter e sugere o que combina, como em qualquer corte da casa.',
        ],
      },
      {
        titulo: 'De quanto em quanto tempo cortar',
        paragrafos: [
          'Depende do corte. O degradê pede retoque de 2 a 3 semanas; o low fade estica até 4 ou 5 para quem aceita que a transição cresça; o social e o militar ficam de 3 a 4 semanas. O guia de quanto em quanto tempo cortar o cabelo tem o prazo de cada modelo.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `A tabela da casa não tem linha separada para corte infantil: confirme o valor pelo WhatsApp ao agendar. O corte da tabela sai por ${precoTexto(corte)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Barbearia corta cabelo de criança?',
        a: 'A Barbearia Silverado, em Goiânia, corta. Avise ao agendar para a casa reservar um horário mais tranquilo, normalmente logo na abertura ou no começo da tarde.',
      },
      {
        q: 'Com que idade fazer o primeiro corte de cabelo?',
        a: 'Não há idade certa. A orientação de pediatra publicada pelo Bem Paraná é esperar o bebê ter controle do pescoço, o que pode acontecer a partir do terceiro ou quarto mês, com um corte simples e higiênico. Para bebê, pergunte à Silverado pelo WhatsApp antes de marcar.',
      },
      {
        q: 'Qual o melhor corte para menino?',
        a: 'O que aguenta a rotina: o low fade e o degradê baixo, que crescem mais disfarçados, o social, que cresce melhor, o militar e o buzz cut, sem nada para pentear, e o curto com textura. No cabelo cacheado, o corte na tesoura.',
      },
      {
        q: 'De quanto em quanto tempo cortar o cabelo do menino?',
        a: 'Depende do corte: degradê de 2 a 3 semanas, low fade até 4 ou 5 para quem aceita que a transição cresça, social e militar de 3 a 4 semanas.',
      },
      {
        q: 'Onde cortar cabelo de criança em Goiânia?',
        a: `${ONDE} Avise ao agendar que o corte é de criança, para a casa reservar um horário mais tranquilo.`,
      },
    ],
    links: [
      ['Agendar horário', '/agendar'],
      ['Low fade com foto', '/cortes/low-fade'],
      ['Corte social com foto', '/cortes/social'],
      ['Corte militar com foto', '/cortes/militar'],
      ['Buzz cut', '/guias/buzz-cut'],
      ['Corte curto com textura', '/guias/curto-com-textura'],
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['De quanto em quanto tempo cortar o cabelo', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // Transplante capilar: do que a casa NÃO faz, no molde do nevou, da
  // micropigmentação e do permanente (diz no começo, no fim e na primeira
  // pergunta). Fatos do verbete "Hair transplantation" da Wikipedia em inglês,
  // conferido em 01/01/2027 (FUT e FUE, unidades de 1 a 4 fios, cicatriz em
  // linha da FUT coberta pelo cabelo mesmo curto, "shock loss" temporário,
  // Hodara em 1897). Sem número de dias para voltar a cortar: quem libera é o
  // cirurgião. Sem nome de clínica, sem preço de terceiros, sem foto de
  // cabeça operada.

  guia({
    id: 'transplante-capilar-e-corte',
    publicado: '2027-01-01',
    titulo: 'Transplante capilar e o corte de cabelo · Silverado',
    h1: 'Transplante capilar e o corte de cabelo',
    descricao:
      'Transplante capilar leva fios da parte de trás da cabeça para a área calva, pela FUT ou pela FUE. Quando voltar a cortar e o que muda. A Silverado não faz.',
    lead: `A Silverado não faz transplante capilar: é cirurgia, feita por médico em clínica. Nela, fios normalmente da parte de trás da cabeça vão para a área calva, pela FUT ou pela FUE. Quem libera o primeiro corte é o cirurgião; depois, o corte na casa sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'É a cirurgia que tira fios de uma área que não cai, normalmente a parte de trás da cabeça, e os implanta na área calva. Segundo o verbete "Hair transplantation" da Wikipedia em inglês, ela é usada principalmente na calvície masculina e também serve para barba, sobrancelha e cicatriz.',
          'Os fios são tirados em unidades foliculares, os grupos naturais de 1 a 4 fios. Há duas formas de tirar: na FUT, o cirurgião retira uma faixa de pele da nuca e separa as unidades, o que deixa uma cicatriz fina em linha; na FUE, as unidades saem uma a uma, com anestesia local.',
          'O verbete registra em 1897 o primeiro implante de fios bem-sucedido, feito por Menahem Hodara em cicatrizes do couro cabeludo.',
          'Sem cirurgia, existe a prótese capilar, uma peça de fios presa com adesivo sobre a área calva, que sai e precisa ser trocada. A Silverado também não faz; o guia da prótese explica o que é.',
        ],
      },
      {
        titulo: 'Quem faz',
        paragrafos: [
          'Médico, em clínica. Para entender a causa da queda de cabelo e as opções de tratamento, quem orienta é o dermatologista, como explica o guia de corte para entradas. Este guia não indica clínica nem técnica.',
        ],
      },
      {
        titulo: 'Quando dá para voltar a cortar',
        paragrafos: [
          'Quem libera o primeiro corte, e a primeira máquina, é o cirurgião que fez a cirurgia. O prazo muda de uma clínica e de uma técnica para outra, e é a orientação dela que vale.',
          'Nas semanas seguintes é comum o cabelo afinar. O verbete chama isso de "shock loss" e diz que costuma ser temporário. Por isso o corte desse período não mostra o resultado final da cirurgia.',
        ],
      },
      {
        titulo: 'Na cadeira, depois da liberação',
        paragrafos: [
          'Avise ao agendar, e de novo na cadeira, que fez transplante, há quanto tempo e o que a clínica orientou sobre máquina, tesoura e produto. O corte fica dentro do que foi liberado.',
          'Quem fez FUT tem a cicatriz em linha na nuca. O verbete diz que ela costuma ficar coberta pelo cabelo mesmo curto; numa máquina muito rente, pode aparecer. Vale combinar antes a altura do pente na nuca.',
          'Na área tratada, os cortes que funcionam são os mesmos de quem tem entradas e cabelo fino: laterais baixas e topo curto ou texturizado. O guia de corte para entradas compara cada um.',
        ],
      },
      {
        titulo: 'O que a Silverado faz de mais próximo',
        figuras: [
          daCasa(
            'corte-militar',
            'Corte militar com a máquina rente e o contorno da testa desenhado, feito na Barbearia Silverado, Goiânia',
            'Corte militar feito na Barbearia Silverado, em Goiânia: máquina rente e o contorno da testa na navalha. É corte de cabelo, sem relação com transplante.',
          ),
        ],
        paragrafos: [
          `O corte, ${precoTexto(corte)}, qualquer que seja o modelo, inclusive o raspado sob medida do buzz cut e do militar, com a altura escolhida para a sua cabeça e o contorno fechado na navalha.`,
          `A pintura de cabelo, ${precoTexto(pinturaCabelo)}, para cobrir o branco no fio.`,
          'Nenhum dos dois faz o cabelo nascer nem disfarça a calvície avançada, e a casa não promete isso. A micropigmentação capilar, usada também para disfarçar a cicatriz do transplante, a Silverado também não faz; o guia dela explica o que é. Transplante capilar e implante de barba ficam de fora: a Silverado não faz.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'A Silverado faz transplante capilar?',
        a: 'Não. A Barbearia Silverado, em Goiânia, é uma barbearia clássica e não faz transplante capilar nem implante de barba. É cirurgia, feita por médico em clínica.',
      },
      {
        q: 'Quando posso cortar o cabelo depois do transplante capilar?',
        a: 'Quando o cirurgião liberar. O prazo muda de uma clínica e de uma técnica para outra, e vale a orientação de quem fez a cirurgia. Leve essa orientação para o barbeiro.',
      },
      {
        q: 'Posso passar máquina depois do transplante?',
        a: 'Só depois que a clínica liberar, e na altura que ela permitir. Quem fez FUT deve combinar a altura na nuca, porque a cicatriz em linha pode aparecer numa máquina muito rente.',
      },
      {
        q: 'Barbeiro pode cortar a área transplantada?',
        a: 'Depois da liberação do cirurgião, pode, do jeito que a clínica orientou. Avise ao agendar e na cadeira que fez transplante e há quanto tempo.',
      },
      {
        q: 'Onde cortar o cabelo depois do transplante em Goiânia?',
        a: `${ONDE} Depois da liberação da clínica, o corte sai por ${precoTexto(corte)}. Avise ao agendar que fez transplante.`,
      },
    ],
    links: [
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Micropigmentação capilar (a casa não faz)', '/guias/micropigmentacao-capilar-masculina'],
      ['Prótese capilar (a casa não faz)', '/guias/protese-capilar-masculina'],
      ['Buzz cut', '/guias/buzz-cut'],
      ['Corte militar com foto', '/cortes/militar'],
      ['Barba falhada', '/guias/barba-falhada'],
      ['Pintura de cabelo masculino', '/servicos/pintura-cabelo'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // ── Rodada 20 de SEO (01/01/2027) ────────────────────────────────────────
  // Taper clássico: a base do corte social, pedida no PLANO ("regulation cut,
  // taper clássico") desde a rodada 6 e deixada de fora por falta de fonte.
  // Fatos do verbete "Regular haircut" da Wikipedia em inglês ("Short back
  // and sides" redireciona para ele), conferido em 01/01/2027: outros nomes,
  // legionários romanos, Renascimento, Regência e o imposto de William Pitt, o
  // Jovem, sobre o pó de cabelo, 1890 a 1910, businessman do pós-guerra, as
  // três partes (edging, siding, topping), two line x one line (block cut),
  // tapers de curto a extra longo, costeleta e pescoço. De propósito, nada do
  // trecho sobre os soldados alemães (mesma decisão da rodada 13 no undercut).
  // "Taper" aqui é o do corte social, não o low taper da moda: o guia separa
  // os dois.

  guia({
    id: 'taper-classico-nuca-e-costeleta',
    publicado: '2027-01-01',
    titulo: 'Taper clássico: nuca, costeleta e origem · Silverado',
    h1: 'Taper clássico: a nuca, a costeleta e o corte regular',
    descricao:
      'Taper clássico é a lateral e a nuca afinando de cima para baixo até o contorno. Nuca afinada ou quadrada, costeleta, origem e como pedir em Goiânia.',
    lead: `Taper clássico é a lateral e a nuca que vão ficando mais curtas de cima para baixo, acompanhando a cabeça, até o contorno. É a base do corte social, que em inglês se chama regular haircut ou short back and sides. Na Silverado sai pelo preço do corte, ${precoTexto(corte)}, com o contorno fechado na navalha.`,
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Segundo o verbete "Regular haircut" da Wikipedia em inglês, o corte regular tem o topo com comprimento para pentear, com a risca do lado marcada ou desfeita, e a lateral e a nuca em taper: o cabelo diminui de comprimento da parte de cima da cabeça até a borda de baixo, seguindo o formato da cabeça. O mesmo corte também é chamado de taper cut, side part, short back and sides, businessman cut e corte profissional.',
          'No Brasil, hoje, "taper" costuma querer dizer o low taper, o degradê baixo que aparece só na costeleta e na nuca. O taper clássico é mais amplo: é a lateral inteira afinando, e vai do curto, quase todo na máquina, ao extra longo, quase todo na tesoura. A versão mais curta o verbete também chama de fade, o nome em inglês do degradê.',
        ],
      },
      {
        titulo: 'De onde vem',
        paragrafos: [
          'O curto atrás e dos lados vem do Império Romano: era o corte regulamentar dos legionários, segundo o mesmo verbete. Além de evitar piolho, o cabelo curto e o rosto barbeado impediam que o inimigo agarrasse o soldado pela barba.',
          'O corte voltou no Renascimento, usado com barba comprida, quando a Europa redescobriu a arte grega e romana. Voltou de novo na Regência, por volta de 1810 a 1830, quando os dândis ingleses largaram as perucas empoadas, caras e pouco práticas, por causa do imposto de William Pitt, o Jovem, sobre o pó de cabelo.',
          'Nos anos 1890 ele foi tomando o lugar do cabelo mais comprido e das costeletas largas, na moda desde os anos 1840, e em 1910 já era o padrão dos homens de profissão liberal. Depois da Segunda Guerra, penteado de lado, virou o businessman cut, o corte esperado nos escritórios até o fim dos anos 1960. O que veio depois está no guia de cortes masculinos por década.',
        ],
      },
      {
        titulo: 'As três partes do corte',
        paragrafos: [
          'O verbete divide o corte em três partes, feitas nesta ordem. Primeiro o contorno, a borda de baixo do cabelo, da costeleta em volta da orelha até a nuca, normalmente na máquina. Depois as laterais e a nuca, entre o contorno e o topo, normalmente na tesoura sobre o pente. Por último o topo, da testa até o alto da cabeça, na tesoura sobre os dedos.',
          'Na tesoura sobre os dedos, o barbeiro levanta a mecha com o pente, prende entre o indicador e o dedo médio e corta. O ângulo em que a mecha sai da cabeça decide como as camadas caem. O mesmo corte também pode ser feito todo na máquina, todo na tesoura ou todo na navalha.',
        ],
      },
      {
        titulo: 'Nuca afinada, quadrada ou redonda',
        paragrafos: [
          'Na nuca afinada, o cabelo vai sumindo até a pele com a lâmina mais fina da máquina, sem linha marcada: é o taper padrão. Na nuca fechada em linha, que em inglês se chama block cut, a borda é raspada de uma costeleta à outra, e o cabelo termina de uma vez numa linha quadrada ou arredondada. A quadrada ainda pode ter os cantos retos ou redondos.',
          'O pescoço ajuda a escolher, segundo o verbete: pescoço ou queixo mais curto pede a linha da nuca um pouco mais alta, e mais comprido, um pouco mais baixa. Pescoço largo fica melhor com a nuca mais estreita, e pescoço fino ou orelha de abano, com a nuca mais larga.',
          'Entre um corte e outro, esse contorno da nuca, da lateral e da costeleta é o que o acabamento pezinho retoca.',
        ],
      },
      {
        titulo: 'Taper curto, médio e longo',
        figuras: [LIVRES.fullCrownHalfCrown],
        paragrafos: [
          'O que separa um taper do outro é a altura em que a máquina sai do cabelo. No curto, ela sobe quase até o alto da cabeça; no semicurto, vai até mais ou menos o meio do caminho; no médio, o taper termina no alto da orelha; no longo, no meio da orelha; e no extra longo, abaixo dela, com a lateral quase toda na tesoura.',
          'O curto também é chamado de full crown, e o semicurto, de half crown, os nomes das ilustrações de 1906 abaixo. O longo e o extra longo são os que mais aparecem com a nuca fechada em linha, quadrada ou redonda.',
        ],
      },
      {
        titulo: 'A costeleta',
        paragrafos: [
          'A altura da costeleta acompanha o taper. Pelo verbete, a curta vai até onde a cartilagem da orelha encontra a cabeça; a média, até o alto da abertura do ouvido; a longa, até o meio dessa abertura; e a extra longa, até o alto do lóbulo da orelha.',
          'Ela também mexe no rosto: a costeleta um pouco mais comprida do que o corte pede encurta o rosto, e a um pouco mais curta alonga. Quem tem o queixo ou a parte de baixo do rosto mais comprida costuma ficar melhor com a costeleta mais longa, e quem tem o rosto mais curto, com ela mais curta.',
        ],
      },
      {
        titulo: 'Como pedir',
        paragrafos: [
          'Diga três coisas: a altura do taper (curto, médio ou longo, ou mostrando na orelha onde a máquina para), a nuca (afinada, quadrada ou redonda) e a altura da costeleta. Diga também se a lateral vai na tesoura e como você penteia o topo, com ou sem risca. Se tiver foto do corte visto de trás, leve.',
          'Se o que você quer é o degradê só na costeleta e na nuca, peça low taper: o guia dele mostra a diferença para o low fade.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `O taper clássico, na tesoura ou na máquina, sai pelo preço do corte, ${precoTexto(corte)}, com o contorno fechado na navalha. É o corte de base de uma barbearia clássica como a Silverado, de tesoura, pente e navalha.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é taper clássico?',
        a: 'É a lateral e a nuca ficando mais curtas de cima para baixo, acompanhando a cabeça, até o contorno. É a base do corte social, que em inglês se chama regular haircut ou short back and sides, e pode ser curto, médio ou longo, conforme a altura em que a máquina sai do cabelo.',
      },
      {
        q: 'Nuca quadrada ou afinada: qual escolher?',
        a: 'A afinada some até a pele sem linha marcada. A fechada em linha, quadrada ou redonda, marca o corte por trás e é a mais comum nos tapers mais longos. Segundo o verbete "Regular haircut" da Wikipedia em inglês, pescoço curto pede a linha da nuca um pouco mais alta, e pescoço fino ou orelha de abano, a nuca mais larga.',
      },
      {
        q: 'Qual a diferença entre taper clássico e low taper?',
        a: `O low taper é o degradê baixo só na costeleta e na nuca, e deixa a lateral com cabelo. O taper clássico afina a lateral e a nuca inteiras, de cima para baixo, e vai do curto, quase todo na máquina, ao extra longo, quase todo na tesoura. Na Barbearia Silverado os dois saem pelo preço do corte, ${precoTexto(corte)}.`,
      },
      {
        q: 'De onde vem o corte social?',
        a: 'O curto atrás e dos lados já era o corte regulamentar dos legionários romanos, segundo o verbete "Regular haircut" da Wikipedia em inglês. Voltou no Renascimento e na Regência, de 1810 a 1830, em 1910 era o padrão dos homens de profissão liberal e, depois da Segunda Guerra, virou o corte dos escritórios até o fim dos anos 1960.',
      },
      {
        q: 'Onde fazer taper clássico na tesoura em Goiânia?',
        a: `${ONDE} O taper clássico sai pelo preço do corte, ${precoTexto(corte)}, com o contorno fechado na navalha.`,
      },
    ],
    links: [
      ['Corte social com foto', '/cortes/social'],
      ['Corte americano com foto', '/cortes/americano'],
      ['Low taper', '/guias/low-taper'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Side part', '/guias/side-part'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Cortes masculinos por década', '/guias/cortes-masculinos-por-decada'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Acabamento pezinho', '/servicos/pezinho'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // Cabelo colorido (cor fantasia): do que a casa NÃO faz, no molde do nevou e
  // do permanente (diz no começo, no fim e na primeira pergunta). A base é o
  // NAO_FAZ ("A Silverado não faz descoloração. A pintura da tabela só
  // escurece ou iguala a cor."). Fatos do verbete "Hair coloring" da
  // Wikipedia em inglês, conferido em 01/01/2027 ("Alternative color": vivid
  // color, tinta só com pigmento e sem oxidante, descolorir o cabelo escuro
  // antes, fundo dourado, amarelo ou laranja que suja rosa, azul e verde, azul
  // e roxo que levam meses para sair do fio descolorido; alergia que pode
  // aparecer horas ou um dia depois). Sem prazo em semanas, sem nome nem
  // preço de terceiros, sem foto de rosto.

  guia({
    id: 'cabelo-colorido-masculino',
    publicado: '2027-01-01',
    titulo: 'Cabelo colorido masculino: como é feito · Silverado',
    h1: 'Cabelo colorido masculino',
    descricao:
      'Cabelo colorido masculino (azul, rosa, verde, roxo) pede descoloração no fio do castanho médio ao preto: como é feito e cuidados. A Silverado não faz.',
    lead: 'A Silverado não faz cabelo colorido: a pintura da casa só escurece ou iguala a cor, e a casa não descolore. Cor fantasia é o cabelo em azul, rosa, verde ou roxo; do castanho médio ao preto, o fio precisa ser descolorido antes para a cor pegar.',
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Cabelo colorido, ou cor fantasia, é o cabelo tingido numa cor que não existe no cabelo natural, como azul, verde, rosa, roxo ou fúcsia. No ramo, em inglês, ela se chama "vivid color" ou cor alternativa, segundo o verbete "Hair coloring" da Wikipedia em inglês.',
          'Pode ir no cabelo inteiro ou só em parte dele, como as pontas ou algumas mechas. Cabelo azul ou rosa é diferente do nevou e do platinado, que são o branco e o loiro bem claro, mas os três começam do mesmo jeito: pela descoloração.',
        ],
      },
      {
        titulo: 'Como é feito',
        figuras: [LIVRES.tintaRoxa],
        paragrafos: [
          'A tinta de cor fantasia costuma ter só o pigmento, sem oxidante, segundo o mesmo verbete. Por isso ela só chega na cor da embalagem em cabelo loiro bem claro. Cabelo do castanho médio ao preto precisa ser descolorido antes, para a cor pegar do jeito esperado.',
          'Se a descoloração não clareou o bastante, o fundo dourado, amarelo ou laranja que fica no fio suja a cor, principalmente o rosa, o azul e o verde. A descoloração é a mesma do nevou e do platinado, e o guia deles explica como ela é feita e os riscos.',
        ],
      },
      {
        titulo: 'Quanto dura',
        paragrafos: [
          'Depende da cor e da tinta. Algumas cores, como o azul e o roxo, são semipermanentes e desbotam um pouco a cada lavagem, e o cabelo que nasce vem com a cor natural. Mesmo assim, segundo o verbete, elas podem levar meses para sair por completo do fio descolorido, e quem quer voltar à cor natural precisa contar com isso.',
        ],
      },
      {
        titulo: 'Cuidados',
        paragrafos: [
          'Quem já tem outra química, como selagem, progressiva ou permanente, conta antes ao profissional, que avalia se o fio aguenta a descoloração. O fio descolorido resseca, e shampoo e máscara hidratantes entram na rotina.',
          'A tinta pode dar alergia ou irritação na pele, e a reação às vezes só aparece horas ou um dia depois. Quem já teve reação a tinta de cabelo avisa antes.',
        ],
      },
      {
        titulo: 'Quem faz',
        paragrafos: [
          'Cabeleireiro ou colorista, em salão que trabalha com descoloração e cor. Como em qualquer química, vale perguntar qual produto vai ser usado e se ele tem registro na Anvisa.',
        ],
      },
      {
        titulo: 'O que a Silverado faz de mais próximo',
        paragrafos: [
          `A pintura de cabelo, ${precoTexto(pinturaCabelo)}, que cobre o branco e iguala a cor. Ela escurece; não clareia e não tem cor fantasia.`,
          `O corte. Quem coloriu o cabelo em outro lugar corta na casa do mesmo jeito, pelo preço do corte, ${precoTexto(corte)}.`,
          `A hidratação capilar, ${precoTexto(hidratacao)}, para o fio ressecado do dia a dia. Ela ajuda no toque e no brilho, mas não desfaz o dano de uma descoloração.`,
          'Cabelo colorido, cor fantasia e qualquer descoloração ficam de fora: a Silverado não faz.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'A Silverado faz cabelo colorido?',
        a: 'Não. A Barbearia Silverado, em Goiânia, não faz cor fantasia (azul, rosa, verde ou roxo) nem descoloração: a pintura da casa só escurece ou iguala a cor. Quem faz cabelo colorido é o cabeleireiro ou colorista de salão que trabalha com descoloração.',
      },
      {
        q: 'Precisa descolorir para pintar o cabelo de azul?',
        a: 'No cabelo do castanho médio ao preto, sim. A tinta de cor fantasia costuma ter só pigmento, sem oxidante, e só chega na cor da embalagem em cabelo loiro bem claro. Se o fio ficar amarelado ou alaranjado, o azul sai com outro tom.',
      },
      {
        q: 'Quanto tempo dura a cor fantasia?',
        a: 'Depende da cor e da tinta. A semipermanente, como o azul e o roxo, desbota com as lavagens, mas essas cores podem levar meses para sair por completo do fio descolorido, segundo o verbete "Hair coloring" da Wikipedia em inglês.',
      },
      {
        q: 'A pintura de cabelo da Silverado clareia?',
        a: `Não. Na Barbearia Silverado a pintura de cabelo, ${precoTexto(pinturaCabelo)}, cobre o branco e iguala a cor: ela escurece e não clareia.`,
      },
      {
        q: 'Posso cortar na Silverado com o cabelo colorido?',
        a: `Pode. ${ONDE} O corte sai pelo preço de qualquer corte, ${precoTexto(corte)}.`,
      },
    ],
    links: [
      ['Nevou e platinado (a casa não faz)', '/guias/nevou-platinado-masculino'],
      ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
      ['Pintura de cabelo masculino', '/servicos/pintura-cabelo'],
      ['Pintura de barba e cabelo', '/servicos/pintura-barba-cabelo'],
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Permanente masculino (a casa não faz)', '/guias/permanente-masculino'],
      ['Selagem, progressiva ou botox', '/guias/selagem-botox-progressiva-masculina'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // Pelo encravado (rodada 23, 01/01/2027): nenhuma barbearia de Goiânia
  // responde a busca, só portais de saúde. Fatos do MSD Manuals em português
  // ("Pelos da barba encravados", Wendy S. Levinbook, revisão de abril de
  // 2024) e dos verbetes "Pseudofolliculitis barbae" e "Acne keloidalis
  // nuchae" da Wikipedia em inglês, conferidos em 01/01/2027. Sem nome de
  // remédio nem dose, sem foto de pele, e sem afirmar toalha quente,
  // navalhete nem produto pós-barba da casa (pendências do Lucas). A casa não
  // trata pele: o texto manda ao dermatologista.

  guia({
    id: 'pelo-encravado-barba-e-nuca',
    publicado: '2027-01-01',
    titulo: 'Pelo encravado na barba e na nuca: o que fazer · Silverado',
    h1: 'Pelo encravado na barba e na nuca',
    descricao: `Pelo encravado na barba e na nuca depois do degradê: por que acontece, como barbear sem irritar e quando ir ao dermatologista. Barba ${precoTexto(barba)} em Goiânia.`,
    lead: 'Pelo encravado, ou pseudofoliculite, é o fio raspado que cresce curvado e volta a entrar na pele, formando uma bolinha. É irritação do barbear, não infecção, e aparece mais em barba crespa ou grossa e na nuca depois do degradê rente.',
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'Segundo o MSD Manuals, manual médico com versão em português (revisão de abril de 2024), os pelos da barba encravados são fios que, depois de raspados, penetram de novo na pele ou se curvam embaixo dela. Cada um forma uma espinha pequena, um pouco dolorida, com o fio curvado no meio, quase invisível. A inflamação vem da irritação do barbear, e não de uma infecção de verdade.',
          'O nome médico é pseudofoliculite da barba, descrita pela primeira vez em 1956, segundo o verbete "Pseudofolliculitis barbae" da Wikipedia em inglês. O fio muito curvado, crespo ou grosso, tende a fazer a volta e entrar de novo na pele, e o MSD Manuals diz que o problema aparece com mais frequência na barba e no pescoço de homens negros. Sem cuidado, pode deixar mancha e cicatriz.',
        ],
      },
      {
        titulo: 'Pelo encravado, irritação da lâmina e foliculite',
        paragrafos: [
          'São três coisas parecidas, com causas diferentes. A irritação da lâmina, que em inglês se chama razor burn, é a vermelhidão na pele logo depois de barbear: passa sozinha e não tem infecção. O pelo encravado também não é infecção, mas dura mais, porque o fio continua preso na pele.',
          'A foliculite da barba é outra coisa: a inflamação do folículo causada por bactéria ou vírus, segundo o mesmo verbete. Como a causa é uma infecção, quem avalia e trata é o médico.',
        ],
      },
      {
        titulo: 'Na nuca, depois do degradê',
        paragrafos: [
          'O mesmo acontece no contorno de trás da cabeça. O verbete chama de pseudofoliculite da nuca: aparece na linha da nuca quando o fio curvo é cortado bem curto e volta a crescer para dentro da pele. São as bolinhas que alguns homens notam no contorno depois de um degradê que chega na pele ou da nuca raspada.',
          'Segundo o verbete, as duas formas são frequentes entre militares negros nos Estados Unidos, a ponto de as Forças Armadas de lá terem protocolo próprio para elas. Sem tratamento, a da nuca pode virar acne queloidiana da nuca, com caroços duros e escuros, parecidos com queloide.',
        ],
      },
      {
        titulo: 'Como barbear sem irritar',
        figuras: [LIVRES.aparelhoPincelCaneca],
        paragrafos: [
          'Para quem vai continuar barbeando, o MSD Manuals recomenda molhar bem a barba antes, passar a lâmina a favor do pelo, no sentido em que ele cresce, não raspar rente demais e não passar a lâmina várias vezes no mesmo lugar. O verbete acrescenta a lâmina afiada, trocada a cada barbear, e a barba amolecida antes com um pano quente e molhado ou no banho. O verbete "Acne keloidalis nuchae" fala ainda em não esticar a pele durante o barbear.',
          'A prevenção mais eficiente, segundo as duas fontes, é deixar a barba crescer. Quem prefere o rosto limpo pode trocar a lâmina pela máquina no pente mais baixo: o verbete cita de 0,5 mm a 1 mm como o comprimento que evita o fio voltar para dentro da pele.',
          'Arrancar o fio pela raiz não é recomendado, segundo o verbete. Soltar um pelo preso com agulha estéril é trabalho de profissional de saúde, segundo o MSD Manuals; em casa, nada de espremer a bolinha nem cavar com pinça.',
        ],
      },
      {
        titulo: 'Na cadeira',
        paragrafos: [
          'Se a pele costuma encravar, avise o barbeiro antes de começar e mostre onde. Na barba, dá para combinar o comprimento: aparada, com a navalha só nas linhas da bochecha e do pescoço, em vez de raspada rente no rosto todo.',
          'No cabelo, quem tem bolinhas na nuca depois do degradê na pele pode pedir a transição terminando no pente mais curto da máquina, sem chegar na pele. O guia de tipos de degradê explica o skin fade e os outros acabamentos, e o do low taper mostra o degradê mais discreto, só na costeleta e na nuca.',
        ],
      },
      {
        titulo: 'Quando procurar o dermatologista',
        paragrafos: [
          'Segundo o MSD Manuals, o tratamento começa por parar de barbear e fazer compressas mornas várias vezes ao dia. Pelo verbete, na maior parte dos casos, ficar de três a quatro semanas sem raspar faz as lesões sumirem.',
          'Procure o dermatologista quando a bolinha tem pus, dói, se espalha ou não melhora depois desse tempo sem raspar, quando ficam manchas escuras ou cicatriz e quando aparecem caroços duros na nuca. O médico avalia e pode indicar creme ou remédio conforme o caso.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `A barba custa ${precoTexto(barba)}: aparo, desenho no formato do rosto e acabamento com navalha aberta. Com o corte, sai ${precoTexto(corteBarba)}. O acabamento pezinho, que retoca o contorno da nuca entre um corte e outro, custa ${precoTexto(pezinho)}.`,
          'A casa não trata pele. Pelo encravado que inflamou, com pus, dor ou mancha, é com o dermatologista.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'O que é pelo encravado na barba?',
        a: 'É o fio raspado que cresce curvado e volta a entrar na pele, formando uma espinha pequena com o pelo preso no meio. O nome médico é pseudofoliculite da barba. Vem da irritação do barbear, e não de infecção, e é mais comum em quem tem o pelo crespo ou grosso.',
      },
      {
        q: 'Por que aparecem bolinhas na nuca depois do degradê?',
        a: 'Quando o fio curvo é cortado muito curto no contorno da nuca, ele pode crescer de volta para dentro da pele. O verbete "Pseudofolliculitis barbae" da Wikipedia em inglês chama isso de pseudofoliculite da nuca. A prevenção segue a da barba: não cortar rente demais.',
      },
      {
        q: 'Fazer a barba a favor do pelo evita o encravado?',
        a: 'Ajuda. O MSD Manuals recomenda molhar a barba antes, barbear no sentido em que o pelo cresce, não raspar rente demais e não repetir a passada no mesmo ponto. A prevenção mais eficiente, segundo o manual, é deixar a barba crescer.',
      },
      {
        q: 'Quando procurar o dermatologista?',
        a: 'Quando a bolinha tem pus, dói, se espalha ou não melhora com algumas semanas sem raspar, quando fica mancha ou cicatriz e quando surgem caroços duros na nuca. Barbearia não trata pele: o tratamento é com o médico.',
      },
      {
        q: 'Onde fazer a barba em Goiânia quando o pelo encrava?',
        a: `${ONDE} A barba, ${precoTexto(barba)}, é aparada, desenhada e terminada na navalha aberta, e quem tem a pele que encrava avisa antes de começar. A Barbearia Silverado não trata pele: pelo encravado inflamado é com o dermatologista.`,
      },
    ],
    links: [
      // Rodada 28: a página do corte, com foto e preço (o texto fala do degradê como corte).
      ['Corte degradê com foto', '/cortes/degrade'],
      ['Serviço de barba e preço', '/servicos/barba'],
      ['Corte + barba', '/servicos/corte-barba'],
      ['Acabamento pezinho', '/servicos/pezinho'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Low taper', '/guias/low-taper'],
      ['Barba desenhada na navalha', '/guias/barba-desenhada'],
      ['Tipos de barba e de bigode', '/guias/tipos-de-barba'],
      ['Barba falhada', '/guias/barba-falhada'],
      ['Corte para cabelo crespo', '/guias/corte-cabelo-crespo-masculino'],
    ],
  }),

  // Cabelo crespo (rodada 23, 01/01/2027): a busca só traz revistas e apps.
  // Fatos dos verbetes "Kinky hair" (encolhimento; o César e o hi-top fade),
  // "Caesar cut", "Flattop" e "Hi-top fade" da Wikipedia em inglês, conferidos
  // em 01/01/2027; prazos de retoque só os do guia de quanto em quanto tempo
  // cortar. Nada de tranças, dreads, twist nem nudred (pendência do Lucas) e
  // nada de datas dos blogs sobre o César. As fotos da casa não entram aqui:
  // o alt delas diz cacheado, e arquivo repetido não abre entrada no Google
  // Imagens.

  guia({
    id: 'corte-cabelo-crespo-masculino',
    publicado: '2027-01-01',
    titulo: 'Cabelo crespo masculino: cortes e como pedir · Silverado',
    h1: 'Corte para cabelo crespo masculino',
    descricao: `Cortes para cabelo crespo masculino: low fade, taper, corte César, flat top e buzz cut, o encolhimento do fio e como pedir. Corte ${precoTexto(corte)} em Goiânia.`,
    lead: `Cabelo crespo encolhe ao secar, então o comprimento do topo se decide no fio seco. As laterais saem em degradê ou taper, e o topo fica curto, texturizado ou com volume, conforme o corte. Na Silverado, qualquer modelo sai pelo preço do corte, ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'Por que o crespo é diferente',
        paragrafos: [
          'O fio crespo forma espirais bem fechadas, de poucos milímetros de diâmetro. Esticado, ele tem um tamanho; enrolado, parece bem mais curto. Segundo o verbete "Kinky hair" (cabelo crespo) da Wikipedia em inglês, quanto mais fechada a curvatura, maior esse encolhimento, e ele aparece mais quando o cabelo está ou acabou de ficar molhado.',
          'Por isso o barbeiro decide o comprimento do topo olhando o cabelo do jeito que ele fica no dia a dia, e não esticado. É a mesma lógica do guia de corte para cabelo cacheado, só que mais forte, porque no crespo a diferença entre o fio esticado e o enrolado é maior.',
        ],
      },
      {
        titulo: 'Cortes que funcionam',
        paragrafos: [
          'Low fade e low taper com o topo crespo: a transição baixa, na costeleta e na nuca, e o volume natural em cima. São os mais fáceis de manter, de 2 a 3 semanas com a transição nítida.',
          'Mid fade com o topo curto e texturizado: a transição termina no meio da lateral e o topo fica mais baixo, com as espirais à mostra. Pede retoque a cada 2 a 3 semanas.',
          'Corte César: o topo curto e quase por igual, com a franja reta para a frente. Tem seção própria logo abaixo.',
          'Flat top: o topo em pé e cortado reto, como uma plataforma. Segundo o verbete "Flattop", o fio mais grosso às vezes segura a forma sem produto, e o retoque vem a cada 2 a 3 semanas. A versão com o topo bem alto e a lateral raspada ficou conhecida nos anos 1980 como hi-top fade, segundo o verbete "Hi-top fade". O guia de crew cut, Ivy League e flat top explica o corte.',
          'Buzz cut: tudo curto na máquina, no mesmo pente ou com a lateral mais baixa. Qualquer centímetro aparece, então o retoque também fica entre 2 e 3 semanas.',
          'Corte social: a lateral afinando em taper até a nuca e o topo um pouco mais comprido, modelado com a mão. O guia do taper clássico explica a nuca e a costeleta.',
        ],
      },
      {
        titulo: 'O corte César',
        figuras: [LIVRES.bustoAugusto],
        paragrafos: [
          'Segundo o verbete "Caesar cut" da Wikipedia em inglês, o corte César tem a franja curta, cortada reta na horizontal, e o cabelo em camadas de 2 a 5 cm na cabeça toda. O nome vem do imperador romano Augusto, cujas imagens costumam mostrar o cabelo assim, e o corte entrou na moda entre homens e meninos do Ocidente nos anos 1980.',
          'No crespo, ele fica curto e parecido em cima, com a franja marcada na frente, e a lateral pode ir por igual ou em degradê. O verbete "Kinky hair" conta que, nos Estados Unidos, o César tomou o lugar do hi-top fade, comum entre homens e meninos negros nos anos 1980.',
          'O french crop parte da mesma franja para a frente, com o topo mais comprido e picotado: o guia dele mostra a diferença.',
        ],
      },
      {
        titulo: 'Contorno e nuca',
        paragrafos: [
          `No crespo, o contorno da testa, da costeleta e da nuca é o primeiro a mostrar que o corte cresceu. O acabamento pezinho retoca essa linha entre um corte e outro, por ${precoTexto(pezinho)}.`,
          'Se aparecem bolinhas no contorno depois de um corte rente, pode ser pelo encravado, mais comum em fio crespo. O guia de pelo encravado na barba e na nuca explica por que acontece e quando procurar o dermatologista.',
        ],
      },
      {
        titulo: 'Como pedir',
        paragrafos: [
          'Leve uma foto do corte, de frente e de lado. Conte como o cabelo fica seco no dia a dia, se você modela com a mão, penteia ou deixa solto, e mostre na cabeça onde a lateral deve parar: na costeleta, no meio ou mais alto.',
          'Diga também se quer o topo com volume ou curto e por igual. Se a nuca costuma encravar, avise antes.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Qualquer um desses cortes sai pelo preço do corte, ${precoTexto(corte)}, com o contorno finalizado na navalha. Com a barba, ${precoTexto(corteBarba)}.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual o melhor corte para cabelo crespo masculino?',
        a: 'Depende de quanto volume a pessoa quer em cima. Low fade e low taper mantêm o topo crespo e são os mais fáceis de manter; o mid fade e o corte César deixam o topo curto; o flat top deixa o topo em pé e reto; o buzz cut deixa tudo curto na máquina. Em todos, o comprimento do topo se decide no fio seco.',
      },
      {
        q: 'Por que o cabelo crespo parece mais curto depois de seco?',
        a: 'Porque o fio volta a se enrolar em espirais fechadas, e enrolado ele ocupa bem menos do que esticado. Segundo o verbete "Kinky hair" da Wikipedia em inglês, quanto mais fechada a curvatura, maior o encolhimento.',
      },
      {
        q: 'O que é o corte César?',
        a: 'É o corte com a franja curta, cortada reta na horizontal, e o cabelo em camadas de 2 a 5 cm na cabeça toda. Leva o nome do imperador romano Augusto, retratado com o cabelo assim, e virou moda no Ocidente nos anos 1980, segundo o verbete "Caesar cut" da Wikipedia em inglês.',
      },
      {
        q: 'O degradê funciona em cabelo crespo?',
        a: `Funciona, com o topo cheio ou curto: low fade, mid fade e jit fade ficam bem no crespo. O degradê que chega na pele pede retoque mais cedo e, em quem tem pelo encravado, pode irritar a nuca. Na Barbearia Silverado, qualquer degradê sai pelo preço do corte, ${precoTexto(corte)}.`,
      },
      {
        q: 'Onde cortar cabelo crespo em Goiânia?',
        a: `${ONDE} Qualquer corte para cabelo crespo, do low fade ao César, sai pelo preço do corte, ${precoTexto(corte)}.`,
      },
    ],
    links: [
      ['Low fade com foto', '/cortes/low-fade'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['French crop', '/guias/french-crop'],
      ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
      ['Buzz cut', '/guias/buzz-cut'],
      ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
      ['Pelo encravado na barba e na nuca', '/guias/pelo-encravado-barba-e-nuca'],
      ['De quanto em quanto tempo cortar o cabelo', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
      ['Acabamento pezinho', '/servicos/pezinho'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // ── Rodada 27 de SEO (01/01/2027) ────────────────────────────────────────
  // Prótese capilar: conteúdo do que a casa NÃO faz (PLANO.md), no molde da
  // micropigmentação e do transplante, que já têm guia. Fecha as três saídas
  // para a calvície. A base para dizer que a casa não faz: a tabela de
  // SERVICES não tem prótese, nem colagem nem manutenção de peça (o mesmo
  // critério do permanente, rodada 13). Fatos do verbete "Toupée" da
  // Wikipedia em inglês, conferido em 01/01/2027: toupet = tufo, século 18,
  // peça feita sob medida com fio sintético ou humano, adesivo ou elástico,
  // renda cor de pele de Max Factor, primeira patente em 1921, a peça fina com
  // adesivo médico usada por semanas, água salgada, cloro e xampu gastam o fio,
  // troca regular, duas ou três peças, e o hair weave (alopecia por tração em
  // cerca de 6 meses). Sem preço de terceiros, sem "dura X meses", sem indicar
  // estúdio. Pendência com o Lucas: se ele corta o cabelo de quem usa
  // prótese; até lá o texto não diz nada sobre isso.

  guia({
    id: 'protese-capilar-masculina',
    publicado: '2027-01-01',
    titulo: 'Prótese capilar masculina: o que é e cuidados · Silverado',
    h1: 'Prótese capilar masculina',
    descricao:
      'Prótese capilar é uma peça de fios colada sobre a área calva, sem cirurgia: como é feita, como é presa, manutenção e cuidados. A Silverado não faz.',
    lead: 'A Silverado não faz prótese capilar: é uma barbearia clássica, de tesoura, barba e navalha. Prótese capilar é uma peça de fios, sintéticos ou humanos, feita sob medida e presa com adesivo sobre a área calva, sem cirurgia; a versão de base fina fica colada por semanas seguidas.',
    secoes: [
      {
        titulo: 'O que é',
        figuras: [LIVRES.perucasEnciclopedia],
        paragrafos: [
          'É uma peça de cabelo que cobre só a parte calva da cabeça, e não a cabeça inteira como a peruca. O resto continua sendo o cabelo da própria pessoa.',
          'Em inglês, o nome antigo é toupée, do francês toupet, tufo de cabelo. Segundo o verbete "Toupée" da Wikipedia em inglês, a peça surgiu no século 18, na mesma época das perucas da gravura abaixo, e a primeira patente dela nos Estados Unidos é de 1921.',
          'No século 20, Max Factor, maquiador que fornecia para Hollywood, fazia peças quase invisíveis, com cada fio costurado numa renda fina cor de pele, segundo o mesmo verbete.',
        ],
      },
      {
        titulo: 'Como é presa',
        paragrafos: [
          'Na maioria das vezes, com adesivo. As peças mais simples usam só um elástico. E a que o verbete chama de reposição capilar não cirúrgica é uma peça bem fina, colada com adesivo de uso médico e usada por semanas seguidas.',
          'A peça é feita sob medida, com fio sintético ou humano, para a área que ela vai cobrir.',
        ],
      },
      {
        titulo: 'Manutenção e cuidados',
        paragrafos: [
          'A peça não é para sempre. Segundo o verbete, ela precisa ser trocada de tempos em tempos: pelo desgaste, porque a área calva cresce com os anos e porque a cor do cabelo em volta muda.',
          'Água salgada e cloro gastam a peça rápido, e muitos xampus e sabonetes estragam o fio, que não cresce de novo como o cabelo natural. Por isso muita gente tem duas ou três peças: uma no uso, outra na limpeza e, às vezes, uma reserva.',
          'Adesivo, removedor e xampu quem indica é o profissional que fez a peça.',
        ],
      },
      {
        titulo: 'O entrelaçamento',
        paragrafos: [
          'Existe também o entrelaçamento (hair weave, em inglês), em que a base da peça é trançada no cabelo natural que sobrou. Segundo o verbete, ele incomoda e precisa ser apertado de novo conforme o cabelo cresce; depois de cerca de 6 meses, a pessoa pode começar a perder fio de vez ao longo da trança, a chamada alopecia por tração. Por isso o verbete diz que ele não costuma ser recomendado.',
        ],
      },
      {
        titulo: 'Prótese, micropigmentação ou transplante',
        paragrafos: [
          'São três caminhos diferentes para a calvície, e a Silverado não faz nenhum deles.',
          'A prótese é cabelo por cima da pele: uma peça colada, sem cirurgia, que sai e precisa ser trocada. A micropigmentação capilar é pigmento na pele do couro cabeludo, em pontos que imitam o fio raspado; o guia dela explica como é feita. O transplante capilar é cirurgia, em que fios da parte de trás da cabeça vão para a área calva; o guia dele explica quando dá para voltar a cortar.',
          'Para entender a causa da queda e o tratamento, quem orienta é o dermatologista.',
        ],
      },
      {
        titulo: 'Quem faz',
        paragrafos: [
          'O estúdio ou o profissional especializado em prótese capilar, que faz a peça sob medida, a colagem e a manutenção. Este guia não indica estúdio nem marca.',
        ],
      },
      {
        titulo: 'O que a Silverado faz de mais próximo',
        paragrafos: [
          `O corte. Para quem tem entradas ou o topo ralo, o guia de corte para entradas compara os cortes curtos que deixam a entrada menos visível, e o guia do buzz cut explica o raspado sob medida, com a altura do pente escolhida para a cabeça e o contorno fechado na navalha. Qualquer modelo sai por ${precoTexto(corte)}.`,
          'O corte não faz o cabelo nascer nem cobre a área calva como a prótese, e a casa não promete isso. A prótese capilar fica de fora: a Silverado não faz.',
        ],
      },
    ],
    perguntas: [
      {
        q: 'A Silverado faz prótese capilar?',
        a: 'Não. A Barbearia Silverado, em Goiânia, é uma barbearia clássica e não faz prótese capilar, nem a colagem nem a manutenção da peça. Quem faz é o estúdio especializado em prótese.',
      },
      {
        q: 'Qual a diferença entre prótese capilar e transplante?',
        a: 'A prótese é uma peça de fios presa com adesivo por cima da área calva, sem cirurgia, e precisa ser trocada de tempos em tempos. O transplante é cirurgia feita por médico: os fios saem da parte de trás da cabeça e são implantados na área calva.',
      },
      {
        q: 'Prótese capilar estraga o cabelo?',
        a: 'Segundo o verbete "Toupée" da Wikipedia em inglês, o risco maior é o do entrelaçamento, em que a peça é trançada no cabelo natural: depois de cerca de 6 meses, pode começar a perda permanente de fio ao longo da trança, a alopecia por tração. Sobre a peça colada, quem orienta é o profissional que a fez e, se a pele reagir, o dermatologista.',
      },
      {
        q: 'Pode nadar com prótese capilar?',
        a: 'O mesmo verbete diz que água salgada e cloro desgastam a prótese rápido, mesmo com os anúncios mostrando gente nadando, e que a peça gasta não se recupera. Quem nada com frequência deve combinar os cuidados com o profissional que fez a peça.',
      },
      {
        q: 'Onde cortar o cabelo de quem tem calvície em Goiânia?',
        a: `A ${BUSINESS.name} não faz prótese capilar. ${onde(`O que a casa faz é o corte curto que deixa a entrada menos visível: militar, buzz cut ou degradê baixo, com testa e nuca terminadas na navalha, por ${precoTexto(corte)}.`)}`,
      },
    ],
    links: [
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Micropigmentação capilar (a casa não faz)', '/guias/micropigmentacao-capilar-masculina'],
      ['Transplante capilar e o corte (a casa não faz)', '/guias/transplante-capilar-e-corte'],
      ['Buzz cut', '/guias/buzz-cut'],
      ['Corte militar com foto', '/cortes/militar'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // ── Rodada 27 de SEO (01/01/2027) ────────────────────────────────────────
  // Slicked back: o penteado clássico que só tinha uma pergunta em cortes
  // clássicos. Na busca em português só há listas de pomada e matérias de
  // tendência. Fatos conferidos em 01/01/2027 na Wikipedia em inglês: verbete
  // "Undercut (hairstyle)" (moda de 1910 a 1940, a volta nos anos 2010 com
  // pomada e o topo para trás), "Rudolph Valentino" (a imprensa da época
  // comentava o cabelo com pomada dele), "Pomade" (mais usada dos anos 1920
  // aos 1950, volta nos anos 2010 com o undercut, Peaky Blinders). Não existe
  // verbete próprio para "slicked-back hair": nada de data ou inventor.
  // A história da brilhantina e do Brylcreem fica no guia de pomadas.
  // Retoque pelos prazos do guia de quanto em quanto tempo cortar o cabelo.

  guia({
    id: 'slicked-back-masculino',
    publicado: '2027-01-01',
    titulo: 'Slicked back masculino: o que é e como pedir · Silverado',
    h1: 'Slicked back: o cabelo penteado para trás',
    descricao: `Slicked back é o cabelo penteado para trás com pomada, com a lateral em taper, degradê ou undercut: origem, comprimento e como pedir. Na Silverado: ${precoTexto(corte)}.`,
    lead: `Slicked back é o topo médio deitado inteiro para trás, da testa à nuca, e fixado com pomada, com brilho ou sem. Na tesoura ou em taper, a lateral volta à cadeira a cada 3 a 4 semanas; em degradê, a cada 2 a 3. Na Silverado sai pelo preço do corte: ${precoTexto(corte)}.`,
    foto: 'corte-americano',
    secoes: [
      {
        titulo: 'O que é',
        figuras: [
          daCasa(
            'corte-americano',
            'Corte masculino com o topo comprido penteado para trás e a lateral e a nuca em degradê, visto de lado, feito na Barbearia Silverado, Goiânia',
            'Corte americano feito na Barbearia Silverado, em Goiânia: o topo comprido vai inteiro para trás, e a lateral e a nuca descem em degradê. É o slicked back com a lateral baixa.',
          ),
        ],
        paragrafos: [
          'É o jeito de pentear o topo: todo para trás, sem risca, com o cabelo deitado rente à cabeça. Em português é o penteado para trás; em inglês, slick quer dizer liso e escorregadio, pelo acabamento de cabelo molhado da versão clássica.',
          'O que faz o slicked back é o comprimento do topo, mais longo que a lateral, e o produto. Fica melhor em quem tem bastante cabelo no topo.',
        ],
      },
      {
        titulo: 'De onde vem',
        paragrafos: [
          'Não há data nem inventor para o cabelo penteado para trás, mas ele anda junto com a história da pomada. O undercut, com o topo comprido e pomada, foi moda dos anos 1910 aos 1940, segundo o verbete "Undercut (hairstyle)" da Wikipedia em inglês.',
          'Nos anos 1920, parte da imprensa comentava longamente o cabelo com pomada e as roupas do ator Rudolph Valentino, segundo o verbete dele. A pomada foi bem mais usada dos anos 1920 aos 1950 do que hoje, segundo o verbete "Pomade", e voltou nos anos 2010, junto com o undercut e as séries de época, como Peaky Blinders.',
          'A brilhantina, apresentada em Paris em 1900, e os cremes de cabelo que vieram depois estão no guia de pomadas.',
        ],
      },
      {
        titulo: 'As laterais',
        paragrafos: [
          'O topo é o mesmo; o que muda o corte é a lateral. Na tesoura, fica o slicked back mais clássico, com a lateral curta penteada junto. Em taper, a lateral vai ficando mais curta até a nuca, como no corte social; o guia de taper clássico explica a nuca e a costeleta.',
          'Em degradê, a lateral desce até quase a pele e o contraste com o topo aumenta; o guia de tipos de degradê mostra as alturas. Em undercut, a lateral é curta por igual, separada do topo por uma linha: é o corte Peaky Blinders, que tem guia próprio.',
        ],
      },
      {
        titulo: 'Comprimento do topo',
        paragrafos: [
          'Não há medida fixa: o topo precisa ser comprido o bastante para deitar para trás sem levantar na coroa.',
          'Quem sai de um corte curto deixa o topo crescer antes e, enquanto isso, acerta só a lateral e a nuca. O guia de como deixar o cabelo crescer explica o caminho.',
        ],
      },
      {
        titulo: 'Brilho ou sem brilho',
        paragrafos: [
          'Com pomada de brilho, o cabelo fica alinhado e com cara de molhado, o acabamento dos anos 1920 aos 1950. Com pomada sem brilho, o topo vai para trás mais solto, com textura e cara de cabelo natural.',
          `Na Silverado, a Pomada Vision, de fixação média com brilho, sai por ${precoProduto('pomada-vision')}, e a Infinity Classic, modeladora, por ${precoProduto('pomada-infinity-80')} o pote de ${produto('pomada-infinity-80').size}. O guia de pomadas explica os tipos e quanto usar.`,
        ],
      },
      {
        titulo: 'Como pedir',
        paragrafos: [
          'Leve uma foto de frente e de perfil e diga três coisas: como quer a lateral (tesoura, taper, degradê ou undercut), a altura da nuca e se vai usar o cabelo com brilho ou sem.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `O slicked back sai pelo preço do corte, ${precoTexto(corte)}, qualquer que seja a lateral, com a nuca e o contorno fechados na navalha. As fotos do corte americano e do corte social, na página de cada um, mostram o topo penteado para trás feito na casa.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual a diferença entre slicked back e pompadour?',
        a: 'Os dois vão para trás, mas o pompadour tem o topete alto na frente, com volume feito na escova. No slicked back o topo fica deitado, rente à cabeça, da testa à nuca.',
      },
      {
        q: 'Slicked back precisa de pomada com brilho?',
        a: 'Não. A pomada com brilho dá o acabamento clássico, de cabelo molhado; a sem brilho deixa o topo para trás com textura e cara de cabelo natural. As duas seguram o penteado.',
      },
      {
        q: 'Qual a diferença entre slicked back e undercut?',
        a: 'Slicked back é o jeito de pentear o topo: para trás. Undercut é o corte da lateral: curta por igual, separada do topo por uma linha. O slicked back pode ir com undercut, com degradê, em taper ou com a lateral na tesoura.',
      },
      {
        q: 'Slicked back precisa de cabelo comprido?',
        a: 'Precisa de topo médio, comprido o bastante para deitar para trás sem levantar na coroa. A lateral pode ficar curta. Quem sai de um corte curto deixa o topo crescer antes, acertando só a lateral e a nuca.',
      },
      {
        q: 'Onde fazer slicked back (cabelo penteado para trás) em Goiânia?',
        a: onde(`O slicked back sai por ${precoTexto(corte)}, com o topo cortado na tesoura para deitar para trás e a nuca e o contorno fechados na navalha, e a Pomada Vision, com brilho, e a Infinity Classic, modeladora, estão à venda na casa.`),
      },
    ],
    links: [
      ['Corte americano com foto', '/cortes/americano'],
      ['Corte social com foto', '/cortes/social'],
      ['Undercut e corte Peaky Blinders', '/guias/undercut'],
      ['Pompadour', '/guias/pompadour-masculino'],
      ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Como deixar o cabelo crescer', '/guias/como-deixar-o-cabelo-crescer'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  // ── Rodada 30 (01/01/2027) ───────────────────────────────────────────────
  // Três buscas com volume e sem barbearia na primeira página: "pente 2
  // quantos mm" (só loja), "corte cabelo liso masculino" e "corte cabelo
  // ondulado masculino" (só portais e blog de aplicativo). A tabela dos
  // pentes é a da Wahl (wahl.co.uk/clipper-cutting-lengths e as páginas dos
  // pentes nº 2 e nº 8 em nz.wahl.com); o guia não diz qual máquina, pente ou
  // lâmina a casa usa, nem se fecha a pele no zero ou na navalha (pendência do
  // Lucas). Liso e ondulado só juntam o que os guias e as páginas de corte já
  // dizem, mais o verbete "Hair type" da Wikipedia em inglês no ondulado.

  guia({
    id: 'numeros-do-pente-da-maquina',
    publicado: '2027-01-01',
    titulo: 'Números do pente da máquina: quantos mm · Silverado',
    h1: 'Números do pente da máquina em milímetros',
    descricao:
      'Quantos milímetros tem cada pente da máquina, do meio pente ao 8, o que muda no degradê e no militar e como pedir o corte pelo número em Goiânia.',
    lead: `Na numeração da Wahl, a mais citada, o pente ½ deixa 1,5 mm de cabelo; o 1, 3 mm; o 2, 6 mm; o 3, 10 mm; o 4, 13 mm; e o 8, 25 mm. Cada número soma um oitavo de polegada, cerca de 3 mm, mas outras marcas numeram diferente: vale a medida gravada no pente. Na Silverado, o corte na máquina sai por ${precoTexto(corte)}.`,
    secoes: [
      {
        titulo: 'A tabela',
        figuras: [ILUSTRACOES.pentesEmMm],
        paragrafos: [
          'O número do pente de encaixe diz quanto cabelo fica, não quanto sai. Pela tabela de comprimentos da Wahl, o pente ½ deixa 1,5 mm (1/16 de polegada), o 1 deixa 3 mm (1/8), o 2 deixa 6 mm (1/4), o 3 deixa 10 mm (3/8), o 4 deixa 13 mm (1/2), o 5 deixa 16 mm, o 6 deixa 19 mm, o 7 deixa 22 mm e o 8 deixa 25 mm, uma polegada.',
          'Os milímetros são arredondados da polegada. O 3 tem 3/8 de polegada, 9,5 mm, e a tabela da Wahl arredonda para 10 mm. Kits de outras marcas podem seguir outra numeração, e aí o mesmo número vale outra medida. Na dúvida, vale o que está gravado no pente.',
        ],
      },
      {
        titulo: 'Sem pente e na alavanca',
        paragrafos: [
          'Sem pente, a lâmina corta a menos de 1 mm: a Wahl dá de 0,5 a 0,8 mm para a lâmina padrão. É o que muita gente chama de máquina zero, e ainda fica uma sombra de cabelo. A pele lisa, sem sombra, só aparece com lâmina mais rente ou navalha.',
          'Muitas máquinas têm uma alavanca na lateral que aproxima ou afasta a lâmina. Segundo a Wahl, para cima o corte fica mais rente e para baixo, mais longo. Com ela, o mesmo pente dá alturas entre um número e o seguinte.',
        ],
      },
      {
        titulo: 'Quanto maior o número, mais cabelo fica',
        paragrafos: [
          'É a confusão mais comum na cadeira. Quem pede "passa o 1 para tirar só um pouco" sai com 3 mm de cabelo, quase raspado; quem quer tirar pouco pede um número alto, como o 4 ou o 6, ou diz o comprimento em centímetros.',
        ],
      },
      {
        titulo: 'O pente em cada corte',
        paragrafos: [
          'Buzz cut: a cabeça toda do pente 1 ao 4, de 3 a 13 mm, igual em tudo ou com o topo um número acima. O guia do buzz cut explica como escolher a altura pelo formato da cabeça.',
          'Militar: a lateral num número mais baixo que o topo, com a testa desenhada. Degradê: a lateral sobe em passos curtos de pente, do mais baixo perto da orelha ao mais alto, e a alavanca faz as alturas do meio para a transição não marcar degrau.',
          'No skin fade, a parte de baixo do degradê chega à pele. Como ela é fechada, no zero ou na navalha, combine com o barbeiro. O topo de corte de tesoura não tem número: ele é pedido em centímetros ou em dedos.',
        ],
      },
      {
        titulo: 'Como pedir pelo número',
        paragrafos: [
          'Diga o número da lateral e o do topo, por exemplo 2 dos lados e 4 em cima, ou mostre a altura com os dedos. No degradê, diga também onde a transição termina: baixa, média ou alta, como no guia de tipos de degradê.',
          'Se o último corte ficou bom, pergunte os números ao barbeiro e anote no celular. Com a foto de frente e de perfil, é o jeito mais fácil de repetir o corte em qualquer lugar.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Corte na máquina, na tesoura ou nos dois sai pelo preço do corte, ${precoTexto(corte)}, com o contorno e a nuca fechados na navalha. Entre um corte e outro, o acabamento pezinho, ${precoTexto(pezinho)}, refaz só o contorno.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Pente 2 é quantos milímetros?',
        a: 'Na numeração da Wahl, o pente 2 deixa 6 mm de cabelo, um quarto de polegada. Em kits de outras marcas o número pode valer outra medida, por isso vale conferir o que está gravado no pente.',
      },
      {
        q: 'Máquina zero deixa careca?',
        a: 'Não. Sem pente, a lâmina padrão corta a cerca de 0,5 a 0,8 mm, segundo a Wahl, e sobra uma sombra de cabelo. Para a pele aparecer, o acabamento é feito com lâmina mais rente ou com navalha.',
      },
      {
        q: 'Qual a diferença entre pente e alavanca?',
        a: 'O pente de encaixe muda a altura em saltos de cerca de 3 mm. A alavanca aproxima ou afasta a lâmina e faz as alturas entre um pente e o próximo: para cima fica mais rente, para baixo, mais longo.',
      },
      {
        q: 'Qual número da máquina para o degradê?',
        a: 'Não existe um número só: o degradê usa vários, subindo de pente em pente da base até o topo. A base depende do acabamento. Ela para na máquina, num pente baixo ou sem pente, ou desce até a pele, no skin fade.',
      },
      {
        q: 'Onde cortar na máquina pelo número em Goiânia?',
        a: onde(`Basta dizer os números da lateral e do topo, ou mostrar a altura com os dedos: buzz cut, militar e degradê saem por ${precoTexto(corte)}, com testa, orelha e nuca terminadas na navalha.`),
      },
    ],
    links: [
      ['Buzz cut', '/guias/buzz-cut'],
      ['Corte militar com foto', '/cortes/militar'],
      ['Degradê com foto', '/cortes/degrade'],
      ['Skin fade com foto', '/cortes/skin-fade'],
      ['Tipos de degradê', '/guias/tipos-de-degrade'],
      ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
      ['Acabamento pezinho', '/servicos/pezinho'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  guia({
    id: 'corte-cabelo-liso-masculino',
    publicado: '2027-01-01',
    titulo: 'Corte para cabelo liso masculino: o que funciona · Silverado',
    h1: 'Corte para cabelo liso masculino',
    descricao:
      'Cortes para cabelo liso masculino que não ficam chapados: camadas na tesoura, risca, textura no topo, redemoinho e como pedir em Goiânia.',
    lead: `No cabelo liso masculino o corte aparece inteiro, porque o fio reto não esconde degrau. Funcionam o side part, o social, o americano e o curto com textura; no médio, camadas na tesoura tiram o efeito escorrido. Os clássicos voltam à cadeira a cada 3 a 4 semanas, e na Silverado qualquer corte sai por ${precoTexto(corte)}.`,
    foto: 'corte-social',
    secoes: [
      {
        titulo: 'Por que o liso pede tesoura',
        paragrafos: [
          'O liso cai reto, e qualquer diferença de altura fica à vista: um degrau de máquina ou uma mecha mais curta aparecem mais do que no ondulado ou no cacheado, em que a onda disfarça.',
          'Sem camadas, o liso comprido deita colado à cabeça e escorre. Cortando mecha por mecha, o barbeiro tira peso onde ele achata o topo e deixa comprimento onde falta corpo. O guia do corte na tesoura explica a diferença para a máquina.',
        ],
      },
      {
        titulo: 'Liso fino e liso grosso',
        paragrafos: [
          'Liso fino: poucas camadas e comprimento mais curto. Camada demais deixa o cabelo ralo, e o médio tende a escorrer; o curto com o topo picotado costuma dar mais volume. Quando o fio fino vem com entradas, o guia de corte para entradas mostra o que disfarça.',
          'Liso grosso: segura quase tudo, dos clássicos aos cortes em camadas, como o shag e o wolf cut. Com muito volume na lateral, o undercut tira esse peso e deixa o topo comprido.',
        ],
      },
      {
        titulo: 'Os cortes que funcionam',
        figuras: [
          daCasa(
            'corte-social',
            'Corte social masculino de lado, com o topo penteado e as laterais curtas sem degradê marcado, feito na Barbearia Silverado, Goiânia',
            'Corte social feito na Barbearia Silverado, em Goiânia: o topo penteado de lado e a lateral acompanhando o comprimento, sem degradê marcado.',
          ),
          daCasa(
            'corte-americano',
            'Corte americano com o topo comprido penteado para trás e a lateral curta na máquina, feito na Barbearia Silverado, Goiânia',
            'Corte americano feito na Barbearia Silverado, em Goiânia: a lateral curta na máquina e o topo comprido, levado para trás com pomada.',
          ),
        ],
        paragrafos: [
          'Social e side part: o liso obedece ao pente, e a risca lateral fica no lugar o dia todo. O social tem página com foto; o side part, guia próprio.',
          'Americano e slicked back: o topo comprido vai de lado ou para trás com pomada, e a lateral fica curta na máquina.',
          'Curto com textura e french crop: a tesoura picota o topo para os fios se separarem em vez de deitarem iguais; no french crop a franja vai para a frente.',
          'Degradê: funciona em qualquer tipo de cabelo. No liso, o topo picotado na tesoura evita que ele deite e apague o contraste com a lateral.',
          'Mullet e shag: no liso grosso. No mullet, o barbeiro cria textura na tesoura para não ficar chapado.',
        ],
      },
      {
        titulo: 'Redemoinho e risca',
        paragrafos: [
          'No liso o redemoinho fica à vista, porque nada disfarça o sentido em que o fio nasce. A risca vai do lado em que o cabelo já se divide sozinho; contra ele, o cabelo volta ao lugar de antes.',
          'A risca pode ser marcada só no pente ou desenhada na navalha. A da navalha fica mais marcada e pede retoque antes das 3 a 4 semanas do corte.',
        ],
      },
      {
        titulo: 'Finalização e manutenção',
        paragrafos: [
          'Pomada sem brilho ou pó no topo seguram a textura do curto; pomada de brilho deixa o social e o penteado para trás alinhados. O guia de pomadas mostra os tipos e quanto usar.',
          'Os clássicos na tesoura aguentam de 3 a 4 semanas. Com degradê, a lateral pede retoque a cada 2 a 3 semanas. O shag dura de 6 a 8 semanas.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Todos esses cortes saem pelo preço do corte, ${precoTexto(corte)}, com a nuca e o contorno fechados na navalha. Para o liso grosso que arma e não obedece ao pente, a casa faz selagem, ${precoTexto(selagem)}, com o valor combinado pelo comprimento antes de começar.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual o melhor corte para cabelo liso masculino?',
        a: 'Depende da espessura. No liso grosso funcionam quase todos, do side part ao shag. No liso fino, os curtos com o topo picotado e os clássicos penteados, com poucas camadas, dão mais corpo do que o comprimento médio.',
      },
      {
        q: 'Como deixar o cabelo liso com volume?',
        a: 'Com o corte e o produto. Camadas na tesoura e o topo picotado fazem os fios se separarem em vez de deitarem; pomada sem brilho ou pó, no cabelo seco, seguram a textura ao longo do dia.',
      },
      {
        q: 'Cabelo liso fica bom em degradê?',
        a: 'Fica: o degradê funciona em liso, ondulado, cacheado e crespo. No liso, o topo picotado mantém o contraste com a lateral; em liso fino, o topo tende a deitar.',
      },
      {
        q: 'Mullet funciona em cabelo liso?',
        a: 'Funciona, desde que o barbeiro faça textura na tesoura, na nuca e no topo, para o liso não cair chapado. O baby mullet, com a nuca só alguns centímetros mais longa, é o jeito de experimentar.',
      },
      {
        q: 'Onde cortar cabelo liso em Goiânia?',
        a: onde(`O liso é cortado mecha por mecha, com camada só onde o fio precisa de corpo, por ${precoTexto(corte)}, e quem tem o liso armado encontra na casa a selagem, combinada pelo comprimento.`),
      },
    ],
    links: [
      ['Corte social com foto', '/cortes/social'],
      ['Corte americano com foto', '/cortes/americano'],
      ['Side part', '/guias/side-part'],
      ['Corte curto com textura', '/guias/curto-com-textura'],
      ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
      ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
      ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
      ['Selagem', '/servicos/selagem'],
    ],
  }),

  guia({
    id: 'corte-cabelo-ondulado-masculino',
    publicado: '2027-01-01',
    titulo: 'Corte para cabelo ondulado masculino · Silverado',
    h1: 'Corte para cabelo ondulado masculino',
    descricao:
      'Cortes para cabelo ondulado masculino: como cortar sem armar, comprimentos que mostram a onda, finalização e onde fazer em Goiânia na tesoura.',
    lead: `Cabelo ondulado masculino é o mais versátil: vai do social penteado para trás ao shag. A onda aparece a partir do comprimento médio, e camadas na tesoura tiram o peso que faz o cabelo armar. Shag e flow voltam à cadeira a cada 6 a 8 semanas, e na Silverado qualquer corte sai por ${precoTexto(corte)}.`,
    foto: 'corte-mullet',
    secoes: [
      {
        titulo: 'Onde está a onda',
        figuras: [ILUSTRACOES.tiposDeFio],
        paragrafos: [
          'No cabelo muito curto a onda quase não aparece, porque precisa de comprimento para dobrar. Da altura da orelha para baixo, ela passa a mandar no corte.',
          'Como no cacheado, o fio molhado e esticado cai diferente do seco. O comprimento se decide olhando o cabelo como ele fica no dia a dia, sem escova; na cadeira, avise como o seu cabelo fica quando seca sozinho.',
        ],
      },
      {
        titulo: 'Ondulado ou cacheado',
        paragrafos: [
          'Na classificação de Andre Walker, citada no verbete "Hair type" da Wikipedia em inglês, o ondulado é o tipo 2, entre o liso e o cacheado na textura e no brilho, e arrepia mais fácil que o liso. O cacheado, tipo 3, forma cachos em S.',
          'Quem fica entre um e outro pode ler também o guia de corte para cabelo cacheado: a regra de cortar pensando no fio seco e tirar volume com camada vale para os dois.',
        ],
      },
      {
        titulo: 'Os cortes que funcionam',
        figuras: [
          daCasa(
            'corte-mullet',
            'Mullet de perfil com a nuca comprida e ondulada e a lateral curta, feito na Barbearia Silverado, Goiânia',
            'Mullet feito na Barbearia Silverado, em Goiânia: a nuca comprida e ondulada cai com movimento, e a lateral fica curta.',
          ),
        ],
        paragrafos: [
          'Shag: o corte médio todo em camadas, que fica mais bonito justamente no ondulado. Wolf cut: o shag com a nuca mais longa, para quem tem onda ou cacho.',
          'Cabelo flow e mod cut: o médio com caimento e o médio com franja cheia, em que a onda dá o movimento.',
          'Mullet: a onda dá movimento à parte de trás. A versão de volume médio, com camadas em tudo e sem lateral raspada, combina bem com o ondulado.',
          'Social, side part e slicked back: o ondulado obedece ao pente e segura bem o médio penteado para trás. O curto com textura também funciona, com a onda fazendo parte da textura.',
        ],
      },
      {
        titulo: 'Sem armar',
        paragrafos: [
          'O ondulado arma quando o peso fica todo nas pontas ou quando a lateral cresce para os lados. As camadas na tesoura tiram esse peso de dentro do comprimento, e a onda cai em vez de abrir.',
          `Desbaste demais, na navalha ou na tesoura de desbaste, deixa a ponta arrepiada; o volume sai com camada. Para o fio opaco e áspero de quem quer manter a onda, a casa faz botox capilar, ${precoTexto(botox)}, que trata o fio sem mudar o formato. Quem prefere o cabelo mais baixo e alinhado, sem a onda, tem a selagem; o guia de selagem, botox e progressiva mostra a diferença.`,
        ],
      },
      {
        titulo: 'Finalização em casa',
        paragrafos: [
          'Secar amassando os fios com a mão, um creme leve e pouco pente: é o que o shag e o flow pedem. Pentear o ondulado seco desfaz a onda e arma o cabelo.',
          'Para o social e o penteado para trás, pomada com o cabelo seco. O guia de pomadas explica os tipos e o acabamento de cada uma.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          'Os cortes médios em camadas, como o shag e o flow, voltam à cadeira a cada 6 a 8 semanas; os clássicos, a cada 3 a 4; com degradê na lateral, a cada 2 a 3.',
          `Todos saem pelo preço do corte, ${precoTexto(corte)}, feitos na tesoura, que é o forte da casa, com a nuca e o contorno fechados na navalha.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'Qual o melhor corte para cabelo ondulado masculino?',
        a: 'Os de tesoura com comprimento médio, que mostram a onda: shag, flow, mod cut e mullet. Para quem prefere curto, social, side part e curto com textura também funcionam, porque o ondulado obedece ao pente.',
      },
      {
        q: 'Cabelo ondulado pode fazer degradê?',
        a: 'Pode: o degradê funciona em liso, ondulado, cacheado e crespo. A lateral fica curta e a onda aparece no topo, que precisa de alguns centímetros para ela dobrar.',
      },
      {
        q: 'Como cortar cabelo ondulado sem armar?',
        a: 'Com camadas na tesoura, que tiram o peso de dentro do comprimento, em vez de desbaste, que arrepia a ponta. E decidindo o comprimento com o cabelo seco, do jeito que ele cai sem escova.',
      },
      {
        q: 'Cabelo ondulado ou cacheado: qual a diferença no corte?',
        a: 'O cacho encolhe bem mais ao secar, e o comprimento dele é decidido com o cacho formado. No ondulado a diferença entre molhado e seco é menor, mas a lógica é a mesma: pensar no fio seco e tirar volume com camada.',
      },
      {
        q: 'Onde cortar cabelo ondulado em Goiânia?',
        a: onde(`O ondulado sai na tesoura, com camadas para a onda cair sem armar, do social ao shag, por ${precoTexto(corte)}; quem está deixando crescer apara só a lateral, a nuca e as pontas.`),
      },
    ],
    links: [
      ['Mullet com foto', '/cortes/mullet'],
      ['Shag masculino', '/guias/shag-masculino'],
      ['Cabelo flow masculino', '/guias/cabelo-flow-masculino'],
      ['Mod cut', '/guias/mod-cut'],
      ['Wolf cut masculino', '/guias/wolf-cut-masculino'],
      ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
      ['Corte para cabelo liso', '/guias/corte-cabelo-liso-masculino'],
      ['Botox capilar', '/servicos/botox'],
      ['Qual pomada usar', '/guias/qual-pomada-usar'],
    ],
  }),

]

/**
 * "Guias relacionados" no fim de cada guia: 5 do mesmo assunto, não a lista
 * inteira. Rodada 7 de SEO (31/12/2026): a lista com todos os outros guias
 * repetia de 949 a 983 palavras iguais em 30 páginas (de 65% a 74% do texto
 * nos guias curtos) e espalhava os links internos; a lista completa continua
 * em /guias. scripts/validar-seo.mjs confere que cada guia lista 5 guias que
 * existem, nenhum deles ele mesmo, e que todo guia é listado por pelo menos 2.
 */
export const RELACIONADOS_GUIA: Record<string, string[]> = {
  'corte-na-tesoura': ['cabelo-longo-masculino', 'shag-masculino', 'taper-classico-nuca-e-costeleta', 'cortes-classicos-masculinos', 'barbearia-classica'],
  'cabelo-longo-masculino': ['como-deixar-o-cabelo-crescer', 'cabelo-flow-masculino', 'corte-na-tesoura', 'selagem-botox-progressiva-masculina', 'corte-cabelo-cacheado-masculino'],
  'cortes-classicos-masculinos': ['side-part', 'pompadour-masculino', 'slicked-back-masculino', 'crew-cut-ivy-league-flat-top', 'taper-classico-nuca-e-costeleta'],
  'barbearia-classica': ['historia-da-barbearia', 'corte-na-tesoura', 'barba-desenhada', 'cortes-classicos-masculinos', 'tipos-de-barba'],
  'barba-desenhada': ['tipos-de-barba', 'barba-falhada', 'barbearia-classica', 'cabelo-branco-masculino', 'corte-para-cada-rosto'],
  'low-taper': ['tipos-de-degrade', 'curto-com-textura', 'taper-classico-nuca-e-costeleta', 'side-part', 'jit-fade'],
  'corte-para-cada-rosto': ['corte-masculino-para-entradas', 'tendencias-cortes-masculinos-2027', 'cortes-classicos-masculinos', 'corte-cabelo-liso-masculino', 'barba-desenhada'],
  'tendencias-cortes-masculinos-2027': ['cabelo-flow-masculino', 'mullet-moderno', 'shag-masculino', 'mod-cut', 'low-taper'],
  'cabelo-flow-masculino': ['como-deixar-o-cabelo-crescer', 'cabelo-longo-masculino', 'shag-masculino', 'mod-cut', 'corte-cabelo-ondulado-masculino'],
  'mullet-moderno': ['wolf-cut-masculino', 'shag-masculino', 'tendencias-cortes-masculinos-2027', 'tipos-de-degrade', 'como-deixar-o-cabelo-crescer'],
  'side-part': ['cortes-classicos-masculinos', 'pompadour-masculino', 'corte-cabelo-liso-masculino', 'qual-pomada-usar', 'taper-classico-nuca-e-costeleta'],
  'french-crop': ['curto-com-textura', 'low-taper', 'tipos-de-degrade', 'corte-cabelo-crespo-masculino', 'corte-para-cada-rosto'],
  'undercut': ['slicked-back-masculino', 'pompadour-masculino', 'side-part', 'cortes-masculinos-por-decada', 'qual-pomada-usar'],
  'shag-masculino': ['wolf-cut-masculino', 'mod-cut', 'cabelo-flow-masculino', 'mullet-moderno', 'corte-cabelo-ondulado-masculino'],
  'buzz-cut': ['crew-cut-ivy-league-flat-top', 'corte-masculino-para-entradas', 'tipos-de-degrade', 'numeros-do-pente-da-maquina', 'cortes-classicos-masculinos'],
  'jit-fade': ['tipos-de-degrade', 'corte-cabelo-cacheado-masculino', 'low-taper', 'buzz-cut', 'numeros-do-pente-da-maquina'],
  'mod-cut': ['shag-masculino', 'cabelo-flow-masculino', 'wolf-cut-masculino', 'como-deixar-o-cabelo-crescer', 'corte-na-tesoura'],
  'wolf-cut-masculino': ['shag-masculino', 'mullet-moderno', 'mod-cut', 'cabelo-flow-masculino', 'cabelo-longo-masculino'],
  'corte-cabelo-cacheado-masculino': ['jit-fade', 'cabelo-longo-masculino', 'como-deixar-o-cabelo-crescer', 'corte-cabelo-ondulado-masculino', 'corte-cabelo-crespo-masculino'],
  'tipos-de-degrade': ['low-taper', 'jit-fade', 'numeros-do-pente-da-maquina', 'corte-infantil-masculino', 'de-quanto-em-quanto-tempo-cortar-o-cabelo'],
  'como-deixar-o-cabelo-crescer': ['cabelo-longo-masculino', 'cabelo-flow-masculino', 'mod-cut', 'corte-cabelo-cacheado-masculino', 'de-quanto-em-quanto-tempo-cortar-o-cabelo'],
  'qual-pomada-usar': ['slicked-back-masculino', 'curto-com-textura', 'side-part', 'pompadour-masculino', 'cabelo-flow-masculino'],
  'selagem-botox-progressiva-masculina': ['cabelo-longo-masculino', 'cabelo-branco-masculino', 'corte-cabelo-cacheado-masculino', 'nevou-platinado-masculino', 'permanente-masculino'],
  'cabelo-branco-masculino': ['barba-desenhada', 'barba-falhada', 'micropigmentacao-capilar-masculina', 'nevou-platinado-masculino', 'selagem-botox-progressiva-masculina'],
  'nevou-platinado-masculino': ['cabelo-branco-masculino', 'selagem-botox-progressiva-masculina', 'cabelo-colorido-masculino', 'curto-com-textura', 'permanente-masculino'],
  'pompadour-masculino': ['cortes-classicos-masculinos', 'slicked-back-masculino', 'side-part', 'undercut', 'qual-pomada-usar'],
  'historia-da-barbearia': ['barbearia-classica', 'cortes-classicos-masculinos', 'pompadour-masculino', 'crew-cut-ivy-league-flat-top', 'cortes-masculinos-por-decada'],
  'crew-cut-ivy-league-flat-top': ['buzz-cut', 'cortes-classicos-masculinos', 'historia-da-barbearia', 'side-part', 'tipos-de-degrade'],
  'micropigmentacao-capilar-masculina': ['corte-masculino-para-entradas', 'transplante-capilar-e-corte', 'protese-capilar-masculina', 'cabelo-branco-masculino', 'buzz-cut'],
  'tipos-de-barba': ['barba-desenhada', 'barba-falhada', 'cabelo-branco-masculino', 'corte-para-cada-rosto', 'pelo-encravado-barba-e-nuca'],
  'de-quanto-em-quanto-tempo-cortar-o-cabelo': ['tipos-de-degrade', 'corte-infantil-masculino', 'cortes-classicos-masculinos', 'como-deixar-o-cabelo-crescer', 'low-taper'],
  'corte-masculino-para-entradas': ['buzz-cut', 'french-crop', 'transplante-capilar-e-corte', 'micropigmentacao-capilar-masculina', 'protese-capilar-masculina'],
  'curto-com-textura': ['french-crop', 'low-taper', 'qual-pomada-usar', 'tipos-de-degrade', 'tendencias-cortes-masculinos-2027'],
  'cortes-masculinos-por-decada': ['cortes-classicos-masculinos', 'pompadour-masculino', 'slicked-back-masculino', 'crew-cut-ivy-league-flat-top', 'undercut'],
  'permanente-masculino': ['corte-cabelo-cacheado-masculino', 'selagem-botox-progressiva-masculina', 'nevou-platinado-masculino', 'curto-com-textura', 'cabelo-colorido-masculino'],
  'barba-falhada': ['barba-desenhada', 'tipos-de-barba', 'cabelo-branco-masculino', 'barbearia-classica', 'pelo-encravado-barba-e-nuca'],
  'corte-infantil-masculino': ['de-quanto-em-quanto-tempo-cortar-o-cabelo', 'tipos-de-degrade', 'corte-cabelo-cacheado-masculino', 'buzz-cut', 'curto-com-textura'],
  'transplante-capilar-e-corte': ['corte-masculino-para-entradas', 'micropigmentacao-capilar-masculina', 'protese-capilar-masculina', 'buzz-cut', 'cabelo-branco-masculino'],
  'taper-classico-nuca-e-costeleta': ['cortes-classicos-masculinos', 'side-part', 'low-taper', 'corte-na-tesoura', 'cortes-masculinos-por-decada'],
  'cabelo-colorido-masculino': ['nevou-platinado-masculino', 'cabelo-branco-masculino', 'permanente-masculino', 'selagem-botox-progressiva-masculina', 'micropigmentacao-capilar-masculina'],
  'pelo-encravado-barba-e-nuca': ['barba-desenhada', 'barba-falhada', 'tipos-de-barba', 'tipos-de-degrade', 'corte-cabelo-crespo-masculino'],
  'corte-cabelo-crespo-masculino': ['corte-cabelo-cacheado-masculino', 'french-crop', 'crew-cut-ivy-league-flat-top', 'jit-fade', 'pelo-encravado-barba-e-nuca'],
  'protese-capilar-masculina': ['micropigmentacao-capilar-masculina', 'transplante-capilar-e-corte', 'corte-masculino-para-entradas', 'buzz-cut', 'cabelo-branco-masculino'],
  'slicked-back-masculino': ['pompadour-masculino', 'undercut', 'cortes-classicos-masculinos', 'qual-pomada-usar', 'taper-classico-nuca-e-costeleta'],
  'numeros-do-pente-da-maquina': ['buzz-cut', 'tipos-de-degrade', 'crew-cut-ivy-league-flat-top', 'jit-fade', 'de-quanto-em-quanto-tempo-cortar-o-cabelo'],
  'corte-cabelo-liso-masculino': ['corte-cabelo-ondulado-masculino', 'side-part', 'curto-com-textura', 'corte-na-tesoura', 'corte-masculino-para-entradas'],
  'corte-cabelo-ondulado-masculino': ['corte-cabelo-liso-masculino', 'corte-cabelo-cacheado-masculino', 'shag-masculino', 'cabelo-flow-masculino', 'mod-cut'],
}

/**
 * Guias que /cortes lista em "Para ir mais fundo": só os de corte. Rodada 14
 * de SEO (01/01/2027): /cortes listava os 35 guias com o lead de cada um,
 * 1.812 das 2.137 palavras da página (85%), o mesmo texto de /guias, e o
 * conteúdo próprio dela (os 9 cortes, "Como escolher" e as perguntas) ficava
 * afogado. A lista completa continua em /guias, com link logo abaixo.
 * scripts/validar-seo.mjs falha se /cortes voltar a listar mais de 10 guias.
 */
export const GUIAS_DE_CORTE: string[] = [
  'tipos-de-degrade',
  'low-taper',
  'mullet-moderno',
  'side-part',
  'cortes-classicos-masculinos',
  'corte-na-tesoura',
  'corte-para-cada-rosto',
  'tendencias-cortes-masculinos-2027',
  'de-quanto-em-quanto-tempo-cortar-o-cabelo',
]

/** Todas as figuras de um guia, na ordem em que aparecem na página. */
export const figurasDoGuia = (g: Guia): Figura[] => g.secoes.flatMap((s) => s.figuras ?? [])
