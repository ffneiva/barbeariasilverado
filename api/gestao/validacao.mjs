/**
 * Validação dos corpos da API da gestão (GESTAO.md, seção 5). Funções puras:
 * devolvem { dados } normalizado ou { campos } com o código de cada erro.
 * Códigos: obrigatorio, centavos, quantidade, item-desconhecido, item-inativo,
 * itens, dia, dia-futuro, dia-antigo, hora, pagamento, pagamentos-soma,
 * telefone, nome, texto-longo, categoria, mes, cliente, tipo, escopos, numero.
 */
import { CATEGORIAS, ESCOPOS, FORMAS, normalizarTelefone, ratear, somarDias } from './calculo.mjs'

/** Tira caracteres de controle e espaços repetidos; corta no máximo. */
export const limpar = (v, max = 120) => String(v ?? '').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
export const ehCentavos = (v, max = 1000000) => Number.isInteger(v) && v >= 0 && v <= max
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
export const ehDia = (v) => typeof v === 'string' && DIA.test(v) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v
export const ehMes = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
export const ehHora = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const texto = (v) => typeof v === 'string'
const ID_CLIENTE = /^c-[0-9a-z]{10}$/
const MAX_ITENS = 20
const DIAS_PARA_TRAS = 400

function resultado(campos, dados) {
  return Object.keys(campos).length ? { campos } : { dados }
}

/** Nome de cliente: 2 a 60 caracteres. */
function nomeCliente(v, campos, chave) {
  const n = limpar(v, 80)
  if (n.length < 2 || n.length > 60) campos[chave] = 'nome'
  return n
}

function telefone(v, campos, chave) {
  if (v == null || String(v).trim() === '') return ''
  const t = normalizarTelefone(v)
  // Texto sem nenhum dígito ("abc") também é telefone inválido, não "sem telefone".
  if (t === null || t === '') campos[chave] = 'telefone'
  return t ?? ''
}

/**
 * Corpo de POST/PUT /atendimentos.
 *   catalogo: Map itemId → item do catálogo
 *   hoje, hora: agora em Brasília
 *   permitidos: itens inativos aceitos (os que o atendimento editado já tinha)
 */
export function validarAtendimento(c, { catalogo, hoje, hora, permitidos = new Set() }) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  let idExterno = null
  if (c.idExterno != null && c.idExterno !== '') {
    if (!texto(c.idExterno) || c.idExterno.length > 80) campos.idExterno = 'texto-longo'
    else idExterno = limpar(c.idExterno, 80)
  }
  const dia = c.dia ?? hoje
  if (!ehDia(dia)) campos.dia = 'dia'
  else if (dia > hoje) campos.dia = 'dia-futuro'
  else if (dia < somarDias(hoje, -DIAS_PARA_TRAS)) campos.dia = 'dia-antigo'
  const h = c.hora ?? (dia === hoje ? hora : '12:00')
  if (!ehHora(h)) campos.hora = 'hora'

  let cliente = null
  if (c.cliente != null) {
    if (!ehObjeto(c.cliente)) campos.cliente = 'cliente'
    else if (c.cliente.id != null) {
      if (!texto(c.cliente.id) || !ID_CLIENTE.test(c.cliente.id)) campos['cliente.id'] = 'cliente'
      else cliente = { id: c.cliente.id }
    } else if (c.cliente.nome != null) {
      cliente = { nome: nomeCliente(c.cliente.nome, campos, 'cliente.nome'), telefone: telefone(c.cliente.telefone, campos, 'cliente.telefone') }
    } else campos.cliente = 'cliente'
  }

  let linhas = []
  if (!Array.isArray(c.itens) || !c.itens.length || c.itens.length > MAX_ITENS) campos.itens = 'itens'
  else {
    c.itens.forEach((l, i) => {
      const k = `itens[${i}]`
      if (!ehObjeto(l)) { campos[k] = 'obrigatorio'; return }
      const item = texto(l.itemId) ? catalogo.get(l.itemId) : undefined
      if (!item) { campos[`${k}.itemId`] = l.itemId == null ? 'obrigatorio' : 'item-desconhecido'; return }
      if (item.ativo === false && !permitidos.has(item.sk)) { campos[`${k}.itemId`] = 'item-inativo'; return }
      const quantidade = l.quantidade ?? 1
      if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 20) campos[`${k}.quantidade`] = 'quantidade'
      const preco = l.precoCentavos ?? item.precoCentavos
      if (!ehCentavos(preco)) campos[`${k}.precoCentavos`] = 'centavos'
      if (l.custoCentavos != null && !ehCentavos(l.custoCentavos)) campos[`${k}.custoCentavos`] = 'centavos'
      linhas.push({
        itemId: item.sk, tipo: item.tipo, nome: item.nome, quantidade, precoPadraoCentavos: item.precoCentavos, precoCentavos: preco,
        ...(l.custoCentavos != null ? { custoInformadoCentavos: l.custoCentavos } : {}),
      })
    })
  }
  const totalInformado = c.totalCentavos ?? null
  if (totalInformado !== null && !ehCentavos(totalInformado, 20000000)) campos.totalCentavos = 'centavos'

  let pagamentos = null
  if (c.pagamentos != null) {
    if (!Array.isArray(c.pagamentos) || !c.pagamentos.length || c.pagamentos.length > 4) campos.pagamentos = 'pagamento'
    else {
      pagamentos = c.pagamentos.map((p, i) => {
        if (!ehObjeto(p) || !FORMAS.includes(p.forma)) campos[`pagamentos[${i}].forma`] = 'pagamento'
        if (!ehCentavos(p?.valorCentavos, 20000000)) campos[`pagamentos[${i}].valorCentavos`] = 'centavos'
        return { forma: p?.forma, valorCentavos: p?.valorCentavos }
      })
    }
  } else if (c.pagamento == null) campos.pagamento = 'obrigatorio'
  else if (!FORMAS.includes(c.pagamento)) campos.pagamento = 'pagamento'

  let observacao = ''
  if (c.observacao != null) {
    if (!texto(c.observacao) || c.observacao.length > 280) campos.observacao = 'texto-longo'
    else observacao = limpar(c.observacao, 280)
  }
  if (Object.keys(campos).length) return { campos }

  if (totalInformado !== null) linhas = ratear(linhas, totalInformado)
  const total = linhas.reduce((a, l) => a + l.precoCentavos * l.quantidade, 0)
  if (!pagamentos) pagamentos = [{ forma: c.pagamento, valorCentavos: total }]
  else {
    // Pagamento único também precisa bater com o total: automação com valor
    // errado recebe 422 em vez de ver o valor trocado em silêncio.
    if (pagamentos.reduce((a, p) => a + p.valorCentavos, 0) !== total) return { campos: { pagamentos: 'pagamentos-soma' } }
    pagamentos = pagamentos.filter((p) => p.valorCentavos > 0 || pagamentos.length === 1)
  }
  return { dados: { idExterno, dia, hora: h, cliente, itens: linhas, totalCentavos: total, pagamentos, observacao } }
}

