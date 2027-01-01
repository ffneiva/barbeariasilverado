/**
 * Pipeline de imagens: assets-src/*.jpg → public/images/*.{avif,webp,jpg}
 *
 * Roda no pré-commit do desenvolvedor, não no CI: o resultado é versionado em
 * public/images para que o build do GitHub Actions continue sendo só `vite build`
 * (sem sharp, que é uma dependência binária pesada e lenta em runner frio).
 *
 *   npm run assets
 */
import sharp from 'sharp'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const SRC = path.resolve(import.meta.dirname, '../assets-src')
const OUT = path.resolve(import.meta.dirname, '../public/images')

/**
 * Larguras geradas por imagem, por finalidade.
 *
 * `quality` é a base do WebP (quality + 8) e do JPG (quality + 12); `avif` é a
 * qualidade própria do AVIF. Até a rodada 15 de SEO (01/01/2027) o AVIF usava
 * a mesma `quality`, e no sharp isso fica perto do sem perda: 61 dos 69 AVIF
 * saíam de 1% a 38% MAIORES que o WebP da mesma largura, e é o AVIF que o
 * navegador baixa (vem primeiro no <picture>). Os valores abaixo saíram de uma
 * varredura nas 69 larguras (46, 50, 52 e 55), medindo o PSNR de cada
 * arquivo contra a imagem original redimensionada: é a menor qualidade de
 * cada perfil que não fica mais de 0,5 dB abaixo do WebP em nenhuma imagem
 * (cortes: 50 ficava até 0,84 dB abaixo, 52 fica no mínimo 0,12 dB acima).
 * O WebP e o JPG não mudaram (mesmos bytes).
 */
const PROFILES = {
  cut: { widths: [640, 960, 1280], quality: 62, avif: 52 },
  hero: { widths: [960, 1440, 1920], quality: 60, avif: 48 },
  // A textura de couro entra a 18–28% de opacidade sobre um fundo quase preto:
  // detalhe nenhum sobrevive a isso. Comprimir forte é literalmente invisível e
  // derruba o maior asset do caminho crítico de 268 kB para ~26 kB.
  // O AVIF dela já era 30 e fica como estava (os mesmos bytes), sem a
  // conferência de PSNR: perder nitidez aqui é de propósito.
  texture: { widths: [960, 1280], quality: 30, avif: 30, semPsnr: true },
  // O card de produto pede 22rem no desktop e uma miniatura de 5rem no celular
  // (ver o `sizes` em sections/Products.tsx). 720px cobre 352 CSS px em telas
  // de densidade dupla; qualquer coisa acima disso é peso que ninguém vê.
  product: { widths: [400, 720], quality: 62, avif: 48 },
  // Imagens livres (Wikimedia Commons e Pixabay) que ilustram os guias: a figura ocupa
  // a coluna do texto, então 1280 cobre a tela de densidade dupla e 640 o
  // celular. Fonte, autor e licença de cada uma em CREDITOS-IMAGENS.md.
  livre: { widths: [640, 1280], quality: 62, avif: 50 },
  // Rodada 27: gravura em metal com muita hachura (a prancha de perucas da
  // Encyclopédie). No AVIF 50 as linhas finas perdiam mais de 0,5 dB para o
  // WebP; o AVIF começa mais alto e desce de 2 em 2 até caber abaixo de 90%
  // do WebP, como nas outras.
  gravura: { widths: [640, 1280], quality: 62, avif: 60 },
}

/** O AVIF tem que sair abaixo de 90% do WebP de mesma largura (validar-seo.mjs confere). */
const AVIF_MAX_DO_WEBP = 0.9
/** Nem mais que 0,5 dB de PSNR abaixo do WebP, contra a original redimensionada. */
const AVIF_MAX_PERDA_DB = 0.5
const AVIF_QUALIDADE_MINIMA = 40

