/**
 * Painel com a Gestão rodando no computador, sem AWS:
 *
 *   node scripts/gestao-dev.mjs            (catálogo do site, sem atendimentos)
 *   node scripts/gestao-dev.mjs --exemplo  (+ clientes e atendimentos fictícios de novembro e dezembro)
 *   node scripts/gestao-dev.mjs --porta 4195
 *
 * Abre http://localhost:4195/painel/ . Entre com qualquer senha:
 *   lucas@teste    papel gestao (cai direto na Gestão)
 *   felipe@teste   papel admin (vê também Usuários)
 *   leitura@teste  papel leitura (não vê a Gestão)
 *
 * /api/gestao/* passa pelo MESMO código da Lambda (api/gestao/rotas.mjs) com o
 * banco em memória (repo-memoria.mjs): some quando o servidor para. O resto de
 * /api (login, eu, usuários) é simulado aqui; Resumo, Visitantes e Contatos
 * não têm dados neste modo.
 */
import { createServer } from 'vite'
import { pathToFileURL } from 'node:url'
import { criarHandler } from '../api/gestao/rotas.mjs'
import { repoMemoria } from '../api/gestao/repo-memoria.mjs'
import { brasilia, catalogoInicial, somarDias, semanaDe } from '../api/gestao/calculo.mjs'

const USUARIOS = new Map([
  ['lucas@teste', { email: 'lucas@teste', nome: 'Lucas', papel: 'gestao', versao: 1 }],
  ['felipe@teste', { email: 'felipe@teste', nome: 'Felipe', papel: 'admin', versao: 1 }],
  ['leitura@teste', { email: 'leitura@teste', nome: 'Só leitura', papel: 'leitura', versao: 1 }],
])
const tokenDe = (email) => `dev.${email}`
const emailDe = (auth) => String(auth ?? '').replace(/^Bearer\s+/i, '').replace(/^dev\./, '')

function lerCorpo(req) {
  return new Promise((ok) => {
    const partes = []
    req.on('data', (c) => partes.push(c))
    req.on('end', () => ok(Buffer.concat(partes).toString('utf8')))
  })
}
const json = (res, status, corpo) => {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(corpo === undefined ? '' : JSON.stringify(corpo))
}

