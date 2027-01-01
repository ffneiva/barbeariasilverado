import { BUSINESS, CUTS, DISTANCIAS, GOOGLE_PERFIL_KG, PRODUCTS, SCHEDULE_SUMMARY, SERVICES } from './business.ts'
import { GUIAS } from './guias.ts'
import { HORARIO, NAO_FAZ, ondeFazerServico, PAGINAS_CORTE, PAGINAS_SERVICO, PERGUNTAS_CHEGAR, PERGUNTAS_CORTES, PERGUNTAS_GERAIS, PERGUNTAS_GOIANIA, PERGUNTAS_SOBRE, type Pergunta, precoTexto } from './paginas.ts'

/**
 * llms.txt: o resumo que assistentes de IA (ChatGPT, Claude, Perplexity,
 * Gemini) leem para responder sobre a barbearia. Padrão llmstxt.org: título,
 * resumo em citação, fatos e links com descrição.
 *
 * llms-full.txt: o mesmo com tudo por extenso (tabela, cortes, produtos e
 * todas as perguntas), para o assistente responder sem precisar abrir páginas.
 *
 * Gerados no build (vite.config.ts), da mesma fonte que o site.
 */

const U = BUSINESS.url
const servico = (id: string) => SERVICES.find((s) => s.id === id)!
const ENDERECO = `${BUSINESS.address.street}, ${BUSINESS.address.district}, ${BUSINESS.address.city}/${BUSINESS.address.state}, CEP ${BUSINESS.address.zip}`
const TELEFONE = `(${BUSINESS.whatsapp.slice(2, 4)}) ${BUSINESS.whatsapp.slice(4, 9)}-${BUSINESS.whatsapp.slice(9)}`

/** A ficha do Maps tem outro bairro no nome: dizer que é a mesma casa. */
const MESMA_CASA = `No Google Maps a casa aparece como ${BUSINESS.nomeNoGoogle}: é o mesmo endereço, na divisa do Jardim América com o Setor Bueno.`

function fatos(): string[] {
  return [
    `- Quem atende: Lucas, barbeiro e dono; o forte é tesoura, cabelo médio e comprido, cortes clássicos e barba desenhada na navalha (mais em ${U}/sobre-a-barbearia)`,
    `- Endereço: ${ENDERECO}`,
    `- WhatsApp e telefone: ${TELEFONE} (https://wa.me/${BUSINESS.whatsapp})`,
    `- Horário: ${SCHEDULE_SUMMARY.map((r) => `${r.days}: ${r.hours}${r.lunch ? ` (${r.lunch})` : ''}`).join('; ')}`,
    `- Agendamento: pelo WhatsApp ou em ${U}/agendar; também atende por encaixe, sem hora marcada`,
    `- Preços: corte ${precoTexto(SERVICES[0])}, barba R$ 47, corte + barba R$ 80 (tabela completa em ${U}/servicos)`,
    `- Pagamento: Pix, dinheiro, cartão de débito e de crédito`,
    `- Atende criança (avisar ao agendar; como marcar e primeiro corte em ${U}/guias/corte-infantil-masculino)`,
    `- Instagram: ${BUSINESS.instagram}`,
    `- Perfil no Google (Maps): aparece como "${BUSINESS.nomeNoGoogle}", ${GOOGLE_PERFIL_KG}`,
    `- Como chegar: ${BUSINESS.mapsLink}`,
    `- Distâncias: ${DISTANCIAS} (do centro de cada bairro, sem contar o trânsito; caminhos em ${U}/como-chegar)`,
  ]
}

/** O que a casa não faz, com o link de onde isso está explicado. */
function naoFaz(): string[] {
  return ['## O que a casa não faz', '', ...NAO_FAZ.map((n) => `- ${n.titulo}. ${n.texto} (${U}${n.link[1]})`), '']
}

/** Pergunta e resposta por extenso. */
const perguntas = (itens: Pergunta[]) => itens.flatMap((p) => [`### ${p.q}`, '', p.a, ''])

/** "De quanto em quanto tempo cortar o cabelo masculino?", com as faixas e o endereço. */
function intervaloAssistente(): Pergunta {
  const g = GUIAS.find((x) => x.id === 'de-quanto-em-quanto-tempo-cortar-o-cabelo')!
  const onde = g.perguntas.find((p) => p.q.includes('Goiânia'))!
  return { q: 'De quanto em quanto tempo cortar o cabelo masculino?', a: `${g.lead} ${onde.a} Prazo de cada corte em ${U}${g.path}.` }
}

