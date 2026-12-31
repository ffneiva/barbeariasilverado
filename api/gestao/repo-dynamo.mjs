/**
 * Banco da gestão no DynamoDB (tabela silverado-gestao, pk/sk, índice
 * por-cliente). Mesma interface do repo-memoria.mjs. Nenhuma operação usa
 * Scan. O SDK vem do runtime nodejs22.x da Lambda.
 */
import { ErroCondicao } from './repo-memoria.mjs'

let sdk
async function aws() {
  if (!sdk) {
    const ddb = await import('@aws-sdk/client-dynamodb')
    const util = await import('@aws-sdk/util-dynamodb')
    sdk = { cli: new ddb.DynamoDBClient({}), ...ddb, ...util }
  }
  return sdk
}

function condicao(se) {
  if (!se) return {}
  if (se === 'novo') return { ConditionExpression: 'attribute_not_exists(pk)' }
  if (se === 'existe') return { ConditionExpression: 'attribute_exists(pk)' }
  return { ConditionExpression: '#v = :v', ExpressionAttributeNames: { '#v': 'versao' }, ExpressionAttributeValues: { ':v': { N: String(se.versao) } } }
}

export function repoDynamo({ tabela, indice = 'por-cliente' }) {
  const m = (x, s) => s.marshall(x, { removeUndefinedValues: true })
  async function consultar(params) {
    const s = await aws()
    const saida = []
    let inicio
    do {
      const r = await s.cli.send(new s.QueryCommand({ TableName: tabela, ...params, ExclusiveStartKey: inicio }))
      for (const it of r.Items ?? []) saida.push(s.unmarshall(it))
      inicio = r.LastEvaluatedKey
    } while (inicio)
    return saida
  }
  return {
    async get(pk, sk) {
      const s = await aws()
      const r = await s.cli.send(new s.GetItemCommand({ TableName: tabela, Key: m({ pk, sk }, s), ConsistentRead: true }))
      return r.Item ? s.unmarshall(r.Item) : null
    },
    async query(pk, { prefixo = '' } = {}) {
      return consultar({
        KeyConditionExpression: prefixo ? 'pk = :p AND begins_with(sk, :s)' : 'pk = :p',
        ExpressionAttributeValues: prefixo ? { ':p': { S: pk }, ':s': { S: prefixo } } : { ':p': { S: pk } },
        ConsistentRead: true,
      })
    },
    async queryCliente(cli) {
      // Índice global: leitura eventual. Quem acabou de gravar junta o próprio
      // item ao resultado (rotas.mjs, recalcularCliente).
      return consultar({ IndexName: indice, KeyConditionExpression: 'cli = :c', ExpressionAttributeValues: { ':c': { S: cli } } })
    },
    async transacao(ops) {
      if (!ops.length) return
      if (ops.length > 100) throw new Error('transacao-grande')
      const s = await aws()
      try {
        if (ops.length === 1) {
          const op = ops[0]
          if (op.put) await s.cli.send(new s.PutItemCommand({ TableName: tabela, Item: m(op.put, s), ...condicao(op.se) }))
          else await s.cli.send(new s.DeleteItemCommand({ TableName: tabela, Key: m({ pk: op.apagar.pk, sk: op.apagar.sk }, s), ...condicao(op.se) }))
          return
        }
        await s.cli.send(new s.TransactWriteItemsCommand({
          TransactItems: ops.map((op) => (op.put
            ? { Put: { TableName: tabela, Item: m(op.put, s), ...condicao(op.se) } }
            : { Delete: { TableName: tabela, Key: m({ pk: op.apagar.pk, sk: op.apagar.sk }, s), ...condicao(op.se) } })),
        }))
      } catch (e) {
        if (e.name === 'ConditionalCheckFailedException') throw new ErroCondicao(0)
        if (e.name === 'TransactionCanceledException') {
          const i = (e.CancellationReasons ?? []).findIndex((r) => r.Code === 'ConditionalCheckFailed')
          if (i >= 0) throw new ErroCondicao(i)
        }
        throw e
      }
    },
    async atualizar(pk, sk, { definir = {}, remover = [] } = {}) {
      const s = await aws()
      const nomes = { '#pk': 'pk' }
      const valores = {}
      const sets = Object.keys(definir).map((k, i) => {
        nomes[`#d${i}`] = k
        valores[`:d${i}`] = m({ v: definir[k] }, s).v
        return `#d${i} = :d${i}`
      })
      const rems = remover.map((k, i) => {
        nomes[`#r${i}`] = k
        return `#r${i}`
      })
      const expr = [sets.length ? `SET ${sets.join(', ')}` : '', rems.length ? `REMOVE ${rems.join(', ')}` : ''].filter(Boolean).join(' ')
      if (!expr) return true
      try {
        await s.cli.send(new s.UpdateItemCommand({
          TableName: tabela, Key: m({ pk, sk }, s), UpdateExpression: expr, ConditionExpression: 'attribute_exists(#pk)',
          ExpressionAttributeNames: nomes, ...(Object.keys(valores).length ? { ExpressionAttributeValues: valores } : {}),
        }))
        return true
      } catch (e) {
        if (e.name === 'ConditionalCheckFailedException') return false
        throw e
      }
    },
    async incrementar(pk, sk, expiraEm) {
      const s = await aws()
      const r = await s.cli.send(new s.UpdateItemCommand({
        TableName: tabela, Key: m({ pk, sk }, s), UpdateExpression: 'ADD n :um SET expiraEm = :e',
        ExpressionAttributeValues: { ':um': { N: '1' }, ':e': { N: String(expiraEm) } }, ReturnValues: 'UPDATED_NEW',
      }))
      return Number(r.Attributes?.n?.N ?? 1)
    },
  }
}

/** Usuário do painel (tabela silverado-usuarios, só GetItem). */
export function lerUsuarioDynamo(tabela) {
  return async (email) => {
    if (!email) return null
    const s = await aws()
    const r = await s.cli.send(new s.GetItemCommand({ TableName: tabela, Key: { email: { S: email } }, ConsistentRead: true }))
    return r.Item ? s.unmarshall(r.Item) : null
  }
}
