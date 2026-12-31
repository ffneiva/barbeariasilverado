/**
 * Banco em memória com a mesma interface do repo-dynamo.mjs: testes de
 * unidade e o servidor de desenvolvimento (scripts/gestao-dev.mjs) usam este.
 *
 * Interface (as duas implementações):
 *   get(pk, sk)                       item ou null
 *   query(pk, { prefixo })            itens da partição, em ordem de sk
 *   queryCliente(cli)                 atendimentos do cliente (índice por-cliente), em ordem de quando
 *   transacao(ops)                    tudo ou nada; ops: { put: item, se? } | { apagar: { pk, sk }, se? }
 *                                     se: 'novo' | 'existe' | { versao: n }. Falha: ErroCondicao(indice)
 *   atualizar(pk, sk, { definir, remover })  só se o item existir; devolve true/false
 *   incrementar(pk, sk, expiraEm)     contador atômico; devolve o valor novo
 */
export class ErroCondicao extends Error {
  constructor(indice) {
    super('condicao')
    this.indice = indice
  }
}

const copia = (x) => (x == null ? x : structuredClone(x))

export function confereCondicao(atual, se) {
  if (!se) return true
  if (se === 'novo') return !atual
  if (se === 'existe') return !!atual
  if (typeof se === 'object' && 'versao' in se) return !!atual && atual.versao === se.versao
  return true
}

export function repoMemoria(inicial = []) {
  const dados = new Map()
  const chave = (pk, sk) => `${pk}\u0000${sk}`
  for (const it of inicial) dados.set(chave(it.pk, it.sk), copia(it))
  return {
    dados,
    async get(pk, sk) {
      return copia(dados.get(chave(pk, sk)) ?? null)
    },
    async query(pk, { prefixo = '' } = {}) {
      const saida = []
      for (const it of dados.values()) if (it.pk === pk && String(it.sk).startsWith(prefixo)) saida.push(copia(it))
      return saida.sort((a, b) => String(a.sk).localeCompare(String(b.sk)))
    },
    async queryCliente(cli) {
      const saida = []
      for (const it of dados.values()) if (it.cli === cli && it.quando) saida.push(copia(it))
      return saida.sort((a, b) => a.quando.localeCompare(b.quando))
    },
    async transacao(ops) {
      if (ops.length > 100) throw new Error('transacao-grande')
      ops.forEach((op, i) => {
        const k = op.put ? chave(op.put.pk, op.put.sk) : chave(op.apagar.pk, op.apagar.sk)
        if (!confereCondicao(dados.get(k), op.se)) throw new ErroCondicao(i)
      })
      for (const op of ops) {
        if (op.put) dados.set(chave(op.put.pk, op.put.sk), copia(op.put))
        else dados.delete(chave(op.apagar.pk, op.apagar.sk))
      }
    },
    async atualizar(pk, sk, { definir = {}, remover = [] } = {}) {
      const it = dados.get(chave(pk, sk))
      if (!it) return false
      Object.assign(it, copia(definir))
      for (const k of remover) delete it[k]
      return true
    },
    async incrementar(pk, sk, expiraEm) {
      const k = chave(pk, sk)
      const it = dados.get(k) ?? { pk, sk, n: 0 }
      it.n++
      it.expiraEm = expiraEm
      dados.set(k, it)
      return it.n
    },
  }
}
