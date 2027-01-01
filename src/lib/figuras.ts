import manifest from './image-manifest.json' with { type: 'json' }
import { BUSINESS } from './business.ts'

/**
 * Figuras com legenda dentro dos guias e das páginas de serviço.
 *
 * Pedido do Felipe (31/12/2026, _seo-rodadas/PLANO.md): muitas imagens nos
 * cortes, serviços e guias, para o site aparecer no Google Imagens. Cada
 * figura fica perto do texto que a explica, com alt, legenda, ImageObject no
 * JSON-LD e entrada no sitemap de imagens.
 *
 * Duas origens, que nunca se misturam:
 * · `casa: true`: foto de trabalho feito na Silverado (as mesmas de /cortes e
 *   da home). A legenda pode dizer "feito na Barbearia Silverado".
 * · `casa: false`: imagem livre de terceiros (Wikimedia Commons, Pixabay, Pexels ou Wellcome Collection). Alt e
 *   legenda descrevem a cena de forma genérica, com autor e licença, e nunca
 *   sugerem que é trabalho da casa. scripts/validar-seo.mjs barra o build se
 *   uma delas disser "Silverado", "feito na", "nosso" ou "nossa", ou se o
 *   arquivo não estiver em CREDITOS-IMAGENS.md.
 *
 * Importado também pelo vite.config.ts (JSON-LD, sitemap, og:image): nada de
 * `window` aqui.
 */

type Entrada = { widths: number[]; aspect: number; lqip: string }
const IMAGENS = manifest as Record<string, Entrada>

export type Figura = {
  /** Nome base do arquivo em /images, sem extensão nem largura. */
  imagem: string
  alt: string
  legenda: string
  casa: boolean
  /** Só nas imagens livres: quem fez, licença e a página do arquivo na fonte. */
  autor?: string
  /** Texto de crédito (creditText); sem ele, "<autor>, via Wikimedia Commons". */
  credito?: string
  licenca?: { nome: string; url: string }
  fonte?: string
}

/** Largura e altura do maior arquivo gerado (o que vai no JSON-LD e no og:image). */
export function medidas(nome: string): { largura: number; altura: number; aspecto: number } {
  const e = IMAGENS[nome]
  if (!e) throw new Error(`[figuras] "${nome}" não existe no image-manifest.json`)
  const largura = Math.max(...e.widths)
  return { largura, altura: Math.round(largura / e.aspect), aspecto: e.aspect }
}

/** Caminho do WebP na maior largura: é a URL que vai no JSON-LD, no sitemap e no og:image. */
export const caminhoImagem = (nome: string) => `/images/${nome}-${medidas(nome).largura}.webp`

/**
 * Autoria das fotos da casa no ImageObject (rodada 19): creator e
 * copyrightHolder apontam para o HairSalon (#barbearia), que está no JSON-LD
 * de toda página. Sem license nem acquireLicensePage: a casa não licencia as
 * fotos dela.
 */
export const AUTORIA_CASA = {
  creditText: BUSINESS.name,
  creator: { '@id': `${BUSINESS.url}/#barbearia` },
  copyrightHolder: { '@id': `${BUSINESS.url}/#barbearia` },
} as const

/** ImageObject do schema.org para uma figura. */
export function imageObject(f: Figura, id?: string): Record<string, unknown> {
  const { largura, altura } = medidas(f.imagem)
  const base = {
    '@type': 'ImageObject',
    ...(id ? { '@id': id } : {}),
    contentUrl: `${BUSINESS.url}${caminhoImagem(f.imagem)}`,
    width: largura,
    height: altura,
    caption: f.legenda,
  }
  if (f.casa) return { ...base, ...AUTORIA_CASA }
  return {
    ...base,
    creditText: f.credito ?? `${f.autor}, via Wikimedia Commons`,
    ...(f.autor ? { creator: { '@type': 'Person', name: f.autor } } : {}),
    ...(f.licenca ? { license: f.licenca.url } : {}),
    ...(f.fonte ? { acquireLicensePage: f.fonte } : {}),
  }
}

