/**
 * Contas puras da gestão da Silverado: sem Node, sem AWS, sem relógio.
 * Importado pela Lambda (api/gestao/rotas.mjs) e pelo painel
 * (src/painel/gestao/), para o total que o Lucas vê ao lançar sair do mesmo
 * código que grava. Desenho em GESTAO.md, seção 4.
 *
 * Dinheiro sempre em centavos inteiros. Datas em texto: dia AAAA-MM-DD,
 * mês AAAA-MM, hora HH:MM, todas no horário de Brasília (UTC−3 fixo).
 */

export const FORMAS = ['pix', 'dinheiro', 'debito', 'credito', 'outro']
export const NOMES_FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito', outro: 'Outro' }
export const CATEGORIAS = ['aluguel', 'agua', 'energia', 'internet', 'mei', 'outros']
export const NOMES_CATEGORIAS = { aluguel: 'Aluguel', agua: 'Água', energia: 'Energia', internet: 'Internet', mei: 'MEI', outros: 'Outros' }
/** Categorias que mudam todo mês: a sugestão pede o valor em vez de repetir. */
export const VARIAVEIS = ['agua', 'energia']
export const AJUSTES_PADRAO = {
  taxas: Object.fromEntries(FORMAS.map((f) => [f, [{ desde: null, bps: 0 }]])),
  limiteMeiCentavos: 8100000,
  sumido: { fator: 1.5, minimoDias: 30, umaVisitaDias: 45 },
  versao: 0,
}

// ── Datas ──────────────────────────────────────────────────────────────────

/** Agora em Brasília (UTC−3, sem horário de verão desde 2019). */
export function brasilia(data = new Date()) {
  const iso = new Date(data.getTime() - 3 * 3600 * 1000).toISOString()
  return { dia: iso.slice(0, 10), hora: iso.slice(11, 16), mes: iso.slice(0, 7) }
}
export const mesDe = (dia) => String(dia).slice(0, 7)
const meio = (dia) => Date.parse(`${dia}T12:00:00Z`)
export const somarDias = (dia, n) => new Date(meio(dia) + n * 86400000).toISOString().slice(0, 10)
export const diasEntre = (a, b) => Math.round((meio(b) - meio(a)) / 86400000)
export function somarMeses(mes, n) {
  const [a, m] = mes.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}
export function diasNoMes(mes) {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}
/** Dia da semana (0 = domingo) de um AAAA-MM-DD. */
export const semanaDe = (dia) => new Date(meio(dia)).getUTCDay()

// ── Texto ──────────────────────────────────────────────────────────────────

