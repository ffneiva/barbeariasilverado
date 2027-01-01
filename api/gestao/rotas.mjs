/**
 * API da gestão da Silverado (GESTAO.md, seção 5). O handler recebe o banco
 * e a conferência de login por injeção (criarHandler), para rodar igual na
 * Lambda (index.mjs, DynamoDB), nos testes e no servidor de desenvolvimento
 * (repo-memoria.mjs).
 *
 * Duas regras do CloudFront da Silverado moldam as respostas:
 *   - 403 e 404 viram a página HTML do site: esta API nunca responde 403 nem
 *     404 (permissão é 401 "permissao", registro inexistente é 422
 *     "nao-encontrado", rota inexistente é 400 "rota").
 *   - Só passam os cabeçalhos da lista: a idempotência vai no corpo
 *     (idExterno).
 *
 * Só o login do painel entra (papéis admin e gestao). As chaves de API e os
 * rascunhos de texto livre foram desativados em 01/2027: a integração futura
 * com o WhatsApp (Evolution) vai ganhar um desenho próprio quando for a hora.
 *
 * Os logs levam só rota, status, código de erro e duração: nunca corpo,
 * nome de cliente ou texto livre.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import {
  AJUSTES_PADRAO, CATEGORIAS, FORMAS, NOMES_FORMAS,
  brasilia, calcularAtendimento, custoVigente, diasEntre, diasNoMes, estaSumido, indicadoresClientes, intervaloCliente,
  mesDe, normalizar, prazoSumido, resumoCliente, slug, somarDias, somarMeses, sugestoesFixos, totaisMes,
} from './calculo.mjs'
import {
  ehDia, ehMes, validarAjustes, validarAtendimento, validarCliente, validarCusto, validarFixo,
  validarItemEdicao, validarItemNovo, validarListaCustos,
} from './validacao.mjs'
import { ErroCondicao } from './repo-memoria.mjs'

const CABECALHOS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store, max-age=0',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
}
const MAX_CORPO = 16 * 1024
const DIA_S = 86400
/** Período mais longo de uma consulta (um ano e uns dias). */
const MAX_DIAS_PERIODO = 370
const MENSAGENS = {
  corpo: 'O corpo precisa ser um objeto JSON de até 16 kB.',
  rota: 'Essa rota não existe. Veja GESTAO.md, seção 5.',
  sessao: 'Sessão terminada. Entre de novo.',
  chave: 'As chaves de API foram desativadas. Entre pelo painel.',
  permissao: 'Este acesso não libera esta ação.',
  versao: 'Alguém mudou este registro antes. Confira e salve de novo.',
  'telefone-existe': 'Já existe um cliente com esse telefone.',
  validacao: 'Confira os campos marcados.',
  'nao-encontrado': 'Registro não encontrado.',
  'cliente-ambiguo': 'Há mais de um cliente com esse nome. Escolha na lista.',
  proxy: 'Chame pelo endereço do site.',
  interno: 'Falha inesperada. Nada foi gravado pela metade.',
}

export class ErroApi extends Error {
  constructor(status, erro, extra = {}) {
    super(erro)
    this.status = status
    this.erro = erro
    this.extra = extra
  }
}
const falha = (status, erro, extra) => { throw new ErroApi(status, erro, extra) }
const invalido = (campos) => falha(422, 'validacao', { campos })
const naoEncontrado = (campo) => falha(422, 'nao-encontrado', campo ? { campos: { [campo]: 'nao-encontrado' } } : {})

// ── Identificadores ───────────────────────────────────────────────────────

const ALFABETO = '0123456789abcdefghjkmnpqrstvwxyz'
export function idAleatorio(n = 10) {
  return [...randomBytes(n)].map((b) => ALFABETO[b & 31]).join('')
}
function iguais(a, b) {
  const x = Buffer.from(String(a ?? ''))
  const y = Buffer.from(String(b ?? ''))
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y)
}

// ── Handler ────────────────────────────────────────────────────────────────

/**
 * deps:
 *   repo             banco (repo-dynamo.mjs ou repo-memoria.mjs)
 *   verificarToken   token do painel → { sub, v } ou null (verificar da Lambda do painel)
 *   buscarUsuario    email → usuário de silverado-usuarios ou null
 *   segredoProxy, exigirProxy   cabeçalho x-geo-proxy do CloudFront
 *   papeis           papéis com acesso à gestão (padrão admin e gestao)
 *   agora, log                  relógio e log (injetáveis nos testes)
 */