/** A pergunta "Onde ... em Goiânia?" de um guia, com o endereço do guia no fim (rodada 16). */
function ondeDoGuia(id: string): Pergunta {
  const g = GUIAS.find((x) => x.id === id)!
  const p = g.perguntas.find((x) => x.q.includes('Goiânia'))!
  return { q: p.q, a: `${p.a} Mais em ${U}${g.path}.` }
}

/**
 * Perguntas do jeito que as pessoas fazem a um assistente, com a resposta
 * inteira (nome da casa, bairro, preço), para poder ser citada sem contexto.
 */
const PERGUNTAS_ASSISTENTES: Pergunta[] = [
  PERGUNTAS_GOIANIA[0],
  ...PERGUNTAS_GOIANIA.filter((p) => /cabelo comprido|barbearia clássica/.test(p.q)),
  PERGUNTAS_CHEGAR.find((p) => p.q.includes('Jardim América ou no Setor Bueno'))!,
  PERGUNTAS_SOBRE.find((p) => p.q.includes('nevou'))!,
  PERGUNTAS_SOBRE[0],
  GUIAS.find((g) => g.id === 'crew-cut-ivy-league-flat-top')!.perguntas.find((p) => p.q.includes('Goiânia'))!,
  // Rodada 9 (01/01/2027): as duas perguntas gerais que os guias novos respondem.
  intervaloAssistente(),
  GUIAS.find((g) => g.id === 'tipos-de-barba')!.perguntas.find((p) => p.q.includes('Goiânia'))!,
  // Rodada 11 (01/01/2027): as páginas por onde o ChatGPT mais entrega contato
  // (botox, social, mullet e agendar) e o que os diretórios não respondem
  // (sábado e sem hora marcada). Todas tiradas das páginas, menos a do
  // encaixe, que junta o que o FAQ e /sobre-a-barbearia já dizem.
  ondeFazerServico('botox'),
  ...['social', 'mullet'].map((id) => PAGINAS_CORTE.find((p) => p.corte.id === id)!.perguntas[0]),
  PERGUNTAS_GOIANIA.find((p) => p.q.includes('sábado'))!,
  // Rodada 13 (01/01/2027): cortes de época, que nenhuma barbearia de Goiânia
  // responde na busca, e o corte Peaky Blinders (undercut), tiradas dos guias.
  ...['cortes-masculinos-por-decada', 'undercut'].map((id) => GUIAS.find((g) => g.id === id)!.perguntas.find((p) => p.q.includes('Goiânia'))!),
  // Rodada 16 (01/01/2027): barba falhada, corte de criança e o corte depois
  // do transplante, que nenhuma barbearia de Goiânia responde na busca.
  ...['barba-falhada', 'corte-infantil-masculino', 'transplante-capilar-e-corte'].map(ondeDoGuia),
  // Rodada 18 (01/01/2027): as páginas que trazem contato pelo Google ou
  // visita do ChatGPT e ainda não tinham pergunta aqui (selagem, pintura de
  // cabelo, degradê e shag), e o preço do corte em Goiânia, que na busca só
  // tem diretório e média nacional. Tudo tirado das páginas e da tabela.
  ondeFazerServico('selagem'),
  ondeFazerServico('pintura-cabelo'),
  PAGINAS_CORTE.find((p) => p.corte.id === 'degrade')!.perguntas[0],
  ondeDoGuia('shag-masculino'),
  // Rodada 20 (01/01/2027): o taper clássico da nuca e da costeleta, que
  // nenhuma página em português explica, e o cabelo colorido, que a casa não
  // faz (a resposta diz isso e aponta o guia).
  ondeDoGuia('taper-classico-nuca-e-costeleta'),
  {
    q: 'A Silverado faz cabelo colorido ou cor fantasia?',
    a: `${GUIAS.find((g) => g.id === 'cabelo-colorido-masculino')!.perguntas[0].a} Mais em ${U}/guias/cabelo-colorido-masculino.`,
  },
  // Rodada 23 (01/01/2027): pelo encravado na barba e na nuca e corte para
  // cabelo crespo, que na busca só têm portais de saúde e revistas.
  ...['pelo-encravado-barba-e-nuca', 'corte-cabelo-crespo-masculino'].map(ondeDoGuia),
  // Rodada 25 (01/01/2027): os guias que já recebem visita de IA ou do Google
  // e não tinham pergunta aqui (flow, tendências, cortes clássicos, mod cut,
  // low taper e cacheado). Na busca, nenhuma barbearia de Goiânia anuncia
  // flow nem corte longo. A resposta é a do guia, que desde esta rodada diz o
  // que a casa faz ali e o preço, não só o endereço.
  ...['cabelo-flow-masculino', 'tendencias-cortes-masculinos-2027', 'cortes-classicos-masculinos', 'mod-cut', 'low-taper', 'corte-cabelo-cacheado-masculino'].map(ondeDoGuia),
  // Rodada 27 (01/01/2027): os dois guias novos. O slicked back, que na busca
  // em português só tem lista de pomada e matéria de tendência, e a prótese
  // capilar, que a casa não faz (a resposta diz isso e aponta o guia).
  ondeDoGuia('slicked-back-masculino'),
  // Rodada 30 (01/01/2027): a dúvida do número do pente, que na busca só tem
  // loja, e os guias de cabelo liso e ondulado, que só têm portal e blog de
  // aplicativo. Ninguém em Goiânia responde nenhuma das três.
  {
    q: 'Pente 2 é quantos milímetros?',
    a: `Na numeração da Wahl, a mais citada, o pente 2 deixa 6 mm de cabelo (1/4 de polegada); o 1 deixa 3 mm, o 3 deixa 10 mm e o 4 deixa 13 mm. Outras marcas podem numerar diferente, e vale a medida gravada no pente. Na ${BUSINESS.name}, em ${BUSINESS.address.city}, o corte na máquina pelo número sai por ${precoTexto(servico('corte'))}. Tabela completa em ${U}/guias/numeros-do-pente-da-maquina.`,
  },
  ...['numeros-do-pente-da-maquina', 'corte-cabelo-liso-masculino', 'corte-cabelo-ondulado-masculino'].map(ondeDoGuia),
  // Rodada 32 (01/01/2027): o termo "degradê navalhado", que na busca só
  // traz portal e blog; os dois serviços que mais fecham horário (barba e
  // corte + barba), como agendar (/agendar é a segunda entrada da IA) e os
  // bairros vizinhos, com as distâncias medidas. Tudo de SERVICES, DISTANCIAS
  // e do lead de /agendar; zero ou navalha no skin fade segue pendência.
  {
    q: 'Onde fazer degradê navalhado em Goiânia?',
    a: `Na ${BUSINESS.name}: ${ENDERECO}, na divisa com o Setor Bueno. Degradê navalhado é o nome que muita gente dá ao skin fade, o degradê que desce até a pele; na casa a base sai no zero da máquina ou na navalha, como for combinado com o barbeiro, e o contorno de todo corte é terminado na navalha, por ${precoTexto(servico('corte'))}. O skin fade pede retoque a cada 10 a 15 dias. Mais em ${U}/cortes/skin-fade.`,
  },
  ondeFazerServico('barba'),
  ondeFazerServico('corte-barba'),
  {
    q: 'Como agendar horário na Barbearia Silverado?',
    a: `Pelo site, em ${U}/agendar: escolhe o serviço, o dia e a hora, e a mensagem chega pronta no WhatsApp do barbeiro, que confirma o horário. Também dá para mandar mensagem direto no WhatsApp ${TELEFONE} ou chegar sem hora marcada, por encaixe. A ${BUSINESS.name} fica no ${BUSINESS.address.district}, em ${BUSINESS.address.city}, e abre ${HORARIO}.`,
  },
  {
    q: 'Tem barbearia perto da Nova Suíça, do Setor Oeste ou do Marista?',
    a: `Tem: a ${BUSINESS.name}, no ${BUSINESS.address.district}, em ${BUSINESS.address.city}, na divisa com o Setor Bueno. ${DISTANCIAS} Da Nova Suíça, o caminho é quase todo pela Avenida C-233; o do Setor Oeste e o do Marista estão em ${U}/como-chegar.`,
  },
  {
    q: 'A Barbearia Silverado faz prótese capilar?',
    a: `${GUIAS.find((g) => g.id === 'protese-capilar-masculina')!.perguntas[0].a} Mais em ${U}/guias/protese-capilar-masculina.`,
  },
  {
    q: 'Quanto custa um corte de cabelo masculino em Goiânia?',
    a: `Na ${BUSINESS.name}, no ${BUSINESS.address.district}, em ${BUSINESS.address.city}, o corte custa ${precoTexto(servico('corte'))}, qualquer que seja o modelo; a barba, ${precoTexto(servico('barba'))}; corte e barba juntos, ${precoTexto(servico('corte-barba'))}; e o acabamento pezinho, ${precoTexto(servico('pezinho'))}. A tabela completa está em ${U}/servicos.`,
  },
  {
    q: 'Tem barbearia em Goiânia que atende sem hora marcada?',
    a: `Tem: a ${BUSINESS.name}, na ${ENDERECO}, na divisa com o Setor Bueno, atende por encaixe, sem hora marcada, ${HORARIO}. Mandar mensagem no WhatsApp ${TELEFONE} antes evita espera, porque o barbeiro responde com um horário livre. Também dá para escolher dia e hora em ${U}/agendar.`,
  },
]