/** Minúsculas, sem acento, espaços simples: para busca e comparação de nome. */
export function normalizar(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/**
 * Telefone de celular: só dígitos, DDD + 9 dígitos. Tira o 55 do país e põe o
 * 9 que falta num celular de 10 dígitos. '' quando vazio, null quando inválido.
 */
export function normalizarTelefone(v) {
  let d = String(v ?? '').replace(/\D/g, '')
  if (!d) return ''
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  if (d.length === 10 && /[6-9]/.test(d[2])) d = `${d.slice(0, 2)}9${d.slice(2)}`
  return /^[1-9]\d9\d{8}$/.test(d) ? d : null
}

/** Slug de um nome ("Corte + Barba" → "corte-barba"). */
export function slug(s) {
  return normalizar(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item'
}

// ── Vigência (custos e taxas) ──────────────────────────────────────────────

/**
 * Entrada vigente num dia: a de maior `desde` menor ou igual ao dia
 * (`desde: null` é "desde sempre"). Se todas forem posteriores, vale a mais
 * antiga: o primeiro custo informado vale também para trás.
 */
export function vigente(lista, dia) {
  if (!lista?.length) return undefined
  let melhor
  let antiga
  for (const e of lista) {
    const d = e.desde ?? ''
    if (d <= dia && (!melhor || d >= (melhor.desde ?? ''))) melhor = e
    if (!antiga || d < (antiga.desde ?? '')) antiga = e
  }
  return melhor ?? antiga
}
export const custoVigente = (item, dia) => vigente(item?.custos, dia)?.custoCentavos ?? null
export const bpsVigente = (ajustes, forma, dia) => vigente(ajustes?.taxas?.[forma], dia)?.bps ?? 0
/** Taxa de um pagamento, arredondada meio para cima. */
export const taxa = (valor, bps) => Math.floor((valor * bps + 5000) / 10000)

// ── Rateio do total cobrado ────────────────────────────────────────────────

/**
 * Ajusta as linhas para somarem `total`, rateando a diferença na proporção da
 * receita de cada linha pelo maior resto (empate: a linha de maior receita).
 * Linha cujo novo valor não divide pela quantidade é desdobrada em duas
 * (quantidade − 1 com o preço inteiro, 1 com o resto). A soma fecha sempre.
 */
export function ratear(linhas, total) {
  const receitas = linhas.map((l) => l.precoCentavos * l.quantidade)
  const soma = receitas.reduce((a, b) => a + b, 0)
  if (total === soma || !linhas.length) return linhas.map((l) => ({ ...l }))
  // Sem receita nenhuma (tudo cortesia), o peso é a quantidade.
  const pesos = soma > 0 ? receitas : linhas.map((l) => l.quantidade)
  const W = pesos.reduce((a, b) => a + b, 0)
  const sinal = total < soma ? -1 : 1
  const A = Math.abs(total - soma)
  const partes = pesos.map((w) => Math.floor((A * w) / W))
  const restos = pesos.map((w, i) => ({ i, resto: (A * w) % W, w }))
  let falta = A - partes.reduce((a, b) => a + b, 0)
  restos.sort((x, y) => y.resto - x.resto || y.w - x.w || x.i - y.i)
  for (let k = 0; falta > 0; k = (k + 1) % restos.length, falta--) partes[restos[k].i]++
  const saida = []
  linhas.forEach((l, i) => {
    const nova = receitas[i] + sinal * partes[i]
    const q = l.quantidade
    if (nova % q === 0) saida.push({ ...l, precoCentavos: nova / q })
    else {
      const p = Math.floor(nova / q)
      saida.push({ ...l, quantidade: q - 1, precoCentavos: p }, { ...l, quantidade: 1, precoCentavos: nova - p * (q - 1) })
    }
  })
  return saida
}

// ── Atendimento ────────────────────────────────────────────────────────────

/** Uma linha com receita, custo, desconto e lucro (totais da linha). */
export function calcularLinha(l, item, dia) {
  const q = l.quantidade
  const custoUn = Number.isInteger(l.custoInformadoCentavos) ? l.custoInformadoCentavos : custoVigente(item, dia)
  const receita = l.precoCentavos * q
  const custo = (custoUn ?? 0) * q
  return {
    itemId: l.itemId, tipo: l.tipo, nome: l.nome, quantidade: q,
    precoPadraoCentavos: l.precoPadraoCentavos, precoCentavos: l.precoCentavos,
    ...(Number.isInteger(l.custoInformadoCentavos) ? { custoInformadoCentavos: l.custoInformadoCentavos } : {}),
    receitaCentavos: receita,
    descontoCentavos: (l.precoPadraoCentavos - l.precoCentavos) * q,
    custoCentavos: custo,
    lucroCentavos: receita - custo,
    semCusto: custoUn == null,
  }
}

/** Números de um atendimento: linhas, total, desconto, custo, taxa, lucro bruto, avisos. */
export function calcularAtendimento(at, catalogo, ajustes) {
  const itens = at.itens.map((l) => calcularLinha(l, catalogo.get(l.itemId), at.dia))
  const soma = (k) => itens.reduce((a, l) => a + l[k], 0)
  const totalCentavos = soma('receitaCentavos')
  const custoCentavos = soma('custoCentavos')
  const taxaCentavos = (at.pagamentos ?? []).reduce((a, p) => a + taxa(p.valorCentavos, bpsVigente(ajustes, p.forma, at.dia)), 0)
  const avisos = []
  const semCusto = [...new Set(itens.filter((l) => l.semCusto).map((l) => l.itemId))]
  if (semCusto.length) avisos.push({ tipo: 'sem-custo', itens: semCusto })
  const baixo = itens.filter((l) => l.precoCentavos > 0 && l.precoCentavos * 10 < l.precoPadraoCentavos).map((l) => l.itemId)
  if (baixo.length) avisos.push({ tipo: 'preco-baixo', itens: baixo })
  return {
    itens,
    tabelaCentavos: itens.reduce((a, l) => a + l.precoPadraoCentavos * l.quantidade, 0),
    totalCentavos,
    descontoCentavos: soma('descontoCentavos'),
    custoCentavos,
    taxaCentavos,
    lucroBrutoCentavos: totalCentavos - custoCentavos - taxaCentavos,
    avisos,
  }
}

// ── Clientes ───────────────────────────────────────────────────────────────

/** Resumo recalculado a partir dos atendimentos do cliente (visita = dia distinto). */
export function resumoCliente(atendimentos) {
  const dias = [...new Set(atendimentos.map((a) => a.dia))].sort()
  return {
    visitas: dias.length,
    primeiraVisita: dias[0] ?? null,
    ultimaVisita: dias.at(-1) ?? null,
    totalCentavos: atendimentos.reduce((a, x) => a + (x.totalCentavos ?? 0), 0),
  }
}

/** Intervalo médio entre visitas, em dias (null com menos de 2 visitas). */
export const intervaloCliente = (c) => (c.visitas >= 2 && c.primeiraVisita && c.ultimaVisita ? diasEntre(c.primeiraVisita, c.ultimaVisita) / (c.visitas - 1) : null)

/** Prazo, em dias desde a última visita, para o cliente contar como sumido. */
export function prazoSumido(c, regra = AJUSTES_PADRAO.sumido) {
  if (!c.ultimaVisita) return null
  const intervalo = intervaloCliente(c)
  if (intervalo == null) return regra.umaVisitaDias
  return Math.max(regra.minimoDias, Math.round(intervalo * regra.fator))
}
export function estaSumido(c, regra, hoje) {
  const p = prazoSumido(c, regra)
  return p != null && diasEntre(c.ultimaVisita, hoje) > p
}

// ── Mês ────────────────────────────────────────────────────────────────────

const zero = () => ({ quantidade: 0, faturamentoCentavos: 0, descontoCentavos: 0, custoCentavos: 0, lucroCentavos: 0 })

/**
 * Números de um mês (seção 4.4 e 4.5 do GESTAO.md).
 *   atendimentos, fixos: itens do mês (partição MES#)
 *   clientes: Map id → cliente (com primeiraVisita, visitas...), para novos e voltaram
 *   ateDia: só conta atendimentos até este dia (comparação "mesmo período")
 *   inicio: primeiro dia do período (padrão: dia 1 do mês); novo = primeira
 *     visita a partir dele, voltou = primeira visita antes dele
 */
export function totaisMes({ mes, atendimentos, fixos = [], catalogo, ajustes, clientes = new Map(), ateDia = null, inicio = null }) {
  const ats = ateDia ? atendimentos.filter((a) => a.dia <= ateDia) : atendimentos
  const t = {
    tabelaCentavos: 0, descontoCentavos: 0, faturamentoCentavos: 0, custoItensCentavos: 0, taxasCentavos: 0, lucroBrutoCentavos: 0,
    fixosCentavos: fixos.reduce((a, f) => a + f.valorCentavos, 0), lucroLiquidoCentavos: 0,
    atendimentos: ats.length, ticketMedioCentavos: 0, clientesAtendidos: 0, semCadastro: 0, novos: 0, voltaram: 0, recorrencia: 0,
    custoFixoPorAtendimentoCentavos: 0, pontoEquilibrioAtendimentos: null,
  }
  const porItem = new Map()
  const porPagamento = new Map()
  const porDia = new Map()
  const porSemana = Array.from({ length: 7 }, (_, s) => ({ semana: s, atendimentos: 0, faturamentoCentavos: 0 }))
  const clis = new Set()
  const semCusto = new Set()
  const anonPrimeira = new Map()
  for (const a of ats) {
    const c = calcularAtendimento(a, catalogo, ajustes)
    t.tabelaCentavos += c.tabelaCentavos
    t.descontoCentavos += c.descontoCentavos
    t.faturamentoCentavos += c.totalCentavos
    t.custoItensCentavos += c.custoCentavos
    t.taxasCentavos += c.taxaCentavos
    for (const l of c.itens) {
      const p = porItem.get(l.itemId) ?? { itemId: l.itemId, tipo: l.tipo, nome: catalogo.get(l.itemId)?.nome ?? l.nome, ...zero(), semCusto: false }
      p.quantidade += l.quantidade
      p.faturamentoCentavos += l.receitaCentavos
      p.descontoCentavos += l.descontoCentavos
      p.custoCentavos += l.custoCentavos
      p.lucroCentavos += l.lucroCentavos
      if (l.semCusto) { p.semCusto = true; semCusto.add(l.itemId) }
      porItem.set(l.itemId, p)
    }
    for (const pg of a.pagamentos ?? []) {
      const p = porPagamento.get(pg.forma) ?? { forma: pg.forma, pagamentos: 0, valorCentavos: 0, taxasCentavos: 0 }
      p.pagamentos++
      p.valorCentavos += pg.valorCentavos
      p.taxasCentavos += taxa(pg.valorCentavos, bpsVigente(ajustes, pg.forma, a.dia))
      porPagamento.set(pg.forma, p)
    }
    const d = porDia.get(a.dia) ?? { dia: a.dia, atendimentos: 0, faturamentoCentavos: 0, lucroBrutoCentavos: 0 }
    d.atendimentos++
    d.faturamentoCentavos += c.totalCentavos
    d.lucroBrutoCentavos += c.lucroBrutoCentavos
    porDia.set(a.dia, d)
    const s = porSemana[semanaDe(a.dia)]
    s.atendimentos++
    s.faturamentoCentavos += c.totalCentavos
    // Cliente apagado (LGPD) vira um id anônimo (anon) e continua contando
    // como uma pessoa, com a primeira visita guardada sem o nome.
    const idCli = a.cli ?? a.anon
    if (idCli) {
      clis.add(idCli)
      if (!a.cli && a.anonPrimeira) anonPrimeira.set(idCli, a.anonPrimeira)
    } else t.semCadastro++
  }
  t.lucroBrutoCentavos = t.faturamentoCentavos - t.custoItensCentavos - t.taxasCentavos
  t.lucroLiquidoCentavos = t.lucroBrutoCentavos - t.fixosCentavos
  t.clientesAtendidos = clis.size + t.semCadastro
  for (const id of clis) {
    const primeira = clientes.get(id)?.primeiraVisita ?? anonPrimeira.get(id)
    if (!primeira) continue
    const desde = inicio ?? `${mes}-01`
    if (primeira >= desde) t.novos++
    else t.voltaram++
  }
  t.recorrencia = t.novos + t.voltaram ? t.voltaram / (t.novos + t.voltaram) : 0
  if (t.atendimentos) {
    t.ticketMedioCentavos = Math.round(t.faturamentoCentavos / t.atendimentos)
    t.custoFixoPorAtendimentoCentavos = Math.round(t.fixosCentavos / t.atendimentos)
    const lucroMedio = t.lucroBrutoCentavos / t.atendimentos
    t.pontoEquilibrioAtendimentos = lucroMedio > 0 ? Math.ceil(t.fixosCentavos / lucroMedio) : null
  }
  return {
    totais: t,
    porItem: [...porItem.values()].sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos),
    porPagamento: FORMAS.map((f) => porPagamento.get(f)).filter(Boolean),
    porDia: [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia)),
    porSemana,
    semCusto: [...semCusto],
  }
}

