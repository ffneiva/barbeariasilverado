import { BUSINESS, SERVICES } from './business.ts'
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
  /** Meta description: 50 a 160 caracteres. */
  descricao: string
  /** Abre a página e resume a resposta. */
  lead: string
  secoes: { titulo: string; paragrafos: string[] }[]
  perguntas: Pergunta[]
  /** Para onde seguir: [rótulo, caminho]. */
  links: [string, string][]
}

const corte = SERVICES.find((s) => s.id === 'corte')!
const ENDERECO = `${BUSINESS.address.street}, ${BUSINESS.address.district}, ${BUSINESS.address.city}/${BUSINESS.address.state}`
const HORARIO = 'de segunda a sábado, das 9h às 12h e das 13h às 19h'
const ONDE = `Na Barbearia Silverado: ${ENDERECO}, na divisa com o Setor Bueno. A casa abre ${HORARIO}.`

const guia = (g: Omit<Guia, 'path'>): Guia => ({ ...g, path: `/guias/${g.id}` })

export const GUIAS: Guia[] = [
  guia({
    id: 'corte-na-tesoura',
    titulo: 'Corte masculino na tesoura em Goiânia · Silverado',
    h1: 'Corte masculino na tesoura',
    descricao:
      'O que muda entre o corte na tesoura e o corte na máquina, para quem ele serve, quanto tempo leva e onde fazer em Goiânia. Corte R$ 40 na Silverado.',
    lead: 'Tesoura é o forte da casa. É o corte que dá mais trabalho de aprender e o que melhor acompanha o cabelo conforme ele cresce.',
    secoes: [
      {
        titulo: 'O que muda em relação à máquina',
        paragrafos: [
          'A máquina corta todos os fios na mesma altura, definida pelo pente. A tesoura corta mecha por mecha, e o barbeiro decide o comprimento de cada uma olhando o caimento, o redemoinho e o volume daquele cabelo.',
          'Por isso o corte na tesoura não tem degrau nem linha marcada: uma mecha se conecta na outra. Quando cresce, ele perde a forma aos poucos, em vez de ficar com a lateral "estourada" depois de duas semanas.',
        ],
      },
      {
        titulo: 'Para quem ele serve',
        paragrafos: [
          'Para quem usa o cabelo médio ou comprido, para quem quer um corte social ou clássico sem degradê, e para quem tem cabelo ondulado ou cacheado e quer manter o movimento.',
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
      { q: 'Onde fazer corte masculino na tesoura em Goiânia?', a: ONDE },
    ],
    links: [
      ['Corte social', '/cortes/social'],
      ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
      ['Serviço de corte e preço', '/servicos/corte'],
    ],
  }),

  guia({
    id: 'cabelo-longo-masculino',
    titulo: 'Cabelo longo masculino: corte e cuidado · Silverado',
    h1: 'Cabelo longo masculino',
    descricao:
      'Como cortar, cuidar e finalizar cabelo médio e comprido de homem: de quanto em quanto tempo aparar, que produto usar e onde cortar em Goiânia.',
    lead: 'Cabelo comprido de homem precisa de corte, sim. O que muda é a ferramenta: sai a máquina, entra a tesoura.',
    secoes: [
      {
        titulo: 'Deixar crescer não é parar de cortar',
        paragrafos: [
          'Quem some da barbearia por seis meses passa pela fase em que o cabelo não tem forma nenhuma. Aparar na tesoura a cada 2 ou 3 meses resolve: tira o peso das laterais, alinha a nuca e mantém o comprimento do topo.',
          'O corte acompanha o crescimento. O barbeiro decide o que sai pensando em como o cabelo vai estar daqui a dois meses, e não só em como fica na hora.',
        ],
      },
      {
        titulo: 'Os formatos mais pedidos',
        paragrafos: [
          'Médio penteado para trás, que funciona bem em cabelo liso e ondulado. Médio repartido ao meio ou de lado, com a frente na altura do queixo. Comprido em camadas, que dá movimento ao ondulado e ao cacheado. E o mullet, curto na frente e solto atrás.',
          'Em todos eles as mechas precisam se conectar: é o que impede o cabelo de armar ou de ficar com um degrau quando seca.',
        ],
      },
      {
        titulo: 'Cuidado em casa',
        paragrafos: [
          'Cabelo comprido mostra ressecamento que o curto esconde. Hidratação a cada 15 dias segura o brilho, e a finalização muda tudo: pomada para segurar o penteado para trás, pouco produto e bem espalhado para o cabelo não pesar.',
          'As pomadas que o barbeiro usa na cadeira ficam à venda no balcão, e ele mostra a quantidade certa para o seu comprimento.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Cabelo médio e comprido é corte de tesoura, o forte da casa. Sai pelo preço do corte, ${precoTexto(corte)}. Para recuperar fio ressecado há hidratação capilar, R$ 25, e botox capilar, com o valor combinado antes conforme o comprimento.`,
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
      { q: 'Onde cortar cabelo longo masculino em Goiânia?', a: ONDE },
    ],
    links: [
      ['Corte na tesoura', '/guias/corte-na-tesoura'],
      ['Mullet', '/cortes/mullet'],
      ['Hidratação capilar', '/servicos/hidratacao'],
      ['Pomadas e produtos', '/produtos'],
    ],
  }),

  guia({
    id: 'cortes-classicos-masculinos',
    titulo: 'Cortes clássicos masculinos: guia · Silverado, Goiânia',
    h1: 'Cortes clássicos masculinos',
    descricao:
      'Social, americano, militar, risca lateral e penteado para trás: o que é cada corte clássico masculino, para quem serve e onde fazer em Goiânia.',
    lead: 'Clássico é o corte que não depende de moda: funciona no trabalho, no casamento e na foto daqui a dez anos.',
    secoes: [
      {
        titulo: 'O que faz um corte ser clássico',
        paragrafos: [
          'Proporção. As laterais são curtas, mas não raspadas; o topo tem comprimento para pentear; a transição entre os dois é suave. Nada no corte chama mais atenção que o rosto.',
          'São cortes feitos principalmente na tesoura, com a nuca e o contorno fechados na navalha.',
        ],
      },
      {
        titulo: 'Os principais',
        paragrafos: [
          'Social: laterais curtas e alinhadas, topo proporcional penteado de lado. É o mais discreto e o que cresce melhor.',
          'Risca lateral: o social com a divisão marcada, no pente ou na navalha. Pede cabelo liso ou levemente ondulado.',
          'Americano: laterais e nuca curtas na máquina, com transição suave para um topo mais comprido.',
          'Penteado para trás: topo médio levado para trás com pomada, laterais mais baixas. Valoriza quem tem bastante cabelo.',
          'Militar: rente na cabeça toda, com a testa desenhada. É o clássico de quem não quer pentear.',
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
      { q: 'Onde fazer corte clássico masculino em Goiânia?', a: ONDE },
    ],
    links: [
      ['Corte social', '/cortes/social'],
      ['Corte americano', '/cortes/americano'],
      ['Corte militar', '/cortes/militar'],
      ['Corte na tesoura', '/guias/corte-na-tesoura'],
    ],
  }),

  guia({
    id: 'barbearia-classica',
    titulo: 'Barbearia clássica em Goiânia: o que é · Silverado',
    h1: 'Barbearia clássica',
    descricao:
      'O que é uma barbearia clássica: tesoura, navalha, conversa antes do corte e preço de tabela. Como é o atendimento na Silverado, em Goiânia.',
    lead: 'Barbearia clássica é ofício: tesoura, pente, navalha e um barbeiro que escuta antes de começar.',
    secoes: [
      {
        titulo: 'O que define uma barbearia clássica',
        paragrafos: [
          'Três coisas. A ferramenta: tesoura e navalha, com a máquina de apoio. A conversa: o barbeiro pergunta o que você quer, olha o seu cabelo e diz o que funciona. E o acabamento: nuca, contorno e barba fechados na lâmina.',
          'O resto é cenário. Cadeira bonita e máquina nova não fazem o corte.',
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
        paragrafos: [
          'O Lucas, barbeiro e dono da casa, cresceu dentro de barbearia tradicional e trabalha do mesmo jeito até hoje. O forte dele é tesoura e barba: cabelo médio e comprido, cortes clássicos e barba desenhada na navalha. Degradê também sai da casa todos os dias.',
          `A tabela é uma só: corte ${precoTexto(corte)}, barba R$ 40, os dois juntos R$ 70.`,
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
      { q: 'Onde tem barbearia clássica em Goiânia?', a: ONDE },
    ],
    links: [
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Barba desenhada', '/guias/barba-desenhada'],
      ['Serviços e preços', '/servicos'],
      ['Como chegar', '/como-chegar'],
    ],
  }),

  guia({
    id: 'barba-desenhada',
    titulo: 'Barba desenhada: formatos e cuidados · Silverado',
    h1: 'Barba desenhada na navalha',
    descricao:
      'Como é feita a barba desenhada na navalha, que formato combina com cada rosto, de quanto em quanto tempo refazer e como cuidar em casa. Goiânia.',
    lead: 'Barba bem feita é contorno: a linha da bochecha e a do pescoço no lugar certo mudam o rosto inteiro.',
    secoes: [
      {
        titulo: 'O que é desenhar a barba',
        paragrafos: [
          'É aparar o volume e definir duas linhas: a de cima, na bochecha, e a de baixo, no pescoço. As duas são fechadas na navalha aberta, que deixa o contorno mais limpo e por mais tempo do que a máquina.',
          'A linha do pescoço é onde mais se erra em casa. Alta demais, a barba parece um queixo postiço; baixa demais, vira pescoço peludo. O ponto certo fica cerca de dois dedos acima do pomo de adão.',
        ],
      },
      {
        titulo: 'Formato para cada rosto',
        paragrafos: [
          'Rosto redondo pede barba mais curta nas laterais e com mais comprimento no queixo, para alongar. Rosto comprido pede o contrário: volume dos lados e queixo curto.',
          'Maxilar marcado combina com barba baixa, que mostra a linha do rosto. Para quem tem falhas, a barba mais curta e bem desenhada disfarça melhor do que deixar crescer.',
        ],
      },
      {
        titulo: 'Manutenção',
        paragrafos: [
          'O desenho dura de 10 a 15 dias. Em casa, o que mantém a barba boa é lavar, secar e passar óleo, que amacia o fio e tira a coceira da fase de crescimento.',
          'Para falhas e fios brancos há dois caminhos na barbearia: a pintura de barba, que cobre o branco e fecha as falhas na hora, e o tratamento com minoxidil, que é de longo prazo.',
        ],
      },
      {
        titulo: 'Na Silverado',
        paragrafos: [
          `Barba é um dos fortes da casa. Custa R$ 40, ou R$ 70 junto com o corte (${precoTexto(corte)} separado). O óleo para barba usado na cadeira fica à venda no balcão.`,
        ],
      },
    ],
    perguntas: [
      {
        q: 'De quanto em quanto tempo fazer a barba na barbearia?',
        a: 'A cada 10 a 15 dias para manter o contorno. Quem usa a barba mais cheia pode esticar para 3 semanas.',
      },
      {
        q: 'Navalha machuca ou irrita a pele?',
        a: 'Bem feita, não. A pele é preparada antes de a lâmina encostar. Quem tem pele sensível deve avisar o barbeiro logo no começo.',
      },
      {
        q: 'Como disfarçar falha na barba?',
        a: 'Barba mais curta e bem desenhada disfarça na hora. A pintura de barba cobre as falhas por alguns dias, e o minoxidil trata no longo prazo.',
      },
      { q: 'Onde fazer barba na navalha em Goiânia?', a: ONDE },
    ],
    links: [
      ['Serviço de barba e preço', '/servicos/barba'],
      ['Corte + barba', '/servicos/corte-barba'],
      ['Pintura de barba', '/servicos/pintura-barba'],
      ['Óleo e produtos', '/produtos'],
    ],
  }),

  guia({
    id: 'low-taper',
    titulo: 'Low taper: o que é e diferença do fade · Silverado',
    h1: 'Low taper',
    descricao:
      'Low taper é o degradê só na costeleta e na nuca. Veja a diferença para low fade, para quem combina, quanto dura e onde fazer em Goiânia.',
    lead: 'O taper é o degradê mais discreto que existe: some só na costeleta e na nuca, e o resto da lateral fica.',
    secoes: [
      {
        titulo: 'O que é',
        paragrafos: [
          'No taper o cabelo diminui até a pele em dois pontos: na frente da orelha (costeleta) e na nuca. A lateral em volta da orelha continua com cabelo. No low taper essa transição é baixa e curta, de poucos centímetros.',
        ],
      },
      {
        titulo: 'Taper ou fade',
        paragrafos: [
          'No fade o degradê dá a volta na cabeça inteira, da costeleta até a nuca, passando por cima da orelha. No taper ele aparece só nas duas pontas.',
          'O resultado é um corte limpo de perto e discreto de longe. É o que muita gente quer quando pede "um degradê bem baixinho".',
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
          'A parte raspada é pequena e cresce disfarçada: de 2 a 3 semanas para manter nítido. Na cadeira, peça "taper baixo na costeleta e na nuca" e diga se a base vai na pele ou na máquina.',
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
        a: 'De 2 a 3 semanas com a transição nítida. Como a área raspada é pequena, ele cresce de forma discreta.',
      },
      { q: 'Onde fazer low taper em Goiânia?', a: ONDE },
    ],
    links: [
      ['Low fade', '/cortes/low-fade'],
      ['Mid fade', '/cortes/mid-fade'],
      ['Tipos de corte masculino', '/cortes'],
    ],
  }),

  guia({
    id: 'corte-para-cada-rosto',
    titulo: 'Qual corte combina com seu rosto · Silverado, Goiânia',
    h1: 'Qual corte combina com o seu rosto',
    descricao:
      'Como escolher o corte masculino pelo formato do rosto e pelo tipo de cabelo: redondo, quadrado, oval, comprido; liso, ondulado, cacheado e crespo.',
    lead: 'Escolher corte é equilibrar: o cabelo dá o que falta no rosto e tira o que sobra. É a conversa que todo bom barbeiro faz antes de começar.',
    secoes: [
      {
        titulo: 'Pelo formato do rosto',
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
          'Liso e fino: cortes com camadas na tesoura dão volume. Comprimento demais deixa o fio escorrido.',
          'Ondulado: é o mais versátil. Segura bem o médio penteado para trás e os cortes clássicos.',
          'Cacheado e crespo: laterais em degradê ou taper com o topo solto valorizam o cacho. O corte é feito pensando no cabelo seco, que encolhe.',
          'Entradas e cabelo ralo: cortes mais curtos disfarçam melhor do que tentar cobrir com comprimento.',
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
      { q: 'Onde ter essa conversa em Goiânia?', a: ONDE },
    ],
    links: [
      ['Tipos de corte masculino', '/cortes'],
      ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
      ['Barba para cada rosto', '/guias/barba-desenhada'],
    ],
  }),
]