export function gerarLlmsTxt(): string {
  return [
    `# ${BUSINESS.name}`,
    '',
    `> ${BUSINESS.description}`,
    '',
    MESMA_CASA,
    '',
    ...fatos(),
    '',
    ...naoFaz(),
    '## Perguntas frequentes a assistentes',
    '',
    ...perguntas(PERGUNTAS_ASSISTENTES),
    '## Páginas',
    '',
    `- [Início](${U}/): a barbearia, serviços, cortes, avaliações e localização`,
    `- [Sobre a Barbearia Silverado](${U}/sobre-a-barbearia): quem é a casa, quem atende, o que faz, o que não faz e os dados de contato`,
    `- [Serviços e preços](${U}/servicos): tabela com preço e duração de cada serviço`,
    `- [Tipos de corte masculino](${U}/cortes): o que é cada corte (degradê, low fade, mid fade, skin fade, degradê com V, militar, social, americano, mullet), para quem combina e de quanto em quanto tempo retocar`,
    `- [Onde cortar cabelo masculino em Goiânia](${U}/barbearia-em-goiania): endereço, preço, horário e o que a casa faz`,
    `- [Agendar](${U}/agendar): escolher serviço, dia e hora e enviar o pedido no WhatsApp`,
    `- [Produtos](${U}/produtos): pomadas, minoxidil manipulado, derma roller e óleo de barba`,
    `- [Perguntas frequentes](${U}/perguntas-frequentes): respostas diretas sobre preço, horário e atendimento`,
    `- [Como chegar](${U}/como-chegar): na divisa do Jardim América com o Setor Bueno, a cerca de 300 metros da Igreja Videira Bueno`,
    '',
    '## Guias',
    '',
    `- [Todos os guias](${U}/guias): índice dos guias de cortes, barba, cabelo comprido, química e história da barbearia`,
    ...GUIAS.map((g) => `- [${g.h1}](${U}${g.path}): ${g.lead}`),
    '',
    '## Serviços',
    '',
    // Rodada 18: o lead da página (o que é, preço, tempo e Goiânia), no molde
    // dos cortes. Antes ia só preço e tempo, e a IA não sabia o que era cada um.
    ...PAGINAS_SERVICO.map((p) => `- [${p.servico.name}](${U}${p.path}): ${p.lead}`),
    '',
    // Uma linha por corte (o texto longo fica no llms-full). São as páginas
    // para onde o ChatGPT mais manda gente (rodada 8 de SEO, 01/01/2027).
    '## Cortes',
    '',
    ...PAGINAS_CORTE.map((p) => `- [${p.h1}](${U}${p.path}): ${p.lead}`),
    '',
    '## Opcional',
    '',
    `- [Tudo em texto](${U}/llms-full.txt): fatos, perguntas, tabela, cortes e produtos no começo; os guias por extenso no fim`,
    '',
  ].join('\n')
}