/** Clientes e atendimentos fictícios (nomes inventados), para ver os relatórios cheios. */
async function exemplo(chamar) {
  let s = 20261231
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pega = (xs) => xs[Math.floor(rnd() * xs.length)]
  const nomes = ['Rafael Costa', 'Bruno Almeida', 'Thiago Rocha', 'Gustavo Lima', 'Diego Martins', 'Marcelo Pires', 'André Freitas', 'Felipe Duarte',
    'Leonardo Ramos', 'Rodrigo Barros', 'Caio Mendes', 'Vinícius Teixeira', 'Eduardo Nunes', 'Henrique Prado', 'Matheus Cardoso', 'Paulo Vieira',
    'Ricardo Moura', 'Samuel Batista', 'Daniel Fonseca', 'Igor Campos', 'Otávio Reis', 'Fábio Correia', 'Renato Siqueira', 'Lucas Ferraz',
    'Murilo Antunes', 'Pedro Henrique Sales', 'Arthur Bastos', 'Gabriel Monteiro']
  const ids = []
  for (const [i, nome] of nomes.entries()) {
    const tel = i % 3 === 0 ? undefined : `6299${String(1000000 + Math.floor(rnd() * 8999999)).slice(0, 7)}`
    const r = await chamar('POST', '/clientes', { nome, telefone: tel })
    if (r.cliente) ids.push(r.cliente.id)
  }
  const combos = [
    [['corte'], 34], [['corte-barba'], 28], [['barba'], 12], [['corte', 'sobrancelha'], 6], [['pezinho'], 4], [['corte-barba', 'sobrancelha'], 4],
    [['pintura-barba'], 2], [['corte', 'hidratacao'], 3], [['selagem'], 1], [['corte-barba', 'pintura-barba-cabelo'], 1], [['depilacao', 'corte'], 2], [['botox'], 1],
  ]
  const somaPesos = combos.reduce((a, [, p]) => a + p, 0)
  const sorteiaCombo = () => {
    let x = rnd() * somaPesos
    for (const [c, p] of combos) if ((x -= p) <= 0) return c
    return ['corte']
  }
  const produtos = ['pomada-vision', 'pomada-infinity-80', 'oleo-classe-a', 'minoxidil', 'pomada-infinity-160', 'derma-roller']
  const formas = ['pix', 'pix', 'pix', 'pix', 'pix', 'dinheiro', 'dinheiro', 'debito', 'debito', 'credito', 'credito']
  // Uns clientes "da casa" voltam mais; os seis últimos vieram uma vez só, em novembro (aparecem como sumidos).
  const fieis = ids.slice(0, 16)
  const hoje = brasilia().dia
  const dias = []
  for (let d = '2026-11-02'; d < hoje; d = somarDias(d, 1)) if (semanaDe(d) !== 0) dias.push(d)
  const unicos = ids.slice(22)
  for (const [k, dia] of dias.entries()) {
    const n = 4 + Math.floor(rnd() * 5) + (semanaDe(dia) === 6 ? 2 : 0)
    for (let i = 0; i < n; i++) {
      const h = [9, 10, 11, 13, 14, 15, 16, 17, 18][Math.floor(rnd() * 9)]
      const hora = `${String(h).padStart(2, '0')}:${pega(['00', '10', '20', '30', '40', '50'])}`
      let cliente = null
      const sorte = rnd()
      if (k < 12 && unicos.length && sorte < 0.12) cliente = { id: unicos.shift() }
      else if (sorte < 0.62) cliente = { id: pega(fieis) }
      else if (sorte < 0.82) cliente = { id: pega(ids.slice(16, 22)) }
      const itens = sorteiaCombo().map((itemId) => ({ itemId }))
      if (rnd() < 0.13) itens.push({ itemId: pega(produtos) })
      const corpo = { dia, hora, cliente, itens, pagamento: pega(formas) }
      if (rnd() < 0.1) {
        const r = await chamar('POST', '/atendimentos', { ...corpo, idExterno: `simulado-${dia}-${i}` })
        // Desconto arredondado para baixo de 5 em 5 reais, como no balcão.
        if (r.atendimento) {
          await chamar('DELETE', `/atendimentos/${r.atendimento.id}`)
          await chamar('POST', '/atendimentos', { ...corpo, totalCentavos: Math.floor((r.atendimento.totalCentavos - 1) / 500) * 500 })
        }
      } else await chamar('POST', '/atendimentos', corpo)
    }
  }
  // Contas com o dia em que foram pagas (novembro e dezembro); janeiro fica vazio para aparecerem as sugestões.
  for (const mes of ['2026-11', '2026-12']) {
    for (const [dia, categoria, valorCentavos, descricao, forma] of [['05', 'aluguel', 120000, '', 'pix'], ['12', 'agua', mes === '2026-11' ? 9870 : 10430, '', 'pix'], ['15', 'energia', mes === '2026-11' ? 21040 : 23810, '', 'debito'], ['10', 'internet', 9990, '', 'debito'], ['20', 'mei', 7590, '', 'pix'], ['08', 'outros', 4500, 'Produto de limpeza', 'dinheiro']]) {
      await chamar('POST', '/fixos', { dia: `${mes}-${dia}`, categoria, valorCentavos, forma, ...(descricao ? { descricao } : {}) })
    }
  }
  await chamar('POST', '/fixos', { dia: '2026-12-18', categoria: 'outros', valorCentavos: 38000, descricao: 'Lâminas e toalhas', forma: 'pix' })
}

