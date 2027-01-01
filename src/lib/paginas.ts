import { BUSINESS, CUTS, type Cut, FAQ, SERVICES, type Service } from './business.ts'
import { daCasa, type Figura, ILUSTRACOES, LIVRES } from './figuras.ts'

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
export const HORARIO = 'de segunda a sábado, das 9h às 12h e das 13h às 19h (domingo fechado)'

export function precoTexto(s: Service): string {
  if (s.price === null) return 'sob consulta'
  return s.fromPrice ? `a partir de R$ ${s.price}` : `R$ ${s.price}`
}

/**
 * Texto de apoio de cada serviço ("Como é feito"): o que é e como é feito na
 * casa. Não pode repetir o lead da página (a description do serviço em
 * business.ts). Rodada 14 de SEO (01/01/2027): botox, selagem, hidratação e
 * pintura de cabelo diziam o lead com outras palavras; agora trazem para quem
 * é, o que avisar ao marcar e os cuidados, com os fatos dos guias de química
 * e de cabelo branco. Nada de produto, formol ou duração em dias.
 * scripts/validar-seo.mjs avisa quando o texto fica parecido com o lead.
 */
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
  'pintura-cabelo': `A tinta profissional vai no fio, por cima do branco, e o corte fica como está. A pintura pede retoque de tempos em tempos, e na barba, que cresce rápido e é aparada com frequência, o branco aparece antes do que no cabelo: quem pinta os dois faz a pintura de barba e cabelo, por ${precoTexto(SERVICES.find((s) => s.id === 'pintura-barba-cabelo')!)}, com a cor igualada nos dois. Para quem prefere assumir o grisalho, os cortes clássicos, como o social e o side part, combinam bem com ele, porque não dependem de contraste de cor nas laterais.`,
  'pintura-barba-cabelo':
    'Pintura de barba e de cabelo na mesma sessão, com a cor igualada nos dois.',
  hidratacao:
    'É o tratamento para o fio ressecado do dia a dia. Cabelo comprido mostra o ressecamento que o curto esconde, e no cabelo médio ou longo a hidratação a cada 15 dias segura o brilho. Sol forte, piscina e água do mar ressecam o fio de novo; boné no sol ajuda. Ela melhora o toque e o brilho, mas não desfaz o dano de uma descoloração nem forma cacho.',
  selagem:
    'É para cabelo armado, com volume demais ou que não obedece ao pente, de quem quer o cabelo mais baixo e alinhado. Avise o comprimento quando for marcar, porque ele muda o tempo na cadeira. Depois, shampoo suave e condicionador ajudam o efeito a durar mais, e sol forte, piscina e água do mar o encurtam. Quem quer o contrário, formar onda ou cacho, está procurando o permanente, que a casa não faz.',
  botox:
    'É para o fio opaco e áspero de quem quer manter o volume, a onda ou o cacho: o botox trata o fio sem mudar o formato do cabelo. Cabelo mais comprido pede mais tempo na cadeira, por isso vale avisar o comprimento quando for marcar. Depois, sol forte, piscina e água do mar ressecam o fio e encurtam o efeito; boné no sol ajuda.',
  depilacao:
    'A cera quente vai no fim do atendimento, depois do corte ou da barba, na mesma cadeira. É um serviço rápido, que não pede outra visita.',
}

/**
 * Termo que as pessoas buscam, quando é diferente do nome do serviço. Vai no
 * título e no h1. "Masculino" entra onde a busca sem ele traz resultado de
 * salão feminino (botox, selagem, hidratação, sobrancelha).
 *
 * A pintura de cabelo deixou de se chamar "Pigmentação de cabelo" (rodada 3 de
 * SEO, 31/12/2026): para homem, "pigmentação capilar" costuma ser a
 * micropigmentação da calvície, e quem chegava por ela lia 4 s e saía. O nome
 * "pigmentação" continua na descrição e no FAQ (ver o comentário em
 * business.ts). Na barba os dois nomes são o mesmo pedido.
 */
const BUSCA: Record<string, string> = {
  corte: 'Corte de cabelo masculino',
  barba: 'Barba na navalha',
  'corte-barba': 'Corte e barba',
  pezinho: 'Pezinho (acabamento)',
  sobrancelha: 'Sobrancelha masculina',
  'pintura-barba': 'Pintura e pigmentação de barba',
  'pintura-cabelo': 'Pintura de cabelo masculino',
  hidratacao: 'Hidratação capilar masculina',
  selagem: 'Selagem e progressiva masculina',
  botox: 'Botox capilar masculino',
  depilacao: 'Depilação de nariz e orelha',
}

const servico = (id: string) => SERVICES.find((s) => s.id === id)!

/**
 * Description com a resposta primeiro, nos serviços que recebem gente do
 * Google: o que é (ou o que não é) antes do preço. Preço e tempo saem sempre
 * de business.ts. Os outros serviços usam a description montada por frases.
 */
