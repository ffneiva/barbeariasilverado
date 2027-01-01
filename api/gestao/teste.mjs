/**
 * Testes da gestão, sem AWS: contas puras (calculo.mjs, validacao.mjs) e o
 * handler inteiro com o banco em memória (GESTAO.md, seção 8).
 *   node api/gestao/teste.mjs
 * O scripts/check-logic.ts (npm run check, que o deploy roda) chama
 * rodarTestes() também: regressão aqui quebra a publicação.
 */
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import {
  brasilia, calcularAtendimento, catalogoInicial, custoVigente, estaSumido, lerReais, normalizarTelefone, ratear, reais,
  indicadoresClientes, sugestoesFixos, taxa, totaisMes, vigente,
} from './calculo.mjs'
import { validarAtendimento, validarFixo } from './validacao.mjs'
import { criarHandler } from './rotas.mjs'
import { repoMemoria } from './repo-memoria.mjs'

const casos = []
const caso = (nome, fn) => casos.push([nome, fn])

// ── Rateio ────────────────────────────────────────────────────────────────
const L = (precoCentavos, quantidade = 1, itemId = 'x') => ({ itemId, precoCentavos, quantidade, precoPadraoCentavos: precoCentavos })
const somaLinhas = (ls) => ls.reduce((a, l) => a + l.precoCentavos * l.quantidade, 0)

caso('rateio: 10.000 sobre 4.700 + 4.700 + 1.500 dá 4.312 + 4.312 + 1.376', () => {
  const r = ratear([L(4700), L(4700), L(1500)], 10000)
  assert.deepEqual(r.map((l) => l.precoCentavos), [4312, 4312, 1376])
})
caso('rateio: a soma fecha em 1.000 combinações aleatórias', () => {
  let s = 12345
  const rnd = (n) => ((s = (s * 16807) % 2147483647) % n)
  for (let k = 0; k < 1000; k++) {
    const ls = Array.from({ length: 1 + rnd(5) }, () => L(rnd(20000), 1 + rnd(4)))
    const total = rnd(somaLinhas(ls) * 2 + 1)
    const r = ratear(ls, total)
    assert.equal(somaLinhas(r), total)
    assert.ok(r.every((l) => Number.isInteger(l.precoCentavos) && l.precoCentavos >= 0 && l.quantidade >= 1))
  }
})
caso('rateio: quantidade 3 que não divide desdobra a linha', () => {
  const r = ratear([L(3000, 3)], 8000)
  assert.equal(somaLinhas(r), 8000)
  assert.deepEqual(r.map((l) => [l.quantidade, l.precoCentavos]), [[2, 2666], [1, 2668]])
})
caso('rateio: total maior que a soma (acréscimo) e total zero', () => {
  assert.equal(somaLinhas(ratear([L(4700), L(1500)], 7000)), 7000)
  assert.deepEqual(ratear([L(4700), L(1500)], 0).map((l) => l.precoCentavos), [0, 0])
})

// ── Vigência ──────────────────────────────────────────────────────────────
const item = { sk: 'corte', custos: [{ desde: null, custoCentavos: 600 }, { desde: '2027-03-01', custoCentavos: 750 }] }
caso('custo vigente: antes, no dia e depois da troca', () => {
  assert.equal(custoVigente(item, '2027-02-28'), 600)
  assert.equal(custoVigente(item, '2027-03-01'), 750)
  assert.equal(custoVigente(item, '2027-05-10'), 750)
})
caso('custo vigente: só entradas futuras vale a mais antiga; sem custo é null', () => {
  assert.equal(vigente([{ desde: '2027-05-01', custoCentavos: 9 }, { desde: '2027-04-01', custoCentavos: 8 }], '2027-01-01').custoCentavos, 8)
  assert.equal(custoVigente({ custos: [] }, '2027-01-01'), null)
})
caso('custo informado na linha vale só para ela; sem custo gera aviso', () => {
  const cat = new Map([['corte', { ...item, precoCentavos: 4700 }], ['pomada', { sk: 'pomada', precoCentavos: 3000, custos: [] }]])
  const at = { dia: '2027-01-10', itens: [{ itemId: 'corte', quantidade: 1, precoPadraoCentavos: 4700, precoCentavos: 4700, custoInformadoCentavos: 900 }, { itemId: 'pomada', quantidade: 1, precoPadraoCentavos: 3000, precoCentavos: 3000 }], pagamentos: [{ forma: 'pix', valorCentavos: 7700 }] }
  const c = calcularAtendimento(at, cat, {})
  assert.equal(c.custoCentavos, 900)
  assert.deepEqual(c.avisos, [{ tipo: 'sem-custo', itens: ['pomada'] }])
})

// ── Taxa ──────────────────────────────────────────────────────────────────
caso('taxa: meio para cima, pagamento dividido e troca no meio do mês', () => {
  assert.equal(taxa(1000, 5), 1) // 0,5 centavo sobe
  assert.equal(taxa(1050, 498), 52) // 52,29
  const aj = { taxas: { credito: [{ desde: null, bps: 0 }, { desde: '2027-01-15', bps: 500 }], pix: [{ desde: null, bps: 0 }] } }
  const cat = new Map([['corte', { sk: 'corte', precoCentavos: 10000, custos: [] }]])
  const at = (dia) => ({ dia, itens: [{ itemId: 'corte', quantidade: 1, precoPadraoCentavos: 10000, precoCentavos: 10000 }], pagamentos: [{ forma: 'credito', valorCentavos: 6000 }, { forma: 'pix', valorCentavos: 4000 }] })
  assert.equal(calcularAtendimento(at('2027-01-14'), cat, aj).taxaCentavos, 0)
  assert.equal(calcularAtendimento(at('2027-01-15'), cat, aj).taxaCentavos, 300)
})