/** PSNR (dB) entre duas imagens RGB do mesmo tamanho. */
async function psnr(referencia, arquivo) {
  const b = await sharp(arquivo).removeAlpha().raw().toBuffer()
  let soma = 0
  for (let i = 0; i < referencia.length; i++) {
    const d = referencia[i] - b[i]
    soma += d * d
  }
  return 10 * Math.log10((255 * 255) / (soma / referencia.length))
}

/**
 * AVIF na qualidade do perfil. Se ele sair com 90% ou mais do tamanho do WebP
 * (acontece em algumas fotos de 1280 px, em que o codificador guarda o grão da
 * foto original), tenta de 2 em 2 pontos abaixo, até 40. Falha se não couber
 * ou se a imagem perder mais de 0,5 dB de PSNR em relação ao WebP.
 */
async function avifCabendo(base, webp, qualidade, nome, semPsnr = false) {
  const referencia = await base.clone().removeAlpha().raw().toBuffer()
  const alvoDb = semPsnr ? -Infinity : (await psnr(referencia, webp)) - AVIF_MAX_PERDA_DB
  for (let q = qualidade; q >= Math.min(qualidade, AVIF_QUALIDADE_MINIMA); q -= 2) {
    const avif = await base.clone().avif({ quality: q, effort: 6 }).toBuffer()
    if (avif.length >= webp.length * AVIF_MAX_DO_WEBP) continue
    const db = await psnr(referencia, avif)
    if (db < alvoDb) throw new Error(`${nome}: AVIF na qualidade ${q} perde mais de ${AVIF_MAX_PERDA_DB} dB para o WebP (${db.toFixed(2)} dB, mínimo ${alvoDb.toFixed(2)})`)
    return { avif, q }
  }
  throw new Error(`${nome}: AVIF não fica abaixo de ${AVIF_MAX_DO_WEBP * 100}% do WebP nem na qualidade ${AVIF_QUALIDADE_MINIMA}`)
}