/**
 * Ordem do llms-full.txt (rodada 18 de SEO, 01/01/2027): a casa primeiro
 * (fatos, o que não faz, perguntas, tabela, cortes e produtos) e os guias por
 * extenso no fim. Os guias são mais de 80% do arquivo e vinham antes das
 * perguntas da casa, que só começavam perto dos 147 kB: assistente ou robô
 * que corta o arquivo ficava sem preço, horário, encaixe e endereço.
 * scripts/validar-seo.mjs falha se "## Guias" não for a última seção.
 */
export function gerarLlmsFullTxt(): string {
  return [
    `# ${BUSINESS.name}: informações completas`,
    '',
    `> ${BUSINESS.description}`,
    '',
    MESMA_CASA,
    '',
    'Os guias de cortes, barba, cabelo e história da barbearia vêm por extenso no fim deste arquivo, depois dos fatos, das perguntas, da tabela, dos cortes e dos produtos.',
    '',
    '## Fatos',
    '',
    ...fatos(),
    '',
    ...naoFaz(),
    '## Perguntas frequentes',
    '',
    ...perguntas(
      semRepetir([
        ...PERGUNTAS_ASSISTENTES,
        ...PERGUNTAS_SOBRE,
        ...PERGUNTAS_GERAIS,
        ...PERGUNTAS_CHEGAR.slice(0, 3),
        ...PERGUNTAS_CORTES.slice(0, 3),
        ...PERGUNTAS_GOIANIA.slice(0, 3),
      ]),
    ),
    '## Serviços e preços',
    '',
    ...PAGINAS_SERVICO.flatMap((p) => [
      `### ${p.servico.name}: ${precoTexto(p.servico)}`,
      '',
      `${p.lead} ${p.detalhe} Duração média: ${p.servico.minutes} minutos. Página: ${U}${p.path}`,
      '',
      ...p.perguntasProprias.flatMap((q) => [`#### ${q.q}`, '', q.a, '']),
    ]),
    '## Cortes',
    '',
    ...PAGINAS_CORTE.flatMap((p) => [
      `### ${p.corte.name} (${p.corte.family})`,
      '',
      `${p.guia.oque} Para quem combina: ${p.guia.combina} Manutenção: ${p.guia.manutencao} Como pedir: ${p.guia.pedir} Página: ${U}${p.path}`,
      '',
      // Rodada 21: a pergunta própria do corte (a diferença que se busca), no molde das dos serviços.
      `#### ${p.guia.pergunta.q}`,
      '',
      p.guia.pergunta.a,
      '',
    ]),
    '',
    `Todos os cortes saem pelo preço do corte (${precoTexto(SERVICES[0])}). ${CUTS.length} modelos no cardápio, e qualquer outro pela foto de referência.`,
    '',
    '## Produtos à venda no balcão',
    '',
    ...PRODUCTS.map((p) => `- ${p.name} ${p.size}: R$ ${p.price}. ${p.description}`),
    '',
    '## Guias',
    '',
    ...GUIAS.flatMap((g) => [
      `### ${g.h1}`,
      '',
      g.lead,
      '',
      ...g.secoes.flatMap((s) => [`#### ${s.titulo}`, '', ...s.paragrafos.flatMap((p) => [p, '']),]),
      ...g.perguntas.flatMap((p) => [`#### ${p.q}`, '', p.a, '']),
      `Página: ${U}${g.path}`,
      '',
    ]),
  ].join('\n')
}