export function criarHandler(deps) {
  const {
    repo, verificarToken, buscarUsuario, segredoProxy = '', exigirProxy = false,
    papeis = ['admin', 'gestao'], agora = () => new Date(), log = () => {},
  } = deps

  // ── Leituras ──
  const lerCatalogo = async () => new Map((await repo.query('CATALOGO')).map((i) => [i.sk, i]))
  const lerAjustes = async () => {
    const a = await repo.get('AJUSTES', 'GERAL')
    return a ? { ...AJUSTES_PADRAO, ...a, taxas: { ...AJUSTES_PADRAO.taxas, ...a.taxas } } : structuredClone(AJUSTES_PADRAO)
  }
  const lerClientes = async () => repo.query('CLIENTES')
  const lerMes = async (mes) => {
    const itens = await repo.query(`MES#${mes}`)
    // Custo gravado antes de ter dia (só o mês) conta como pago no dia 1.
    return { atendimentos: itens.filter((i) => i.sk.startsWith('A#')), fixos: itens.filter((i) => i.sk.startsWith('F#')).map((f) => (f.dia ? f : { ...f, dia: `${mes}-01` })) }
  }
  const lerAtendimento = async (id) => {
    const m = /^(\d{4})(\d{2})-[0-9a-z]{10}$/.exec(String(id ?? ''))
    return m ? repo.get(`MES#${m[1]}-${m[2]}`, `A#${id}`) : null
  }
  /** Atendimentos de um cliente: o índice (eventual) mais os meses recentes (consistentes). */
  async function atendimentosDoCliente(cli, ctx) {
    const [indice, atual, anterior] = await Promise.all([repo.queryCliente(cli), lerMes(ctx.mes), lerMes(somarMeses(ctx.mes, -1))])
    const recentes = [...atual.atendimentos, ...anterior.atendimentos]
    const porId = new Map(indice.filter((a) => !a.dia || a.dia < `${somarMeses(ctx.mes, -1)}-01`).map((a) => [a.id, a]))
    for (const a of recentes) if (a.cli === cli) porId.set(a.id, a)
    return [...porId.values()].sort((a, b) => a.quando.localeCompare(b.quando))
  }
  async function recalcularCliente(cli, ctx) {
    if (!cli) return
    const ats = await atendimentosDoCliente(cli, ctx)
    await repo.atualizar('CLIENTES', cli, { definir: resumoCliente(ats) })
  }

  // ── Formatação ──
  function formatar(at, catalogo, ajustes, ctx, extra = {}) {
    const c = calcularAtendimento(at, catalogo, ajustes)
    return ({
      id: at.id, dia: at.dia, hora: at.hora, versao: at.versao,
      cliente: at.cli ? { id: at.cli, nome: at.clienteNome ?? '', ...(extra.clienteNovo !== undefined ? { novo: extra.clienteNovo } : {}) } : null,
      itens: c.itens.map(({ receitaCentavos: _r, ...l }) => l),
      totalCentavos: c.totalCentavos, descontoCentavos: c.descontoCentavos, custoCentavos: c.custoCentavos,
      taxaCentavos: c.taxaCentavos, lucroBrutoCentavos: c.lucroBrutoCentavos,
      pagamentos: at.pagamentos, observacao: at.observacao ?? '', origem: at.origem,
      avisos: c.avisos,
    })
  }
  const clientePublico = (c, ajustes, hoje) => ({
    id: c.sk, nome: c.nome, telefone: c.telefone ?? '', visitas: c.visitas ?? 0, primeiraVisita: c.primeiraVisita ?? null,
    ultimaVisita: c.ultimaVisita ?? null, totalCentavos: c.totalCentavos ?? 0, versao: c.versao,
    sumido: estaSumido(c, ajustes.sumido, hoje), prazoSumidoDias: prazoSumido(c, ajustes.sumido),
  })
  const itemPublico = (i, ctx) => ({
    id: i.sk, tipo: i.tipo, nome: i.nome, precoCentavos: i.precoCentavos, aPartirDe: !!i.aPartirDe, ativo: i.ativo !== false, ordem: i.ordem ?? 0,
    custos: i.custos ?? [], custoAtualCentavos: custoVigente(i, ctx.dia), versao: i.versao,
  })
  const auditoria = (ctx, acao, alvo) => ({
    put: { pk: `LOG#${ctx.mes}`, sk: `${ctx.agoraIso}#${idAleatorio(6)}`, acao, alvo, quem: ctx.quem, expiraEm: ctx.epoch + 730 * DIA_S },
  })

  // ── Clientes no lançamento ──
  async function resolverCliente(entrada, ctx, ops) {
    if (!entrada) return null
    if (entrada.id) {
      const c = await repo.get('CLIENTES', entrada.id)
      if (!c) naoEncontrado('cliente.id')
      return { id: c.sk, nome: c.nome, novo: false }
    }
    const todos = await lerClientes()
    if (entrada.telefone) {
      const t = todos.find((c) => c.telefone === entrada.telefone)
      if (t) return { id: t.sk, nome: t.nome, novo: false }
    }
    const nb = normalizar(entrada.nome)
    const mesmos = todos.filter((c) => c.nomeBusca === nb && (!entrada.telefone || !c.telefone))
    if (mesmos.length > 1) {
      falha(422, 'cliente-ambiguo', { candidatos: mesmos.map((c) => ({ id: c.sk, nome: c.nome, ultimaVisita: c.ultimaVisita ?? null })) })
    }
    if (mesmos.length === 1) {
      const c = mesmos[0]
      return { id: c.sk, nome: c.nome, novo: false, telefoneNovo: entrada.telefone && !c.telefone ? entrada.telefone : undefined }
    }
    const novo = {
      pk: 'CLIENTES', sk: `c-${idAleatorio(10)}`, nome: entrada.nome, nomeBusca: nb, telefone: entrada.telefone ?? '',
      visitas: 0, primeiraVisita: null, ultimaVisita: null, totalCentavos: 0, versao: 1, criadoEm: ctx.agoraIso, atualizadoEm: ctx.agoraIso,
    }
    ops.push({ put: novo, se: 'novo' }, auditoria(ctx, 'cliente-criado', novo.sk))
    return { id: novo.sk, nome: novo.nome, novo: true }
  }

  function montarAtendimento(d, cliente, meta) {
    return {
      pk: `MES#${mesDe(d.dia)}`, sk: `A#${meta.id}`, id: meta.id,
      dia: d.dia, hora: d.hora, quando: `${d.dia}T${d.hora}`,
      ...(cliente ? { cli: cliente.id, clienteNome: cliente.nome } : {}),
      itens: d.itens, totalCentavos: d.totalCentavos, pagamentos: d.pagamentos, observacao: d.observacao,
      origem: meta.origem, lancadoPor: meta.lancadoPor, idExterno: d.idExterno ?? null, idemPk: meta.idemPk ?? null,
      versao: meta.versao, criadoEm: meta.criadoEm, atualizadoEm: meta.atualizadoEm,
    }
  }
  const novoIdMes = (dia) => `${mesDe(dia).replace('-', '')}-${idAleatorio(10)}`

  /** POST /atendimentos. */
  async function criarAtendimento(ctx, corpo) {
    const [catalogo, ajustes] = await Promise.all([lerCatalogo(), lerAjustes()])
    const v = validarAtendimento(corpo, { catalogo, hoje: ctx.dia, hora: ctx.hora })
    if (v.campos) invalido(v.campos)
    const d = v.dados
    // Idempotência: o painel manda um idExterno por lançamento; tocar duas
    // vezes em Salvar (ou repetir depois de cair a internet) não duplica.
    const idem = d.idExterno ? { pk: `IDEM#A#${ctx.origemIdem}`, sk: d.idExterno } : null
    let idemVelho = false
    if (idem) {
      const r = await repo.get(idem.pk, idem.sk)
      if (r?.atendimentoId) {
        const existente = await lerAtendimento(r.atendimentoId)
        if (existente) return { status: 200, corpo: { repetido: true, atendimento: formatar(existente, catalogo, ajustes, ctx) } }
        idemVelho = true
      } else if (r) idemVelho = true
    }
    const ops = []
    const cliente = await resolverCliente(d.cliente, ctx, ops)
    const at = montarAtendimento(d, cliente, {
      id: novoIdMes(d.dia), origem: 'painel',
      lancadoPor: ctx.quem, versao: 1, criadoEm: ctx.agoraIso, atualizadoEm: ctx.agoraIso, idemPk: idem?.pk,
    })
    ops.push({ put: at, se: 'novo' })
    const iIdem = ops.length
    if (idem) ops.push({ put: { ...idem, atendimentoId: at.id, expiraEm: ctx.epoch + 30 * DIA_S }, se: idemVelho ? undefined : 'novo' })
    ops.push(auditoria(ctx, 'atendimento-criado', at.id))
    try {
      await repo.transacao(ops)
    } catch (e) {
      if (!(e instanceof ErroCondicao)) throw e
      if (idem && e.indice === iIdem) {
        const r = await repo.get(idem.pk, idem.sk)
        const existente = r?.atendimentoId && (await lerAtendimento(r.atendimentoId))
        if (existente) return { status: 200, corpo: { repetido: true, atendimento: formatar(existente, catalogo, ajustes, ctx) } }
      }
      throw e
    }
    if (cliente?.telefoneNovo) await repo.atualizar('CLIENTES', cliente.id, { definir: { telefone: cliente.telefoneNovo } })
    await recalcularCliente(cliente?.id, ctx)
    return { status: 201, corpo: { repetido: false, atendimento: formatar(at, catalogo, ajustes, ctx, { clienteNovo: cliente?.novo }) } }
  }

  const exigirVersao = (corpo) => {
    if (!Number.isInteger(corpo.versao)) invalido({ versao: 'obrigatorio' })
    return corpo.versao
  }

  // ── Rotas ──
  const R = []
  // Ids de rota só com letras, dígitos, - e _ (até 80): nada de %, nada de
  // chave gigante chegando ao DynamoDB (seria 500); fora disso é 400 "rota".
  const rota = (metodo, caminho, acesso, fn) => R.push({ metodo, re: new RegExp(`^${caminho.replace(/:(\w+)/g, '(?<$1>[0-9A-Za-z_-]{1,80})')}$`), acesso, fn })

  // Tela inicial
  rota('GET', '/inicio', 'sessao', async (ctx) => {
    const ant = somarMeses(ctx.mes, -1)
    const [catalogo, ajustes, atual, anterior, antes, clientes] = await Promise.all([
      lerCatalogo(), lerAjustes(), lerMes(ctx.mes), lerMes(ant), lerMes(somarMeses(ctx.mes, -2)), lerClientes(),
    ])
    const mapaCli = new Map(clientes.map((c) => [c.sk, c]))
    // Mais recente primeiro; no mesmo minuto, o último lançado em cima.
    const deHoje = atual.atendimentos.filter((a) => a.dia === ctx.dia).sort((a, b) => b.quando.localeCompare(a.quando) || String(b.criadoEm).localeCompare(String(a.criadoEm)))
    const th = totaisMes({ mes: ctx.mes, atendimentos: deHoje, catalogo, ajustes, clientes: mapaCli }).totais
    const tm = totaisMes({ mes: ctx.mes, atendimentos: atual.atendimentos, fixos: atual.fixos, catalogo, ajustes, clientes: mapaCli }).totais
    const ateDia = Number(ctx.dia.slice(8))
    const ta = totaisMes({ mes: ant, atendimentos: anterior.atendimentos, catalogo, ajustes, ateDia: `${ant}-${String(Math.min(ateDia, diasNoMes(ant))).padStart(2, '0')}` }).totais
    const uso = new Map()
    const desde = somarDias(ctx.dia, -60)
    for (const a of [...atual.atendimentos, ...anterior.atendimentos, ...antes.atendimentos]) if (a.dia >= desde) for (const l of a.itens) uso.set(l.itemId, (uso.get(l.itemId) ?? 0) + l.quantidade)
    const ativos = [...catalogo.values()].filter((i) => i.ativo !== false)
    const maisUsados = ativos.sort((a, b) => (uso.get(b.sk) ?? 0) - (uso.get(a.sk) ?? 0) || (a.ordem ?? 0) - (b.ordem ?? 0)).map((i) => i.sk)
    const avisos = []
    const semCusto = ativos.filter((i) => !(i.custos ?? []).length).map((i) => i.sk)
    if (semCusto.length) avisos.push({ tipo: 'sem-custo', itens: semCusto })
    const faltando = sugestoesFixos(atual.fixos, anterior.fixos)
    if (faltando.length) avisos.push({ tipo: 'fixo-faltando', categorias: faltando.map((f) => ({ categoria: f.categoria, descricao: f.descricao, mesAnteriorCentavos: f.mesAnteriorCentavos })) })
    return {
      hoje: {
        dia: ctx.dia, atendimentos: th.atendimentos, faturamentoCentavos: th.faturamentoCentavos, lucroBrutoCentavos: th.lucroBrutoCentavos,
        lista: deHoje.map((a) => formatar(a, catalogo, ajustes, ctx)),
      },
      mes: {
        mes: ctx.mes, ateDia, atendimentos: tm.atendimentos, faturamentoCentavos: tm.faturamentoCentavos, lucroBrutoCentavos: tm.lucroBrutoCentavos,
        fixosLancadosCentavos: tm.fixosCentavos, lucroLiquidoAteAgoraCentavos: tm.lucroLiquidoCentavos,
        anteriorMesmoPeriodo: { atendimentos: ta.atendimentos, faturamentoCentavos: ta.faturamentoCentavos, lucroBrutoCentavos: ta.lucroBrutoCentavos },
      },
      avisos,
      maisUsados,
    }
  })

  // Relatório
  rota('GET', '/relatorio', 'sessao', async (ctx) => {
    const q = ctx.query
    const [catalogo, ajustes, clientes] = await Promise.all([lerCatalogo(), lerAjustes(), lerClientes()])
    const mapaCli = new Map(clientes.map((c) => [c.sk, c]))
    if (q.de || q.ate) {
      if (!ehMes(q.de) || !ehMes(q.ate) || q.ate < q.de) invalido({ de: 'mes', ate: 'mes' })
      const meses = []
      for (let m = q.de; m <= q.ate && meses.length < 12; m = somarMeses(m, 1)) meses.push(m)
      const dados = await Promise.all(meses.map(lerMes))
      return { meses: meses.map((mes, i) => ({ mes, totais: totaisMes({ mes, ...dados[i], catalogo, ajustes, clientes: mapaCli }).totais })) }
    }
    const mes = q.mes ?? ctx.mes
    if (!ehMes(mes)) invalido({ mes: 'mes' })
    const ant = somarMeses(mes, -1)
    const ano = mes.slice(0, 4)
    const mesesAno = []
    for (let m = `${ano}-01`; m < ant; m = somarMeses(m, 1)) mesesAno.push(m)
    const [dM, dA, ...doAno] = await Promise.all([lerMes(mes), lerMes(ant), ...mesesAno.map(lerMes)])
    const r = totaisMes({ mes, ...dM, catalogo, ajustes, clientes: mapaCli })
    const ra = totaisMes({ mes: ant, ...dA, catalogo, ajustes, clientes: mapaCli })
    const corrente = mes === ctx.mes
    let anteriorMesmoPeriodo = null
    if (corrente) {
      const ateDia = `${ant}-${String(Math.min(Number(ctx.dia.slice(8)), diasNoMes(ant))).padStart(2, '0')}`
      anteriorMesmoPeriodo = totaisMes({ mes: ant, ...dA, fixos: [], catalogo, ajustes, clientes: mapaCli, ateDia }).totais
    }
    const fatAno = [...(ant.startsWith(ano) ? [dA] : []), ...doAno].reduce((a, d) => a + totaisMes({ mes, atendimentos: d.atendimentos, catalogo, ajustes }).totais.faturamentoCentavos, 0) + r.totais.faturamentoCentavos
    const avisos = []
    if (r.semCusto.length) avisos.push({ tipo: 'sem-custo', itens: r.semCusto })
    if (mes <= ctx.mes) {
      const faltando = sugestoesFixos(dM.fixos, dA.fixos)
      if (faltando.length) avisos.push({ tipo: 'fixo-faltando', categorias: faltando })
    }
    return {
      mes, fechado: mes < ctx.mes, corrente, ateDia: corrente ? Number(ctx.dia.slice(8)) : diasNoMes(mes),
      totais: { ...r.totais, ...indicadoresClientes(mapaCli, mes) },
      porItem: r.porItem, porPagamento: r.porPagamento.map((p) => ({ ...p, nome: NOMES_FORMAS[p.forma] })), porDia: r.porDia, porSemana: r.porSemana,
      fixos: dM.fixos.map((f) => ({ id: f.id, categoria: f.categoria, descricao: f.descricao ?? '', valorCentavos: f.valorCentavos })),
      anterior: ra.totais, anteriorMesmoPeriodo,
      ano: { ano, faturamentoCentavos: fatAno, limiteMeiCentavos: ajustes.limiteMeiCentavos },
      avisos,
    }
  })

  // Período qualquer (dia, semana, mês, ano, de/até): o que as telas Início e
  // Relatório mostram. Os custos (aluguel, água, compras...) entram pelo dia
  // em que foram pagos, como os atendimentos.
  rota('GET', '/periodo', 'sessao', async (ctx) => {
    const { de, ate } = ctx.query
    if (!ehDia(de) || !ehDia(ate) || ate < de || diasEntre(de, ate) > MAX_DIAS_PERIODO) invalido({ de: 'dia', ate: 'dia' })
    const meses = []
    for (let m = mesDe(de); m <= mesDe(ate); m = somarMeses(m, 1)) meses.push(m)
    // O aviso de contas que faltam só faz sentido quando o período é um mês inteiro.
    const unico = meses.length === 1 && de === `${meses[0]}-01` && ate === `${meses[0]}-${String(diasNoMes(meses[0])).padStart(2, '0')}` ? meses[0] : null
    const [catalogo, ajustes, clientes, anteriorUnico, ...dados] = await Promise.all([
      lerCatalogo(), lerAjustes(), lerClientes(), unico ? lerMes(somarMeses(unico, -1)) : null, ...meses.map(lerMes),
    ])
    const mapaCli = new Map(clientes.map((c) => [c.sk, c]))
    const ats = dados.flatMap((d) => d.atendimentos).filter((a) => a.dia >= de && a.dia <= ate)
    const noPeriodo = (x) => x.dia >= de && x.dia <= ate
    const fixos = dados.flatMap((d) => d.fixos).filter(noPeriodo).sort((a, b) => a.dia.localeCompare(b.dia) || String(a.criadoEm).localeCompare(String(b.criadoEm)))
    const r = totaisMes({ mes: mesDe(de), inicio: de, atendimentos: ats, fixos, catalogo, ajustes, clientes: mapaCli })
    const avisos = []
    if (r.semCusto.length) avisos.push({ tipo: 'sem-custo', itens: r.semCusto })
    if (unico && unico <= ctx.mes) {
      const faltando = sugestoesFixos(dados[0].fixos, anteriorUnico.fixos)
      if (faltando.length) avisos.push({ tipo: 'fixo-faltando', mes: unico, categorias: faltando })
    }
    // Mais recente primeiro; no mesmo minuto, o último lançado em cima.
    const lista = ctx.query.lista === '0' ? [] : ats.sort((a, b) => b.quando.localeCompare(a.quando) || String(b.criadoEm).localeCompare(String(a.criadoEm)))
    const ano = ate.slice(0, 4)
    let fatAno = null
    if (ctx.query.ano === '1') {
      const mesesAno = []
      for (let m = `${ano}-01`; m <= `${ano}-12` && m <= ctx.mes; m = somarMeses(m, 1)) mesesAno.push(m)
      const doAno = await Promise.all(mesesAno.map((m) => (meses.includes(m) ? dados[meses.indexOf(m)] : lerMes(m))))
      fatAno = doAno.reduce((t, d) => t + totaisMes({ mes: ano, atendimentos: d.atendimentos, catalogo, ajustes }).totais.faturamentoCentavos, 0)
    }
    return {
      de, ate, hoje: ctx.dia,
      totais: r.totais,
      fixos: fixos.map(fixoPublico),
      porItem: r.porItem,
      porPagamento: r.porPagamento.map((p) => ({ ...p, nome: NOMES_FORMAS[p.forma] })),
      porMes: meses.length > 1 ? meses.map((m, i) => {
        const t = totaisMes({ mes: m, atendimentos: dados[i].atendimentos.filter((a) => a.dia >= de && a.dia <= ate), fixos: dados[i].fixos.filter(noPeriodo), catalogo, ajustes }).totais
        return { mes: m, atendimentos: t.atendimentos, faturamentoCentavos: t.faturamentoCentavos, lucroCentavos: t.lucroLiquidoCentavos }
      }) : [],
      atendimentos: lista.slice(0, 400).map((a) => formatar(a, catalogo, ajustes, ctx)),
      atendimentosTotal: ats.length,
      ano: fatAno === null ? null : { ano, faturamentoCentavos: fatAno, limiteMeiCentavos: ajustes.limiteMeiCentavos },
      avisos,
    }
  })

  // Atendimentos
  rota('POST', '/atendimentos', 'sessao', async (ctx, corpo) => criarAtendimento(ctx, corpo))
  rota('GET', '/atendimentos', 'sessao', async (ctx) => {
    const { mes, dia } = ctx.query
    if (dia != null && !ehDia(dia)) invalido({ dia: 'dia' })
    if (mes != null && !ehMes(mes)) invalido({ mes: 'mes' })
    const alvo = dia ? mesDe(dia) : mes ?? ctx.mes
    const [catalogo, ajustes, d] = await Promise.all([lerCatalogo(), lerAjustes(), lerMes(alvo)])
    const lista = d.atendimentos.filter((a) => !dia || a.dia === dia).sort((a, b) => b.quando.localeCompare(a.quando) || String(b.criadoEm).localeCompare(String(a.criadoEm)))
    return { atendimentos: lista.map((a) => formatar(a, catalogo, ajustes, ctx)) }
  })
  rota('GET', '/atendimentos/:id', 'sessao', async (ctx, _c, p) => {
    const a = await lerAtendimento(p.id)
    if (!a) naoEncontrado()
    const [catalogo, ajustes] = await Promise.all([lerCatalogo(), lerAjustes()])
    return { atendimento: formatar(a, catalogo, ajustes, ctx) }
  })
  rota('PUT', '/atendimentos/:id', 'sessao', async (ctx, corpo, p) => {
    const atual = await lerAtendimento(p.id)
    if (!atual) naoEncontrado()
    const [catalogo, ajustes] = await Promise.all([lerCatalogo(), lerAjustes()])
    if (exigirVersao(corpo) !== atual.versao) falha(409, 'versao', { atual: formatar(atual, catalogo, ajustes, ctx) })
    const v = validarAtendimento({ ...corpo, dia: corpo.dia ?? atual.dia, hora: corpo.hora ?? atual.hora, idExterno: null }, {
      catalogo, hoje: ctx.dia, hora: ctx.hora, permitidos: new Set(atual.itens.map((l) => l.itemId)),
    })
    if (v.campos) invalido(v.campos)
    const ops = []
    const cliente = await resolverCliente(v.dados.cliente, ctx, ops)
    const trocaMes = mesDe(v.dados.dia) !== mesDe(atual.dia)
    const novo = montarAtendimento(v.dados, cliente, {
      id: trocaMes ? novoIdMes(v.dados.dia) : atual.id, origem: atual.origem, lancadoPor: atual.lancadoPor,
      versao: atual.versao + 1, criadoEm: atual.criadoEm, atualizadoEm: ctx.agoraIso, idemPk: atual.idemPk,
    })
    novo.idExterno = atual.idExterno ?? null
    if (trocaMes) {
      ops.push({ apagar: { pk: atual.pk, sk: atual.sk }, se: { versao: atual.versao } }, { put: novo, se: 'novo' })
      // O id muda com o mês: a idempotência passa a apontar para o novo, senão o reenvio duplicaria.
      if (atual.idExterno && atual.idemPk) ops.push({ put: { pk: atual.idemPk, sk: atual.idExterno, atendimentoId: novo.id, expiraEm: ctx.epoch + 30 * DIA_S } })
    }
    else ops.push({ put: novo, se: { versao: atual.versao } })
    ops.push(auditoria(ctx, 'atendimento-editado', novo.id))
    try {
      await repo.transacao(ops)
    } catch (e) {
      if (!(e instanceof ErroCondicao)) throw e
      const agora2 = await lerAtendimento(p.id)
      falha(409, 'versao', { atual: agora2 ? formatar(agora2, catalogo, ajustes, ctx) : null })
    }
    if (cliente?.telefoneNovo) await repo.atualizar('CLIENTES', cliente.id, { definir: { telefone: cliente.telefoneNovo } })
    await recalcularCliente(atual.cli, ctx)
    if (cliente && cliente.id !== atual.cli) await recalcularCliente(cliente.id, ctx)
    return { atendimento: formatar(novo, catalogo, ajustes, ctx, { clienteNovo: cliente?.novo }), idAnterior: trocaMes ? atual.id : undefined }
  })
  rota('DELETE', '/atendimentos/:id', 'sessao', async (ctx, _c, p) => {
    const a = await lerAtendimento(p.id)
    if (!a) naoEncontrado()
    await repo.transacao([{ apagar: { pk: a.pk, sk: a.sk }, se: 'existe' }, auditoria(ctx, 'atendimento-apagado', a.id)])
    await recalcularCliente(a.cli, ctx)
    return { apagado: true, id: a.id }
  })

  // Clientes
  rota('GET', '/clientes', 'sessao', async (ctx) => {
    const [todos, ajustes] = await Promise.all([lerClientes(), lerAjustes()])
    const busca = ctx.query.busca
    if (busca != null) {
      const b = normalizar(busca ?? '')
      const dig = String(busca ?? '').replace(/\D/g, '')
      if (b.length < 2 && dig.length < 4) return { clientes: [] }
      const achados = todos
        .filter((c) => (b.length >= 2 && c.nomeBusca.includes(b)) || (dig.length >= 4 && (c.telefone ?? '').includes(dig)))
        .sort((a, b2) => String(b2.ultimaVisita ?? '').localeCompare(String(a.ultimaVisita ?? '')))
        .slice(0, 10)
      return { clientes: achados.map((c) => clientePublico(c, ajustes, ctx.dia)) }
    }
    return { clientes: todos.map((c) => clientePublico(c, ajustes, ctx.dia)), regraSumido: ajustes.sumido }
  })
  rota('POST', '/clientes', 'sessao', async (ctx, corpo) => {
    const v = validarCliente(corpo)
    if (v.campos) invalido(v.campos)
    const todos = await lerClientes()
    if (v.dados.telefone) {
      const outro = todos.find((c) => c.telefone === v.dados.telefone)
      if (outro) falha(409, 'telefone-existe', { cliente: { id: outro.sk, nome: outro.nome } })
    }
    const c = {
      pk: 'CLIENTES', sk: `c-${idAleatorio(10)}`, nome: v.dados.nome, nomeBusca: normalizar(v.dados.nome), telefone: v.dados.telefone ?? '',
      visitas: 0, primeiraVisita: null, ultimaVisita: null, totalCentavos: 0, versao: 1, criadoEm: ctx.agoraIso, atualizadoEm: ctx.agoraIso,
    }
    await repo.transacao([{ put: c, se: 'novo' }, auditoria(ctx, 'cliente-criado', c.sk)])
    return { status: 201, corpo: { cliente: clientePublico(c, await lerAjustes(), ctx.dia) } }
  })
  rota('GET', '/clientes/:id', 'sessao', async (ctx, _c, p) => {
    const c = await repo.get('CLIENTES', p.id)
    if (!c) naoEncontrado()
    const [catalogo, ajustes, ats] = await Promise.all([lerCatalogo(), lerAjustes(), atendimentosDoCliente(p.id, ctx)])
    const hist = ats.map((a) => formatar(a, catalogo, ajustes, ctx)).reverse()
    const itens = new Map()
    const formas = new Map()
    for (const a of ats) {
      for (const l of a.itens) itens.set(l.itemId, { nome: catalogo.get(l.itemId)?.nome ?? l.nome, quantidade: (itens.get(l.itemId)?.quantidade ?? 0) + l.quantidade })
      for (const pg of a.pagamentos ?? []) formas.set(pg.forma, (formas.get(pg.forma) ?? 0) + 1)
    }
    const r = resumoCliente(ats)
    return {
      cliente: clientePublico({ ...c, ...r }, ajustes, ctx.dia),
      historico: hist,
      indicadores: {
        visitas: r.visitas, atendimentos: ats.length, totalCentavos: r.totalCentavos,
        ticketMedioCentavos: ats.length ? Math.round(r.totalCentavos / ats.length) : 0,
        intervaloMedioDias: intervaloCliente(r),
        diasDesdeUltima: r.ultimaVisita ? diasEntre(r.ultimaVisita, ctx.dia) : null,
        itensMaisFeitos: [...itens.values()].sort((a, b) => b.quantidade - a.quantidade).slice(0, 5),
        formas: [...formas].sort((a, b) => b[1] - a[1]).map(([forma, vezes]) => ({ forma, nome: NOMES_FORMAS[forma], vezes })),
      },
    }
  })
  rota('PUT', '/clientes/:id', 'sessao', async (ctx, corpo, p) => {
    const c = await repo.get('CLIENTES', p.id)
    if (!c) naoEncontrado()
    if (exigirVersao(corpo) !== c.versao) falha(409, 'versao', { atual: clientePublico(c, await lerAjustes(), ctx.dia) })
    const v = validarCliente(corpo, { parcial: true })
    if (v.campos) invalido(v.campos)
    if (v.dados.telefone) {
      const outro = (await lerClientes()).find((x) => x.telefone === v.dados.telefone && x.sk !== c.sk)
      if (outro) falha(409, 'telefone-existe', { cliente: { id: outro.sk, nome: outro.nome } })
    }
    const novo = { ...c, ...v.dados, ...(v.dados.nome ? { nomeBusca: normalizar(v.dados.nome) } : {}), versao: c.versao + 1, atualizadoEm: ctx.agoraIso }
    try {
      await repo.transacao([{ put: novo, se: { versao: c.versao } }, auditoria(ctx, 'cliente-editado', c.sk)])
    } catch (e) {
      if (e instanceof ErroCondicao) falha(409, 'versao')
      throw e
    }
    if (v.dados.nome && v.dados.nome !== c.nome) {
      for (const a of await atendimentosDoCliente(c.sk, ctx)) await repo.atualizar(a.pk, a.sk, { definir: { clienteNome: novo.nome } })
    }
    return { cliente: clientePublico(novo, await lerAjustes(), ctx.dia) }
  })
  rota('DELETE', '/clientes/:id', 'sessao', async (ctx, _c, p) => {
    const c = await repo.get('CLIENTES', p.id)
    if (!c) naoEncontrado()
    // LGPD: some o nome, o telefone e as observações. Os atendimentos ganham um
    // id anônimo (o mesmo para todos, sem ligação com a pessoa) e a data da
    // primeira visita: faturamento, clientes atendidos e novos dos meses
    // passados não mudam.
    const ats = await atendimentosDoCliente(c.sk, ctx)
    const anon = `x-${idAleatorio(10)}`
    let n = 0
    for (const a of ats) {
      if (await repo.atualizar(a.pk, a.sk, { definir: { anon, anonPrimeira: c.primeiraVisita ?? null }, remover: ['cli', 'clienteNome', 'observacao'] })) n++
    }
    await repo.transacao([{ apagar: { pk: 'CLIENTES', sk: c.sk } }, auditoria(ctx, 'cliente-apagado', c.sk)])
    return { apagado: true, atendimentosAnonimizados: n }
  })

  // Catálogo e ajustes
  rota('GET', '/catalogo', 'sessao', async (ctx) => {
    const itens = [...(await lerCatalogo()).values()]
      .sort((a, b) => (a.tipo === b.tipo ? (a.ordem ?? 0) - (b.ordem ?? 0) : a.tipo === 'servico' ? -1 : 1))
    return { itens: itens.map((i) => itemPublico(i, ctx)), formas: FORMAS.map((f) => ({ id: f, nome: NOMES_FORMAS[f] })) }
  })
  rota('POST', '/catalogo', 'sessao', async (ctx, corpo) => {
    const v = validarItemNovo(corpo)
    if (v.campos) invalido(v.campos)
    const catalogo = await lerCatalogo()
    let id = slug(v.dados.nome)
    for (let n = 2; catalogo.has(id); n++) id = `${slug(v.dados.nome)}-${n}`
    const ordem = Math.max(v.dados.tipo === 'servico' ? -1 : 99, ...[...catalogo.values()].filter((i) => i.tipo === v.dados.tipo).map((i) => i.ordem ?? 0)) + 1
    const item = {
      pk: 'CATALOGO', sk: id, tipo: v.dados.tipo, nome: v.dados.nome, precoCentavos: v.dados.precoCentavos, aPartirDe: v.dados.aPartirDe, ativo: true, ordem,
      custos: v.dados.custoCentavos != null ? [{ desde: null, custoCentavos: v.dados.custoCentavos }] : [], versao: 1, criadoEm: ctx.agoraIso, atualizadoEm: ctx.agoraIso,
    }
    await repo.transacao([{ put: item, se: 'novo' }, auditoria(ctx, 'item-criado', id)])
    return { status: 201, corpo: { item: itemPublico(item, ctx) } }
  })
  const editarItem = async (ctx, id, versao, mudar) => {
    const i = await repo.get('CATALOGO', id)
    if (!i) naoEncontrado()
    if (versao !== undefined && versao !== i.versao) falha(409, 'versao', { atual: itemPublico(i, ctx) })
    const novo = { ...mudar(i), versao: i.versao + 1, atualizadoEm: ctx.agoraIso }
    try {
      await repo.transacao([{ put: novo, se: { versao: i.versao } }, auditoria(ctx, 'item-editado', id)])
    } catch (e) {
      if (e instanceof ErroCondicao) falha(409, 'versao')
      throw e
    }
    return { item: itemPublico(novo, ctx) }
  }
  rota('PUT', '/catalogo/:id', 'sessao', async (ctx, corpo, p) => {
    const versao = exigirVersao(corpo)
    const v = validarItemEdicao(corpo)
    if (v.campos) invalido(v.campos)
    return editarItem(ctx, p.id, versao, (i) => ({ ...i, ...v.dados }))
  })
  rota('POST', '/catalogo/:id/custos', 'sessao', async (ctx, corpo, p) => {
    const v = validarCusto(corpo)
    if (v.campos) invalido(v.campos)
    let ignorouData = false
    const r = await editarItem(ctx, p.id, undefined, (i) => {
      const custos = [...(i.custos ?? [])]
      // O primeiro custo vale para trás (os custos começam vazios); a data,
      // se vier, é ignorada e a resposta avisa.
      const desde = custos.length ? (v.dados.desde ?? ctx.dia) : null
      ignorouData = !custos.length && !!v.dados.desde
      const resto = custos.filter((c) => c.desde !== desde)
      return { ...i, custos: [...resto, { desde, custoCentavos: v.dados.custoCentavos }].sort((a, b) => String(a.desde ?? '').localeCompare(String(b.desde ?? ''))).slice(-200) }
    })
    return ignorouData ? { ...r, avisos: [{ tipo: 'primeiro-custo', mensagem: 'Primeiro custo do item: vale para todos os atendimentos, também os anteriores. A data foi ignorada.' }] } : r
  })
  rota('PUT', '/catalogo/:id/custos', 'sessao', async (ctx, corpo, p) => {
    const versao = exigirVersao(corpo)
    const v = validarListaCustos(corpo)
    if (v.campos) invalido(v.campos)
    return editarItem(ctx, p.id, versao, (i) => ({ ...i, custos: v.dados.custos.sort((a, b) => String(a.desde ?? '').localeCompare(String(b.desde ?? ''))) }))
  })
  rota('GET', '/ajustes', 'sessao', async () => {
    const { pk: _p, sk: _s, ...a } = await lerAjustes()
    return { ajustes: a }
  })
  rota('PUT', '/ajustes', 'sessao', async (ctx, corpo) => {
    const versao = exigirVersao(corpo)
    const v = validarAjustes(corpo)
    if (v.campos) invalido(v.campos)
    const atual = await lerAjustes()
    if (versao !== (atual.versao ?? 0)) falha(409, 'versao', { atual })
    const novo = { ...atual, pk: 'AJUSTES', sk: 'GERAL', versao: (atual.versao ?? 0) + 1, atualizadoEm: ctx.agoraIso }
    for (const [forma, t] of Object.entries(v.dados.taxas ?? {})) {
      const lista = atual.taxas[forma] ?? []
      // Primeira taxa informada (tudo zerado até aqui) sem data vale para trás,
      // como o primeiro custo. Com data, a taxa zero continua valendo antes dela.
      const virgem = lista.every((x) => x.desde == null && x.bps === 0)
      const desde = virgem && !t.desde ? null : (t.desde ?? ctx.dia)
      const base = virgem ? (desde == null ? [] : [{ desde: null, bps: 0 }]) : lista.filter((x) => x.desde !== desde)
      novo.taxas = { ...novo.taxas, [forma]: [...base, { desde, bps: t.bps }].sort((a, b) => String(a.desde ?? '').localeCompare(String(b.desde ?? ''))) }
    }
    if (v.dados.limiteMeiCentavos !== undefined) novo.limiteMeiCentavos = v.dados.limiteMeiCentavos
    if (v.dados.sumido) novo.sumido = v.dados.sumido
    try {
      await repo.transacao([{ put: novo, se: atual.versao ? { versao: atual.versao } : 'novo' }, auditoria(ctx, 'ajustes-editados', 'GERAL')])
    } catch (e) {
      if (e instanceof ErroCondicao) falha(409, 'versao')
      throw e
    }
    const { pk: _p, sk: _s, ...saida } = novo
    return { ajustes: saida }
  })

  // Custos com data (aluguel, água, compras...): cada um é um lançamento com o
  // dia em que foi pago; o mês é o da data. origem e idExterno deixam o
  // formato pronto para importar o extrato do banco sem duplicar.
  const fixoPublico = (f) => ({
    id: f.id, dia: f.dia, mes: mesDe(f.dia), categoria: f.categoria, descricao: f.descricao ?? '', valorCentavos: f.valorCentavos,
    forma: f.forma ?? null, origem: f.origem ?? 'manual', idExterno: f.idExterno ?? null, versao: f.versao,
  })
  const lerFixo = async (id) => {
    const m = /^(\d{4})(\d{2})-[0-9a-z]{10}$/.exec(String(id ?? ''))
    const f = m ? await repo.get(`MES#${m[1]}-${m[2]}`, `F#${id}`) : null
    return f && !f.dia ? { ...f, dia: `${m[1]}-${m[2]}-01` } : f
  }
  const ordemFixos = (a, b) => a.dia.localeCompare(b.dia) || String(a.criadoEm).localeCompare(String(b.criadoEm))
  rota('GET', '/fixos', 'sessao', async (ctx) => {
    const mes = ctx.query.mes ?? ctx.mes
    if (!ehMes(mes)) invalido({ mes: 'mes' })
    const [d, a] = await Promise.all([lerMes(mes), lerMes(somarMeses(mes, -1))])
    const lista = d.fixos.sort(ordemFixos)
    return { mes, fixos: lista.map(fixoPublico), totalCentavos: lista.reduce((s, f) => s + f.valorCentavos, 0), sugestoes: sugestoesFixos(d.fixos, a.fixos) }
  })
  rota('POST', '/fixos', 'sessao', async (ctx, corpo) => {
    const v = validarFixo(corpo, { hoje: ctx.dia })
    if (v.campos) invalido(v.campos)
    const d = v.dados
    // Mesmo idExterno da mesma origem (ex.: a linha do extrato) não entra duas vezes.
    const idem = d.idExterno ? { pk: 'IDEM#F', sk: `${d.origem}:${d.idExterno}` } : null
    if (idem) {
      const r = await repo.get(idem.pk, idem.sk)
      const existente = r?.fixoId && (await lerFixo(r.fixoId))
      if (existente) return { status: 200, corpo: { repetido: true, fixo: fixoPublico(existente) } }
    }
    const mes = mesDe(d.dia)
    const id = `${mes.replace('-', '')}-${idAleatorio(10)}`
    const f = { pk: `MES#${mes}`, sk: `F#${id}`, id, mes, ...d, versao: 1, criadoEm: ctx.agoraIso, lancadoPor: ctx.quem }
    const ops = [{ put: f, se: 'novo' }]
    if (idem) ops.push({ put: { ...idem, fixoId: id } })
    ops.push(auditoria(ctx, 'fixo-criado', id))
    await repo.transacao(ops)
    return { status: 201, corpo: { repetido: false, fixo: fixoPublico(f) } }
  })
  rota('PUT', '/fixos/:id', 'sessao', async (ctx, corpo, p) => {
    const f = await lerFixo(p.id)
    if (!f) naoEncontrado()
    if (exigirVersao(corpo) !== f.versao) falha(409, 'versao', { atual: fixoPublico(f) })
    const v = validarFixo(corpo, { parcial: true, hoje: ctx.dia })
    if (v.campos) invalido(v.campos)
    const junto = { ...f, ...v.dados }
    if (junto.categoria === 'outros' && !junto.descricao) invalido({ descricao: 'obrigatorio' })
    const mes = mesDe(junto.dia)
    // Mudou de mês: id novo na partição do mês novo (como no atendimento).
    const trocaMes = mes !== mesDe(f.dia) || f.pk !== `MES#${mes}`
    const id = trocaMes ? `${mes.replace('-', '')}-${idAleatorio(10)}` : f.id
    const novo = { ...junto, pk: `MES#${mes}`, sk: `F#${id}`, id, mes, versao: f.versao + 1, atualizadoEm: ctx.agoraIso }
    const ops = trocaMes
      ? [{ apagar: { pk: f.pk, sk: f.sk }, se: { versao: f.versao } }, { put: novo, se: 'novo' }, ...(f.idExterno ? [{ put: { pk: 'IDEM#F', sk: `${f.origem ?? 'manual'}:${f.idExterno}`, fixoId: id } }] : [])]
      : [{ put: novo, se: { versao: f.versao } }]
    try {
      await repo.transacao([...ops, auditoria(ctx, 'fixo-editado', id)])
    } catch (e) {
      if (e instanceof ErroCondicao) falha(409, 'versao')
      throw e
    }
    return { fixo: fixoPublico(novo), idAnterior: trocaMes ? f.id : undefined }
  })
  rota('DELETE', '/fixos/:id', 'sessao', async (ctx, _c, p) => {
    const f = await lerFixo(p.id)
    if (!f) naoEncontrado()
    await repo.transacao([{ apagar: { pk: f.pk, sk: f.sk }, se: 'existe' }, auditoria(ctx, 'fixo-apagado', f.id)])
    return { apagado: true, id: f.id }
  })

  // ── Autenticação ──
  async function autenticar(cab, data) {
    const cred = String(cab.authorization ?? '').replace(/^Bearer\s+/i, '').trim()
    if (!cred) falha(401, 'sessao')
    // Chaves de API (slvg_...) foram desativadas: quem ainda mandar recebe 401 "chave".
    if (cred.startsWith('slvg_')) falha(401, 'chave')
    const dados = verificarToken(cred)
    if (!dados?.sub) falha(401, 'sessao')
    const u = await buscarUsuario(dados.sub)
    if (!u || u.versao !== dados.v) falha(401, 'sessao')
    const papel = u.papel ?? 'admin'
    if (!papeis.includes(papel)) falha(401, 'permissao')
    return { usuario: { email: u.email, nome: u.nome ?? '', papel }, quem: u.email, origemIdem: `usuario:${u.email}` }
  }
  function liberar(acesso, ctx) {
    if (acesso === 'admin' && ctx.usuario.papel !== 'admin') falha(401, 'permissao')
  }

  function lerCorpo(evento) {
    const bruto = evento.isBase64Encoded ? Buffer.from(evento.body ?? '', 'base64').toString('utf8') : (evento.body ?? '')
    if (Buffer.byteLength(bruto) > MAX_CORPO) falha(400, 'corpo')
    if (!bruto.trim()) return {}
    let dados
    try {
      dados = JSON.parse(bruto)
    } catch {
      falha(400, 'corpo')
    }
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) falha(400, 'corpo')
    return dados
  }

  async function tratar(evento, info) {
    const metodo = evento?.requestContext?.http?.method ?? 'GET'
    const caminho = (evento?.rawPath ?? '/').replace(/^\/api(?=\/)/, '').replace(/^\/gestao(?=\/|$)/, '').replace(/\/+$/, '') || '/'
    info.rota = caminho.replace(/\/(c-|r-|\d{6}-)[0-9a-z]+/g, '/:id')
    const cab = Object.fromEntries(Object.entries(evento?.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]))
    if (exigirProxy && !iguais(cab['x-geo-proxy'], segredoProxy)) falha(401, 'proxy')
    if (metodo === 'OPTIONS') return { status: 204 }
    let achou
    for (const r of R) {
      const m = r.re.exec(caminho)
      if (m && r.metodo === metodo) { achou = { r, params: { ...m.groups } }; break }
    }
    if (!achou) falha(400, 'rota')
    const data = agora()
    const corpo = metodo === 'POST' || metodo === 'PUT' ? lerCorpo(evento) : {}
    const quem = await autenticar(cab, data)
    const b = brasilia(data)
    const ctx = { ...quem, agora: data, agoraIso: data.toISOString(), epoch: Math.floor(data.getTime() / 1000), dia: b.dia, hora: b.hora, mes: b.mes, query: evento.queryStringParameters ?? {} }
    liberar(achou.r.acesso, ctx)
    const out = await achou.r.fn(ctx, corpo, achou.params)
    return out && 'status' in out && 'corpo' in out ? out : { status: 200, corpo: out }
  }

  return async function handler(evento) {
    const t0 = Date.now()
    const info = { rota: '' }
    let status
    let corpo
    try {
      const r = await tratar(evento, info)
      status = r.status
      corpo = r.corpo
    } catch (e) {
      if (e instanceof ErroApi) {
        status = e.status
        corpo = { erro: e.erro, mensagem: MENSAGENS[e.erro] ?? e.erro, ...e.extra }
      } else {
        status = 500
        corpo = { erro: 'interno', mensagem: MENSAGENS.interno }
        log({ falha: e?.name ?? 'Error', detalhe: String(e?.message ?? '').slice(0, 200) })
      }
    }
    log({ metodo: evento?.requestContext?.http?.method, rota: info.rota, status, erro: corpo?.erro, ms: Date.now() - t0 })
    return { statusCode: status, headers: CABECALHOS, body: corpo === undefined ? '' : JSON.stringify(corpo) }
  }
}