/** POST /clientes (completo) ou PUT /clientes/{id} (parcial). */
export function validarCliente(c, { parcial = false } = {}) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  const dados = {}
  if (!parcial || c.nome !== undefined) dados.nome = nomeCliente(c.nome, campos, 'nome')
  if (c.telefone !== undefined) dados.telefone = telefone(c.telefone, campos, 'telefone')
  return resultado(campos, dados)
}

/** POST /catalogo. */
export function validarItemNovo(c) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  if (!['servico', 'produto'].includes(c.tipo)) campos.tipo = 'tipo'
  const nome = limpar(c.nome, 80)
  if (nome.length < 2 || nome.length > 60) campos.nome = 'nome'
  if (!ehCentavos(c.precoCentavos)) campos.precoCentavos = 'centavos'
  if (c.custoCentavos != null && !ehCentavos(c.custoCentavos)) campos.custoCentavos = 'centavos'
  return resultado(campos, { tipo: c.tipo, nome, precoCentavos: c.precoCentavos, aPartirDe: c.aPartirDe === true, custoCentavos: c.custoCentavos ?? null })
}

/** PUT /catalogo/{id}. */
export function validarItemEdicao(c) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  const dados = {}
  if (c.nome !== undefined) {
    dados.nome = limpar(c.nome, 80)
    if (dados.nome.length < 2 || dados.nome.length > 60) campos.nome = 'nome'
  }
  if (c.precoCentavos !== undefined) {
    if (!ehCentavos(c.precoCentavos)) campos.precoCentavos = 'centavos'
    dados.precoCentavos = c.precoCentavos
  }
  for (const k of ['aPartirDe', 'ativo']) if (c[k] !== undefined) {
    if (typeof c[k] !== 'boolean') campos[k] = 'obrigatorio'
    dados[k] = c[k]
  }
  if (c.ordem !== undefined) {
    if (!Number.isInteger(c.ordem) || c.ordem < 0 || c.ordem > 999) campos.ordem = 'numero'
    dados.ordem = c.ordem
  }
  return resultado(campos, dados)
}

/** POST /catalogo/{id}/custos. */
export function validarCusto(c) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  if (!ehCentavos(c.custoCentavos)) campos.custoCentavos = 'centavos'
  if (c.desde != null && !ehDia(c.desde)) campos.desde = 'dia'
  return resultado(campos, { custoCentavos: c.custoCentavos, desde: c.desde ?? undefined })
}

/** PUT /catalogo/{id}/custos: a lista inteira. */
export function validarListaCustos(c) {
  const campos = {}
  if (!ehObjeto(c) || !Array.isArray(c.custos) || c.custos.length > 200) return { campos: { custos: 'obrigatorio' } }
  const custos = c.custos.map((x, i) => {
    if (!ehObjeto(x) || !ehCentavos(x.custoCentavos)) campos[`custos[${i}].custoCentavos`] = 'centavos'
    if (x?.desde != null && !ehDia(x.desde)) campos[`custos[${i}].desde`] = 'dia'
    return { desde: x?.desde ?? null, custoCentavos: x?.custoCentavos }
  })
  return resultado(campos, { custos })
}