/** Arquivos de assets-src que são imagens livres de terceiros (ver CREDITOS-IMAGENS.md). */
const LIVRES = new Set([
  'madame-de-pompadour-retrato-boucher-1750',
  'barbeiro-no-mercado-simonet-1897',
  'barbeiro-e-cliente-gravura-1801',
  'henrique-viii-e-os-barbeiros-cirurgioes-holbein-1543',
  'poste-de-barbeiro-listrado',
  'afiacao-da-navalha-na-pedra-ilustracao-1895',
  'autorretrato-van-dyck-girassol-1633',
  // Rodada 12 (01/01/2027): fotos de objeto do Pixabay (licença Pixabay).
  'tesouras-e-pentes-de-barbeiro-no-estojo',
  'tesoura-e-pente-de-cabelo',
  'tesouras-de-barbeiro-penduradas-no-estojo',
  'cabelo-grisalho-curto-aparado-com-tesoura-e-pente',
  // Rodada 13 (01/01/2027): Wikimedia Commons, CC BY 3.0 e CC BY-SA 4.0.
  'maquina-manual-de-cortar-cabelo',
  'maquina-de-permanente-1923',
  // Rodada 19 (01/01/2027): Wikimedia Commons (domínio público, CC0, CC BY 2.0,
  // CC BY-SA 3.0 e 4.0): navalha, bacia, máquina manual, salão de 1960, touca
  // de luzes e pincel de tinta.
  'bacia-de-barbear-seculo-19-e-navalha',
  'navalha-de-barbear-aberta',
  'salao-de-cabeleireiro-de-1960-em-museu',
  'maquina-de-cortar-cabelo-manual-sem-marca',
  'touca-de-luzes-e-agulha-puxando-mechas',
  'pincel-de-tinta-e-mecha-de-cabelo',
  // Rodada 20 (01/01/2027): Wikimedia Commons (domínio público e CC BY-SA
  // 4.0): ilustração de 1906 do full crown e do half crown (taper clássico) e
  // tinta roxa em cabelo descolorido (cabelo colorido, que a casa não faz).
  'corte-full-crown-e-half-crown-ilustracao-1906',
  'tinta-roxa-em-cabelo-descolorido',
  // Rodada 23 (01/01/2027): Wikimedia Commons (CC BY-SA 3.0 e domínio
  // público): aparelho de barbear, pincel e caneca (pelo encravado) e o busto
  // de Augusto da Gliptoteca de Munique, recortado (corte César, no guia de
  // cabelo crespo).
  'aparelho-de-barbear-pincel-e-caneca-de-espuma',
  'corte-cesar-busto-de-augusto-gliptoteca-munique',
  // Rodada 26 (01/01/2027): micrografias do fio de cabelo da Wellcome
  // Collection (CC BY 4.0), para botox, selagem e o guia de química, e fotos
  // de ferramenta do Pexels (licença Pexels), sem pessoa nem marca legível.
  'fio-de-cabelo-no-microscopio-eletronico-cuticula',
  'fio-de-cabelo-humano-cuticula-microscopio-cor-falsa',
  'tesoura-de-corte-e-pente-sobre-toalha',
  'navalha-tesoura-e-pente-sobre-pano-preto',
  'navalha-de-lamina-trocavel-cabo-de-madeira',
  // Rodada 27 (01/01/2027): prancha de perucas da Encyclopédie (Wellcome
  // Collection, domínio público) no guia de prótese capilar.
  'perucas-prancha-perruquier-barbier-enciclopedia-1762',
  // Rodada 33 (01/01/2027): material de pintura e cera do Pexels (licença
  // Pexels), sem pessoa nem marca, nas pinturas e na depilação; micrografias
  // da Wellcome Collection (CC BY 4.0) na hidratação e no guia de cabelo longo.
  'tigela-pincel-e-pente-para-tinta-de-cabelo',
  'pincel-de-tinta-tigela-e-pente-sobre-marmore',
  'tigela-pinceis-e-presilhas-para-pintura-de-cabelo',
  'cera-depilatoria-em-perolas',
  'fio-de-cabelo-microscopio-eletronico-cor-realcada',
  'ponta-dupla-de-fio-de-cabelo-microscopio-eletronico',
])

/**
 * Ilustrações feitas para o site (rodada 26): mesmo tamanho das imagens livres,
 * porque ocupam a mesma coluna de texto nos guias.
 */
const ILUSTRACOES = new Set([
  'formatos-de-rosto-masculino-esquema',
  // Rodada 30 (01/01/2027): tabela dos pentes da máquina em mm e os 4 tipos de fio.
  'numeros-do-pente-da-maquina-tabela-mm',
  'tipos-de-fio-liso-ondulado-cacheado-crespo-esquema',
  // Rodada 33 (01/01/2027): alturas do degradê, taper x fade e o contorno do pezinho.
  'alturas-do-degrade-low-mid-high-esquema',
  'diferenca-taper-e-fade-esquema',
  'contorno-do-pezinho-nuca-lateral-costeleta-esquema',
])

/** Imagens livres que são gravura de hachura fina (perfil `gravura`). */
const GRAVURAS = new Set(['perucas-prancha-perruquier-barbier-enciclopedia-1762'])

function profileFor(name) {
  if (GRAVURAS.has(name)) return PROFILES.gravura
  if (LIVRES.has(name) || ILUSTRACOES.has(name)) return PROFILES.livre
  if (name.startsWith('corte-')) return PROFILES.cut
  if (name.startsWith('produto-')) return PROFILES.product
  if (name === 'leather') return PROFILES.texture
  return PROFILES.hero
}