// ── Fuso ──────────────────────────────────────────────────────────────────
caso('fuso: 23h30 de 31/01 em Brasília é janeiro', () => {
  assert.deepEqual(brasilia(new Date('2027-02-01T02:30:00Z')), { dia: '2027-01-31', hora: '23:30', mes: '2027-01' })
})
caso('fuso: às 22h em Brasília (já amanhã em UTC) o dia de hoje não é futuro', () => {
  const b = brasilia(new Date('2027-01-16T01:00:00Z'))
  const cat = new Map([['corte', { sk: 'corte', tipo: 'servico', nome: 'Corte', precoCentavos: 4700, ativo: true }]])
  const v = validarAtendimento({ dia: '2027-01-15', itens: [{ itemId: 'corte' }], pagamento: 'pix' }, { catalogo: cat, hoje: b.dia, hora: b.hora })
  assert.ok(v.dados, JSON.stringify(v.campos))
  assert.equal(validarAtendimento({ dia: '2027-01-16', itens: [{ itemId: 'corte' }], pagamento: 'pix' }, { catalogo: cat, hoje: b.dia, hora: b.hora }).campos.dia, 'dia-futuro')
})

// ── Validação ─────────────────────────────────────────────────────────────
const CAT = new Map([
  ['corte', { sk: 'corte', tipo: 'servico', nome: 'Corte', precoCentavos: 4700, ativo: true }],
  ['velho', { sk: 'velho', tipo: 'servico', nome: 'Velho', precoCentavos: 1000, ativo: false }],
])
const val = (c) => validarAtendimento({ pagamento: 'pix', ...c }, { catalogo: CAT, hoje: '2027-01-15', hora: '10:00' })
caso('validação: 47 no lugar de 4700 passa, com aviso de preço baixo', () => {
  const v = val({ itens: [{ itemId: 'corte', precoCentavos: 47 }] })
  assert.ok(v.dados)
  const c = calcularAtendimento({ ...v.dados }, CAT, {})
  assert.ok(c.avisos.some((a) => a.tipo === 'preco-baixo'))
})
caso('validação: 47.5, "47" e negativo recusam com centavos', () => {
  for (const p of [47.5, '47', -1]) assert.equal(val({ itens: [{ itemId: 'corte', precoCentavos: p }] }).campos['itens[0].precoCentavos'], 'centavos')
})
caso('validação: item inativo, 21 itens, item desconhecido, quantidade', () => {
  assert.equal(val({ itens: [{ itemId: 'velho' }] }).campos['itens[0].itemId'], 'item-inativo')
  assert.equal(val({ itens: Array.from({ length: 21 }, () => ({ itemId: 'corte' })) }).campos.itens, 'itens')
  assert.equal(val({ itens: [{ itemId: 'nada' }] }).campos['itens[0].itemId'], 'item-desconhecido')
  assert.equal(val({ itens: [{ itemId: 'corte', quantidade: 0 }] }).campos['itens[0].quantidade'], 'quantidade')
})
caso('validação: pagamentos que não somam e forma desconhecida', () => {
  const c = { itens: [{ itemId: 'corte' }], pagamento: undefined }
  assert.equal(val({ ...c, pagamentos: [{ forma: 'pix', valorCentavos: 1000 }, { forma: 'dinheiro', valorCentavos: 1000 }] }).campos.pagamentos, 'pagamentos-soma')
  assert.equal(val({ itens: [{ itemId: 'corte' }], pagamento: 'cheque' }).campos.pagamento, 'pagamento')
  assert.ok(val({ ...c, pagamentos: [{ forma: 'pix', valorCentavos: 2000 }, { forma: 'dinheiro', valorCentavos: 2700 }] }).dados)
})
caso('validação: telefone de 10 dígitos ganha o 9; nome de 1 letra recusa', () => {
  assert.equal(normalizarTelefone('(62) 9123-4567'), '62991234567')
  assert.equal(normalizarTelefone('+55 62 99123-4567'), '62991234567')
  assert.equal(normalizarTelefone('6232123456'), null)
  assert.equal(val({ itens: [{ itemId: 'corte' }], cliente: { nome: 'J' } }).campos['cliente.nome'], 'nome')
})
caso('validação: dia antigo, hora inválida, observação longa, outros sem descrição', () => {
  assert.equal(val({ itens: [{ itemId: 'corte' }], dia: '2025-01-01' }).campos.dia, 'dia-antigo')
  assert.equal(val({ itens: [{ itemId: 'corte' }], hora: '25:00' }).campos.hora, 'hora')
  assert.equal(val({ itens: [{ itemId: 'corte' }], observacao: 'x'.repeat(281) }).campos.observacao, 'texto-longo')
  assert.equal(validarFixo({ mes: '2027-01', categoria: 'outros', valorCentavos: 100 }).campos.descricao, 'obrigatorio')
})
caso('dinheiro: ler e mostrar reais', () => {
  assert.deepEqual(['47', '47,5', '47,50', '1.200,00', '47.50', '1.200', 'x', ''].map(lerReais), [4700, 4750, 4750, 120000, 4750, 120000, null, null])
  assert.equal(reais(123456), 'R$ 1.234,56')
  assert.equal(reais(-900), '−R$ 9,00')
})

