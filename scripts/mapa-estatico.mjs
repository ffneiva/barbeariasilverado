/**
 * Gera a imagem estática do mapa da seção "Onde estamos" (sections/Location).
 *
 * O mapa embutido do Google custava ~1 MB de JavaScript e demorava a aparecer
 * no celular (06/12/2026, "o mapa está demorando para carregar"). A imagem
 * carrega como qualquer foto; o mapa interativo só vem se a pessoa tocar.
 *
 * Fonte: tiles do OpenStreetMap (ODbL), com a atribuição exibida na seção.
 * Roda uma vez, à mão, quando o endereço mudar:
 *
 *   node scripts/mapa-estatico.mjs
 */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const LAT = -16.695983
const LNG = -49.283492
const Z = 17
const LARG = 1200
const ALT = 900
const SAIDA = path.resolve(import.meta.dirname, '..', 'public', 'images')

// Coordenada do ponto em pixels do mundo, no zoom Z (tiles de 256 px).
const n = 2 ** Z
const mundoX = ((LNG + 180) / 360) * n * 256
const latR = (LAT * Math.PI) / 180
const mundoY = ((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n * 256

const x0 = Math.round(mundoX - LARG / 2)
const y0 = Math.round(mundoY - ALT / 2)
const tx0 = Math.floor(x0 / 256)
const ty0 = Math.floor(y0 / 256)
const tx1 = Math.floor((x0 + LARG) / 256)
const ty1 = Math.floor((y0 + ALT) / 256)

const camadas = []
for (let ty = ty0; ty <= ty1; ty++) {
  for (let tx = tx0; tx <= tx1; tx++) {
    const url = `https://tile.openstreetmap.org/${Z}/${tx}/${ty}.png`
    const r = await fetch(url, { headers: { 'User-Agent': 'silverado-site-build/1.0 (mapa estatico, uso unico)' } })
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    camadas.push({ input: Buffer.from(await r.arrayBuffer()), left: (tx - tx0) * 256, top: (ty - ty0) * 256 })
    await new Promise((ok) => setTimeout(ok, 150))
  }
}
const largTiles = (tx1 - tx0 + 1) * 256
const altTiles = (ty1 - ty0 + 1) * 256
const base = await sharp({ create: { width: largTiles, height: altTiles, channels: 3, background: '#000' } })
  .composite(camadas)
  .png()
  .toBuffer()

// Recorte centrado no ponto e mapa escuro (cinza invertido), na paleta do site.
const escuro = await sharp(base)
  .extract({ left: x0 - tx0 * 256, top: y0 - ty0 * 256, width: LARG, height: ALT })
  .grayscale()
  .negate({ alpha: false })
  .linear(0.82, 6)
  .png()
  .toBuffer()

// Marcador: navalha-S simplificada não cabe num pino; um anel prata com miolo.
const cx = LARG / 2
const cy = ALT / 2
const marcador = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LARG}" height="${ALT}">
  <circle cx="${cx}" cy="${cy}" r="44" fill="rgba(211,215,222,0.10)"/>
  <circle cx="${cx}" cy="${cy}" r="20" fill="rgba(211,215,222,0.22)"/>
  <circle cx="${cx}" cy="${cy}" r="9" fill="#eef0f3" stroke="#030304" stroke-width="3"/>
</svg>`)

mkdirSync(SAIDA, { recursive: true })
const final = sharp(escuro).composite([{ input: marcador }])
const png = await final.png().toBuffer()
for (const w of [720, 1200]) {
  await sharp(png).resize(w).webp({ quality: 72 }).toFile(path.join(SAIDA, `mapa-${w}.webp`))
}
await sharp(png).resize(1200).jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(SAIDA, 'mapa.jpg'))
console.log(`mapa: ${camadas.length} tiles, gravado em public/images/mapa-{720,1200}.webp e mapa.jpg`)
