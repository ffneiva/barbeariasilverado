import { BUSINESS, CUTS, type Cut, FAQ, SERVICES, type Service } from './business.ts'

/**
 * Conteúdo das páginas de serviço, de corte e de perguntas.
 *
 * Feitas para responder direto o que as pessoas perguntam ao Google e às IAs
 * ("quanto custa um degradê no Jardim América?", "abre sábado?", "precisa
 * agendar?"). Tudo sai dos dados da casa em business.ts (preço, duração,
 * horário, endereço), para não existir um segundo lugar com preço velho.
 *
 * Importado também pelo vite.config.ts (rotas, sitemap, llms.txt): nada de
 * `window` aqui.
 */

export type Pergunta = { q: string; a: string }

const ENDERECO = `${BUSINESS.address.street}, ${BUSINESS.address.district}, ${BUSINESS.address.city}/${BUSINESS.address.state}`
const HORARIO = 'de segunda a sábado, das 9h às 12h e das 13h às 19h (domingo fechado)'

export function precoTexto(s: Service): string {
  if (s.price === null) return 'sob consulta'
  return s.fromPrice ? `a partir de R$ ${s.price}` : `R$ ${s.price}`
}

/** Texto de apoio de cada serviço: o que é e como é feito na casa. */
const DETALHE: Record<string, string> = {
  corte:
    'O corte começa pela conversa: você mostra a foto de referência ou explica o que quer, e o barbeiro confere o formato do rosto e o tipo de cabelo antes de ligar a máquina. Degradê, fade, social, militar ou o modelo da foto: máquina e tesoura no volume, e o contorno e a nuca terminados na navalha.',
  barba:
    'A barba é aparada e desenhada no formato do seu rosto, com o contorno da bochecha e do pescoço fechado na navalha aberta. Serve tanto para manter uma barba cheia quanto para deixar só o desenho limpo.',
  'corte-barba':
    'Cabelo e barba na mesma cadeira, os dois terminados na lâmina. É o serviço completo da casa e sai R$ 14 mais barato que fazer os dois separados.',
  pezinho:
    'O pezinho é a manutenção do contorno entre um corte e outro: nuca, lateral e costeleta alinhadas de novo, para o corte continuar com cara de feito na semana.',
  sobrancelha:
    'Alinhamento no traço natural: tira o excesso e os fios fora do desenho sem afinar demais nem mudar a sua expressão.',
  'pintura-barba':
    'Tinta profissional aplicada na barba para cobrir o branco e disfarçar as falhas. É o serviço que muita gente procura como pigmentação de barba.',
  'pintura-cabelo':
    'Tinta profissional no cabelo para cobrir o branco e igualar a cor, sem mexer no corte. Também procurada como pigmentação de cabelo.',
  'pintura-barba-cabelo':
    'Pintura de barba e de cabelo na mesma sessão, com a cor igualada nos dois.',
  hidratacao:
    'Tratamento que repõe a hidratação que o sol, o boné e a máquina tiram, e deixa o fio mais macio e fácil de arrumar.',
  selagem:
    'Selagem ou progressiva para reduzir o volume e alinhar o fio. O valor final depende do comprimento do cabelo e é combinado antes de começar.',
  botox:
    'Botox capilar para preencher o fio danificado e devolver o brilho, sem alisar.',
  depilacao:
    'Depilação de nariz e orelha com cera quente, feita no fim do atendimento. É rápida e entra junto com o corte ou a barba.',
}

/** Termo que as pessoas buscam, quando é diferente do nome do serviço. */
const BUSCA: Record<string, string> = {
  corte: 'Corte de cabelo masculino',
  'corte-barba': 'Corte e barba',
  pezinho: 'Pezinho (acabamento)',
  'pintura-barba': 'Pigmentação de barba',
  'pintura-cabelo': 'Pigmentação de cabelo',
}

export type PaginaServico = {
  servico: Service
  path: string
  titulo: string
  h1: string
  descricao: string
  detalhe: string
  perguntas: Pergunta[]
  relacionados: Service[]
  /** Guias sobre o mesmo assunto: [rótulo, caminho]. */
  guias: [string, string][]
}

/**
 * Serviços vizinhos de cada serviço, por assunto. Antes era um filtro que
 * sempre devolvia corte, barba e corte + barba: os serviços menores (botox,
 * selagem, pintura, depilação) só recebiam link da home e de /servicos.
 */