// ── Mês ───────────────────────────────────────────────────────────────────
caso('relatório: demonstrativo de um mês montado à mão', () => {
  const cat = new Map([
    ['corte', { sk: 'corte', precoCentavos: 4700, custos: [{ desde: null, custoCentavos: 500 }] }],
    ['pomada', { sk: 'pomada', precoCentavos: 3000, custos: [{ desde: null, custoCentavos: 1700 }] }],
  ])
  const aj = { taxas: { credito: [{ desde: null, bps: 500 }] } }
  const at = (dia, cli, itens, forma) => ({ dia, cli, itens, pagamentos: [{ forma, valorCentavos: itens.reduce((a, l) => a + l.precoCentavos * l.quantidade, 0) }] })
  const ats = [
    at('2027-01-04', 'c-a', [{ itemId: 'corte', quantidade: 1, precoPadraoCentavos: 4700, precoCentavos: 4700 }], 'pix'),
    at('2027-01-05', 'c-b', [{ itemId: 'corte', quantidade: 1, precoPadraoCentavos: 4700, precoCentavos: 4000 }, { itemId: 'pomada', quantidade: 1, precoPadraoCentavos: 3000, precoCentavos: 3000 }], 'credito'),
    at('2027-01-05', undefined, [{ itemId: 'pomada', quantidade: 2, precoPadraoCentavos: 3000, precoCentavos: 3000 }], 'dinheiro'),
  ]
  const clientes = new Map([['c-a', { primeiraVisita: '2026-11-02', visitas: 3 }], ['c-b', { primeiraVisita: '2027-01-05', visitas: 1 }]])
  const r = totaisMes({ mes: '2027-01', atendimentos: ats, fixos: [{ valorCentavos: 120000 }, { valorCentavos: 9870 }], catalogo: cat, ajustes: aj, clientes })
  const t = r.totais
  assert.equal(t.tabelaCentavos, 4700 + 7700 + 6000)
  assert.equal(t.descontoCentavos, 700)
  assert.equal(t.faturamentoCentavos, 4700 + 7000 + 6000)
  assert.equal(t.custoItensCentavos, 500 + 2200 + 3400)
  assert.equal(t.taxasCentavos, 350)
  assert.equal(t.lucroBrutoCentavos, 17700 - 6100 - 350)
  assert.equal(t.lucroLiquidoCentavos, 11250 - 129870)
  assert.deepEqual([t.atendimentos, t.clientesAtendidos, t.semCadastro, t.novos, t.voltaram, t.recorrencia], [3, 3, 1, 1, 1, 0.5])
  assert.equal(t.ticketMedioCentavos, 5900)
  assert.equal(t.pontoEquilibrioAtendimentos, Math.ceil(129870 / (11250 / 3)))
  assert.equal(r.porItem.find((p) => p.itemId === 'pomada').quantidade, 3)
})
caso('retorno dos novos: duas vezes no primeiro mês ainda não é voltar', () => {
  const cls = new Map([
    ['a', { primeiraVisita: '2026-12-02', ultimaVisita: '2026-12-20', visitas: 2 }],
    ['b', { primeiraVisita: '2026-12-05', ultimaVisita: '2027-01-03', visitas: 2 }],
  ])
  assert.deepEqual(indicadoresClientes(cls, '2027-01').retornoNovosMesAnterior, { novos: 2, voltaram: 1 })
})
caso('relatório: lucro bruto zero não divide por zero', () => {
  const t = totaisMes({ mes: '2027-01', atendimentos: [{ dia: '2027-01-02', itens: [{ itemId: 'x', quantidade: 1, precoPadraoCentavos: 0, precoCentavos: 0 }], pagamentos: [] }], fixos: [{ valorCentavos: 100 }], catalogo: new Map(), ajustes: {} }).totais
  assert.equal(t.pontoEquilibrioAtendimentos, null)
})
caso('fixos faltando: categorias do mês anterior e água e energia', () => {
  const s = sugestoesFixos([{ categoria: 'aluguel', valorCentavos: 1 }], [{ categoria: 'aluguel', valorCentavos: 120000 }, { categoria: 'internet', valorCentavos: 9990 }, { categoria: 'agua', valorCentavos: 9870 }])
  assert.deepEqual(s.map((x) => [x.categoria, x.mesAnteriorCentavos]), [['agua', 9870], ['energia', null], ['internet', 9990]])
})
caso('sumido: intervalo vezes 1,5 com mínimo de 30 dias; uma visita, 45 dias', () => {
  const regra = { fator: 1.5, minimoDias: 30, umaVisitaDias: 45 }
  assert.equal(estaSumido({ visitas: 1, primeiraVisita: '2026-11-01', ultimaVisita: '2026-11-01' }, regra, '2026-12-17'), true)
  assert.equal(estaSumido({ visitas: 1, primeiraVisita: '2026-11-01', ultimaVisita: '2026-11-01' }, regra, '2026-12-16'), false)
  assert.equal(estaSumido({ visitas: 5, primeiraVisita: '2026-09-01', ultimaVisita: '2026-12-01' }, regra, '2026-12-31'), false)
})