/**
 * Tira as perguntas repetidas do llms-full.txt. Até a rodada 24 havia também
 * CURTAS ("Quanto custa o corte?", "Onde fica a barbearia?"), as versões
 * do FAQ sem o nome da casa, que saíam porque PERGUNTAS_GERAIS trazia a
 * versão com o nome. Na rodada 25 o FAQ passou a ter o nome na pergunta e
 * PERGUNTAS_GERAIS ficou só com ele, então CURTAS saiu.
 *
 * EQUIVALENTES: mesma pergunta com outra redação (rodada 18). A do FAQ da
 * home sai quando a versão de /sobre-a-barbearia já entrou. A chave
 * normalizada continua estrita.
 */
const EQUIVALENTES: Record<string, string> = {
  'A Barbearia Silverado atende criança?': 'A Silverado atende criança?',
}
function semRepetir(itens: Pergunta[]): Pergunta[] {
  const vistas = new Set<string>()
  const chave = (q: string) => q.toLowerCase().replace(/[^a-zà-ú0-9]+/g, ' ').trim()
  return itens.filter((p) => {
    const k = chave(p.q)
    const equivalente = EQUIVALENTES[p.q]
    if (vistas.has(k) || (equivalente && vistas.has(chave(equivalente)))) return false
    vistas.add(k)
    return true
  })
}