/** Indicadores de clientes que não dependem do mês (intervalo médio, retorno dos novos). */
export function indicadoresClientes(clientes, mes) {
  const lista = [...clientes.values()]
  const intervalos = lista.map(intervaloCliente).filter((x) => x != null)
  const anterior = somarMeses(mes, -1)
  const novosAnt = lista.filter((c) => c.primeiraVisita?.startsWith(anterior))
  return {
    intervaloMedioDias: intervalos.length ? intervalos.reduce((a, b) => a + b, 0) / intervalos.length : null,
    // Voltou = veio de novo depois do mês em que foi novo (duas vezes no
    // primeiro mês ainda não é retorno).
    retornoNovosMesAnterior: novosAnt.length ? { novos: novosAnt.length, voltaram: novosAnt.filter((c) => (c.ultimaVisita ?? '') >= `${mes}-01`).length } : null,
  }
}

/** Chave de comparação de um custo fixo: categoria, e a descrição em "outros". */
const chaveFixo = (f) => (f.categoria === 'outros' ? `outros:${normalizar(f.descricao)}` : f.categoria)

/**
 * Sugestões de custos fixos: o que foi lançado no mês anterior e ainda não
 * neste. Água e energia entram mesmo sem histórico (mudam todo mês).
 */
export function sugestoesFixos(fixosMes, fixosAnterior) {
  const lancados = new Set(fixosMes.map(chaveFixo))
  const vistos = new Set()
  const saida = []
  for (const f of fixosAnterior) {
    const k = chaveFixo(f)
    if (lancados.has(k) || vistos.has(k)) continue
    vistos.add(k)
    const doMes = fixosAnterior.filter((x) => chaveFixo(x) === k)
    // Dia do mês em que foi pago no mês anterior (o último, se foram vários): atalho para lançar no mesmo dia.
    const diaAnterior = doMes.map((x) => Number(String(x.dia ?? '').slice(8)) || 1).reduce((a, b) => Math.max(a, b), 1)
    saida.push({ categoria: f.categoria, descricao: f.descricao ?? '', mesAnteriorCentavos: doMes.reduce((a, x) => a + x.valorCentavos, 0), diaAnterior })
  }
  for (const v of VARIAVEIS) if (!lancados.has(v) && !vistos.has(v)) saida.push({ categoria: v, descricao: '', mesAnteriorCentavos: null, diaAnterior: null })
  return saida.sort((a, b) => CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria))
}