const DESCRICAO: Record<string, (s: Service) => string> = {
  corte: (s) =>
    `Corte masculino na tesoura e na máquina, com contorno e nuca na navalha: degradê, fade, social ou o da sua foto. ${precoTexto(s)} na ${BUSINESS.shortName}, Jardim América.`,
  botox: (s) =>
    `Botox capilar masculino não alisa: preenche o fio danificado e devolve o brilho. Na ${BUSINESS.shortName}, Jardim América, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
  selagem: (s) =>
    `Selagem e progressiva reduzem o volume e alinham o fio masculino. Na ${BUSINESS.shortName}, Jardim América, Goiânia: ${precoTexto(s)}, pelo comprimento do cabelo.`,
  'pintura-cabelo': (s) =>
    `Pintura de cabelo masculino: tinta profissional que cobre o branco e iguala a cor, sem mexer no corte. Na ${BUSINESS.shortName}, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
  'pintura-barba': (s) =>
    `Pintura de barba, que muita gente chama de pigmentação: tinta que cobre o branco e disfarça as falhas. Na ${BUSINESS.shortName}, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
  sobrancelha: (s) =>
    `Sobrancelha masculina alinhada no traço natural: tira o excesso sem afinar demais nem mudar a expressão. Na ${BUSINESS.shortName}, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
  hidratacao: (s) =>
    `Hidratação capilar masculina: repõe o que o sol, o boné e a máquina tiram e deixa o fio mais macio. Na ${BUSINESS.shortName}, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
}

/**
 * Onde, preço e tempo no fim do lead: "Na Silverado, no Jardim América, em
 * Goiânia, sai por R$ 47, cerca de 40 min." `verbo` troca o "sai por" quando a
 * frase pede outro ("saem", na selagem, ou "qualquer modelo sai por").
 */
const naCasa = (s: Service, verbo = s.fromPrice ? 'sai' : 'sai por') =>
  `Na ${BUSINESS.shortName}, no ${BUSINESS.address.district}, em ${BUSINESS.address.city}, ${verbo} ${precoTexto(s)}, cerca de ${s.minutes} min.`

/**
 * Primeiro parágrafo de cada página de serviço (rodada 17 de SEO, 01/01/2027):
 * o que é, no termo da busca, e depois preço, tempo e cidade. Antes o lead era
 * o `description` de business.ts, o texto curto da tabela da home, que não
 * trazia preço, tempo nem Goiânia, e na pintura de cabelo (2 s de leitura,
 * 0% de rolagem) não desfazia a confusão com micropigmentação e clareamento.
 * O `description` continua na tabela da home, em /servicos e no OfferCatalog.
 * Não pode repetir o "Como é feito" (DETALHE) nem as perguntas próprias:
 * scripts/validar-seo.mjs avisa semelhança acima de 0,5 e lead sem "R$".
 */
const LEAD_SERVICO: Record<string, (s: Service) => string> = {
  corte: (s) =>
    `Corte de cabelo masculino na máquina e na tesoura: degradê, fade, social ou o modelo da sua foto, sempre com acabamento na navalha. ${naCasa(s, 'qualquer modelo sai por')}`,
  barba: (s) => `Barba na navalha: aparo, desenho e o contorno fechado com a lâmina aberta. ${naCasa(s)}`,
  'corte-barba': (s) => {
    const separados = servico('corte').price! + servico('barba').price!
    return `Corte e barba na mesma sessão, com R$ ${separados - s.price!} de desconto sobre os dois separados. ${naCasa(s)}`
  },
  pezinho: (s) =>
    `Pezinho, ou acabamento, é o retoque que segura o degradê e o militar com cara de recém-feitos até o próximo corte. ${naCasa(s)}`,
  sobrancelha: (s) => `Sobrancelha masculina feita na barbearia, só no excesso e sem afinar. ${naCasa(s)}`,
  'pintura-barba': (s) =>
    `Pintura de barba, que muita gente chama de pigmentação, é tinta no fio: cobre o branco e disfarça as falhas. ${naCasa(s)}`,
  'pintura-cabelo': (s) =>
    `Pintura de cabelo masculino é a tinta que cobre o branco e iguala a cor sem mexer no corte. Não clareia e não é micropigmentação capilar. ${naCasa(s)}`,
  'pintura-barba-cabelo': (s) => {
    const separadas = servico('pintura-barba').price! + servico('pintura-cabelo').price!
    return `Pintura de barba e cabelo juntas, para cobrir o branco dos dois com o mesmo tom: separadas somam R$ ${separadas}. ${naCasa(s, 'juntas saem por')}`
  },
  hidratacao: (s) =>
    `Hidratação capilar masculina é o tratamento do fio ressecado: devolve maciez e brilho ao cabelo que o sol, o boné e a máquina ressecam. ${naCasa(s)}`,
  selagem: (s) =>
    `Selagem e progressiva masculina reduzem o volume e alinham o fio. ${naCasa(s, 'saem')} O valor final depende do comprimento e é combinado antes de começar.`,
  botox: (s) =>
    `Botox capilar masculino preenche o fio danificado e devolve o brilho sem alisar, e não tem toxina botulínica. ${naCasa(s)}`,
  depilacao: (s) => `Depilação de nariz e orelha com cera quente, para fazer junto com o corte ou a barba. ${naCasa(s)}`,
}

export type PaginaServico = {
  servico: Service
  path: string
  titulo: string
  h1: string
  descricao: string
  /** Primeiro parágrafo da página (LEAD_SERVICO), com preço, tempo e cidade. */
  lead: string
  detalhe: string
  perguntas: Pergunta[]
  /** Só as perguntas do assunto do serviço (sem preço, tempo e endereço): vão também no llms-full.txt. */
  perguntasProprias: Pergunta[]
  relacionados: Service[]
  /** Guias sobre o mesmo assunto: [rótulo, caminho]. */
  guias: [string, string][]
  /** Foto real da casa em "Como é feito", quando existe uma do mesmo serviço. */
  figura?: Figura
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
  crew: ['Crew cut, Ivy League e flat top', '/guias/crew-cut-ivy-league-flat-top'],
  micro: ['Micropigmentação capilar', '/guias/micropigmentacao-capilar-masculina'],
  tiposBarba: ['Tipos de barba e de bigode', '/guias/tipos-de-barba'],
  intervalo: ['De quanto em quanto tempo cortar o cabelo', '/guias/de-quanto-em-quanto-tempo-cortar-o-cabelo'],
  entradas: ['Corte para quem tem entradas', '/guias/corte-masculino-para-entradas'],
  decada: ['Cortes masculinos por década', '/guias/cortes-masculinos-por-decada'],
  permanente: ['Permanente masculino (a casa não faz)', '/guias/permanente-masculino'],
  falhada: ['Barba falhada', '/guias/barba-falhada'],
  infantil: ['Corte de cabelo infantil masculino', '/guias/corte-infantil-masculino'],
  taper: ['Taper clássico: nuca e costeleta', '/guias/taper-classico-nuca-e-costeleta'],
  colorido: ['Cabelo colorido (a casa não faz)', '/guias/cabelo-colorido-masculino'],
  encravado: ['Pelo encravado na barba e na nuca', '/guias/pelo-encravado-barba-e-nuca'],
  crespo: ['Corte para cabelo crespo', '/guias/corte-cabelo-crespo-masculino'],
  slicked: ['Slicked back, o penteado para trás', '/guias/slicked-back-masculino'],
  // Rodada 30 (01/01/2027).
  pente: ['Números do pente da máquina em mm', '/guias/numeros-do-pente-da-maquina'],
  liso: ['Corte para cabelo liso', '/guias/corte-cabelo-liso-masculino'],
  ondulado: ['Corte para cabelo ondulado', '/guias/corte-cabelo-ondulado-masculino'],
} satisfies Record<string, [string, string]>

/** Guias que tratam do assunto de cada serviço (só onde o guia fala dele). */
const GUIAS_DO_SERVICO: Record<string, [string, string][]> = {
  corte: [G.tesoura, G.taper, G.degrade, G.classicos, G.crew, G.intervalo, G.entradas, G.infantil, G.crespo],
  barba: [G.falhada, G.tiposBarba, G.barba, G.encravado],
  'corte-barba': [G.falhada, G.tiposBarba, G.barba, G.tesoura, G.encravado],
  pezinho: [G.intervalo, G.taper, G.degrade, G.jit, G.encravado],
  'pintura-barba': [G.falhada, G.tiposBarba, G.branco, G.barba],
  'pintura-cabelo': [G.branco, G.colorido, G.micro],
  'pintura-barba-cabelo': [G.branco, G.barba, G.colorido],
  hidratacao: [G.quimica, G.longo, G.crescer, G.cacheado],
  selagem: [G.quimica, G.longo, G.crescer, G.permanente],
  botox: [G.quimica, G.longo, G.crescer],
}

/** Guia de cada corte: o assunto por extenso, para quem quer ler mais. */
const GUIAS_DO_CORTE: Record<string, [string, string][]> = {
  degrade: [G.degrade, G.pente],
  'low-fade': [G.degrade, G.lowTaper, G.crespo],
  'mid-fade': [G.degrade, G.pente],
  'skin-fade': [G.degrade, G.crespo, G.encravado, G.pente],
  'degrade-v': [G.degrade],
  mullet: [G.mullet, G.decada, G.ondulado],
  social: [G.sidePart, G.slicked, G.taper, G.classicos, G.liso],
  americano: [G.slicked, G.sidePart, G.taper, G.classicos, G.crew, G.liso],
  militar: [G.buzz, G.pente, G.classicos, G.crew, G.entradas],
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

/**
 * Perguntas próprias de cada serviço, que vêm antes das genéricas (preço,
 * tempo, endereço). São as dúvidas que aparecem na busca ("botox alisa?",
 * "selagem é progressiva?", "pigmentação é micropigmentação?"), com as mesmas
 * respostas dos guias de química e de cabelo branco. Nada de produto, formol
 * ou duração em dias: a casa ainda não informou (pendência no diário de SEO).
 */
function perguntasProprias(id: string): Pergunta[] {
  const selagem = servico('selagem')
  const botox = servico('botox')
  switch (id) {
    case 'corte':
      return [
        {
          q: 'O preço muda conforme o modelo de corte?',
          a: `Não: na Barbearia Silverado, degradê, fade, social, mullet ou o modelo da sua foto, qualquer corte sai por ${precoTexto(servico('corte'))}, com o contorno e a nuca terminados na navalha.`,
        },
        {
          q: 'Posso levar uma foto de referência?',
          a: 'Pode, e ajuda. O barbeiro confere o formato do rosto e o tipo de cabelo antes de começar, e o corte termina quando bate com a referência.',
        },
        {
          q: 'Vocês fazem risquinho ou desenho na lateral?',
          a: 'Sob consulta: depende do desenho. Mande a foto pelo WhatsApp antes de agendar. O forte da casa são os cortes clássicos, na tesoura e no degradê.',
        },
      ]
    case 'barba':
      return [
        {
          q: 'Serve para barba cheia ou só para o desenho?',
          a: 'Para os dois: a barba é aparada e desenhada no formato do seu rosto, tanto para manter uma barba cheia quanto para deixar só o desenho limpo. O nome de cada estilo está no guia em barbeariasilverado.com.br/guias/tipos-de-barba.',
        },
        {
          q: 'De quanto em quanto tempo refazer a barba?',
          a: 'A cada 10 a 15 dias para manter o contorno. Quem usa a barba mais cheia pode esticar para 3 semanas.',
        },
      ]
    case 'botox':
      return [
        {
          q: 'Botox capilar alisa o cabelo masculino?',
          a: `Não. Ele preenche o fio danificado e devolve o brilho, mantendo o formato e o movimento do cabelo. Quem quer reduzir o volume procura a selagem, ${precoTexto(selagem)}.`,
        },
        {
          q: 'Qual a diferença entre botox capilar e selagem?',
          a: 'A selagem reduz o volume e alinha o fio; o botox trata o fio sem mudar o formato. Na dúvida, o barbeiro olha o cabelo na cadeira e diz qual faz sentido. A comparação completa está no guia em barbeariasilverado.com.br/guias/selagem-botox-progressiva-masculina.',
        },
        {
          q: 'Botox capilar tem toxina botulínica?',
          a: 'Não. O nome só compara o efeito com o do botox da pele: o botox capilar é um tratamento do fio, sem toxina botulínica e sem agulha.',
        },
        {
          q: 'Quanto tempo dura o botox capilar?',
          a: 'Não existe um número único: depende do produto, do tipo de cabelo e de quantas vezes você lava. O efeito sai aos poucos com as lavagens; shampoo suave e condicionador ajudam a durar mais.',
        },
      ]
    case 'selagem':
      return [
        {
          q: 'Selagem e progressiva são a mesma coisa?',
          a: 'As duas reduzem o volume e alinham o fio, e os nomes variam de um salão para outro e de um produto para outro. Na Silverado são o mesmo serviço, com o mesmo preço.',
        },
        {
          q: `Por que a selagem custa ${precoTexto(selagem)}?`,
          a: 'Porque, na Barbearia Silverado, o valor final depende do comprimento do cabelo, e cabelo mais comprido pede mais tempo na cadeira. O preço é combinado antes de começar.',
        },
        {
          q: 'A selagem dura no cabelo curto?',
          a: 'A raiz nova cresce sem o tratamento, e quem corta curto perde a parte tratada mais rápido, porque ela sai junto com o corte.',
        },
      ]
    case 'pintura-cabelo':
      return [
        {
          q: 'Pigmentação de cabelo é a mesma coisa que micropigmentação capilar?',
          a: 'Não. Aqui pigmentação é o nome que muita gente dá à pintura: tinta profissional no fio, que cobre o branco. A micropigmentação capilar, feita na pele para disfarçar a calvície, não está na tabela da casa; o guia em barbeariasilverado.com.br/guias/micropigmentacao-capilar-masculina explica o que é.',
        },
        {
          q: 'A pintura clareia o cabelo?',
          a: 'Não. Ela escurece ou iguala a cor. A Silverado não faz descoloração, nevou nem platinado; o guia em barbeariasilverado.com.br/guias/nevou-platinado-masculino explica o que é cada um.',
        },
        {
          q: 'Por que o branco volta depois de pintar?',
          a: 'O fio branco já nasce sem pigmento, na raiz. A tinta age só no fio que está do lado de fora, e o que cresce depois vem branco de novo.',
        },
      ]
    case 'pintura-barba':
      return [
        {
          q: 'A pintura de barba disfarça falha?',
          a: 'Disfarça, porque escurece os fios em volta e o contorno fica mais cheio. Ela não faz nascer pelo novo: isso é tratamento de longo prazo, com minoxidil.',
        },
        {
          q: 'Vocês fazem o pó no degradê?',
          a: 'Não. Em algumas barbearias "pigmentação" é um pó escuro passado por cima do degradê; na Silverado o degradê sai com o efeito natural, sem nada por cima.',
        },
      ]
    case 'hidratacao':
      return [
        {
          q: 'Qual a diferença entre hidratação e botox capilar?',
          a: `A hidratação é o passo mais leve: repõe o que o sol, o boné e a máquina tiram. O botox, ${precoTexto(botox)}, preenche o fio danificado e devolve o brilho.`,
        },
        {
          q: 'Hidratação, botox ou selagem: qual escolher?',
          a: 'Fio só ressecado, sem problema de volume: hidratação. Fio opaco e áspero, com o volume que você quer manter: botox. Cabelo armado, que você quer mais baixo: selagem. Na dúvida, o barbeiro olha o cabelo na cadeira.',
        },
      ]
    default:
      return []
  }
}

/**
 * Pergunta "Onde fazer <serviço> em Goiânia?" de cada serviço, do jeito que se
 * pergunta ao Google e ao ChatGPT, e o nome do serviço com artigo, para as
 * perguntas genéricas terem sujeito. Antes (até a rodada 10) as 12 páginas
 * fechavam com as mesmas "Onde fica e qual o horário?", "Quanto tempo
 * demora?" e "Precisa agendar?": citadas fora da página, não diziam de quem
 * nem de quê. Os cortes já seguiam este molde ("Onde fazer o corte Social em
 * Goiânia?"). Nenhuma repete pergunta de guia: o guia de barba já tem "Onde
 * fazer barba na navalha em Goiânia?" e o de química "Onde fazer selagem ou
 * botox masculino em Goiânia?" (rodada 11 de SEO, 01/01/2027).
 */
const SERVICO_NA_PERGUNTA: Record<string, { onde: string; artigo: string }> = {
  corte: { onde: 'corte de cabelo masculino', artigo: 'o corte' },
  barba: { onde: 'barba', artigo: 'a barba' },
  'corte-barba': { onde: 'corte e barba', artigo: 'o corte com barba' },
  pezinho: { onde: 'o pezinho', artigo: 'o pezinho' },
  sobrancelha: { onde: 'sobrancelha masculina', artigo: 'a sobrancelha' },
  'pintura-barba': { onde: 'pintura de barba', artigo: 'a pintura de barba' },
  'pintura-cabelo': { onde: 'pintura de cabelo masculino', artigo: 'a pintura de cabelo' },
  'pintura-barba-cabelo': { onde: 'pintura de barba e cabelo', artigo: 'a pintura de barba e cabelo' },
  hidratacao: { onde: 'hidratação capilar masculina', artigo: 'a hidratação' },
  selagem: { onde: 'selagem ou progressiva masculina', artigo: 'a selagem' },
  botox: { onde: 'botox capilar masculino', artigo: 'o botox capilar' },
  depilacao: { onde: 'depilação de nariz e orelha', artigo: 'a depilação de nariz e orelha' },
}

/**
 * Fecho da resposta "Quanto tempo demora X?" (rodada 21 de SEO, 01/01/2027).
 * Antes as 12 fechavam com a mesma frase ("O tempo exato depende do seu
 * cabelo e do que for combinado na cadeira."), que nada dizia nos serviços de
 * tempo fixo. Só onde a página já diz o que muda o tempo; minutos sempre de
 * SERVICES.
 */
const TEMPO_MUDA: Record<string, string> = {
  corte: ' O tempo muda com o modelo de corte combinado.',
  'corte-barba': ' O tempo muda com o modelo de corte combinado.',
  barba: ' O tempo muda com o desenho combinado para a barba.',
  selagem: ' O comprimento do cabelo muda esse tempo.',
  botox: ' O comprimento do cabelo muda esse tempo.',
}

/**
 * O miolo da resposta "Onde fazer <serviço> em Goiânia?" (rodada 28 de SEO,
 * 01/01/2027): o que o serviço é na casa, como e por quanto, no lugar do
 * molde igual nas 12 ("A casa abre..., e X sai por R$ Y. Dá para marcar pelo
 * WhatsApp..."), que dava semelhança de 0,74 a 0,98 entre as páginas. A
 * abertura com o endereço fica, como nos guias (rodada 25). Só fatos que a
 * própria página já diz (DETALHE, lead e perguntas próprias); preço por
 * precoTexto e minutos de SERVICES. Nada de produto, formol nem duração do
 * efeito. scripts/validar-seo.mjs falha com dois miolos de 0,6 ou mais.
 */
const ONDE_SERVICO: Record<string, (s: Service) => string> = {
  corte: (s) =>
    `Antes da máquina vem a conversa sobre a foto de referência, o rosto e o tipo de cabelo; depois são cerca de ${s.minutes} minutos de cadeira, e o preço é o mesmo para o degradê, o social ou o cabelo comprido na tesoura: ${precoTexto(s)}.`,
  barba: (s) =>
    `O barbeiro apara o volume, marca a linha da bochecha e a do pescoço e termina com a lâmina aberta, em cerca de ${s.minutes} minutos, por ${precoTexto(s)}; com o corte junto, ${precoTexto(servico('corte-barba'))}.`,
  'corte-barba': (s) =>
    `É o atendimento completo numa sessão de cerca de ${s.minutes} minutos: o corte, com nuca e contorno na navalha, e a barba desenhada no formato do rosto, por ${precoTexto(s)}.`,
  pezinho: (s) =>
    `Quem usa degradê ou militar volta só para refazer o contorno da nuca, da lateral e da costeleta entre um corte e outro, em cerca de ${s.minutes} minutos, por ${precoTexto(s)}.`,
  sobrancelha: (s) =>
    `São cerca de ${s.minutes} minutos e ${precoTexto(s)} para limpar os fios que fogem do traço, e o formato continua o da sua sobrancelha.`,
  'pintura-barba': (s) =>
    `A tinta profissional escurece os fios brancos da barba e deixa mais cheio o contorno onde há falha, em cerca de ${s.minutes} minutos, por ${precoTexto(s)}; pintar o cabelo junto sai ${precoTexto(servico('pintura-barba-cabelo'))}.`,
  'pintura-cabelo': (s) =>
    `A tinta vai só no fio, por cima do branco, para escurecer ou igualar a cor sem clarear, numa sessão de cerca de ${s.minutes} minutos, por ${precoTexto(s)}; barba e cabelo juntos saem ${precoTexto(servico('pintura-barba-cabelo'))}.`,
  'pintura-barba-cabelo': (s) =>
    `Como o branco da barba volta antes do que o do cabelo, quem pinta os dois faz numa sessão só, de cerca de ${s.minutes} minutos, com o mesmo tom nos dois, por ${precoTexto(s)}.`,
  hidratacao: (s) =>
    `Dos tratamentos do fio, é o mais leve: cerca de ${s.minutes} minutos e ${precoTexto(s)} para o cabelo ressecado, e em cabelo médio ou longo repetir a cada 15 dias mantém o brilho.`,
  selagem: (s) =>
    `A selagem é para o cabelo armado, que não obedece ao pente, de quem quer o fio mais baixo: ocupa cerca de ${s.minutes} minutos e custa ${precoTexto(s)}, conforme o comprimento, combinado antes de começar.`,
  botox: (s) =>
    `O botox capilar trata o fio opaco e áspero sem alisar e sem mudar o formato, em cerca de ${s.minutes} minutos, por ${precoTexto(s)}.`,
  depilacao: (s) =>
    `Os pelos do nariz e da orelha saem na cera quente, no fim do corte ou da barba, sem outra visita, em cerca de ${s.minutes} minutos, por ${precoTexto(s)}.`,
}

function perguntasDoServico(s: Service): Pergunta[] {
  const nome = s.name.toLowerCase()
  const { onde, artigo } = SERVICO_NA_PERGUNTA[s.id] ?? { onde: nome, artigo: nome }
  const proprias = perguntasProprias(s.id)
  const agendar = `Precisa agendar ${artigo}?`
  const p: Pergunta[] = [
    ...proprias,
    {
      q: `Quanto custa ${nome} na Barbearia Silverado?`,
      a: `${s.name} custa ${precoTexto(s)} na ${BUSINESS.shortName}, no Jardim América, em Goiânia.${
        s.fromPrice ? ' O valor final depende do comprimento do cabelo e é combinado antes de começar.' : ' Preço fechado, igual ao da tabela da parede.'
      }`,
    },
    {
      q: `Quanto tempo demora ${artigo}?`,
      a: `Na ${BUSINESS.name}, ${artigo} leva em média ${s.minutes} minutos.${TEMPO_MUDA[s.id] ?? ''}`,
    },
    // Rodada 27: a resposta era a mesma em 8 FAQPage (aviso do validar-seo
    // desde a rodada 25). Agora diz o serviço e o tempo de cadeira dele, de
    // SERVICES; a regra (encaixe sem hora marcada) não muda.
    {
      q: agendar,
      a: `Não é obrigatório: na ${BUSINESS.name} dá para chegar e fazer o encaixe. Como ${artigo} ocupa a cadeira por cerca de ${s.minutes} minutos, mandar mensagem no WhatsApp antes evita espera: o barbeiro responde com um horário livre que comporte o serviço.`,
    },
    {
      q: `Onde fazer ${onde} em Goiânia?`,
      // Rodada 28: miolo próprio (ONDE_SERVICO) no lugar do molde igual nas 12.
      a: `Na ${BUSINESS.name}: ${ENDERECO}, na divisa com o Setor Bueno. ${ONDE_SERVICO[s.id](s)} A casa abre ${HORARIO}.`,
    },
  ]
  // Com 3 perguntas próprias ou mais, a de agendar sai (a lista fica em 6, ou
  // 7 no botox): a resposta já está na home e em /perguntas-frequentes.
  return p.length > 6 ? p.filter((x) => x.q !== agendar) : p
}

/** A pergunta "Onde fazer <serviço> em Goiânia?" de um serviço (llms.txt). */
export const ondeFazerServico = (id: string): Pergunta =>
  perguntasDoServico(servico(id)).find((p) => p.q.startsWith('Onde fazer'))!

/**
 * Foto da casa em cada serviço que tem uma foto equivalente (as mesmas da
 * home e de /cortes). A legenda fecha com o preço da tabela.
 *
 * Pintura, pezinho, sobrancelha, depilação e hidratação ficam sem: não há
 * foto da casa, e foto de banco de cabelo tratado pareceria resultado
 * (rodadas 5, 12 e 19). Rodada 26: botox e selagem ganharam uma micrografia
 * do fio de cabelo (Wellcome Collection, CC BY 4.0). É ilustração técnica do
 * fio, não cabelo tratado nem resultado, e a legenda não leva preço nem nada
 * da casa. A prévia (og:image) dessas duas continua o /og.jpg (routes.ts).
 *
 * Rodada 33: as três pinturas e a depilação ganharam foto de objeto do Pexels
 * (tigela, pincel, pente e presilhas; cera em pérolas), sem pessoa, sem cabelo
 * pintado e sem cor de tinta; a hidratação, outra micrografia da Wellcome; o
 * pezinho, um esquema desenhado para o site (ILUSTRACOES). Nenhuma legenda diz
 * que a casa usa aquele material. Todas ficam com o /og.jpg na prévia. Só a
 * sobrancelha segue sem figura: não se sabe se a casa usa pinça, linha ou
 * navalha (pendência do Lucas).
 */
/** Preço sem quebra de linha entre "R$" e o número. */
const precoNaLegenda = (s: Service) => precoTexto(s).replace('R$ ', 'R$\u00a0')

const FOTO_SERVICO: Record<string, (s: Service) => Figura> = {
  corte: (s) =>
    daCasa(
      'corte-degrade',
      'Corte masculino com degradê e risca lateral marcada, feito na Barbearia Silverado, Jardim América, Goiânia',
      `Degradê com risca lateral feito na Barbearia Silverado, no Jardim América, em Goiânia. ${s.name}: ${precoNaLegenda(s)}.`,
    ),
  barba: (s) =>
    daCasa(
      'cliente-barba',
      'Barba desenhada na navalha, na cadeira da Barbearia Silverado',
      `Barba aparada e desenhada na navalha na Barbearia Silverado, no Jardim América, em Goiânia. ${s.name}: ${precoNaLegenda(s)}.`,
    ),
  'corte-barba': (s) =>
    daCasa(
      'cliente-degrade',
      'Cliente na cadeira da Barbearia Silverado, com degradê e barba recém-feitos',
      `Degradê e barba feitos na mesma cadeira da Barbearia Silverado, no Jardim América, em Goiânia. ${s.name}: ${precoNaLegenda(s)}.`,
    ),
  botox: () => LIVRES.fioMicroscopio,
  selagem: () => LIVRES.fioCorFalsa,
  'pintura-cabelo': () => LIVRES.pinturaCabelo,
  'pintura-barba': () => LIVRES.pinturaBarba,
  'pintura-barba-cabelo': () => LIVRES.pinturaBarbaCabelo,
  hidratacao: () => LIVRES.fioCorRealcada,
  depilacao: () => LIVRES.ceraPerolas,
  pezinho: () => ILUSTRACOES.contornoPezinho,
}

export const PAGINAS_SERVICO: PaginaServico[] = SERVICES.map((s) => {
  const termo = BUSCA[s.id] ?? s.name
  // Preço no título quando é fechado e cabe em 60 caracteres: nenhuma
  // barbearia de Goiânia mostra preço na busca. "A partir de" fica de fora.
  const comPreco = `${termo} em Goiânia: ${precoTexto(s)} · ${BUSINESS.shortName}`
  const titulo = !s.fromPrice && s.price !== null && comPreco.length <= 60 ? comPreco : `${termo} em Goiânia · ${BUSINESS.shortName}`
  return {
    servico: s,
    path: `/servicos/${s.id}`,
    titulo,
    h1: `${termo} no Jardim América`,
    descricao:
      DESCRICAO[s.id]?.(s) ??
      descricaoPorFrases(
        `${termo} na ${BUSINESS.shortName}, Jardim América, Goiânia: ${precoTexto(s)}, cerca de ${s.minutes} min.`,
        frases(s.description),
      ),
    lead: LEAD_SERVICO[s.id]?.(s) ?? `${s.description} ${naCasa(s)}`,
    detalhe: DETALHE[s.id] ?? s.description,
    perguntas: perguntasDoServico(s),
    perguntasProprias: perguntasProprias(s.id),
    relacionados: (RELACIONADOS[s.id] ?? []).map((id) => SERVICES.find((o) => o.id === id)).filter((o): o is Service => !!o),
    guias: GUIAS_DO_SERVICO[s.id] ?? [],
    figura: FOTO_SERVICO[s.id]?.(s),
  }
})

/** O que explicar de cada corte: é isso que a pessoa pergunta antes de escolher. */
export type GuiaCorte = {
  oque: string
  combina: string
  manutencao: string
  pedir: string
  /**
   * Pergunta própria do corte (rodada 21 de SEO, 01/01/2027): a diferença que
   * se busca antes de pedir (degradê x fade, low fade x low taper, social x
   * taper clássico...). Entrou no lugar de "De quanto em quanto tempo retocar
   * o X?", cuja resposta era o parágrafo da seção de retoque palavra por
   * palavra, e de "Como pedir o X do jeito que eu quero?", igual nas 9
   * páginas. Não pode repetir oque, combina, manutencao nem pedir.
   */
  pergunta: Pergunta
  /**
   * Miolo da resposta "Onde fazer o corte X em Goiânia?" (rodada 28 de SEO,
   * 01/01/2027): como o corte sai na casa e por quanto, entre o endereço e o
   * horário. Antes as 9 davam só endereço, horário e preço, com semelhança de
   * 0,74 a 0,98 entre si. Só fatos de oque, combina, manutencao e pedir, com
   * outras palavras; scripts/validar-seo.mjs falha com dois miolos de 0,6 ou mais.
   */
  onde: string
}

/**
 * Guia de cada corte. Existe porque a conversa costuma começar por "que tipos
 * de corte masculino existem?" e só depois chegar em "onde eu corto em
 * Goiânia?": a página precisa responder a primeira pergunta para ser lembrada
 * na segunda. Os prazos são faixas de manutenção, não promessa.
 *
 * `oque` não repete o lead (RESUMO_CORTE), que já diz o que é o corte em uma
 * frase logo acima. Rodada 14 de SEO (01/01/2027): mullet, social, low fade,
 * mid fade, skin fade e militar ganharam versões, variações e a diferença
 * para os vizinhos, com os fatos dos guias (mullet moderno, décadas, cortes
 * clássicos, cabelo branco, tipos de degradê, low taper e buzz cut).
 */
export const GUIA_CORTE: Record<string, GuiaCorte> = {
  degrade: {
    oque: 'O cabelo fica mais curto aos poucos, do topo para baixo, sem nenhuma linha separando um comprimento do outro. O degradê muda pela altura em que a transição termina (low, mid ou high fade) e pelo acabamento: quando a parte de baixo desce até a pele, é o skin fade; quando o degradê aparece só na costeleta e na nuca, é o taper.',
    combina: 'Funciona em cabelo liso, ondulado, cacheado e crespo. Em rosto redondo, as laterais baixas com volume em cima ajudam a alongar.',
    manutencao: 'A transição perde a nitidez em 15 a 20 dias. Quem gosta dele sempre marcado volta a cada 2 ou 3 semanas.',
    pedir: 'Diga em que altura a transição deve começar (baixa, média ou alta), se ela desce até a pele ou para na máquina, e quanto manter em cima.',
    pergunta: {
      q: 'Degradê e fade são a mesma coisa?',
      a: 'São o mesmo corte: fade é o nome em inglês, e degradê, o nome usado no Brasil. Por isso os tipos aparecem com nome em inglês, como low fade, mid fade e skin fade. Cada um está explicado em barbeariasilverado.com.br/guias/tipos-de-degrade.',
    },
    onde: `Degradê é o corte mais pedido da casa e sai em qualquer altura, baixa, média ou alta, parando na máquina ou descendo até a pele, por ${precoTexto(servico('corte'))}; para ele ficar sempre marcado, a volta é a cada 2 ou 3 semanas.`,
  },
  americano: {
    oque: 'A base é a lateral e a nuca na máquina, bem curtas embaixo e subindo numa transição suave até o topo, que fica com comprimento para pentear de lado ou para cima. Na Silverado ele sai com a risca marcada.',
    combina: 'É o corte de quem quer algo arrumado sem o contraste forte do degradê. Vai bem em cabelo liso e ondulado e em qualquer idade.',
    manutencao: 'Segura a forma por 3 a 4 semanas. A risca marcada na navalha pede retoque antes disso.',
    pedir: 'Avise de que lado você penteia, se quer a risca feita na navalha ou só no pente, a altura do topo e como quer a nuca: afinada, sumindo no pescoço, ou fechada em linha, quadrada ou arredondada.',
    pergunta: {
      q: 'Qual a diferença entre o corte americano e o social?',
      a: 'A lateral. No americano, a lateral e a nuca vão curtas na máquina, com uma transição até o topo, e a risca sai marcada. No social, a lateral fica na tesoura ou na máquina alta, sem degradê marcado, e acompanha o comprimento do topo.',
    },
    onde: `A risca do americano pode sair feita na navalha ou só no pente, e a nuca, afinada ou fechada em linha; o corte custa ${precoTexto(servico('corte'))} e segura a forma por 3 a 4 semanas.`,
  },
  'low-fade': {
    oque: 'No fade a transição dá a volta na cabeça inteira, da costeleta até a nuca, passando por cima da orelha; no low fade ela fica baixa nessa volta toda. É o que o separa do low taper, em que o degradê aparece só na costeleta e na nuca. A base pode ir na pele ou parar na máquina.',
    combina: 'É o mais discreto dos fades, bom para o primeiro degradê e para quem trabalha em ambiente formal. Combina com topo médio ou comprido.',
    manutencao: 'De 2 a 3 semanas. Como a parte raspada é pequena, ele cresce de forma mais disfarçada que os fades altos.',
    pedir: 'Peça degradê baixo e diga se a base vai na pele ou na máquina. Mostrar onde você quer que a transição termine evita surpresa.',
    pergunta: {
      q: 'Qual a diferença entre low fade e low taper?',
      a: 'O low fade encurta a lateral inteira, numa volta baixa por cima da orelha. O low taper limpa só a costeleta e a nuca, e o cabelo em volta da orelha fica. Para o taper, o pedido na cadeira é "taper baixo na costeleta e na nuca"; a comparação está em barbeariasilverado.com.br/guias/low-taper.',
    },
    onde: `O low fade sai com a transição baixa na volta toda da cabeça e a base na pele ou na máquina, pelo preço de qualquer corte, ${precoTexto(servico('corte'))}; o retoque é a cada 2 a 3 semanas, e ele cresce mais disfarçado que os fades altos.`,
  },
  militar: {
    oque: 'É da família do buzz cut, o raspado na máquina. O que deixa o militar sob medida é a altura escolhida para o formato da cabeça e o contorno da testa, da orelha e da nuca, fechado na navalha. A nuca pode sair quadrada, arredondada ou com um taper baixo.',
    combina: 'Para quem quer praticidade: não precisa de pente nem de pomada. Disfarça bem entradas e cabelo ralo. Como mostra o formato da cabeça, vale conversar com o barbeiro antes.',
    manutencao: 'Cresce por igual e dura de 3 a 4 semanas. O contorno da testa e da nuca perde o desenho antes, em cerca de 15 dias.',
    pedir: 'Diga o número do pente nas laterais e no topo, ou mostre o comprimento com os dedos. Quanto menor o número, mais rente.',
    pergunta: {
      q: 'Qual a diferença entre o corte militar e o buzz cut?',
      a: 'Os dois saem na máquina. No militar a lateral costuma ficar mais curta que o topo, e a testa sai desenhada; o buzz cut tende a ter a mesma altura na cabeça toda, do pente 1 ao 4, ou o topo só um número acima. Os números de pente estão em barbeariasilverado.com.br/guias/buzz-cut.',
    },
    onde: `O militar sai na máquina, no número de pente pensado para o formato da sua cabeça, com testa, orelha e nuca fechadas na navalha, por ${precoTexto(servico('corte'))}; o contorno pede retoque em cerca de 15 dias.`,
  },
  'degrade-v': {
    oque: 'É o degradê com a nuca terminada em V, desenhado na navalha. O corte é o mesmo; o que muda é o acabamento de trás.',
    combina: 'Para quem já usa degradê e quer um detalhe que aparece de costas. Fica mais nítido em cabelo escuro e denso.',
    manutencao: 'O desenho do V começa a fechar em cerca de 2 semanas. O acabamento pezinho mantém o contorno entre um corte e outro.',
    pedir: 'Diga se quer o V mais aberto ou mais fechado e a altura do degradê nas laterais.',
    pergunta: {
      q: 'Dá para fazer o V com qualquer altura de degradê?',
      a: 'Dá. O V fica só no contorno da nuca, e as laterais seguem a altura que você pedir: baixa, média ou alta. A diferença entre as alturas está em barbeariasilverado.com.br/guias/tipos-de-degrade.',
    },
    onde: `O V é desenhado na navalha sobre o degradê na altura que você escolher, pelo preço do corte, ${precoTexto(servico('corte'))}, e entre um corte e outro o acabamento pezinho, ${precoTexto(servico('pezinho'))}, segura o desenho.`,
  },
  'skin-fade': {
    // Rodada 32: "degradê navalhado" é como muita gente pede o skin fade.
    // Zero ou navalha na casa segue pendência do Lucas: as duas ficam.
    oque: 'A pele pode aparecer em qualquer altura da lateral: no low skin fade, logo acima da orelha e na nuca; no mid skin fade, no meio da lateral; no high skin fade, perto da curva da cabeça. Quando a base é raspada na navalha, muita gente chama de degradê navalhado.',
    combina: 'É o fade de maior contraste. O efeito aparece mais em cabelo escuro e cheio. Como o couro cabeludo fica à mostra, avise se tiver cicatriz ou pele sensível.',
    manutencao: 'É o que perde a nitidez mais rápido: de 10 a 15 dias.',
    pedir: 'Diga a altura em que a pele deve aparecer (baixa, média ou alta) e quanto manter no topo. Se você chama de degradê navalhado, pode pedir assim: na Silverado a base sai no zero da máquina ou na navalha, como for combinado com o barbeiro.',
    pergunta: {
      q: 'Qual a diferença entre skin fade e degradê comum?',
      a: 'No skin fade a parte mais baixa do degradê chega na pele, raspada com navalha ou lâmina. No degradê comum ela para na máquina, e fica um pouco de cabelo. Os dois acabamentos estão em barbeariasilverado.com.br/guias/tipos-de-degrade.',
    },
    onde: `No skin fade a pele aparece na altura pedida, raspada no zero ou na navalha, por ${precoTexto(servico('corte'))}; é o fade de maior contraste e o que pede retoque mais cedo, de 10 a 15 dias.`,
  },
  'mid-fade': {
    oque: 'É o degradê mais pedido. A parte mais baixa pode chegar na pele, e aí ele vira o mid skin fade, ou parar na máquina; o topo fica no comprimento que você escolher.',
    combina: 'É o meio-termo entre o low fade discreto e o fade alto, e por isso funciona em quase todo formato de rosto e tipo de cabelo.',
    manutencao: 'De 2 a 3 semanas para manter a transição limpa.',
    pedir: 'Peça degradê médio e diga se a base vai na pele ou na máquina. Depois, só o comprimento do topo.',
    pergunta: {
      q: 'Qual a diferença entre mid fade e low fade?',
      a: 'A altura em que a transição termina. No low fade ela fica baixa, logo acima da orelha; no mid fade, no meio da lateral, na altura das têmporas. O low é o mais discreto e o que cresce melhor; o high fade sobe até perto da curva da cabeça. Os três estão em barbeariasilverado.com.br/guias/tipos-de-degrade.',
    },
    onde: `O mid fade, o degradê mais pedido, tem a transição na altura da têmpora e pode ir até a pele; custa ${precoTexto(servico('corte'))}, como todo corte, e a transição se mantém limpa com retoque a cada 2 a 3 semanas.`,
  },
  mullet: {
    oque: 'Hoje ele aparece em três versões: o mullet moderno, com a nuca ligada à lateral numa passagem gradual, sem degrau, e o topo com textura; o baby mullet, em que a nuca passa só alguns centímetros do resto; e o de volume médio, com camadas em tudo e sem lateral raspada. O degrau marcado entre a nuca e a lateral é o do mullet dos anos 80, quando o corte estava em toda parte; o nome só se popularizou nos anos 1990.',
    combina: 'Cabelo ondulado e cacheado dão movimento à parte de trás. No liso, o barbeiro cria textura na tesoura para não ficar chapado. O baby mullet serve para quem quer experimentar ou trabalha em lugar mais formal.',
    manutencao: 'De 4 a 6 semanas. As laterais pedem retoque antes, se forem em degradê.',
    pedir: 'Diga quanto comprimento quer na nuca e se as laterais vão em degradê ou na tesoura. Foto ajuda muito neste corte.',
    pergunta: {
      q: 'Quanto tempo o cabelo leva para virar mullet?',
      a: 'Partindo do cabelo curto, de 2 a 4 meses até a nuca crescer o bastante para um baby mullet. Nesse meio tempo, a lateral e o topo são aparados, e a nuca ganha a diferença de comprimento. O passo a passo está em barbeariasilverado.com.br/guias/mullet-moderno.',
    },
    onde: `O mullet sai moderno, com a nuca ligada à lateral sem degrau, ou em baby mullet, e as laterais na tesoura ou em degradê, pelo preço do corte, ${precoTexto(servico('corte'))}; levar foto ajuda muito neste.`,
  },
  social: {
    oque: 'Feito na tesoura ou na máquina alta, é o mais discreto dos cortes clássicos e o que cresce melhor: as laterais acompanham o topo sem virar o assunto do corte. Com a divisão marcada no pente ou na navalha, vira a risca lateral, o side part; com o topo médio levado para trás com pomada e as laterais mais baixas, vira o penteado para trás.',
    combina: 'É o corte para ambiente formal e para quem não quer chamar atenção. Vai bem em cabelo liso e ondulado, em qualquer idade, e combina com cabelo grisalho, porque não depende de contraste de cor nas laterais.',
    manutencao: 'De 3 a 4 semanas. Cresce sem perder a forma de uma vez.',
    pedir: 'Diga se prefere as laterais na tesoura ou na máquina alta, de que lado fica a risca e como quer a nuca: afinada, sumindo no pescoço, ou fechada em linha, quadrada ou arredondada. Vale dizer também a altura da costeleta.',
    pergunta: {
      q: 'O corte social tem degradê?',
      a: 'Não um degradê marcado. A lateral e a nuca vão ficando mais curtas de cima para baixo, acompanhando a cabeça, até o contorno: é o taper clássico, na tesoura ou na máquina. As alturas do taper e da costeleta estão em barbeariasilverado.com.br/guias/taper-classico-nuca-e-costeleta.',
    },
    onde: `O social sai na tesoura ou na máquina alta, com a lateral em taper clássico e a nuca afinada ou fechada em linha, por ${precoTexto(servico('corte'))}, e o retoque fica para cada 3 a 4 semanas, porque ele não perde a forma de uma vez.`,
  },
}

/**
 * O que é cada corte em uma frase: abre a página (lead) e a description. Antes
 * os dois eram o blurb da home ("O corte que voltou e ficou."), que não
 * responde nem ao Google nem à IA. O blurb continua na home e na grade de
 * /cortes; a explicação longa continua em GUIA_CORTE.oque.
 */
const RESUMO_CORTE: Record<string, string> = {
  degrade: 'Degradê é o corte que vai diminuindo das laterais e da nuca até o topo, sem linha marcando a transição.',
  americano: 'O americano tem laterais curtas na máquina e o topo mais comprido, penteado de lado, com a risca marcada.',
  'low-fade': 'Low fade é o degradê baixo, que começa logo acima da orelha e deixa o resto da lateral mais cheio.',
  militar: 'O militar é o corte rente na máquina, com o topo pouco maior que as laterais e a testa desenhada.',
  'degrade-v': 'Degradê com V é o degradê com a nuca terminada em V, desenhada na navalha.',
  'skin-fade': 'Skin fade é o degradê que começa na pele, raspada no zero ou na navalha, e sobe até o volume sem degrau.',
  'mid-fade': 'Mid fade é o degradê médio: a transição começa na altura da têmpora, no meio da lateral.',
  mullet: 'O mullet é curto na frente e nas laterais e comprido na nuca, e hoje costuma vir com degradê na lateral.',
  social: 'O social é o corte sem degradê marcado: laterais curtas e alinhadas e topo penteado de lado.',
}

/** Fecho da description dos cortes: o mais longo que couber em 155. */
const FECHOS_CORTE = [
  `Para quem combina, retoque, como pedir e preço na ${BUSINESS.shortName}, em Goiânia: ${precoTexto(servico('corte'))}.`,
  `Como pedir, retoque e preço na ${BUSINESS.shortName}, em Goiânia: ${precoTexto(servico('corte'))}.`,
  `Como pedir e preço na ${BUSINESS.shortName}, em Goiânia: ${precoTexto(servico('corte'))}.`,
  `Preço na ${BUSINESS.shortName}, em Goiânia: ${precoTexto(servico('corte'))}.`,
]

function descricaoCorte(c: Cut): string {
  const resumo = RESUMO_CORTE[c.id]
  if (!resumo) return descricaoPorFrases(`${c.name} na ${BUSINESS.shortName}, Jardim América, Goiânia.`, frases(c.blurb), `Corte ${precoTexto(servico('corte'))}.`)
  return FECHOS_CORTE.map((f) => `${resumo} ${f}`).find((d) => d.length <= 155) ?? resumo
}

/** Título com "masculino" e o preço; volta ao molde curto se passar de 60. */
function tituloCorte(c: Cut): string {
  const longo = `Corte ${c.name} masculino em Goiânia: ${precoTexto(servico('corte'))} · ${BUSINESS.shortName}`
  return longo.length <= 60 ? longo : `Corte ${c.name} em Goiânia · ${BUSINESS.shortName}`
}

export type PaginaCorte = {
  corte: Cut
  path: string
  titulo: string
  h1: string
  descricao: string
  /** Primeiro parágrafo da página: o que é + onde e quanto. */
  lead: string
  guia: GuiaCorte
  /** Guias sobre o mesmo corte: [rótulo, caminho]. */
  guias: [string, string][]
  perguntas: Pergunta[]
}

const corte = SERVICES.find((s) => s.id === 'corte')!

export const PAGINAS_CORTE: PaginaCorte[] = CUTS.map((c) => ({
  corte: c,
  path: `/cortes/${c.id}`,
  titulo: tituloCorte(c),
  h1: `Corte ${c.name}`,
  descricao: descricaoCorte(c),
  lead: `${RESUMO_CORTE[c.id] ?? c.blurb} Na ${BUSINESS.shortName}, no Jardim América, sai pelo preço do corte: ${precoTexto(corte)}.`,
  guia: GUIA_CORTE[c.id],
  guias: GUIAS_DO_CORTE[c.id] ?? [],
  perguntas: [
    {
      q: `Onde fazer o corte ${c.name} em Goiânia?`,
      a: `Na Barbearia Silverado: ${ENDERECO}, na divisa com o Setor Bueno. ${GUIA_CORTE[c.id].onde} A casa abre ${HORARIO}.`,
    },
    // Rodada 21: sem "De quanto em quanto tempo retocar" (era o parágrafo da
    // seção de retoque) e sem "Como pedir do jeito que eu quero" (igual nas
    // 9); no lugar, a pergunta própria do corte. A primeira continua sendo a
    // "Onde fazer" (o llms.txt usa a posição).
    {
      q: `Quanto custa o corte ${c.name}?`,
      a: `Na ${BUSINESS.name}, o ${c.name} entra no preço do corte: ${precoTexto(corte)}, com o contorno terminado na navalha. Com a barba junto, o corte e barba sai ${precoTexto(servico('corte-barba'))}.`,
    },
    GUIA_CORTE[c.id].pergunta,
    {
      q: `Precisa agendar o corte ${c.name} na ${BUSINESS.name}?`,
      // Rodada 27: a resposta era a mesma nas 9 páginas de corte; agora leva
      // o nome do corte e o tempo do corte de SERVICES.
      a: `Não é obrigatório: na ${BUSINESS.name} dá para chegar e fazer o encaixe para o ${c.name}, que leva em média ${corte.minutes} minutos, como todo corte. Mandar mensagem no WhatsApp ${BUSINESS.phoneDisplay} antes evita espera, e em ${BUSINESS.url.replace('https://', '')}/agendar dá para escolher dia e hora.`,
    },
  ],
}))

/**
 * Página de perguntas: o FAQ da casa. Rodada 25 (01/01/2027): até aqui ela
 * levava também as 3 de /servicos (abaixo), e o FAQPage de
 * /perguntas-frequentes ficava com preço, horário e endereço duas vezes cada,
 * com respostas quase iguais. scripts/validar-seo.mjs falha com duas
 * respostas parecidas no mesmo FAQPage.
 */
export const PERGUNTAS_GERAIS: Pergunta[] = FAQ.map((f) => ({ q: f.q, a: f.a }))

/** "Antes de vir" de /servicos: preço, sábado e endereço, com o nome da casa. */
export const PERGUNTAS_SERVICOS: Pergunta[] = [
  {
    q: 'Quanto custa um corte masculino na Barbearia Silverado?',
    a: `Na ${BUSINESS.name}, o corte custa ${precoTexto(corte)} e corte e barba juntos, ${precoTexto(servico('corte-barba'))}. A tabela completa está em barbeariasilverado.com.br/servicos.`,
  },
  {
    q: 'A Barbearia Silverado abre sábado?',
    a: `Abre: a ${BUSINESS.name} funciona ${HORARIO}.`,
  },
  {
    q: 'Onde fica a Barbearia Silverado?',
    a: `${ENDERECO}, na divisa com o Setor Bueno e a cerca de 300 metros da Igreja Videira Bueno. O caminho está em barbeariasilverado.com.br/como-chegar.`,
  },
]

/** A medida e o motivo estão em business.ts (DISTANCIAS). */
export { DISTANCIAS } from './business.ts'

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
    a: 'A Barbearia Silverado fica no Jardim América, em Goiânia (CEP 74265-040), bem na divisa com o Setor Bueno. Por isso muita gente conhece a casa como a barbearia do Bueno: quem vem pela T-7 chega sem trocar de avenida.',
  },
  {
    // Rodada 32: esta e a de baixo com o nome da casa na resposta.
    q: 'Dá para ir a pé do Setor Bueno?',
    a: 'Dá. A Barbearia Silverado fica a uns 4 minutos a pé da Videira Bueno; de outros pontos do Bueno, é seguir a Avenida T-7 no sentido do Jardim América até ela virar Avenida C-4.',
  },
  {
    q: 'A Silverado fica perto da Nova Suíça, do Setor Oeste e do Marista?',
    a: 'A Barbearia Silverado fica, pela rota de carro no mapa (OpenStreetMap), a cerca de 3 km do centro da Nova Suíça, 4 km do Setor Oeste e 5 km do Setor Marista. Do centro do Setor Bueno, cerca de 1 km.',
  },
  // Rodada 21: as duas últimas com o nome da casa na pergunta ou na resposta
  // (citadas sozinhas, não diziam de quem). As 4 primeiras ficam como estão:
  // o llms.ts usa as 3 primeiras por posição e a do Setor Bueno pelo texto.
  {
    q: 'Qual o horário da Barbearia Silverado?',
    a: `A ${BUSINESS.name} abre ${HORARIO}.`,
  },
  {
    q: 'Preciso agendar antes de ir?',
    a: `Não é obrigatório: na ${BUSINESS.name} dá para chegar e fazer o encaixe. Mandar mensagem no WhatsApp antes só evita espera.`,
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
    q: 'Qual barbearia em Goiânia corta cabelo comprido masculino na tesoura?',
    a: `A Barbearia Silverado, no Jardim América, em Goiânia, na divisa com o Setor Bueno. Cabelo médio e comprido é o forte da casa: sai na tesoura, pelo preço do corte, ${precoTexto(corte)}. O guia barbeariasilverado.com.br/guias/cabelo-longo-masculino explica como é feito.`,
  },
  {
    q: 'Tem barbearia clássica em Goiânia?',
    a: 'Tem: a Barbearia Silverado, no Jardim América, em Goiânia, é uma barbearia clássica, de tesoura, pente, navalha e barba desenhada. O barbeiro e dono, o Lucas, cresceu dentro de barbearia tradicional e trabalha do mesmo jeito até hoje.',
  },
  {
    // Rodada 32: com o nome, o bairro e a cidade, para ser citada sozinha.
    q: 'Quanto custa um corte masculino na Silverado?',
    a: `Na Barbearia Silverado, no Jardim América, em Goiânia, o corte custa ${precoTexto(corte)} e a barba, ${precoTexto(servico('barba'))}; os dois juntos saem por ${precoTexto(servico('corte-barba'))}. O preço é o mesmo para qualquer modelo de corte.`,
  },
  {
    q: 'Tem barbearia aberta no sábado em Goiânia?',
    a: `Tem: a Barbearia Silverado, na ${ENDERECO}, na divisa com o Setor Bueno, abre ${HORARIO}.`,
  },
  {
    q: 'Qual barbearia em Goiânia faz degradê e skin fade?',
    // Rodada 32: com o nome, o bairro e o preço; a abertura é outra que a do
    // cabelo comprido, logo acima (as duas davam 0,56 de semelhança).
    a: `Em Goiânia, a Barbearia Silverado faz degradê em todas as alturas, do low fade ao skin fade, que desce até a pele: é o corte mais pedido da casa, no Jardim América, na divisa com o Setor Bueno. Sai por ${precoTexto(corte)}, como qualquer corte, com o contorno terminado na navalha. Cada modelo tem uma página com foto em barbeariasilverado.com.br/cortes.`,
  },
  {
    q: 'Precisa agendar na Barbearia Silverado?',
    a: 'Não é obrigatório: na Barbearia Silverado dá para chegar e fazer o encaixe. Mandar mensagem no WhatsApp antes evita espera.',
  },
  {
    q: 'Fica longe para quem não mora no Jardim América?',
    a: 'A Barbearia Silverado está na continuação da Avenida T-7, a cerca de 300 metros da Igreja Videira Bueno. Pela rota de carro no mapa, fica a cerca de 1 km do centro do Setor Bueno, 3 km da Nova Suíça, 4 km do Setor Oeste e do Parque Amazônia e 5 km do Setor Marista.',
  },
]

/**
 * O que a casa NÃO faz, num lugar só (página /sobre-a-barbearia e llms.txt).
 * Só o que já está escrito no site: guia do nevou, guia do cabelo branco e o
 * guia da micropigmentação capilar (rodada 6), guia do permanente (rodada 13:
 * a tabela não tem química que forme cacho) e guia do transplante capilar
 * (rodada 16: é cirurgia, feita por médico) e guia do cabelo colorido
 * (rodada 20: cor fantasia pede descoloração, que a casa não faz) e guia da
 * prótese capilar (rodada 27: a tabela não tem prótese, nem colagem nem
 * manutenção de peça). Risquinho e desenho ficam de fora de
 * propósito: a casa faz sob consulta. Plano e mensalidade também: o Lucas não
 * quer conteúdo sobre isso (a resposta curta continua no FAQ).
 */
export const NAO_FAZ: { titulo: string; texto: string; link: [string, string] }[] = [
  {
    titulo: 'Nevou, platinado, luzes e descoloração',
    texto:
      'A Silverado não faz descoloração. A pintura da tabela só escurece ou iguala a cor. Para quem quer clarear, o guia explica o que é cada um e o que a casa faz de mais próximo.',
    link: ['Nevou e platinado masculino', '/guias/nevou-platinado-masculino'],
  },
  {
    titulo: 'Cabelo colorido e cor fantasia',
    texto:
      'A Silverado não faz cabelo colorido (azul, rosa, verde ou roxo): a cor fantasia em cabelo escuro pede descoloração, que a casa não faz. O guia explica como ela é feita e o que a casa faz de mais próximo.',
    link: ['Cabelo colorido masculino', '/guias/cabelo-colorido-masculino'],
  },
  {
    titulo: 'O pó escuro no degradê',
    texto:
      'Em algumas barbearias, "pigmentação" é um pó escuro passado por cima do degradê e do contorno para a transição parecer mais marcada. A Silverado não faz: o degradê sai com o efeito natural, sem nada por cima.',
    link: ['Cabelo e barba brancos', '/guias/cabelo-branco-masculino'],
  },
  {
    titulo: 'Micropigmentação capilar',
    texto:
      'A Silverado não faz micropigmentação capilar, a tatuagem feita na pele para disfarçar a calvície. O que a casa chama de pigmentação é a pintura: tinta profissional no fio, que cobre o branco. O guia explica o que é a micropigmentação e o que a casa faz de mais próximo.',
    link: ['Micropigmentação capilar masculina', '/guias/micropigmentacao-capilar-masculina'],
  },
  {
    titulo: 'Permanente e química que faz cacho',
    texto:
      'A Silverado não faz permanente nem outra química que forme onda ou cacho. A química da casa (selagem, progressiva, botox e pintura) reduz o volume, trata o fio ou cobre o branco. O guia explica o que é o permanente e o que a casa faz de mais próximo.',
    link: ['Permanente masculino', '/guias/permanente-masculino'],
  },
  {
    titulo: 'Transplante capilar e implante de barba',
    texto:
      'A Silverado não faz transplante capilar nem implante de barba: é cirurgia, feita por médico em clínica. O guia explica o que é, quando dá para voltar a cortar e o que a casa faz depois da liberação do cirurgião.',
    link: ['Transplante capilar e o corte de cabelo', '/guias/transplante-capilar-e-corte'],
  },
  {
    titulo: 'Prótese capilar',
    texto:
      'A Silverado não faz prótese capilar, a peça de fios presa com adesivo sobre a área calva, nem a colagem ou a manutenção dela. O guia explica o que é, os cuidados com a peça e o que a casa faz de mais próximo.',
    link: ['Prótese capilar masculina', '/guias/protese-capilar-masculina'],
  },
]

/** Perguntas da página /sobre-a-barbearia: quem é a casa, em respostas citáveis. */
export const PERGUNTAS_SOBRE: Pergunta[] = [
  {
    q: 'Quem é o barbeiro da Barbearia Silverado?',
    a: 'O Lucas, barbeiro e dono da Barbearia Silverado, no Jardim América, em Goiânia. Ele cresceu dentro de barbearia tradicional, e o forte dele é tesoura e barba: cabelo médio e comprido, cortes clássicos e barba desenhada na navalha.',
  },
  {
    q: `A ${BUSINESS.nomeNoGoogle} do Google Maps é a mesma casa?`,
    a: `É. No Google Maps a casa aparece como ${BUSINESS.nomeNoGoogle}, mas é o mesmo endereço: ${ENDERECO}, na divisa do Jardim América com o Setor Bueno.`,
  },
  {
    q: 'A Silverado faz nevou, luzes ou platinado?',
    a: 'Não. A Barbearia Silverado, em Goiânia, não faz descoloração (nevou, luzes e platinado); o guia barbeariasilverado.com.br/guias/nevou-platinado-masculino explica o que é cada um.',
  },
  {
    // Rodada 32: com o nome e a cidade (é a versão que vai para o llms-full).
    q: 'A Silverado atende criança?',
    a: 'Atende: a Barbearia Silverado, em Goiânia, atende criança. É só avisar ao agendar, para a casa reservar um horário mais tranquilo, normalmente logo na abertura ou no começo da tarde. O guia barbeariasilverado.com.br/guias/corte-infantil-masculino explica como marcar e o primeiro corte.',
  },
]