// ── Handler com banco em memória ──────────────────────────────────────────
const SERVICOS = [{ id: 'corte', name: 'Corte', price: 47 }, { id: 'barba', name: 'Barba', price: 47 }, { id: 'corte-barba', name: 'Corte + Barba', price: 80 }, { id: 'sobrancelha', name: 'Sobrancelha', price: 15 }]
const PRODUTOS = [{ id: 'pomada-vision', name: 'Pomada Vision', size: '70 g', price: 30 }, { id: 'p80', name: 'Pomada Infinity', size: '80 g', price: 45 }, { id: 'p160', name: 'Pomada Infinity', size: '160 g', price: 80 }]

function montar() {
  const repo = repoMemoria(catalogoInicial(SERVICOS, PRODUTOS, '2027-01-01T12:00:00.000Z'))
  const usuarios = new Map([
    ['felipe@x.com', { email: 'felipe@x.com', papel: 'admin', versao: 1 }],
    ['lucas@x.com', { email: 'lucas@x.com', papel: 'gestao', versao: 1 }],
    ['ver@x.com', { email: 'ver@x.com', papel: 'leitura', versao: 1 }],
  ])
  const relogio = { d: new Date('2027-01-15T17:30:00.000Z') }
  const status = []
  const h = criarHandler({
    repo, segredoProxy: 'proxy-teste', exigirProxy: true,
    verificarToken: (t) => { const [p, sub, v] = t.split(':'); return p === 'tk' ? { sub, v: Number(v) } : null },
    buscarUsuario: async (e) => usuarios.get(e) ?? null,
    agora: () => relogio.d,
  })
  const chamar = async (metodo, caminho, { tk = 'tk:lucas@x.com:1', corpo, proxy = 'proxy-teste' } = {}) => {
    const [p, q] = caminho.split('?')
    const r = await h({
      requestContext: { http: { method: metodo } }, rawPath: `/api/gestao${p}`,
      queryStringParameters: q ? Object.fromEntries(new URLSearchParams(q)) : undefined,
      headers: { ...(tk ? { authorization: `Bearer ${tk}` } : {}), ...(proxy ? { 'x-geo-proxy': proxy } : {}) },
      body: corpo === undefined ? undefined : typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
    })
    status.push(r.statusCode)
    return { status: r.statusCode, ...JSON.parse(r.body || '{}') }
  }
  return { repo, usuarios, relogio, chamar, status }
}

caso('fluxo: catálogo, cliente novo pelo telefone, atendimento, relatório, apagar cliente', async () => {
  const { chamar } = montar()
  const cat = await chamar('GET', '/catalogo')
  assert.equal(cat.itens.find((i) => i.id === 'p80').nome, 'Pomada Infinity 80 g')
  assert.equal((await chamar('POST', '/catalogo/corte/custos', { corpo: { custoCentavos: 500 } })).item.custos[0].desde, null)
  const a = await chamar('POST', '/atendimentos', { corpo: { cliente: { nome: 'João Pedro', telefone: '6291234567' }, itens: [{ itemId: 'corte' }, { itemId: 'sobrancelha' }], totalCentavos: 6000, pagamento: 'pix', observacao: 'Prefere tesoura' } })
  assert.equal(a.status, 201)
  assert.equal(a.atendimento.cliente.novo, true)
  assert.equal(a.atendimento.totalCentavos, 6000)
  assert.equal(a.atendimento.descontoCentavos, 200)
  const b = await chamar('POST', '/atendimentos', { corpo: { cliente: { nome: 'joao pedro', telefone: '62991234567' }, itens: [{ itemId: 'corte-barba' }], pagamento: 'dinheiro' } })
  assert.equal(b.atendimento.cliente.id, a.atendimento.cliente.id)
  const cli = await chamar('GET', `/clientes/${a.atendimento.cliente.id}`)
  assert.equal(cli.historico.length, 2)
  assert.equal(cli.cliente.totalCentavos, 14000)
  const r1 = await chamar('GET', '/relatorio?mes=2027-01')
  assert.equal(r1.totais.faturamentoCentavos, 14000)
  const ap = await chamar('DELETE', `/clientes/${a.atendimento.cliente.id}`)
  assert.deepEqual([ap.apagado, ap.atendimentosAnonimizados], [true, 2])
  const r2 = await chamar('GET', '/relatorio?mes=2027-01')
  assert.equal(r2.totais.faturamentoCentavos, 14000)
  // Apagar não muda os indicadores do mês: a pessoa vira um id anônimo.
  assert.deepEqual([r2.totais.semCadastro, r2.totais.clientesAtendidos, r2.totais.novos], [0, 1, 1])
  const lista = await chamar('GET', '/atendimentos?mes=2027-01')
  assert.ok(lista.atendimentos.every((x) => x.cliente === null && x.observacao === ''))
  assert.equal((await chamar('GET', `/clientes/${a.atendimento.cliente.id}`)).erro, 'nao-encontrado')
})