// ── Catálogo inicial ───────────────────────────────────────────────────────

/**
 * Catálogo inicial a partir das listas do site (src/lib/business.ts): preço
 * em reais vira centavos, custos vazios. Produtos com o mesmo nome ganham o
 * tamanho no nome.
 */
export function catalogoInicial(servicos, produtos, agoraIso = new Date().toISOString()) {
  const base = { ativo: true, custos: [], versao: 1, criadoEm: agoraIso, atualizadoEm: agoraIso }
  const repetidos = new Set(produtos.map((p) => p.name).filter((n, i, xs) => xs.indexOf(n) !== i))
  return [
    ...servicos.filter((s) => s.price != null).map((s, i) => ({ pk: 'CATALOGO', sk: s.id, tipo: 'servico', nome: s.name, precoCentavos: Math.round(s.price * 100), aPartirDe: !!s.fromPrice, ordem: i, ...base })),
    ...produtos.map((p, i) => ({
      pk: 'CATALOGO', sk: p.id, tipo: 'produto',
      nome: repetidos.has(p.name) ? `${p.name} ${p.size}` : p.size && p.size !== 'unidade' ? `${p.name} (${p.size})` : p.name,
      precoCentavos: Math.round(p.price * 100), aPartirDe: false, ordem: 100 + i, ...base,
    })),
  ]
}

// ── Dinheiro na tela ───────────────────────────────────────────────────────

/** 4750 → "R$ 47,50". */
export function reais(c, { sinal = false } = {}) {
  const n = Math.round(c ?? 0)
  const abs = Math.abs(n)
  const txt = `${Math.floor(abs / 100).toLocaleString('pt-BR')},${String(abs % 100).padStart(2, '0')}`
  return `${n < 0 ? '−' : sinal && n > 0 ? '+' : ''}R$ ${txt}`
}

/** "47" → 4700, "47,5" → 4750, "1.200,00" → 120000, "47.50" → 4750. null se inválido. */
export function lerReais(texto) {
  let s = String(texto ?? '').replace(/[R$\s]/g, '')
  if (!s) return null
  if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null
  const [i, d = ''] = s.split('.')
  return Number(i) * 100 + Number((d + '00').slice(0, 2))
}