export async function iniciar({ porta = 4195, comExemplo = false, silencioso = false } = {}) {
  let handler
  const server = await createServer({
    configFile: new URL('../vite.config.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    server: { port: porta, strictPort: true, host: '127.0.0.1' },
    logLevel: silencioso ? 'error' : 'info',
    plugins: [{
      name: 'gestao-dev-api',
      configureServer(srv) {
        srv.middlewares.use(async (req, res, next) => {
          // /api/gestao/calculo.mjs é também código do front: o Vite serve o arquivo.
          if (!req.url?.startsWith('/api/') || /\.m?[jt]s(\?|$)/.test(req.url)) return next()
          const url = new URL(req.url, 'http://local')
          const corpoTexto = req.method === 'GET' || req.method === 'DELETE' ? '' : await lerCorpo(req)
          if (url.pathname.startsWith('/api/gestao/')) {
            const r = await handler({
              requestContext: { http: { method: req.method } }, rawPath: url.pathname,
              queryStringParameters: Object.fromEntries(url.searchParams), headers: req.headers, body: corpoTexto,
            })
            res.statusCode = r.statusCode
            for (const [k, v] of Object.entries(r.headers ?? {})) res.setHeader(k, v)
            return res.end(r.body)
          }
          const rota = url.pathname.slice(4)
          let corpo = {}
          try { corpo = corpoTexto ? JSON.parse(corpoTexto) : {} } catch { /* segue */ }
          if (rota === '/e') return json(res, 204)
          if (rota === '/login' && req.method === 'POST') {
            const u = USUARIOS.get(String(corpo.email ?? '').toLowerCase())
            if (!u) return json(res, 401, { erro: 'credenciais' })
            return json(res, 200, { token: tokenDe(u.email), horas: u.papel === 'gestao' ? 168 : 12, email: u.email, nome: u.nome, papel: u.papel })
          }
          const u = USUARIOS.get(emailDe(req.headers.authorization))
          if (!u) return json(res, 401, { erro: 'sessao' })
          if (rota === '/eu') return json(res, 200, { email: u.email, nome: u.nome, papel: u.papel, horas: u.papel === 'gestao' ? 168 : 12, contatos: ['whatsapp'] })
          if (rota === '/usuarios' && req.method === 'GET') return json(res, 200, { usuarios: [...USUARIOS.values()].map((x) => ({ email: x.email, nome: x.nome, papel: x.papel, ultimoLogin: x.email === u.email ? new Date().toISOString() : '' })) })
          if (rota === '/usuarios' && req.method === 'POST') {
            const email = String(corpo.email ?? '').toLowerCase()
            USUARIOS.set(email, { email, nome: String(corpo.nome ?? ''), papel: String(corpo.papel ?? 'leitura'), versao: 1 })
            return json(res, 201, { email, senha: 'senha-de-teste' })
          }
          if (rota === '/sair-todos') return json(res, 200, { ok: true })
          return json(res, 400, { erro: 'sem-dados-no-modo-dev' })
        })
      },
    }],
  })
  const { SERVICES, PRODUCTS } = await server.ssrLoadModule('/src/lib/business.ts')
  const repo = repoMemoria(catalogoInicial(SERVICES, PRODUCTS))
  handler = criarHandler({
    repo,
    verificarToken: (t) => (t.startsWith('dev.') ? { sub: t.slice(4), v: 1 } : null),
    buscarUsuario: async (email) => USUARIOS.get(email) ?? null,
    log: silencioso ? () => {} : (x) => { if (x.status >= 400) console.log('[gestao]', JSON.stringify(x)) },
  })
  if (comExemplo) {
    const chamar = async (metodo, caminho, corpo) => {
      const r = await handler({ requestContext: { http: { method: metodo } }, rawPath: `/api/gestao${caminho}`, headers: { authorization: `Bearer ${tokenDe('felipe@teste')}` }, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
      return JSON.parse(r.body || '{}')
    }
    await exemplo(chamar)
  }
  await server.listen()
  const url = `http://127.0.0.1:${porta}/painel/`
  if (!silencioso) console.log(`\nGestão em modo de desenvolvimento: ${url}\nEntre com lucas@teste (gestão) ou felipe@teste (admin), qualquer senha.${comExemplo ? '\nDados fictícios de novembro e dezembro carregados.' : ''}\n`)
  return { url, repo, fechar: () => server.close() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const i = args.indexOf('--porta')
  await iniciar({ porta: i >= 0 ? Number(args[i + 1]) : 4195, comExemplo: args.includes('--exemplo') })
}