caso('idempotência: mesmo idExterno não duplica; outro usuário cria outro', async () => {
  const { chamar } = montar()
  const corpo = { idExterno: 'painel-1', itens: [{ itemId: 'corte' }], pagamento: 'pix' }
  const x = await chamar('POST', '/atendimentos', { corpo })
  const y = await chamar('POST', '/atendimentos', { corpo })
  const z = await chamar('POST', '/atendimentos', { tk: 'tk:felipe@x.com:1', corpo })
  assert.deepEqual([x.status, y.status, y.repetido, z.status], [201, 200, true, 201])
  assert.equal(y.atendimento.id, x.atendimento.id)
  assert.notEqual(z.atendimento.id, x.atendimento.id)
  assert.equal((await chamar('GET', '/atendimentos?mes=2027-01')).atendimentos.length, 2)
})

caso('permissões: leitura não entra; chave de API e rotas antigas desativadas; versão antiga', async () => {
  const { chamar, usuarios } = montar()
  for (const [m, c] of [['GET', '/inicio'], ['GET', '/periodo?de=2027-01-01&ate=2027-01-31'], ['GET', '/clientes'], ['POST', '/atendimentos'], ['GET', '/catalogo']]) {
    const r = await chamar(m, c, { tk: 'tk:ver@x.com:1', corpo: m === 'POST' ? {} : undefined })
    assert.deepEqual([r.status, r.erro], [401, 'permissao'], `${m} ${c}`)
  }
  const falsa = `slvg_abcdefgh_${'a'.repeat(43)}`
  for (const [m, c] of [['GET', '/catalogo'], ['POST', '/atendimentos'], ['POST', '/rascunhos']]) {
    assert.deepEqual([(await chamar(m, c, { tk: falsa, corpo: m === 'POST' ? {} : undefined })).erro], [c === '/rascunhos' ? 'rota' : 'chave'], `${m} ${c}`)
  }
  for (const [m, c] of [['GET', '/chaves'], ['POST', '/chaves'], ['POST', '/chaves/abcdefgh/revogar'], ['GET', '/rascunhos'], ['POST', '/rascunhos'], ['POST', '/rascunhos/r-0000000000/confirmar']]) {
    const r = await chamar(m, c, { tk: 'tk:felipe@x.com:1', corpo: m === 'POST' ? { nome: 'x', texto: 'x' } : undefined })
    assert.deepEqual([r.status, r.erro], [400, 'rota'], `${m} ${c}`)
  }
  usuarios.get('lucas@x.com').versao = 2
  assert.equal((await chamar('GET', '/inicio')).erro, 'sessao')
  assert.equal((await chamar('GET', '/inicio', { tk: '' })).erro, 'sessao')
  assert.deepEqual([(await chamar('GET', '/inicio', { proxy: '' })).status], [401])
})

caso('nenhuma resposta 403 ou 404 nos caminhos de erro', async () => {
  const { chamar, status } = montar()
  await chamar('GET', '/nada')
  await chamar('PATCH', '/atendimentos')
  await chamar('GET', '/atendimentos/202701-0000000000')
  await chamar('PUT', '/atendimentos/202701-0000000000', { corpo: { versao: 1 } })
  await chamar('DELETE', '/atendimentos/xyz')
  await chamar('GET', '/clientes/c-0000000000')
  await chamar('DELETE', '/clientes/c-0000000000')
  await chamar('PUT', '/catalogo/nada', { corpo: { versao: 1, nome: 'aa' } })
  await chamar('GET', '/periodo?de=2027-01-31&ate=2027-01-01')
  await chamar('POST', '/atendimentos', { corpo: '[1]' })
  await chamar('POST', '/atendimentos', { corpo: '{x' })
  await chamar('POST', '/atendimentos', { corpo: { texto: 'x'.repeat(20000) } })
  await chamar('GET', '/catalogo', { tk: 'tk:ver@x.com:1' })
  await chamar('GET', '/inicio', { proxy: 'errado' })
  await chamar('GET', '/inicio', { tk: 'slvg_xxx' })
  assert.ok(status.every((s) => s !== 403 && s !== 404), status.join(','))
  assert.ok(status.includes(400) && status.includes(422) && status.includes(401))
})

caso('edição: versão velha dá 409; mudar de mês troca o id e mantém o cliente', async () => {
  const { chamar } = montar()
  const a = await chamar('POST', '/atendimentos', { corpo: { cliente: { nome: 'Ana Souza' }, itens: [{ itemId: 'corte' }], pagamento: 'pix' } })
  const id = a.atendimento.id
  assert.equal((await chamar('PUT', `/atendimentos/${id}`, { corpo: { versao: 9, itens: [{ itemId: 'barba' }], pagamento: 'pix', cliente: { id: a.atendimento.cliente.id } } })).status, 409)
  const e = await chamar('PUT', `/atendimentos/${id}`, { corpo: { versao: 1, dia: '2026-12-20', itens: [{ itemId: 'barba' }], pagamento: 'pix', cliente: { id: a.atendimento.cliente.id } } })
  assert.equal(e.status, 200)
  assert.ok(e.atendimento.id.startsWith('202612-'))
  assert.equal(e.idAnterior, id)
  assert.equal((await chamar('GET', `/atendimentos/${id}`)).erro, 'nao-encontrado')
  const c = await chamar('GET', `/clientes/${a.atendimento.cliente.id}`)
  assert.deepEqual([c.cliente.ultimaVisita, c.historico.length], ['2026-12-20', 1])
  assert.equal((await chamar('POST', '/atendimentos', { corpo: { cliente: { nome: 'ana souza' }, itens: [{ itemId: 'corte' }], pagamento: 'pix' } })).atendimento.cliente.id, a.atendimento.cliente.id)
  await chamar('POST', '/clientes', { corpo: { nome: 'Ana Souza', telefone: '62988887777' } })
  assert.equal((await chamar('POST', '/atendimentos', { corpo: { cliente: { nome: 'Ana Souza' }, itens: [{ itemId: 'corte' }], pagamento: 'pix' } })).erro, 'cliente-ambiguo')
  assert.equal((await chamar('POST', '/clientes', { corpo: { nome: 'Outro', telefone: '62988887777' } })).erro, 'telefone-existe')
})