/** PUT /ajustes. */
export function validarAjustes(c) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  const dados = {}
  if (c.taxas !== undefined) {
    if (!ehObjeto(c.taxas)) campos.taxas = 'obrigatorio'
    else {
      dados.taxas = {}
      for (const [forma, t] of Object.entries(c.taxas)) {
        if (!FORMAS.includes(forma)) { campos[`taxas.${forma}`] = 'pagamento'; continue }
        if (!ehObjeto(t) || !Number.isInteger(t.bps) || t.bps < 0 || t.bps > 3000) campos[`taxas.${forma}.bps`] = 'numero'
        if (t?.desde != null && !ehDia(t.desde)) campos[`taxas.${forma}.desde`] = 'dia'
        dados.taxas[forma] = { bps: t?.bps, desde: t?.desde ?? undefined }
      }
    }
  }
  if (c.limiteMeiCentavos !== undefined) {
    if (!ehCentavos(c.limiteMeiCentavos, 100000000)) campos.limiteMeiCentavos = 'centavos'
    dados.limiteMeiCentavos = c.limiteMeiCentavos
  }
  if (c.sumido !== undefined) {
    const s = c.sumido
    if (!ehObjeto(s) || typeof s.fator !== 'number' || s.fator < 1 || s.fator > 5) campos['sumido.fator'] = 'numero'
    for (const k of ['minimoDias', 'umaVisitaDias']) if (!Number.isInteger(s?.[k]) || s[k] < 7 || s[k] > 365) campos[`sumido.${k}`] = 'numero'
    dados.sumido = { fator: s?.fator, minimoDias: s?.minimoDias, umaVisitaDias: s?.umaVisitaDias }
  }
  return resultado(campos, dados)
}

/** POST /fixos (completo) ou PUT /fixos/{id} (parcial). */
export function validarFixo(c, { parcial = false } = {}) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  const dados = {}
  if (!parcial) {
    if (!ehMes(c.mes)) campos.mes = 'mes'
    dados.mes = c.mes
  }
  if (!parcial || c.categoria !== undefined) {
    if (!CATEGORIAS.includes(c.categoria)) campos.categoria = 'categoria'
    dados.categoria = c.categoria
  }
  if (!parcial || c.valorCentavos !== undefined) {
    if (!ehCentavos(c.valorCentavos, 10000000)) campos.valorCentavos = 'centavos'
    dados.valorCentavos = c.valorCentavos
  }
  if (c.descricao !== undefined) {
    if (c.descricao != null && (!texto(c.descricao) || c.descricao.length > 60)) campos.descricao = 'texto-longo'
    dados.descricao = limpar(c.descricao, 60)
  }
  if (dados.categoria === 'outros' && !dados.descricao && !parcial) campos.descricao = 'obrigatorio'
  return resultado(campos, dados)
}

/** POST /rascunhos. */
export function validarRascunho(c) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  if (!texto(c.texto) || !c.texto.trim()) campos.texto = 'obrigatorio'
  else if (c.texto.length > 2000) campos.texto = 'texto-longo'
  if (c.origem != null && (!texto(c.origem) || c.origem.length > 30)) campos.origem = 'texto-longo'
  if (c.idExterno != null && (!texto(c.idExterno) || c.idExterno.length > 80)) campos.idExterno = 'texto-longo'
  if (c.recebidoEm != null && (!texto(c.recebidoEm) || Number.isNaN(Date.parse(c.recebidoEm)))) campos.recebidoEm = 'dia'
  // Texto livre guarda quebras de linha (transcrição), sem os demais controles.
  const t = texto(c.texto) ? c.texto.replace(/[^\P{Cc}\n]/gu, ' ').trim().slice(0, 2000) : ''
  return resultado(campos, {
    texto: t, origem: limpar(c.origem, 30), idExterno: c.idExterno ? limpar(c.idExterno, 80) : null,
    recebidoEm: c.recebidoEm ? new Date(c.recebidoEm).toISOString() : null,
  })
}

/** POST /chaves. */
export function validarChaveNova(c) {
  const campos = {}
  if (!ehObjeto(c)) return { campos: { corpo: 'obrigatorio' } }
  const nome = limpar(c.nome, 60)
  if (!nome) campos.nome = 'obrigatorio'
  const escopos = c.escopos ?? undefined
  if (escopos !== undefined && (!Array.isArray(escopos) || !escopos.length || escopos.some((e) => typeof e !== 'string' || !Object.hasOwn(ESCOPOS, e)))) campos.escopos = 'escopos'
  return resultado(campos, { nome, escopos: escopos ? [...new Set(escopos)] : null })
}
