/**
 * public/favicon.ico (16, 32 e 48 px) e public/favicon-48.png, a partir do
 * public/favicon.svg (o mesmo desenho, sem mudar a marca).
 *
 * Por quê (rodada 15 de SEO, 01/01/2027): /favicon.ico dava 404 e devolvia os
 * 31 kB da página de erro. O Bing, leitores de link e vários robôs pedem esse
 * caminho direto, sem ler o <head>. O Google pede ícone em múltiplo de 48 px:
 * o SVG atende, mas nem todo buscador lê SVG, por isso o PNG de 48.
 *
 * O ICO aceita PNG embutido (desde o Windows Vista, e todo navegador atual):
 * o arquivo é um cabeçalho de 6 bytes, uma entrada de 16 bytes por tamanho e
 * os PNGs em seguida.
 *
 * Roda só quando o favicon.svg mudar; o resultado é versionado.
 *   node scripts/favicon-ico.mjs
 */
import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const PUB = path.resolve(import.meta.dirname, '../public')
const svg = await readFile(path.join(PUB, 'favicon.svg'))
const png = (lado) => sharp(svg, { density: 384 }).resize(lado, lado).png({ compressionLevel: 9 }).toBuffer()

const TAMANHOS = [16, 32, 48]
const imagens = await Promise.all(TAMANHOS.map(png))

const cabecalho = Buffer.alloc(6)
cabecalho.writeUInt16LE(0, 0) // reservado
cabecalho.writeUInt16LE(1, 2) // 1 = ícone
cabecalho.writeUInt16LE(TAMANHOS.length, 4)

let deslocamento = 6 + 16 * TAMANHOS.length
const entradas = TAMANHOS.map((lado, i) => {
  const e = Buffer.alloc(16)
  e.writeUInt8(lado, 0) // largura (0 seria 256)
  e.writeUInt8(lado, 1) // altura
  e.writeUInt8(0, 2) // sem paleta
  e.writeUInt8(0, 3) // reservado
  e.writeUInt16LE(1, 4) // planos
  e.writeUInt16LE(32, 6) // bits por pixel
  e.writeUInt32LE(imagens[i].length, 8)
  e.writeUInt32LE(deslocamento, 12)
  deslocamento += imagens[i].length
  return e
})

await writeFile(path.join(PUB, 'favicon.ico'), Buffer.concat([cabecalho, ...entradas, ...imagens]))
await writeFile(path.join(PUB, 'favicon-48.png'), imagens[2])
console.log(`✓ favicon.ico (${TAMANHOS.join(', ')} px) e favicon-48.png`)
