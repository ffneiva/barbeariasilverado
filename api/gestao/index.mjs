/**
 * Lambda silverado-gestao (us-east-2), atrás do CloudFront em /api/gestao/*.
 * O zip leva painel/index.mjs (a Lambda canônica do painel) e gestao/*.mjs;
 * handler gestao/index.handler. O login é o mesmo do painel: o token é
 * conferido com a mesma função verificar e o mesmo SEGREDO_JWT.
 *
 * Variáveis de ambiente:
 *   TABELA_GESTAO    silverado-gestao (pk/sk, índice por-cliente)
 *   TABELA_USUARIOS  silverado-usuarios (só GetItem)
 *   SEGREDO_JWT      o mesmo da Lambda do painel
 *   SEGREDO_PROXY    cabeçalho x-geo-proxy que o CloudFront põe (próprio da gestão)
 *   SEGREDO_CHAVES   pimenta do HMAC das chaves de API
 *   EXIGIR_PROXY     "1": recusa (401 "proxy") quem chama a Function URL direto
 *   PAPEIS_GESTAO    papéis com acesso (padrão admin,gestao)
 *
 * Publicação: _infra-barbeariasilverado/aws-gestao.sh.
 */
import { verificar } from '../painel/index.mjs'
import { criarHandler } from './rotas.mjs'
import { lerUsuarioDynamo, repoDynamo } from './repo-dynamo.mjs'

const env = process.env
export const handler = criarHandler({
  repo: repoDynamo({ tabela: env.TABELA_GESTAO ?? 'silverado-gestao' }),
  verificarToken: (t) => verificar(t, env.SEGREDO_JWT ?? ''),
  buscarUsuario: lerUsuarioDynamo(env.TABELA_USUARIOS ?? 'silverado-usuarios'),
  pimenta: env.SEGREDO_CHAVES ?? '',
  segredoProxy: env.SEGREDO_PROXY ?? '',
  exigirProxy: env.EXIGIR_PROXY === '1',
  papeis: String(env.PAPEIS_GESTAO ?? 'admin,gestao').split(',').map((x) => x.trim()).filter(Boolean),
  log: (x) => console.log(JSON.stringify(x)),
})
