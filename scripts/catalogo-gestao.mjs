/**
 * Catálogo inicial da Gestão, tirado da tabela de preços do site
 * (src/lib/business.ts), em JSON na saída padrão: um item por linha, no
 * formato da tabela silverado-gestao (pk CATALOGO, sk = id do item). Custos
 * começam vazios, para o Lucas preencher.
 *
 *   node scripts/catalogo-gestao.mjs > catalogo.jsonl
 *
 * Quem grava é o _infra-barbeariasilverado/aws-gestao.sh, só os itens que
 * ainda não existem (nunca sobrescreve preço ou custo mexido no painel).
 */
import { createServer } from 'vite'
import { catalogoInicial } from '../api/gestao/calculo.mjs'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { SERVICES, PRODUCTS } = await server.ssrLoadModule('/src/lib/business.ts')
  for (const item of catalogoInicial(SERVICES, PRODUCTS)) process.stdout.write(`${JSON.stringify(item)}\n`)
} finally {
  await server.close()
}