const RELACIONADOS: Record<string, string[]> = {
  corte: ['corte-barba', 'barba', 'pezinho'],
  barba: ['corte-barba', 'pintura-barba', 'corte'],
  'corte-barba': ['corte', 'barba', 'pintura-barba-cabelo'],
  pezinho: ['corte', 'sobrancelha', 'depilacao'],
  sobrancelha: ['pezinho', 'depilacao', 'barba'],
  'pintura-barba': ['pintura-cabelo', 'pintura-barba-cabelo', 'barba'],
  'pintura-cabelo': ['pintura-barba', 'pintura-barba-cabelo', 'hidratacao'],
  'pintura-barba-cabelo': ['pintura-barba', 'pintura-cabelo', 'corte-barba'],
  hidratacao: ['botox', 'selagem', 'corte'],
  selagem: ['botox', 'hidratacao', 'corte'],
  botox: ['selagem', 'hidratacao', 'corte'],
  depilacao: ['sobrancelha', 'pezinho', 'barba'],
}

const G = {
  tesoura: ['Corte masculino na tesoura', '/guias/corte-na-tesoura'],
  degrade: ['Tipos de degradê', '/guias/tipos-de-degrade'],
  classicos: ['Cortes clássicos masculinos', '/guias/cortes-classicos-masculinos'],
  barba: ['Barba desenhada', '/guias/barba-desenhada'],
  longo: ['Cabelo longo masculino', '/guias/cabelo-longo-masculino'],
  crescer: ['Como deixar o cabelo crescer', '/guias/como-deixar-o-cabelo-crescer'],
  cacheado: ['Corte para cabelo cacheado', '/guias/corte-cabelo-cacheado-masculino'],
  jit: ['Jit fade', '/guias/jit-fade'],
  lowTaper: ['Low taper', '/guias/low-taper'],
  mullet: ['Mullet moderno e baby mullet', '/guias/mullet-moderno'],
  sidePart: ['Side part', '/guias/side-part'],
  buzz: ['Buzz cut', '/guias/buzz-cut'],
  quimica: ['Selagem, progressiva ou botox', '/guias/selagem-botox-progressiva-masculina'],
  branco: ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
} satisfies Record<string, [string, string]>

/** Guias que tratam do assunto de cada serviço (só onde o guia fala dele). */
const GUIAS_DO_SERVICO: Record<string, [string, string][]> = {
  corte: [G.tesoura, G.degrade, G.classicos],
  barba: [G.barba],
  'corte-barba': [G.barba, G.tesoura],
  pezinho: [G.degrade, G.jit],
  'pintura-barba': [G.branco, G.barba],
  'pintura-cabelo': [G.branco],
  'pintura-barba-cabelo': [G.branco, G.barba],
  hidratacao: [G.quimica, G.longo, G.crescer, G.cacheado],
  selagem: [G.quimica, G.longo, G.crescer],
  botox: [G.quimica, G.longo, G.crescer],
}

/** Guia de cada corte: o assunto por extenso, para quem quer ler mais. */
const GUIAS_DO_CORTE: Record<string, [string, string][]> = {
  degrade: [G.degrade],
  'low-fade': [G.degrade, G.lowTaper],
  'mid-fade': [G.degrade],
  'skin-fade': [G.degrade],
  'degrade-v': [G.degrade],
  mullet: [G.mullet],
  social: [G.sidePart, G.classicos],
  americano: [G.sidePart, G.classicos],
  militar: [G.buzz, G.classicos],
}

/**
 * Description montada por frases inteiras: entra a frase seguinte enquanto o
 * total couber em 155 caracteres. Cortar no meio da frase deixava "Máquina."
 * e "É o." soltos no fim.
 */
export function descricaoPorFrases(inicio: string, frases: string[], fim = '', max = 155): string {
  let texto = inicio
  for (const f of frases) {
    const tentativa = `${texto} ${f}`
    if ((fim ? `${tentativa} ${fim}` : tentativa).length > max) break
    texto = tentativa
  }
  return fim ? `${texto} ${fim}` : texto
}

const frases = (t: string) => t.match(/[^.!?]+[.!?]+/g)?.map((f) => f.trim()) ?? [t]

