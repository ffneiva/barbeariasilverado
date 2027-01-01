// Período das telas Início e Relatório: mês (padrão), dia, semana, ano ou
// de/até. Vai no endereço como uma palavra só, para o voltar do celular e o
// link funcionarem:
//   2027-01                mês
//   2027-01-15             dia
//   s2027-01-11            semana de segunda a domingo (começa no dia dado)
//   2027                   ano
//   2027-01-01_2027-01-20  de/até
import { brasilia, diasEntre, diasNoMes, mesDe, semanaDe, somarDias, somarMeses } from '../../../api/gestao/calculo.mjs'
import { E } from './api'
import { esc } from './comum'

export type Tipo = 'dia' | 'semana' | 'mes' | 'ano' | 'outro'
export type Per = { tipo: Tipo; de: string; ate: string; token: string }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const hoje = () => brasilia().dia
const ultimoDia = (mes: string) => `${mes}-${String(diasNoMes(mes)).padStart(2, '0')}`
const ehDia = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`))
/** Segunda-feira da semana do dia. */
export const segunda = (d: string) => somarDias(d, -((semanaDe(d) + 6) % 7))

export function mesPer(mes: string): Per { return { tipo: 'mes', de: `${mes}-01`, ate: ultimoDia(mes), token: mes } }
export function diaPer(d: string): Per { return { tipo: 'dia', de: d, ate: d, token: d } }
export function semanaPer(d: string): Per { const s = segunda(d); return { tipo: 'semana', de: s, ate: somarDias(s, 6), token: `s${s}` } }
export function anoPer(a: string): Per { return { tipo: 'ano', de: `${a}-01-01`, ate: `${a}-12-31`, token: a } }
export function outroPer(de: string, ate: string): Per { return { tipo: 'outro', de, ate, token: `${de}_${ate}` } }

/** Palavra do endereço → período; inválida ou vazia dá o mês atual. */
export function lerPeriodo(token: string): Per {
  const t = token || E.periodo
  let m: RegExpExecArray | null
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(t)) return mesPer(t)
  if (ehDia(t)) return diaPer(t)
  if (t.startsWith('s') && ehDia(t.slice(1))) return semanaPer(t.slice(1))
  if (/^20\d{2}$/.test(t)) return anoPer(t)
  if ((m = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(t)) && ehDia(m[1]) && ehDia(m[2]) && m[1] <= m[2] && diasEntre(m[1], m[2]) <= 366) return outroPer(m[1], m[2])
  return mesPer(brasilia().mes)
}

/** Mesmo tipo de período, n passos para a frente ou para trás. */
export function mover(p: Per, n: number): Per {
  if (p.tipo === 'mes') return mesPer(somarMeses(p.token, n))
  if (p.tipo === 'dia') return diaPer(somarDias(p.de, n))
  if (p.tipo === 'semana') return semanaPer(somarDias(p.de, 7 * n))
  if (p.tipo === 'ano') return anoPer(String(Number(p.token) + n))
  const len = diasEntre(p.de, p.ate) + 1
  return outroPer(somarDias(p.de, len * n), somarDias(p.ate, len * n))
}

const diaMes = (d: string, comAno = false) => `${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}${comAno ? ` de ${d.slice(0, 4)}` : ''}`
const diaMesCurto = (d: string) => `${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)}`
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Janeiro de 2027", "Hoje", "Sexta, 15 de janeiro", "11 a 17 de janeiro", "2027". */
export function rotulo(p: Per) {
  const h = hoje()
  const esteAno = p.de.slice(0, 4) === h.slice(0, 4) && p.ate.slice(0, 4) === h.slice(0, 4)
  if (p.tipo === 'mes') return `${maiuscula(MESES[Number(p.token.slice(5)) - 1])} de ${p.token.slice(0, 4)}`
  if (p.tipo === 'ano') return p.token
  if (p.tipo === 'dia') {
    if (p.de === h) return 'Hoje'
    if (p.de === somarDias(h, -1)) return 'Ontem'
    return `${maiuscula(SEMANA[semanaDe(p.de)])}, ${diaMes(p.de, !esteAno)}`
  }
  const mesmoMes = mesDe(p.de) === mesDe(p.ate)
  const ano = esteAno ? '' : ` de ${p.ate.slice(0, 4)}`
  const base = mesmoMes ? `${Number(p.de.slice(8))} a ${diaMes(p.ate)}${ano}` : `${diaMesCurto(p.de)} a ${diaMesCurto(p.ate)}${ano}`
  if (p.tipo === 'semana' && p.de <= h && h <= p.ate) return `Esta semana, ${base}`
  return maiuscula(base)
}

/** "no mês", "no dia", "na semana", "no ano", "no período". */
export const noPeriodo = (p: Per) => ({ mes: 'no mês', dia: 'no dia', semana: 'na semana', ano: 'no ano', outro: 'no período' })[p.tipo]

/**
 * Barra ‹ período › com o escolhedor (dia, semana, mês, ano, de/até) que abre
 * ao tocar no nome. base: subcaminho da tela ('inicio' ou 'relatorio').
 */
export function barraPeriodo(p: Per) {
  const h = hoje()
  const prox = mover(p, 1)
  const temProx = prox.de <= h
  const tipos: [Tipo, string][] = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['outro', 'De/até']]
  return `<div class="g-periodo" data-periodo>
    <div class="g-mes">
      <button type="button" class="botao-icone" data-ir="-1" aria-label="Anterior">‹</button>
      <button type="button" class="g-per-nome" data-abrir aria-expanded="false"><strong>${esc(rotulo(p))}</strong><small>trocar</small></button>
      ${temProx ? '<button type="button" class="botao-icone" data-ir="1" aria-label="Próximo">›</button>' : '<span class="botao-icone vazio" aria-hidden="true"></span>'}
    </div>
    <div class="g-per-escolha" data-escolha hidden>
      <div class="g-atalhos">
        <button type="button" class="botao botao-linha pequeno" data-token="${h}">Hoje</button>
        <button type="button" class="botao botao-linha pequeno" data-token="s${segunda(h)}">Esta semana</button>
        <button type="button" class="botao botao-linha pequeno" data-token="${mesDe(h)}">Este mês</button>
        <button type="button" class="botao botao-linha pequeno" data-token="${somarMeses(mesDe(h), -1)}">Mês passado</button>
      </div>
      <div class="segmentos g-tipos" role="radiogroup" aria-label="Ver por">${tipos.map(([t, n]) => `<button type="button" role="radio" aria-checked="${t === p.tipo}" data-tipo="${t}">${n}</button>`).join('')}</div>
      <div data-campos></div>
    </div>
  </div>`
}

/** Liga a barra: ir(token) troca o período da tela. */
export function ligarPeriodo(raiz: HTMLElement, p: Per, ir: (token: string) => void) {
  const caixa = raiz.querySelector<HTMLElement>('[data-periodo]')
  if (!caixa) return
  const h = hoje()
  const escolha = caixa.querySelector<HTMLElement>('[data-escolha]')!
  const abrir = caixa.querySelector<HTMLButtonElement>('[data-abrir]')!
  let tipo: Tipo = p.tipo
  const campos = () => {
    const c = caixa.querySelector<HTMLElement>('[data-campos]')!
    const anos: string[] = []
    for (let a = Number(h.slice(0, 4)); a >= 2026; a--) anos.push(String(a))
    if (tipo === 'dia') c.innerHTML = `<label class="campo">Qual dia<input type="date" value="${p.de <= h ? p.de : h}" max="${h}" data-c-dia></label>`
    else if (tipo === 'semana') c.innerHTML = `<label class="campo">Semana que tem o dia<input type="date" value="${p.de <= h ? p.de : h}" max="${h}" data-c-dia></label>`
    else if (tipo === 'mes') c.innerHTML = `<label class="campo">Qual mês<input type="month" value="${mesDe(p.de)}" max="${mesDe(h)}" data-c-mes></label>`
    else if (tipo === 'ano') c.innerHTML = `<label class="campo seletor">Qual ano<select data-c-ano>${anos.map((a) => `<option${a === p.de.slice(0, 4) ? ' selected' : ''}>${a}</option>`).join('')}</select></label>`
    else c.innerHTML = `<div class="g-dois"><label class="campo">De<input type="date" value="${p.de}" max="${h}" data-c-de></label><label class="campo">Até<input type="date" value="${p.ate <= h ? p.ate : h}" max="${h}" data-c-ate></label></div><button type="button" class="botao" data-c-ver>Ver</button><p class="erro" role="alert" data-c-erro></p>`
  }
  abrir.addEventListener('click', () => {
    escolha.hidden = !escolha.hidden
    abrir.setAttribute('aria-expanded', String(!escolha.hidden))
    if (!escolha.hidden) campos()
  })
  caixa.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach((b) => b.addEventListener('click', () => ir(mover(p, Number(b.dataset.ir)).token)))
  caixa.querySelectorAll<HTMLButtonElement>('[data-token]').forEach((b) => b.addEventListener('click', () => ir(b.dataset.token!)))
  caixa.querySelectorAll<HTMLButtonElement>('[data-tipo]').forEach((b) => b.addEventListener('click', () => {
    tipo = b.dataset.tipo as Tipo
    caixa.querySelectorAll('[data-tipo]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    // Trocar o tipo já mostra o período desse tipo que contém o início do atual (o De/até espera o Ver).
    const base = p.de <= h ? p.de : h
    if (tipo === 'dia') ir(base)
    else if (tipo === 'semana') ir(`s${segunda(base)}`)
    else if (tipo === 'mes') ir(mesDe(base))
    else if (tipo === 'ano') ir(base.slice(0, 4))
    else campos()
  }))
  caixa.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement
    if (!el.value) return
    if ('cDia' in el.dataset) ir(tipo === 'semana' ? `s${segunda(el.value)}` : el.value)
    else if ('cMes' in el.dataset) ir(el.value)
    else if ('cAno' in el.dataset) ir(el.value)
  })
  caixa.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('[data-c-ver]')) return
    const de = caixa.querySelector<HTMLInputElement>('[data-c-de]')!.value
    const ate = caixa.querySelector<HTMLInputElement>('[data-c-ate]')!.value
    const er = caixa.querySelector('[data-c-erro]')!
    if (!de || !ate || de > ate) { er.textContent = 'Escolha o primeiro e o último dia.'; return }
    if (diasEntre(de, ate) > 366) { er.textContent = 'No máximo um ano de cada vez.'; return }
    ir(de === ate ? de : `${de}_${ate}`)
  })
}