caso('fixos, ajustes e início: sugestões, taxa da maquininha e lucro até agora', async () => {
  const { chamar, relogio } = montar()
  relogio.d = new Date('2026-12-10T15:00:00.000Z')
  await chamar('POST', '/fixos', { corpo: { mes: '2026-12', categoria: 'aluguel', valorCentavos: 120000 } })
  await chamar('POST', '/fixos', { corpo: { mes: '2026-12', categoria: 'agua', valorCentavos: 9870 } })
  relogio.d = new Date('2027-01-15T17:30:00.000Z')
  const f = await chamar('GET', '/fixos?mes=2027-01')
  assert.deepEqual(f.sugestoes.map((s) => s.categoria), ['aluguel', 'agua', 'energia'])
  const aj = await chamar('GET', '/ajustes')
  const p = await chamar('PUT', '/ajustes', { corpo: { versao: aj.ajustes.versao, taxas: { credito: { bps: 498 } } } })
  assert.deepEqual(p.ajustes.taxas.credito, [{ desde: null, bps: 498 }])
  await chamar('POST', '/atendimentos', { corpo: { itens: [{ itemId: 'corte' }], pagamento: 'credito' } })
  await chamar('POST', '/fixos', { corpo: { mes: '2027-01', categoria: 'aluguel', valorCentavos: 120000 } })
  const i = await chamar('GET', '/inicio')
  assert.equal(i.hoje.atendimentos, 1)
  assert.equal(i.hoje.lucroBrutoCentavos, 4700 - 234)
  assert.equal(i.mes.lucroLiquidoAteAgoraCentavos, 4700 - 234 - 120000)
  assert.ok(i.avisos.some((a) => a.tipo === 'fixo-faltando' && a.categorias.some((c) => c.categoria === 'agua' && c.mesAnteriorCentavos === 9870)))
  assert.equal(i.maisUsados[0], 'corte')
})

caso('idempotência: reenviar depois de mudar o atendimento de mês devolve o mesmo', async () => {
  const { chamar } = montar()
  const corpo = { idExterno: 'painel-9', itens: [{ itemId: 'corte' }], pagamento: 'pix' }
  const a = await chamar('POST', '/atendimentos', { corpo })
  const e = await chamar('PUT', `/atendimentos/${a.atendimento.id}`, { corpo: { versao: 1, dia: '2026-12-20', itens: [{ itemId: 'corte' }], pagamento: 'pix' } })
  assert.ok(e.atendimento.id.startsWith('202612-'))
  const b = await chamar('POST', '/atendimentos', { corpo })
  assert.deepEqual([b.status, b.atendimento.id], [200, e.atendimento.id])
  assert.equal((await chamar('GET', '/atendimentos?mes=2027-01')).atendimentos.length, 0)
})

caso('editar com desconto e apagar: total, cliente e período acompanham', async () => {
  const { chamar } = montar()
  await chamar('POST', '/catalogo/corte/custos', { corpo: { custoCentavos: 500 } })
  const a = await chamar('POST', '/atendimentos', { corpo: { cliente: { nome: 'Caio Prado' }, itens: [{ itemId: 'corte' }, { itemId: 'pomada-vision' }], pagamento: 'pix' } })
  assert.equal(a.atendimento.totalCentavos, 7700)
  // Desconto no total: 70 no lugar de 77, em duas formas.
  const e = await chamar('PUT', `/atendimentos/${a.atendimento.id}`, { corpo: { versao: 1, cliente: { id: a.atendimento.cliente.id }, itens: [{ itemId: 'corte' }, { itemId: 'pomada-vision' }], totalCentavos: 7000, pagamentos: [{ forma: 'pix', valorCentavos: 5000 }, { forma: 'dinheiro', valorCentavos: 2000 }] } })
  assert.deepEqual([e.status, e.atendimento.totalCentavos, e.atendimento.descontoCentavos, e.atendimento.versao], [200, 7000, 700, 2])
  assert.equal((await chamar('GET', `/clientes/${a.atendimento.cliente.id}`)).cliente.totalCentavos, 7000)
  const ap = await chamar('DELETE', `/atendimentos/${a.atendimento.id}`)
  assert.equal(ap.apagado, true)
  const c = await chamar('GET', `/clientes/${a.atendimento.cliente.id}`)
  assert.deepEqual([c.cliente.visitas, c.cliente.totalCentavos, c.historico.length], [0, 0, 0])
  assert.equal((await chamar('GET', '/periodo?de=2027-01-01&ate=2027-01-31')).totais.atendimentos, 0)
  assert.equal((await chamar('DELETE', `/atendimentos/${a.atendimento.id}`)).erro, 'nao-encontrado')
})