const DOMINIO_PUBLICO = { nome: 'Domínio público', url: 'https://creativecommons.org/publicdomain/mark/1.0/' }
const CC0 = { nome: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' }
const PIXABAY = { nome: 'Licença de conteúdo do Pixabay', url: 'https://pixabay.com/service/license-summary/' }
const PEXELS = { nome: 'Licença Pexels', url: 'https://www.pexels.com/license/' }

/**
 * Foto de trabalho da casa. `legenda` já vem escrita por inteiro; o alt
 * descreve o que aparece na foto.
 */
export const daCasa = (imagem: string, alt: string, legenda: string): Figura => ({ imagem, alt, legenda, casa: true })

/**
 * Imagens livres de terceiros. Cada uma tem a linha dela em
 * CREDITOS-IMAGENS.md, com a URL da fonte e a data em que foi baixada.
 */
export const LIVRES = {
  pompadour: {
    imagem: 'madame-de-pompadour-retrato-boucher-1750',
    alt: 'Retrato de Madame de Pompadour pintado por François Boucher, com o cabelo puxado para trás e preso',
    legenda:
      'Madame de Pompadour em retrato de François Boucher, de 1750. O corte leva o nome dela, mas ela usava o cabelo puxado para trás, sem altura no topo. Pintura em domínio público, via Wikimedia Commons.',
    casa: false,
    autor: 'François Boucher',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:Boucher,_Fran%C3%A7ois_-_Marquise_de_Pompadour_at_the_Toilet-Table.jpg',
  },
  barbeiroMercado: {
    imagem: 'barbeiro-no-mercado-simonet-1897',
    alt: 'Pintura de um barbeiro de turbante atendendo um cliente sentado, no meio de um mercado, com um menino segurando a vasilha',
    legenda:
      '"El barbero del zoco" (o barbeiro do mercado), pintura de Enrique Simonet, de 1897: o barbeiro atende o cliente sentado, no meio da rua, e um menino segura a vasilha ao lado. Domínio público, via Wikimedia Commons.',
    casa: false,
    autor: 'Enrique Simonet',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:Enrique_Simonet_-_El_barbero_del_zoco_-_1897.jpg',
  },
  barbeiroGravura: {
    imagem: 'barbeiro-e-cliente-gravura-1801',
    alt: 'Gravura colorida antiga de um barbeiro levando a bacia de espuma até um cliente ensaboado, sentado de capa',
    legenda:
      '"The Shaver and the Shavee", gravura colorida de Charles Bretherton, de 1801, a partir de desenho de Henry William Bunbury: o barbeiro leva a bacia de espuma até o cliente, já ensaboado para a navalha. Wellcome Collection, CC BY 4.0, via Wikimedia Commons.',
    casa: false,
    autor: 'Charles Bretherton',
    credito: 'Charles Bretherton, a partir de Henry William Bunbury. Wellcome Collection, CC BY 4.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:A_barber_getting_ready_to_shave_the_face_of_a_seated_custome_Wellcome_V0019707.jpg',
  },
  barbeirosCirurgioes: {
    imagem: 'henrique-viii-e-os-barbeiros-cirurgioes-holbein-1543',
    alt: 'Pintura antiga do rei Henrique VIII sentado no trono, entregando um documento a barbeiros e cirurgiões ajoelhados de toga escura',
    legenda:
      '"Henrique VIII e os barbeiros-cirurgiões", painel começado por Hans Holbein, o Jovem, por volta de 1543 e completado por outros pintores: foi encomendado para lembrar a carta real de 1540 que uniu barbeiros e cirurgiões numa só companhia em Londres. Domínio público, via Wikimedia Commons.',
    casa: false,
    autor: 'Hans Holbein, o Jovem',
    credito: 'Hans Holbein, o Jovem, com acréscimos de outros pintores. Domínio público, via Wikimedia Commons',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:Henry_VIII_and_the_Barber_Surgeons,_by_Hans_Holbein_the_Younger,_Richard_Greenbury,_and_others.jpg',
  },
  posteListrado: {
    imagem: 'poste-de-barbeiro-listrado',
    alt: 'Poste de barbeiro com listras em espiral vermelhas, brancas e azuis e pontas douradas, preso na fachada de uma casa de madeira',
    legenda:
      'Poste de barbeiro com a espiral vermelha, branca e azul e as pontas douradas, do acervo do Museu de Auckland, na Nova Zelândia. Foto: Auckland Museum, CC BY 4.0, recortada embaixo, via Wikimedia Commons.',
    casa: false,
    credito: 'Auckland Museum, CC BY 4.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Barber%27s_pole_(AM_615460).jpg',
  },
  afiacaoNavalha: {
    imagem: 'afiacao-da-navalha-na-pedra-ilustracao-1895',
    alt: 'Ilustração antiga de duas mãos passando a lâmina de uma navalha aberta sobre uma pedra de afiar, com setas marcando o movimento',
    legenda:
      'Navalha aberta sendo afiada na pedra, em ilustração do livro "Essay on barbers\' razors, razor hones, razor strops and razor honing", de Napoleon Le Blanc, publicado nos Estados Unidos em 1895. Sem restrição de direitos conhecida, via Wikimedia Commons.',
    casa: false,
    credito: 'Ilustração do livro de Napoleon Le Blanc (1895), Internet Archive Book Images, via Wikimedia Commons',
    licenca: { nome: 'Sem restrição de direitos conhecida', url: 'https://www.flickr.com/commons/usage/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Image_from_page_20_of_%22Essay_on_barbers%27_razors,_razor_hones,_razor_strops_and_razor_honing_..%22_(1895)_(14581593297).jpg',
  },
  vanDyck: {
    imagem: 'autorretrato-van-dyck-girassol-1633',
    alt: 'Pintura de um homem de cabelo comprido e ondulado, bigode com as pontas para cima e um tufo curto no queixo, de roupa vermelha, apontando para um girassol',
    legenda:
      '"Autorretrato com girassol", de Anthony van Dyck, pintado depois de 1633: o bigode com as pontas para cima e um tufo curto no queixo, sem ligação entre os dois, no estilo de barba que hoje leva o nome dele. Domínio público, via Wikimedia Commons.',
    casa: false,
    autor: 'Anthony van Dyck',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:Anthony_van_Dyck_-_Self-portrait_with_a_Sunflower.jpg',
  },
  // Rodada 12 (01/01/2027): fotos de objeto do Pixabay, sem rosto, sem marca
  // legível e sem salão identificável. Licença Pixabay: uso comercial livre,
  // sem exigir crédito; o crédito vai na legenda assim mesmo.
  tesourasEstojo: {
    imagem: 'tesouras-e-pentes-de-barbeiro-no-estojo',
    alt: 'Várias tesouras de cabelo, uma tesoura de desbaste e dois pentes num estojo de couro, sobre um fundo amarelo',
    legenda:
      'Tesouras de corte, uma tesoura de desbaste de dentes largos no alto e dois pentes, num estojo de barbeiro. Corte com franja e camadas sai quase todo nessas ferramentas, mecha por mecha. Foto: jackmac34, licença Pixabay, via Pixabay.',
    casa: false,
    autor: 'jackmac34',
    credito: 'jackmac34, licença Pixabay, via Pixabay',
    licenca: PIXABAY,
    fonte: 'https://pixabay.com/photos/hairdresser-scissors-combs-1098831/',
  },
  tesouraPente: {
    imagem: 'tesoura-e-pente-de-cabelo',
    alt: 'Tesoura de cabelo aberta e um pente amarelo de dentes finos e largos, lado a lado sobre um fundo preto',
    legenda:
      'Tesoura e pente, as duas ferramentas do aparo de quem está deixando o cabelo crescer: o pente levanta a mecha e a tesoura tira só a ponta que passou. Foto: sille23, licença Pixabay, via Pixabay.',
    casa: false,
    autor: 'sille23',
    credito: 'sille23, licença Pixabay, via Pixabay',
    licenca: PIXABAY,
    fonte: 'https://pixabay.com/photos/hairdresser-scissors-comb-3544037/',
  },
  tesourasPenduradas: {
    imagem: 'tesouras-de-barbeiro-penduradas-no-estojo',
    alt: 'Tesouras de cabelo de aço penduradas em alças elásticas de um estojo preto, com um pincel de barba desfocado na frente',
    legenda:
      'Tesouras de cabelo guardadas no estojo, uma em cada alça. São elas que entram no aparo de lateral, nuca e pontas e, do terceiro mês em diante, nas camadas. Foto: wal_172619, licença Pixabay, via Pixabay.',
    casa: false,
    autor: 'wal_172619',
    credito: 'wal_172619, licença Pixabay, via Pixabay',
    licenca: PIXABAY,
    fonte: 'https://pixabay.com/photos/shear-hairdresser-barber-haircut-7576856/',
  },
  grisalhoTesoura: {
    imagem: 'cabelo-grisalho-curto-aparado-com-tesoura-e-pente',
    alt: 'Cabelo masculino curto e grisalho visto de trás e de cima, com um pente azul levantando os fios do topo e a tesoura cortando por cima do pente',
    legenda:
      'Cabelo curto e grisalho aparado com tesoura sobre o pente: o pente levanta os fios do topo e a tesoura acerta a altura. Grisalho também pede corte em dia. Foto: Engin Akyurt, licença Pixabay, via Pixabay.',
    casa: false,
    autor: 'Engin Akyurt',
    credito: 'Engin Akyurt, licença Pixabay, via Pixabay',
    licenca: PIXABAY,
    fonte: 'https://pixabay.com/photos/male-hair-cutting-comb-scissors-4541760/',
  },
  // Rodada 13 (01/01/2027): Wikimedia Commons. As duas licenças pedem crédito
  // (CC BY 3.0 e CC BY-SA 4.0), que vai na legenda. Sem rosto e sem marca: a
  // foto da máquina de permanente foi recortada para tirar o rosto da modelo e
  // o nome do fabricante impresso no anúncio.
  maquinaManual: {
    imagem: 'maquina-manual-de-cortar-cabelo',
    alt: 'Máquina manual de cortar cabelo, cromada, com o pente de lâminas na ponta e dois cabos de apertar, sobre um pano claro',
    legenda:
      'Máquina manual de cortar cabelo: a cada aperto dos cabos, uma lâmina em pente desliza sobre a outra e corta o fio que ficou entre os dentes. Com o tempo, a máquina elétrica tomou o lugar dela em muitos países. Foto: Lemur12, CC BY 3.0, via Wikimedia Commons.',
    casa: false,
    autor: 'Lemur12',
    credito: 'Lemur12, CC BY 3.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Manual_hair_clippers.JPG',
  },
  maquinaPermanente: {
    imagem: 'maquina-de-permanente-1923',
    alt: 'Foto antiga em preto e branco de uma máquina de permanente: um lustre de metal com dezenas de fios pendurados, cada um com um aquecedor em forma de tubo na ponta',
    legenda:
      'Máquina de permanente de 1923, com 22 aquecedores em forma de tubo pendurados pelos fios num lustre: cada mecha era enrolada e aquecida dentro de um deles. O permanente moderno é químico e dispensa a máquina. Foto: Louis Calvete, CC BY-SA 4.0, recortada, via Wikimedia Commons.',
    casa: false,
    autor: 'Louis Calvete',
    credito: 'Louis Calvete, CC BY-SA 4.0, recortada, via Wikimedia Commons',
    licenca: { nome: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Icall_Machine_1920.jpg',
  },
  // Rodada 19 (01/01/2027): Wikimedia Commons, fotos de objeto e de ambiente,
  // sem rosto e sem marca em destaque (a foto do salão de 1960 foi recortada à
  // esquerda para tirar um cartaz de propaganda com o rosto de uma modelo).
  // Domínio público e CC0 sem crédito obrigatório (vai assim mesmo); CC BY 2.0,
  // CC BY-SA 3.0 e 4.0 com autor e licença na legenda.
  baciaNavalha: {
    imagem: 'bacia-de-barbear-seculo-19-e-navalha',
    alt: 'Bacia de barbear de louça branca com flores pintadas, uma navalha aberta de cabo escuro e um assentador de couro com cabo de madeira, sobre uma mesa antiga',
    legenda:
      'Bacia de barbear de faiança e assentador de couro do século 19, com uma navalha da primeira metade do século 20, numa exposição em Bad Schussenried, na Alemanha. O recorte na borda da bacia é onde ela encosta no pescoço. Domínio público, recortada, via Wikimedia Commons.',
    casa: false,
    autor: 'AustinTowers',
    credito: 'AustinTowers, domínio público, recortada, via Wikimedia Commons',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:259_Rasierbecken_und_Rasiermesser_19Jh.jpg',
  },
  navalhaAberta: {
    imagem: 'navalha-de-barbear-aberta',
    alt: 'Navalha de barbear aberta, com a lâmina de aço polido e o cabo cor de âmbar, sobre um fundo claro',
    legenda:
      'Navalha aberta: a lâmina de aço gira no pino e, fechada, fica guardada dentro do cabo. É essa lâmina que se afia na pedra e se acerta no couro. Foto: Dr.K., CC BY-SA 3.0, via Wikimedia Commons.',
    casa: false,
    autor: 'Dr.K.',
    credito: 'Dr.K., CC BY-SA 3.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:No_name_straight_razor.JPG',
  },
  salao1960: {
    imagem: 'salao-de-cabeleireiro-de-1960-em-museu',
    alt: 'Salão de cabeleireiro dos anos 1960 montado num museu: cadeira giratória verde-água, pias de louça, secadores de capacete e uma cadeira de madeira na frente',
    legenda:
      'Salão de cabeleireiro de 1960 remontado no museu Auto & Uhrenwelt, em Schramberg, na Alemanha: cadeira giratória estofada, pias de louça verde-água, secadores de capacete e espelhos largos. Foto: Alf van Beem, CC0, recortada, via Wikimedia Commons.',
    casa: false,
    autor: 'Alf van Beem',
    credito: 'Alf van Beem, CC0, recortada, via Wikimedia Commons',
    licenca: CC0,
    fonte: 'https://commons.wikimedia.org/wiki/File:1960_Friseursalon,_Auto_%26_Uhrenwelt_Schramberg_museum_bild_1.JPG',
  },
  maquinaMetal: {
    imagem: 'maquina-de-cortar-cabelo-manual-sem-marca',
    alt: 'Máquina manual de cortar cabelo, de metal e sem marca, com os dois cabos abertos e o pente de lâminas na ponta, sobre um feltro verde',
    legenda:
      'Máquina manual de cortar cabelo, de metal e sem marca: corta no aperto dos cabos, sem motor. O buzz cut de hoje sai da máquina elétrica, com o pente de encaixe que define a altura, do 1 ao 4. Foto: Andy Mabbett, CC BY-SA 4.0, via Wikimedia Commons.',
    casa: false,
    autor: 'Andy Mabbett',
    credito: 'Andy Mabbett, CC BY-SA 4.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Unbranded_hair_clippers_-_Andy_Mabbett_-_01.JPG',
  },
  toucaLuzes: {
    imagem: 'touca-de-luzes-e-agulha-puxando-mechas',
    alt: 'Mãos puxando mechas finas de cabelo pelos furos de uma touca de silicone transparente, com uma agulha de metal',
    legenda:
      'Touca de silicone furada e agulha de metal: a agulha puxa mechas finas pelos furos, e só elas recebem o descolorante. É um dos jeitos de fazer luzes, serviço que fica fora da casa. Foto: Mostafa Meraji, CC0, via Wikimedia Commons.',
    casa: false,
    autor: 'Mostafa Meraji',
    credito: 'Mostafa Meraji, CC0, via Wikimedia Commons',
    licenca: CC0,
    fonte: 'https://commons.wikimedia.org/wiki/File:Hair_coloring,_Barbershop_From_Iran_10.jpg',
  },
  pincelTinta: {
    imagem: 'pincel-de-tinta-e-mecha-de-cabelo',
    alt: 'Pincel preto de aplicar tinta e descolorante, de cerdas largas e cabo fino em ponta, encostado numa mecha de cabelo acobreado sobre mármore e fundo preto',
    legenda:
      'Pincel de aplicar tinta e descolorante: as cerdas largas espalham a mistura no fio, e o cabo fino em ponta separa as mechas. Foto: geehairimages, CC BY 2.0, via Wikimedia Commons.',
    casa: false,
    autor: 'geehairimages',
    credito: 'geehairimages, CC BY 2.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY 2.0', url: 'https://creativecommons.org/licenses/by/2.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Tinting_Brush_for_Dying_Hair.jpg',
  },
  // Rodada 20 (01/01/2027): Wikimedia Commons. A ilustração de 1906 é de um
  // manual de escola de barbeiros (desenho, sem pessoa real), recortada em
  // cima para tirar o cabeçalho das páginas. A foto da tinta roxa não tem
  // rosto nem marca (só cabelo descolorido e a mão de luva), recortada no
  // trecho da tinta.
  fullCrownHalfCrown: {
    imagem: 'corte-full-crown-e-half-crown-ilustracao-1906',
    alt: 'Duas ilustrações antigas de perfil de homem de bigode: à esquerda, a lateral e a nuca curtas na máquina até perto do alto da cabeça; à direita, a máquina só na parte de baixo e o cabelo mais comprido em cima da orelha',
    legenda:
      'Ilustrações de um manual de instrução da Robinson System of Barber Colleges, rede de escolas de barbeiros, de 1906: à esquerda, o corte na máquina, chamado "full crown", com a lateral curta quase até o alto da cabeça; à direita, o "half crown", em que a máquina sai do cabelo no meio do caminho. Domínio público, recortada, via Wikimedia Commons.',
    casa: false,
    autor: 'Robinson System of Barber Colleges',
    credito: 'Robinson System of Barber Colleges (1906), domínio público, recortada, via Wikimedia Commons',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:Half_vs_full_crown.png',
  },
  tintaRoxa: {
    imagem: 'tinta-roxa-em-cabelo-descolorido',
    alt: 'Mão de luva segurando mechas de cabelo loiro descolorido, com dois pontos de tinta roxa escura passados no meio dos fios',
    legenda:
      'Tinta roxa passada no cabelo já descolorido e seco, com a mão de luva. O fundo amarelado do fio clareado aparece em volta da tinta: quando a descoloração não clareia o bastante, esse fundo pode sujar a cor, principalmente o rosa, o azul e o verde. Foto: WhatamIdoing, CC BY-SA 4.0, recortada, via Wikimedia Commons.',
    casa: false,
    autor: 'WhatamIdoing',
    credito: 'WhatamIdoing, CC BY-SA 4.0, recortada, via Wikimedia Commons',
    licenca: { nome: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Dyeing_hair_purple.png',
  },
  // Rodada 23 (01/01/2027). Objetos sem marca legível e escultura antiga, sem
  // pessoa real e sem foto de pele.
  aparelhoPincelCaneca: {
    imagem: 'aparelho-de-barbear-pincel-e-caneca-de-espuma',
    alt: 'Aparelho de barbear de metal com lâmina, pincel de cerdas com cabo de madeira e caneca branca com sabão de barbear espumado, sobre fundo branco',
    legenda:
      'Aparelho de barbear de lâmina, pincel e caneca com o sabão de barbear já espumado. Foto: Hustvedt, CC BY-SA 3.0, via Wikimedia Commons.',
    casa: false,
    autor: 'Hustvedt',
    credito: 'Hustvedt, CC BY-SA 3.0, via Wikimedia Commons',
    licenca: { nome: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
    fonte: 'https://commons.wikimedia.org/wiki/File:Safety_razor_shaving_kit.jpg',
  },
  bustoAugusto: {
    imagem: 'corte-cesar-busto-de-augusto-gliptoteca-munique',
    alt: 'Busto romano de mármore do imperador Augusto, com a franja curta penteada para a frente sobre a testa e uma coroa de folhas no cabelo',
    legenda:
      'Busto do imperador Augusto com a coroa cívica, de folhas de carvalho, do tempo do reinado dele, na Gliptoteca de Munique (o chamado "Augusto Bevilacqua"). O corte César leva o nome dele porque as imagens de Augusto mostram o cabelo assim, com a franja curta para a frente. Foto: Bibi Saint-Pol, domínio público, recortada, via Wikimedia Commons.',
    casa: false,
    autor: 'Bibi Saint-Pol',
    credito: 'Bibi Saint-Pol, domínio público, recortada, via Wikimedia Commons',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://commons.wikimedia.org/wiki/File:Augustus_Bevilacqua_Glyptothek_Munich_317.jpg',
  },
  // Rodada 26 (01/01/2027): micrografias do fio de cabelo da Wellcome
  // Collection (CC BY 4.0, licença conferida na API do catálogo), baixadas
  // pelo IIIF. São ilustração técnica do fio, sem pessoa e sem cabelo tratado:
  // não vão contra a decisão das rodadas 5, 12 e 19 (foto de banco de química
  // pareceria resultado). As legendas só dizem o que a fonte diz; nada de
  // "fecha" ou "preenche a cutícula".
  fioMicroscopio: {
    imagem: 'fio-de-cabelo-no-microscopio-eletronico-cuticula',
    alt: 'Fio de cabelo humano visto no microscópio eletrônico de varredura, com as escamas da cutícula sobrepostas na superfície',
    legenda:
      'Fio de cabelo humano no microscópio eletrônico de varredura, em aumento de cerca de 750 vezes: a camada de fora, a cutícula, é feita de escamas sobrepostas. O fio tem cerca de 95 micrômetros de largura. Foto: Lauren Holden, Wellcome Collection, CC BY 4.0.',
    casa: false,
    autor: 'Lauren Holden',
    credito: 'Lauren Holden, Wellcome Collection, CC BY 4.0',
    licenca: { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    fonte: 'https://wellcomecollection.org/works/aguhenyw',
  },
  fioCorFalsa: {
    imagem: 'fio-de-cabelo-humano-cuticula-microscopio-cor-falsa',
    alt: 'Fio de cabelo humano em laranja sobre fundo verde, imagem de microscópio eletrônico colorida, com as bordas das escamas da cutícula marcadas ao longo do fio',
    legenda:
      'Superfície de um fio de cabelo humano no microscópio eletrônico de varredura, em cor falsa (o microscópio não registra cor, ela é acrescentada depois): as bordas das escamas da cutícula aparecem como linhas finas ao longo do fio. Foto: David Gregory e Debbie Marshall, Wellcome Collection, CC BY 4.0.',
    casa: false,
    autor: 'David Gregory e Debbie Marshall',
    credito: 'David Gregory e Debbie Marshall, Wellcome Collection, CC BY 4.0',
    licenca: { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    fonte: 'https://wellcomecollection.org/works/sxpwwms7',
  },
  // Rodada 26 (01/01/2027): fotos de ferramenta do Pexels (licença Pexels:
  // uso comercial livre, sem exigir crédito; o crédito vai na legenda assim
  // mesmo), sem rosto, sem marca legível e sem salão identificável. As
  // navalhas são de lâmina trocável: a legenda não diz que a casa usa
  // navalhete (pergunta em aberto ao Lucas).
  tesouraToalha: {
    imagem: 'tesoura-de-corte-e-pente-sobre-toalha',
    alt: 'Tesoura de corte de cabelo com anéis azul-esverdeados e um pente preto de dentes finos sobre uma toalha branca',
    legenda:
      'Tesoura de corte e pente de dentes finos, as duas ferramentas do corte na tesoura: o pente separa a mecha e a tesoura acerta o comprimento dela, uma de cada vez. Foto: Cleber wendder Nascimento, licença Pexels, via Pexels.',
    casa: false,
    autor: 'Cleber wendder Nascimento',
    credito: 'Cleber wendder Nascimento, licença Pexels, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/a-pair-of-scissors-and-a-comb-7465903/',
  },
  navalhaTesouraPente: {
    imagem: 'navalha-tesoura-e-pente-sobre-pano-preto',
    alt: 'Navalha de lâmina trocável com cabo dourado aberta, uma tesoura de ponta fina e um pente claro sobre um pano preto',
    legenda:
      'Navalha de lâmina trocável, tesoura e pente sobre um pano preto: a tesoura e o pente fazem quase todo o corte clássico, e a navalha fecha a nuca e o contorno. Foto: RDNE Stock project, licença Pexels, via Pexels.',
    casa: false,
    autor: 'RDNE Stock project',
    credito: 'RDNE Stock project, licença Pexels, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/barber-tools-on-a-black-cloth-7697490/',
  },
  navalhaMadeira: {
    imagem: 'navalha-de-lamina-trocavel-cabo-de-madeira',
    alt: 'Navalha de lâmina trocável aberta, com cabo de madeira escura e o suporte da lâmina em metal claro, sobre uma bancada cinza',
    legenda:
      'Navalha de lâmina trocável com cabo de madeira: é uma navalha aberta em que a lâmina descartável entra num suporte de metal, no lugar do fio afiado na pedra. Foto: Erik Mclean, licença Pexels, via Pexels.',
    casa: false,
    autor: 'Erik Mclean',
    credito: 'Erik Mclean, licença Pexels, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/a-sharp-straight-razor-9456810/',
  },
  // Rodada 27 (01/01/2027). Prancha da Encyclopédie na Wellcome Collection
  // (V0019611EL, marca de domínio público, conferida na API do catálogo),
  // recortada na parte de cima (figuras 1 a 9), para a imagem não passar de
  // 280 kB em 1280 px. O retrato de Rudolph Valentino (Bain News Service,
  // domínio público) ficou de fora: pessoa famosa num site comercial, mesma
  // decisão das fotos de Elvis Presley e Jack Kerouac (CREDITOS-IMAGENS.md).
  perucasEnciclopedia: {
    imagem: 'perucas-prancha-perruquier-barbier-enciclopedia-1762',
    alt: 'Gravura antiga com perucas do século 18 numeradas, umas vistas por dentro, com a trama da base aparente, e outras por trás, com cachos, rabichos e um saco de laço para o cabelo',
    legenda:
      'Parte de cima da prancha VII de "Perruquier Barbier, Perruques", da Encyclopédie de Diderot e d\'Alembert: perucas do século 18 vistas por dentro, com a trama da base em que o cabelo é preso, e por trás, com cachos e rabichos. Gravura de Robert Bénard a partir de desenho de Lucotte, datada de 1762 no catálogo. Wellcome Collection, domínio público, recortada.',
    casa: false,
    autor: 'Robert Bénard',
    credito: 'Robert Bénard, a partir de J. R. Lucotte. Wellcome Collection, domínio público',
    licenca: DOMINIO_PUBLICO,
    fonte: 'https://wellcomecollection.org/works/jp8qjpja',
  },
  // Rodada 33 (01/01/2027): material de pintura e cera do Pexels (licença
  // Pexels), só objetos, sem pessoa, sem cabelo tratado e sem marca legível
  // (o relevo no fundo da tigela é numeração do molde). As fotos da tigela
  // foram recortadas de 2:3 para 4:5. Nada de cor de tinta na legenda (cor
  // fantasia é pendência do Lucas), nada de "usado na casa". E duas
  // micrografias da Wellcome Collection (CC BY 4.0, licença conferida na API
  // do catálogo), no mesmo caminho das da rodada 26: sem "fecha", "repõe" ou
  // "preenche".
  pinturaCabelo: {
    imagem: 'tigela-pincel-e-pente-para-tinta-de-cabelo',
    alt: 'Tigela preta, pincel de tinta e pente fino sobre mármore claro, material para pintura de cabelo',
    legenda:
      'Tigela, pincel e pente: a tinta é preparada na tigela e passada no fio com o pincel, e o pente separa as mechas. Foto: Nataliya Vaitkevich, licença Pexels, recortada, via Pexels.',
    casa: false,
    autor: 'Nataliya Vaitkevich',
    credito: 'Nataliya Vaitkevich, licença Pexels, recortada, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/black-hair-coloring-supplies-8468135/',
  },
  pinturaBarba: {
    imagem: 'pincel-de-tinta-tigela-e-pente-sobre-marmore',
    alt: 'Pincel de tinta de cerdas pretas, pente fino e tigela preta de mistura vistos de perto sobre mármore claro',
    legenda:
      'Pincel de tinta, pente fino e tigela de mistura: o material da pintura com tinta, que na barba cobre o branco e disfarça as falhas. Foto: Nataliya Vaitkevich, licença Pexels, recortada, via Pexels.',
    casa: false,
    autor: 'Nataliya Vaitkevich',
    credito: 'Nataliya Vaitkevich, licença Pexels, recortada, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/equipment-for-dyeing-hair-8468131/',
  },
  pinturaBarbaCabelo: {
    imagem: 'tigela-pinceis-e-presilhas-para-pintura-de-cabelo',
    alt: 'Tigela preta, dois pincéis de tinta, duas presilhas de separar mecha e uma escova redonda sobre uma superfície clara',
    legenda:
      'Tigela de mistura, dois pincéis de tinta, presilhas de separar mecha e escova redonda. Quando barba e cabelo são pintados na mesma sessão, a cor sai igualada nos dois. Foto: Nataliya Vaitkevich, licença Pexels, recortada, via Pexels.',
    casa: false,
    autor: 'Nataliya Vaitkevich',
    credito: 'Nataliya Vaitkevich, licença Pexels, recortada, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/black-hair-coloring-supplies-on-white-surface-8468139/',
  },
  ceraPerolas: {
    imagem: 'cera-depilatoria-em-perolas',
    alt: 'Cera depilatória rosa em pérolas, espalhada sobre um fundo claro',
    legenda:
      'Cera depilatória em pérolas, do tipo que é aquecida até derreter antes de ir na pele. Foto: Irina P, licença Pexels, via Pexels.',
    casa: false,
    autor: 'Irina P',
    credito: 'Irina P, licença Pexels, via Pexels',
    licenca: PEXELS,
    fonte: 'https://www.pexels.com/photo/pink-hard-wax-beads-for-hair-removal-15577126/',
  },
  fioCorRealcada: {
    imagem: 'fio-de-cabelo-microscopio-eletronico-cor-realcada',
    alt: 'Superfície de um fio de cabelo humano no microscópio eletrônico, em laranja sobre fundo verde-azulado, com as bordas irregulares da cutícula',
    legenda:
      'Fio de cabelo humano no microscópio eletrônico de varredura, em cor realçada (a imagem sai em tons de cinza e a cor é acrescentada depois). O que aparece por fora é a cutícula, a camada mais externa do fio. Foto: Liz Hirst, Medical Research Council, CC BY 4.0, via Wellcome Collection.',
    casa: false,
    autor: 'Liz Hirst',
    credito: 'Liz Hirst, Medical Research Council, CC BY 4.0, via Wellcome Collection',
    licenca: { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    fonte: 'https://wellcomecollection.org/works/ed876hdk',
  },
  pontaDupla: {
    imagem: 'ponta-dupla-de-fio-de-cabelo-microscopio-eletronico',
    alt: 'Ponta dupla de um fio de cabelo humano vista no microscópio eletrônico, aberta em lascas, sobre fundo azul-esverdeado',
    legenda:
      'Ponta dupla de um fio de cabelo no microscópio eletrônico de varredura, em cor realçada: a camada de fora, a cutícula, envolve o córtex, que aparece aberto em lascas na ponta. Foto: Liz Hirst, Medical Research Council, CC BY 4.0, via Wellcome Collection.',
    casa: false,
    autor: 'Liz Hirst',
    credito: 'Liz Hirst, Medical Research Council, CC BY 4.0, via Wellcome Collection',
    licenca: { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    fonte: 'https://wellcomecollection.org/works/y6fg945c',
  },
} satisfies Record<string, Figura>

/**
 * Rodada 26: ilustração feita para o site (desenho geométrico, sem pessoa e
 * sem IA), tratada como imagem da casa (AUTORIA_CASA no JSON-LD). Não é foto
 * de corte: a legenda não diz "feito na".
 */
export const ILUSTRACOES = {
  formatosDeRosto: daCasa(
    'formatos-de-rosto-masculino-esquema',
    'Esquema com os formatos de rosto masculino: redondo, quadrado, comprido e oval, em contornos claros sobre fundo escuro',
    'Os formatos de rosto citados neste guia, em esquema: redondo, quadrado, comprido e oval. Ilustração da Barbearia Silverado.',
  ),
  // Rodada 30 (01/01/2027): a tabela dos pentes pela numeração da Wahl (tabela
  // de comprimentos da marca) e os 4 tipos de fio, desenhados para o site.
  pentesEmMm: daCasa(
    'numeros-do-pente-da-maquina-tabela-mm',
    'Tabela dos números do pente da máquina de cortar cabelo em milímetros: sem pente menos de 1 mm, pente meio 1,5 mm, pente 1 3 mm, 2 6 mm, 3 10 mm, 4 13 mm, 5 16 mm, 6 19 mm, 7 22 mm e 8 25 mm, em barras sobre fundo escuro',
    'Numeração de pentes mais citada, a da Wahl, em milímetros e polegadas, com a lâmina sem pente em cima. Outras marcas podem variar. Ilustração da Barbearia Silverado.',
  ),
  tiposDeFio: daCasa(
    'tipos-de-fio-liso-ondulado-cacheado-crespo-esquema',
    'Esquema dos quatro tipos de fio de cabelo: liso em linhas retas, ondulado em ondas largas, cacheado em ondas fechadas em S e crespo em espirais miúdas, em traço claro sobre fundo escuro',
    'Os quatro tipos de fio, em esquema: liso, ondulado, cacheado e crespo. A onda vai fechando de um para o outro. Ilustração da Barbearia Silverado.',
  ),
  // Rodada 33 (01/01/2027): cabeça de perfil só em contorno, com a orelha e sem
  // olhos nem boca, no estilo dos formatos de rosto. Cada desenho mostra só o
  // que o texto da seção já diz (alturas de "Pela altura" nos tipos de
  // degradê, "Taper ou fade" no low taper, e o DETALHE do pezinho).
  alturasDegrade: daCasa(
    'alturas-do-degrade-low-mid-high-esquema',
    'Esquema de perfil de cabeça masculina com as três alturas do degradê: low fade logo acima da orelha, mid fade na altura das têmporas e high fade perto da curva da cabeça',
    'As três alturas do degradê, em esquema: o low fade termina logo acima da orelha e na nuca, o mid fade na altura das têmporas e o high fade perto da curva da cabeça. Ilustração da Barbearia Silverado.',
  ),
  taperFade: daCasa(
    'diferenca-taper-e-fade-esquema',
    'Esquema com duas cabeças masculinas de perfil: no fade a faixa curta dá a volta por cima da orelha, da costeleta à nuca; no taper ela fica só na costeleta e na nuca',
    'A diferença entre taper e fade, em esquema: no fade a parte curta dá a volta na cabeça, por cima da orelha; no taper ela aparece só na costeleta e na nuca, e a lateral em volta da orelha continua com cabelo. Ilustração da Barbearia Silverado.',
  ),
  contornoPezinho: daCasa(
    'contorno-do-pezinho-nuca-lateral-costeleta-esquema',
    'Esquema de cabeça masculina de perfil e de costas com o contorno do pezinho marcado na costeleta, em volta da orelha e na nuca',
    'As três partes do contorno que o pezinho refaz, em esquema: a costeleta, a lateral em volta da orelha e a nuca. Ilustração da Barbearia Silverado.',
  ),
} satisfies Record<string, Figura>

/**
 * Rodada 33: imagens em ILUSTRACOES. Elas são da casa (AUTORIA_CASA), mas não
 * são foto de trabalho: em serviço, não viram a prévia de link (routes.ts),
 * que continua o /og.jpg, como nas imagens livres.
 */
export const eIlustracao = (f: Figura) => Object.values(ILUSTRACOES).some((i) => i.imagem === f.imagem)