/**
 * Os logos agora vêm do kit oficial da marca: PNG com canal alpha correto.
 *
 * A versão anterior recebia um JPG cinza sobre fundo branco (extraído do
 * Google Sites) e recortava o fundo por limiar de luminância — heurística que
 * funcionava, mas perdia a palavra "BARBEARIA" do lockup e comia a borda do
 * "o" final. Com o arquivo de origem certo, o trabalho aqui virou o mínimo:
 * recortar a moldura transparente e redimensionar.
 *
 * Duas escolhas que derrubaram o arquivo de 51 kB para 10 kB:
 *
 * · **RGB uniforme.** O <Logo> usa este PNG como `mask-image`, onde só o canal
 *   alpha decide o que aparece — a cor vem de um degradê CSS por cima. Forçar
 *   todo o RGB para branco elimina variação que nunca seria vista e dá ao
 *   compressor uma imagem quase toda igual.
 *
 * · **Paleta em vez de RGBA.** Com o RGB constante, uma paleta de 96 entradas
 *   é, na prática, 96 níveis de alpha — mais que suficiente para as bordas
 *   antisserrilhadas continuarem lisas, e um quinto do tamanho.
 *
 * A largura também caiu: 800 px cobre o maior uso na tela (384 px no CTA
 * final) mesmo em telas de densidade dupla. 1400 era detalhe que ninguém vê.
 */
async function logoToMaskPng(inputPath, outPath, width) {
  const base = sharp(inputPath).trim({ threshold: 1 }).resize({ width, withoutEnlargement: true })

  const { data, info } = await base.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255
    data[i + 1] = 255
    data[i + 2] = 255
  }

  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, colours: 96, effort: 10 })
    .toFile(outPath)
}

async function main() {
  await mkdir(OUT, { recursive: true })
  const files = (await readdir(SRC)).filter((f) => /\.(jpe?g|png)$/i.test(f))
  const manifest = {}

  for (const file of files) {
    const name = path.parse(file).name
    const input = path.join(SRC, file)

    if (name.startsWith('logo-')) {
      // A variante prateada não vai para public/: ela só é lida em tempo de
      // build por scripts/generate-og.mjs, direto de assets-src. Publicá-la
      // seria mandar 190 kB para o bucket que nenhum visitante busca.
      if (name.endsWith('-prata')) continue

      await logoToMaskPng(input, path.join(OUT, `${name}.png`), name === 'logo-mark' ? 400 : 800)
      console.log(`✓ ${name}.png (máscara)`)
      continue
    }

    const { widths, quality, avif: qualidadeAvif, semPsnr } = profileFor(name)
    const meta = await sharp(input).metadata()
    const sizes = []
    const qualidades = []

    for (const width of widths) {
      if (width > meta.width * 1.2) continue
      const base = sharp(input).resize({ width, withoutEnlargement: true })
      const webp = await base.clone().webp({ quality: quality + 8 }).toBuffer()
      const { avif, q } = await avifCabendo(base, webp, qualidadeAvif, `${name}-${width}`, semPsnr)
      await writeFile(path.join(OUT, `${name}-${width}.avif`), avif)
      await writeFile(path.join(OUT, `${name}-${width}.webp`), webp)
      sizes.push(width)
      qualidades.push(q)
    }

    // Fallback universal, na maior largura do perfil.
    const fallbackWidth = sizes.at(-1) ?? widths[0]
    await sharp(input)
      .resize({ width: fallbackWidth, withoutEnlargement: true })
      .jpeg({ quality: quality + 12, mozjpeg: true })
      .toFile(path.join(OUT, `${name}.jpg`))

    // Placeholder LQIP embutido no bundle — evita o "flash" cinza no lazy load.
    const lqip = await sharp(input).resize({ width: 20 }).blur(1.2).webp({ quality: 40 }).toBuffer()

    manifest[name] = {
      widths: sizes,
      aspect: +(meta.width / meta.height).toFixed(4),
      lqip: `data:image/webp;base64,${lqip.toString('base64')}`,
    }
    console.log(`✓ ${name} → ${sizes.join(', ')} (AVIF ${qualidades.join(', ')})`)
  }

  await writeFile(
    path.resolve(import.meta.dirname, '../src/lib/image-manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  )
  console.log(`\n${Object.keys(manifest).length} imagens no manifest.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