caso('período: dia, virada de mês e mês; custos pelo dia pago; novos pelo início do período', async () => {
  const { chamar } = montar()
  await chamar('POST', '/catalogo/corte/custos', { corpo: { custoCentavos: 500 } })
  await chamar('POST', '/fixos', { corpo: { mes: '2027-01', categoria: 'aluguel', valorCentavos: 100000 } })
  const ana = await chamar('POST', '/atendimentos', { corpo: { dia: '2027-01-03', cliente: { nome: 'Ana Lima' }, itens: [{ itemId: 'corte' }], pagamento: 'pix' } })
  await chamar('POST', '/atendimentos', { corpo: { dia: '2027-01-10', cliente: { id: ana.atendimento.cliente.id }, itens: [{ itemId: 'corte' }], totalCentavos: 4000, pagamento: 'dinheiro' } })
  await chamar('POST', '/atendimentos', { corpo: { dia: '2027-01-10', itens: [{ itemId: 'barba' }], pagamento: 'pix' } })
  await chamar('POST', '/atendimentos', { corpo: { dia: '2026-12-28', itens: [{ itemId: 'corte' }], pagamento: 'pix' } })
  const dia = await chamar('GET', '/periodo?de=2027-01-10&ate=2027-01-10')
  assert.deepEqual([dia.totais.atendimentos, dia.totais.faturamentoCentavos, dia.totais.fixosCentavos, dia.fixos.length], [2, 8700, 0, 0])
  assert.deepEqual([dia.totais.novos, dia.totais.voltaram], [0, 1])
  assert.equal(dia.atendimentos.length, 2)
  const mes = await chamar('GET', '/periodo?de=2027-01-01&ate=2027-01-31')
  assert.deepEqual([mes.totais.atendimentos, mes.totais.faturamentoCentavos, mes.totais.fixosCentavos, mes.fixos.map((f) => f.dia)], [3, 4700 + 4000 + 4700, 100000, ['2027-01-15']])
  assert.equal(mes.totais.lucroLiquidoCentavos, 13400 - 1000 - 100000)
  assert.equal(mes.totais.novos, 1)
  assert.ok(mes.avisos.some((a) => a.tipo === 'sem-custo' && a.itens.includes('barba')))
  assert.deepEqual(mes.porItem.map((p) => [p.itemId, p.quantidade]), [['corte', 2], ['barba', 1]])
  const virada = await chamar('GET', '/periodo?de=2026-12-27&ate=2027-01-03&ano=1')
  assert.deepEqual([virada.totais.atendimentos, virada.porMes.length, virada.fixos.length], [2, 2, 0])
  assert.equal(virada.ano.faturamentoCentavos, 13400)
  const so = await chamar('GET', '/periodo?de=2027-01-01&ate=2027-01-31&lista=0')
  assert.deepEqual([so.atendimentos.length, so.atendimentosTotal], [0, 3])
  for (const q of ['de=2027-01-05&ate=2027-01-01', 'de=2025-01-01&ate=2027-01-01', 'de=x&ate=2027-01-01']) assert.equal((await chamar('GET', `/periodo?${q}`)).erro, 'validacao', q)
})

caso('validação: pagamento único diferente do total, telefone sem dígito, id de rota esquisito', async () => {
  const { chamar } = montar()
  const r = await chamar('POST', '/atendimentos', { corpo: { itens: [{ itemId: 'corte' }], pagamentos: [{ forma: 'pix', valorCentavos: 1 }] } })
  assert.deepEqual([r.status, r.campos?.pagamentos], [422, 'pagamentos-soma'])
  assert.equal((await chamar('POST', '/atendimentos', { corpo: { itens: [{ itemId: 'corte' }], pagamentos: [{ forma: 'pix', valorCentavos: 4700 }] } })).status, 201)
  assert.equal((await chamar('POST', '/clientes', { corpo: { nome: 'Teste', telefone: 'abc' } })).campos?.telefone, 'telefone')
  for (const c of ['/clientes/%E0%A4%A', `/clientes/c-${'a'.repeat(2000)}`, '/atendimentos/..%2F']) {
    const x = await chamar('GET', c)
    assert.deepEqual([x.status, x.erro], [400, 'rota'], c)
  }
})

caso('taxa e custo com data na primeira vez', async () => {
  const { chamar } = montar()
  const aj = await chamar('GET', '/ajustes')
  const p = await chamar('PUT', '/ajustes', { corpo: { versao: aj.ajustes.versao, taxas: { credito: { bps: 500, desde: '2027-01-10' } } } })
  assert.deepEqual(p.ajustes.taxas.credito, [{ desde: null, bps: 0 }, { desde: '2027-01-10', bps: 500 }])
  const antes = await chamar('POST', '/atendimentos', { corpo: { dia: '2027-01-05', itens: [{ itemId: 'corte' }], pagamento: 'credito' } })
  assert.equal(antes.atendimento.taxaCentavos, 0)
  const c = await chamar('POST', '/catalogo/barba/custos', { corpo: { custoCentavos: 900, desde: '2027-01-12' } })
  assert.deepEqual([c.item.custos[0].desde, c.avisos?.[0]?.tipo], [null, 'primeiro-custo'])
})