function perguntasDoServico(s: Service): Pergunta[] {
  const nome = s.name.toLowerCase()
  const p: Pergunta[] = [
    {
      q: `Quanto custa ${nome} na Barbearia Silverado?`,
      a: `${s.name} custa ${precoTexto(s)} na ${BUSINESS.shortName}, no Jardim América, em Goiânia.${
        s.fromPrice ? ' O valor final depende do comprimento do cabelo e é combinado antes de começar.' : ' Preço fechado, igual ao da tabela da parede.'
      }`,
    },
    {
      q: `Quanto tempo demora?`,
      a: `Em média ${s.minutes} minutos. O tempo exato depende do seu cabelo e do que for combinado na cadeira.`,
    },
    {
      q: 'Precisa agendar?',
      a: 'Não é obrigatório: dá para chegar e fazer o encaixe. Mandar mensagem no WhatsApp antes evita espera, porque o barbeiro responde com um horário livre.',
    },
    {
      q: 'Onde fica e qual o horário?',
      a: `${ENDERECO}. Atende ${HORARIO}.`,
    },
  ]
  return p
}

export const PAGINAS_SERVICO: PaginaServico[] = SERVICES.map((s) => {
  const termo = BUSCA[s.id] ?? s.name
  return {
    servico: s,
    path: `/servicos/${s.id}`,
    titulo: `${termo} em Goiânia · ${BUSINESS.shortName}`,
    h1: `${termo} no Jardim América`,
    descricao: descricaoPorFrases(
      `${termo} na ${BUSINESS.shortName}, Jardim América, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
      frases(s.description),
    ),
    detalhe: DETALHE[s.id] ?? s.description,
    perguntas: perguntasDoServico(s),
    relacionados: (RELACIONADOS[s.id] ?? []).map((id) => SERVICES.find((o) => o.id === id)).filter((o): o is Service => !!o),
    guias: GUIAS_DO_SERVICO[s.id] ?? [],
  }
})

/** O que explicar de cada corte: é isso que a pessoa pergunta antes de escolher. */
export type GuiaCorte = { oque: string; combina: string; manutencao: string; pedir: string }

/**
 * Guia de cada corte. Existe porque a conversa costuma começar por "que tipos
 * de corte masculino existem?" e só depois chegar em "onde eu corto em
 * Goiânia?": a página precisa responder a primeira pergunta para ser lembrada
 * na segunda. Os prazos são faixas de manutenção, não promessa.
 */
export const GUIA_CORTE: Record<string, GuiaCorte> = {
  degrade: {
    oque: 'Degradê é o corte em que o cabelo vai diminuindo aos poucos das laterais e da nuca até o topo, sem nenhuma linha marcando onde um comprimento termina e o outro começa. É o nome brasileiro do fade.',
    combina: 'Funciona em cabelo liso, ondulado, cacheado e crespo. Em rosto redondo, as laterais baixas com volume em cima ajudam a alongar.',
    manutencao: 'A transição perde a nitidez em 15 a 20 dias. Quem gosta dele sempre marcado volta a cada 2 ou 3 semanas.',
    pedir: 'Diga em que altura a transição deve começar (baixa, média ou alta), se ela desce até a pele ou para na máquina, e quanto manter em cima.',
  },
  americano: {
    oque: 'O americano tem laterais e nuca curtas na máquina, com uma transição suave para o topo, que fica mais comprido e penteado de lado ou para cima. Na Silverado ele sai com a risca marcada.',
    combina: 'É o corte de quem quer algo arrumado sem o contraste forte do degradê. Vai bem em cabelo liso e ondulado e em qualquer idade.',
    manutencao: 'Segura a forma por 3 a 4 semanas. A risca marcada na navalha pede retoque antes disso.',
    pedir: 'Avise de que lado você penteia, se quer a risca feita na navalha ou só no pente, e a altura do topo.',
  },
  'low-fade': {
    oque: 'Low fade é o degradê baixo: a transição começa logo acima da orelha e contorna a nuca, deixando o resto da lateral mais cheio.',
    combina: 'É o mais discreto dos fades, bom para o primeiro degradê e para quem trabalha em ambiente formal. Combina com topo médio ou comprido.',
    manutencao: 'De 2 a 3 semanas. Como a parte raspada é pequena, ele cresce de forma mais disfarçada que os fades altos.',
    pedir: 'Peça degradê baixo e diga se a base vai na pele ou na máquina. Mostrar onde você quer que a transição termine evita surpresa.',
  },
  militar: {
    oque: 'O militar é o corte rente na máquina na cabeça toda, ou com o topo só um pouco maior que as laterais, e a testa desenhada.',
    combina: 'Para quem quer praticidade: não precisa de pente nem de pomada. Disfarça bem entradas e cabelo ralo. Como mostra o formato da cabeça, vale conversar com o barbeiro antes.',
    manutencao: 'Cresce por igual e dura de 3 a 4 semanas. O contorno da testa e da nuca perde o desenho antes, em cerca de 15 dias.',
    pedir: 'Diga o número do pente nas laterais e no topo, ou mostre o comprimento com os dedos. Quanto menor o número, mais rente.',
  },
  'degrade-v': {
    oque: 'É o degradê com a nuca terminada em V, desenhado na navalha. O corte é o mesmo; o que muda é o acabamento de trás.',
    combina: 'Para quem já usa degradê e quer um detalhe que aparece de costas. Fica mais nítido em cabelo escuro e denso.',
    manutencao: 'O desenho do V começa a fechar em cerca de 2 semanas. O acabamento pezinho mantém o contorno entre um corte e outro.',
    pedir: 'Diga se quer o V mais aberto ou mais fechado e a altura do degradê nas laterais.',
  },
  'skin-fade': {
    oque: 'Skin fade é o degradê que começa na pele: a base é raspada no zero ou na navalha e sobe até o volume sem nenhum degrau.',
    combina: 'É o fade de maior contraste. O efeito aparece mais em cabelo escuro e cheio. Como o couro cabeludo fica à mostra, avise se tiver cicatriz ou pele sensível.',
    manutencao: 'É o que perde a nitidez mais rápido: de 10 a 15 dias.',
    pedir: 'Diga a altura em que a pele deve aparecer (baixa, média ou alta) e quanto manter no topo.',
  },
  'mid-fade': {
    oque: 'Mid fade é o degradê médio: a transição começa na altura da têmpora, no meio da lateral.',
    combina: 'É o meio-termo entre o low fade discreto e o fade alto, e por isso funciona em quase todo formato de rosto e tipo de cabelo.',
    manutencao: 'De 2 a 3 semanas para manter a transição limpa.',
    pedir: 'Peça degradê médio e diga se a base vai na pele ou na máquina. Depois, só o comprimento do topo.',
  },
  mullet: {
    oque: 'O mullet é curto na frente e nas laterais e comprido na nuca. A versão de agora costuma ter as laterais em degradê.',
    combina: 'Cabelo ondulado e cacheado dão movimento à parte de trás. No liso, o barbeiro cria textura na tesoura para não ficar chapado.',
    manutencao: 'De 4 a 6 semanas. As laterais pedem retoque antes, se forem em degradê.',
    pedir: 'Diga quanto comprimento quer na nuca e se as laterais vão em degradê ou na tesoura. Foto ajuda muito neste corte.',
  },
  social: {
    oque: 'O social é feito na tesoura ou na máquina alta, sem degradê marcado: laterais curtas e alinhadas e topo proporcional, penteado de lado.',
    combina: 'É o corte para ambiente formal e para quem não quer chamar atenção. Vai bem em cabelo liso e ondulado, em qualquer idade.',
    manutencao: 'De 3 a 4 semanas. Cresce sem perder a forma de uma vez.',
    pedir: 'Diga se prefere as laterais na tesoura ou na máquina alta e de que lado fica a risca.',
  },
}

export type PaginaCorte = {
  corte: Cut
  path: string
  titulo: string
  h1: string
  descricao: string
  guia: GuiaCorte
  /** Guias sobre o mesmo corte: [rótulo, caminho]. */
  guias: [string, string][]
  perguntas: Pergunta[]
}

const corte = SERVICES.find((s) => s.id === 'corte')!

export const PAGINAS_CORTE: PaginaCorte[] = CUTS.map((c) => ({
  corte: c,
  path: `/cortes/${c.id}`,
  titulo: `Corte ${c.name} em Goiânia · ${BUSINESS.shortName}`,
  h1: `Corte ${c.name}`,
  descricao: descricaoPorFrases(`${c.name} na ${BUSINESS.shortName}, Jardim América, Goiânia.`, frases(c.blurb), `Corte ${precoTexto(corte)}.`),
  guia: GUIA_CORTE[c.id],
  guias: GUIAS_DO_CORTE[c.id] ?? [],
  perguntas: [
    {
      q: `Onde fazer o corte ${c.name} em Goiânia?`,
      a: `Na Barbearia Silverado: ${ENDERECO}, na divisa com o Setor Bueno. A casa abre ${HORARIO}, e o ${c.name} sai pelo preço do corte, ${precoTexto(corte)}.`,
    },
    {
      q: `De quanto em quanto tempo retocar o ${c.name}?`,
      a: GUIA_CORTE[c.id].manutencao,
    },
    {
      q: `Quanto custa o corte ${c.name}?`,
      a: `O ${c.name} entra no preço do corte: ${precoTexto(corte)}, com o contorno terminado na navalha. Com a barba junto, o combo sai R$ 80.`,
    },
    {
      q: `Como pedir o ${c.name} do jeito que eu quero?`,
      a: 'Traga uma foto de referência ou mostre no celular. O barbeiro confere o formato do rosto e o tipo de cabelo antes de começar, e o corte termina quando bate com a referência.',
    },
    {
      q: 'Precisa agendar?',
      a: 'Não é obrigatório, mas mandar mensagem no WhatsApp antes evita espera: o barbeiro responde com um horário livre.',
    },
  ],
}))

/** Página de perguntas: o FAQ da casa + as respostas de preço e horário. */
export const PERGUNTAS_GERAIS: Pergunta[] = [
  ...FAQ.map((f) => ({ q: f.q, a: f.a })),
  {
    q: 'Quanto custa um corte masculino na Barbearia Silverado?',
    a: `O corte custa ${precoTexto(corte)}; corte e barba juntos, R$ 80. A tabela completa está em barbeariasilverado.com.br/servicos.`,
  },
  {
    q: 'A Barbearia Silverado abre sábado?',
    a: `Abre. O horário é ${HORARIO}.`,
  },
  {
    q: 'Onde fica a Barbearia Silverado?',
    a: `${ENDERECO}, na divisa com o Setor Bueno e a cerca de 300 metros da Igreja Videira Bueno. O caminho está em barbeariasilverado.com.br/como-chegar.`,
  },
]

/**
 * Página "Como chegar": responde as buscas por referência ("barbearia perto
 * da Videira Bueno", "barbearia no Setor Bueno"). A distância é de rota a pé
 * medida no mapa (OpenStreetMap, 10/11/2026): 316 m até a Videira.
 */
export const PERGUNTAS_CHEGAR: Pergunta[] = [
  {
    q: 'Qual a barbearia mais perto da Igreja Videira do Setor Bueno?',
    a: 'A Barbearia Silverado fica a cerca de 300 metros da Videira Bueno (Avenida T-7, 1361): uns 4 minutos a pé pela própria T-7, que passa a se chamar Avenida C-4 no Jardim América. O número é o 73.',
  },
  {
    q: 'A Barbearia Silverado fica no Jardim América ou no Setor Bueno?',
    a: 'O endereço é Jardim América (CEP 74265-040), bem na divisa com o Setor Bueno. Por isso muita gente conhece a casa como a barbearia do Bueno: quem vem pela T-7 chega sem trocar de avenida.',
  },
  {
    q: 'Dá para ir a pé do Setor Bueno?',
    a: 'Dá. Da Videira Bueno são uns 4 minutos de caminhada. De outros pontos do Bueno, é seguir a Avenida T-7 no sentido do Jardim América até ela virar C-4.',
  },
  {
    q: 'Qual o horário de funcionamento?',
    a: `A barbearia abre ${HORARIO}.`,
  },
  {
    q: 'Preciso agendar antes de ir?',
    a: 'Não é obrigatório: dá para chegar e fazer o encaixe. Mandar mensagem no WhatsApp antes só evita espera.',
  },
]

/** Guia de /cortes: as dúvidas de quem ainda está escolhendo o corte. */
export const COMO_ESCOLHER: { titulo: string; texto: string }[] = [
  {
    titulo: 'Degradê e fade são o mesmo corte',
    texto:
      'Fade é o nome em inglês do degradê. O que muda de um para o outro é a altura em que a transição começa (low, mid ou high) e até onde ela desce: na máquina ou na pele, que é o skin fade. Dá para combinar os dois, como um low fade na pele.',
  },
  {
    titulo: 'Com ou sem degradê',
    texto:
      'Social, americano e militar são os cortes sem contraste forte nas laterais: crescem de forma discreta e pedem menos retoque. Os fades ficam mais marcados e precisam de manutenção a cada 2 ou 3 semanas.',
  },
  {
    titulo: 'O que pesa na escolha',
    texto:
      'Tipo de cabelo, formato do rosto, quanto tempo você quer gastar arrumando de manhã e de quanto em quanto tempo consegue voltar à barbearia. É a conversa que o barbeiro faz antes de ligar a máquina.',
  },
]

export const PERGUNTAS_CORTES: Pergunta[] = [
  {
    q: 'Qual a diferença entre low fade, mid fade e skin fade?',
    a: 'Low e mid dizem onde o degradê começa: o low fade logo acima da orelha, o mid fade na altura da têmpora. Skin fade diz até onde ele desce: até a pele. Por isso existe low skin fade e mid skin fade.',
  },
  {
    q: 'Qual corte masculino dá menos trabalho?',
    a: 'O militar, que não precisa de pente nem de produto, e o social, que cresce sem perder a forma. Os fades são os que mais pedem retoque.',
  },
  {
    q: 'Não sei que corte combina comigo. O que eu faço?',
    a: 'Leve fotos do que você gosta, mesmo que sejam de cortes diferentes. O barbeiro olha o tipo de cabelo e o formato do rosto e diz o que funciona antes de começar.',
  },
  {
    q: 'Onde fazer esses cortes em Goiânia?',
    a: `Na Barbearia Silverado: ${ENDERECO}, na divisa com o Setor Bueno. Todos saem pelo preço do corte, ${precoTexto(corte)}, e a casa abre ${HORARIO}.`,
  },
  {
    q: 'Quais cortes masculinos estão em alta para 2027?',
    a: 'Os de comprimento médio, com textura e movimento: flow, shag, mullet moderno, curto com textura e side part. O degradê continua, mais baixo, como o taper. O guia de tendências explica cada um: barbeariasilverado.com.br/guias/tendencias-cortes-masculinos-2027.',
  },
  {
    q: 'Posso pedir um corte que não está na lista?',
    a: 'Pode. Os nove modelos são os mais pedidos; qualquer outro é feito pela foto de referência, pelo mesmo preço.',
  },
]

/** Página da cidade: "onde cortar cabelo masculino em Goiânia". */
export const PERGUNTAS_GOIANIA: Pergunta[] = [
  {
    q: 'Onde cortar cabelo masculino em Goiânia?',
    a: `A Barbearia Silverado fica na ${ENDERECO}, na divisa com o Setor Bueno. É uma barbearia clássica: o forte é o corte na tesoura, o cabelo comprido e a barba desenhada na navalha. Também faz degradê em todas as alturas, militar, social, americano e os cortes em alta, como mullet moderno, flow e side part.`,
  },
  {
    q: 'Quanto custa um corte masculino na Silverado?',
    a: `O corte custa ${precoTexto(corte)} e a barba, R$ 47. Os dois juntos saem por R$ 80. O preço é o mesmo para qualquer modelo de corte.`,
  },
  {
    q: 'Tem barbearia aberta no sábado em Goiânia?',
    a: `A Silverado abre ${HORARIO}.`,
  },
  {
    q: 'Qual barbearia em Goiânia faz degradê e skin fade?',
    a: 'Degradê é o corte mais pedido da Silverado, em todas as alturas e também na pele (skin fade). Cada modelo tem uma página com foto em barbeariasilverado.com.br/cortes.',
  },
  {
    q: 'Precisa agendar?',
    a: 'Não é obrigatório: dá para chegar e fazer o encaixe. Mandar mensagem no WhatsApp antes evita espera.',
  },
  {
    q: 'Fica longe para quem não mora no Jardim América?',
    a: 'A barbearia está na continuação da Avenida T-7, a cerca de 300 metros da Igreja Videira Bueno e a poucos minutos do Setor Bueno, do Marista, do Setor Oeste e do Jardim Goiás.',
  },
]