caso('custos com data: vários na mesma categoria, dia no período, mudar de mês, extrato sem duplicar, formato antigo', async () => {
  const { chamar, repo } = montar()
  const a1 = await chamar('POST', '/fixos', { corpo: { dia: '2027-01-05', categoria: 'aluguel', valorCentavos: 120000, forma: 'pix' } })
  assert.deepEqual([a1.status, a1.fixo.dia, a1.fixo.mes, a1.fixo.forma, a1.fixo.origem], [201, '2027-01-05', '2027-01', 'pix', 'manual'])
  await chamar('POST', '/fixos', { corpo: { dia: '2027-01-12', categoria: 'outros', descricao: 'Pomadas para revenda', valorCentavos: 30000 } })
  await chamar('POST', '/fixos', { corpo: { dia: '2027-01-14', categoria: 'outros', descricao: 'Pomadas para revenda', valorCentavos: 15000 } })
  const sem = await chamar('POST', '/fixos', { corpo: { categoria: 'agua', valorCentavos: 9870 } })
  assert.equal(sem.fixo.dia, '2027-01-15') // sem dia: hoje
  const f = await chamar('GET', '/fixos?mes=2027-01')
  assert.deepEqual(f.fixos.map((x) => x.dia), ['2027-01-05', '2027-01-12', '2027-01-14', '2027-01-15'])
  assert.equal(f.totalCentavos, 120000 + 30000 + 15000 + 9870)
  // Só o custo pago no dia entra no lucro do dia.
  const d12 = await chamar('GET', '/periodo?de=2027-01-12&ate=2027-01-12')
  assert.deepEqual([d12.totais.fixosCentavos, d12.totais.lucroLiquidoCentavos], [30000, -30000])
  // Mudar a data para dezembro muda o mês (e o id).
  const e = await chamar('PUT', `/fixos/${a1.fixo.id}`, { corpo: { versao: 1, dia: '2026-12-30' } })
  assert.ok(e.fixo.id.startsWith('202612-'))
  assert.equal(e.idAnterior, a1.fixo.id)
  assert.equal((await chamar('GET', '/fixos?mes=2027-01')).fixos.length, 3)
  assert.deepEqual((await chamar('GET', '/fixos?mes=2026-12')).fixos.map((x) => [x.dia, x.valorCentavos]), [['2026-12-30', 120000]])
  // Extrato do banco (futuro): a mesma linha não entra duas vezes; origem desconhecida recusa.
  const b1 = await chamar('POST', '/fixos', { corpo: { dia: '2027-01-10', categoria: 'energia', valorCentavos: 21040, origem: 'banco', idExterno: 'extrato-abc' } })
  const b2 = await chamar('POST', '/fixos', { corpo: { dia: '2027-01-10', categoria: 'energia', valorCentavos: 21040, origem: 'banco', idExterno: 'extrato-abc' } })
  assert.deepEqual([b1.status, b2.status, b2.repetido, b2.fixo.id], [201, 200, true, b1.fixo.id])
  assert.equal((await chamar('POST', '/fixos', { corpo: { dia: '2027-01-10', categoria: 'energia', valorCentavos: 1, origem: 'pix' } })).campos?.origem, 'origem')
  assert.equal((await chamar('POST', '/fixos', { corpo: { dia: '2027-05-10', categoria: 'energia', valorCentavos: 1 } })).campos?.dia, 'dia-futuro')
  // Formato antigo (sem dia) aparece no dia 1 do mês e pode ser editado.
  await repo.transacao([{ put: { pk: 'MES#2026-11', sk: 'F#202611-aaaaaaaaaa', id: '202611-aaaaaaaaaa', mes: '2026-11', categoria: 'internet', descricao: '', valorCentavos: 9990, versao: 1, criadoEm: '2026-11-03T12:00:00.000Z' } }])
  const nov = await chamar('GET', '/fixos?mes=2026-11')
  assert.deepEqual(nov.fixos.map((x) => [x.dia, x.origem]), [['2026-11-01', 'manual']])
  assert.equal((await chamar('GET', '/periodo?de=2026-11-01&ate=2026-11-01')).totais.fixosCentavos, 9990)
  assert.equal((await chamar('PUT', '/fixos/202611-aaaaaaaaaa', { corpo: { versao: 1, valorCentavos: 9900 } })).fixo.dia, '2026-11-01')
  // Sugestão do mês seguinte lembra o dia em que foi pago.
  const fev = await chamar('GET', '/fixos?mes=2027-02')
  assert.ok(fev.sugestoes.some((x) => x.categoria === 'outros' && x.mesAnteriorCentavos === 45000 && x.diaAnterior === 14))
})

export async function rodarTestes({ mostrar = true } = {}) {
  let falhas = 0
  for (const [nome, fn] of casos) {
    try {
      await fn()
      if (mostrar) console.log(`  ok   gestão: ${nome}`)
    } catch (e) {
      falhas++
      console.log(`FALHA  gestão: ${nome}\n         ${String(e?.message ?? e).split('\n').slice(0, 6).join('\n         ')}`)
    }
  }
  return falhas
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = await rodarTestes()
  console.log(f ? `\n${f} teste(s) da gestão falharam.` : `\nGestão: ${casos.length} testes passaram.`)
  process.exit(f ? 1 : 0)
}
