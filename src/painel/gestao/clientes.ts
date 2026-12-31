// Clientes: lista com busca e sumidos, e a ficha com o histórico.
import { normalizar } from '../../../api/gestao/calculo.mjs'
import { E, ErroGestao, clientes, invalidar, pedir } from './api'
import type { Atendimento, Cliente } from './api'
import { aviso, botaoLancar, diaCurto, esc, haQuanto, itensTexto, mensagemErro, pagamentosTexto, plural, reais } from './comum'

const filtro = { busca: '', ordem: 'ultima' as 'ultima' | 'nome' | 'gasto', sumidos: false, limite: 60 }
const wa = (tel: string) => `https://wa.me/55${tel}`
const telTexto = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t)

export async function telaClientes(tela: HTMLElement) {
  const cls = await clientes()
  const nSumidos = cls.filter((c) => c.sumido).length
  tela.innerHTML = `
  <div class="g-ferramentas">
    <label class="campo busca"><span class="sr">Buscar cliente</span><input type="search" placeholder="Buscar por nome ou telefone" value="${esc(filtro.busca)}" data-busca autocomplete="off"></label>
    <div class="segmentos" role="radiogroup" aria-label="Ordem">${([['ultima', 'Última visita'], ['nome', 'Nome'], ['gasto', 'Mais gastaram']] as const).map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === filtro.ordem}" data-ordem="${k}">${t}</button>`).join('')}</div>
    <label class="alternar"><input type="checkbox" data-sumidos${filtro.sumidos ? ' checked' : ''}><span>Só sumidos (${nSumidos})</span></label>
  </div>
  <div data-lista></div>
  <details class="g-sec g-novo-cli"><summary>Cadastrar cliente</summary>
    <form class="form" data-novo>
      <label class="campo">Nome<input name="nome" required minlength="2" maxlength="60" autocomplete="off"></label>
      <label class="campo">Celular com DDD (opcional)<input name="telefone" type="tel" inputmode="tel" autocomplete="off"></label>
      <button class="botao" type="submit">Cadastrar</button>
      <p class="erro" role="alert" data-erro-novo></p>
    </form>
  </details>
  ${botaoLancar()}`
  const desenhar = () => {
    const b = normalizar(filtro.busca)
    const dig = filtro.busca.replace(/\D/g, '')
    let ls = cls.filter((c) => (!filtro.sumidos || c.sumido) && (!b || normalizar(c.nome).includes(b) || (dig.length >= 3 && c.telefone.includes(dig))))
    ls = ls.sort(filtro.ordem === 'nome' ? (x, y) => x.nome.localeCompare(y.nome, 'pt-BR') : filtro.ordem === 'gasto' ? (x, y) => y.totalCentavos - x.totalCentavos : (x, y) => String(y.ultimaVisita ?? '').localeCompare(String(x.ultimaVisita ?? '')))
    const caixa = tela.querySelector<HTMLElement>('[data-lista]')!
    if (!ls.length) { caixa.innerHTML = `<p class="vazio">${cls.length ? 'Ninguém com esse filtro.' : 'Nenhum cliente cadastrado ainda. Eles entram ao lançar um atendimento.'}</p>`; return }
    caixa.innerHTML = `${filtro.sumidos ? '<p class="nota">Sumidos: passaram do prazo de costume deles (1,5 vez o intervalo médio entre visitas, no mínimo 30 dias; quem veio uma vez, 45 dias). Toque no telefone para chamar no WhatsApp, se quiser.</p>' : ''}
    <ol class="g-linhas">${ls.slice(0, filtro.limite).map((c) => `<li class="g-linha-dupla"><a href="#gestao/clientes/${esc(c.id)}" class="g-linha">
      <span class="g-l-corpo"><b>${esc(c.nome)}</b><small>${esc(haQuanto(c.ultimaVisita))}${c.visitas ? `, ${plural(c.visitas, 'visita', 'visitas')}` : ''}${c.sumido ? ', sumido' : ''}</small></span>
      <span class="g-l-valor">${reais(c.totalCentavos)}</span></a>${filtro.sumidos && c.telefone ? `<a class="g-wa" href="${wa(c.telefone)}" target="_blank" rel="noopener">${esc(telTexto(c.telefone))}</a>` : ''}</li>`).join('')}</ol>
    ${ls.length > filtro.limite ? `<button type="button" class="botao botao-linha mais" data-mais>Mostrar mais</button>` : ''}`
    caixa.querySelector('[data-mais]')?.addEventListener('click', () => { filtro.limite += 60; desenhar() })
  }
  tela.querySelector<HTMLInputElement>('[data-busca]')!.addEventListener('input', (e) => { filtro.busca = (e.target as HTMLInputElement).value; filtro.limite = 60; desenhar() })
  tela.querySelectorAll<HTMLButtonElement>('[data-ordem]').forEach((b) => b.addEventListener('click', () => {
    filtro.ordem = b.dataset.ordem as typeof filtro.ordem
    tela.querySelectorAll('[data-ordem]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    desenhar()
  }))
  tela.querySelector<HTMLInputElement>('[data-sumidos]')!.addEventListener('change', (e) => { filtro.sumidos = (e.target as HTMLInputElement).checked; desenhar() })
  tela.querySelector<HTMLFormElement>('[data-novo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    try {
      const r = await pedir<{ cliente: Cliente }>('POST', '/clientes', { nome: f.get('nome'), telefone: String(f.get('telefone') || '') || undefined })
      invalidar()
      E.ctx.navegar(`clientes/${r.cliente.id}`)
    } catch (err) {
      const x = err instanceof ErroGestao && err.message === 'telefone-existe' ? `Esse telefone já é de ${(err.dados.cliente as { nome: string }).nome}.` : mensagemErro(err)
      tela.querySelector('[data-erro-novo]')!.textContent = x
    }
  })
  desenhar()
}

type Ficha = {
  cliente: Cliente; historico: Atendimento[]
  indicadores: { visitas: number; atendimentos: number; totalCentavos: number; ticketMedioCentavos: number; intervaloMedioDias: number | null; diasDesdeUltima: number | null; itensMaisFeitos: { nome: string; quantidade: number }[]; formas: { forma: string; nome: string; vezes: number }[] }
}

export async function telaFicha(tela: HTMLElement, id: string) {
  let f: Ficha
  try {
    f = await pedir<Ficha>('GET', `/clientes/${encodeURIComponent(id)}`)
  } catch (e) {
    if (e instanceof ErroGestao && e.message === 'nao-encontrado') { tela.innerHTML = '<p class="vazio">Cliente não encontrado (pode ter sido apagado). <a href="#gestao/clientes">Voltar para os clientes</a></p>'; return }
    throw e
  }
  const c = f.cliente
  const i = f.indicadores
  const dias = (n: number | null) => (n == null ? 'sem dado' : `${Math.round(n)} dias`)
  tela.innerHTML = `
  <p class="g-voltar"><a href="#gestao/clientes">‹ Clientes</a></p>
  <div class="g-ficha-cab">
    <h2 class="g-titulo">${esc(c.nome)}</h2>
    <p>${c.telefone ? `<a href="${wa(c.telefone)}" target="_blank" rel="noopener">${esc(telTexto(c.telefone))}</a>` : '<small>sem telefone</small>'}${c.sumido ? ' <span class="g-marca">sumido</span>' : ''}</p>
  </div>
  <dl class="secundarios g-sec-num">
    <div><dt>Última visita</dt><dd>${c.ultimaVisita ? `${diaCurto(c.ultimaVisita)} <small>${haQuanto(c.ultimaVisita)}</small>` : 'nunca'}</dd></div>
    <div><dt>Visitas${E.ctx.util.info('Dias em que veio. Dois atendimentos no mesmo dia contam uma visita.')}</dt><dd>${i.visitas}</dd></div>
    <div><dt>Gasto total</dt><dd>${reais(i.totalCentavos)}</dd></div>
    <div><dt>Ticket médio</dt><dd>${reais(i.ticketMedioCentavos)}</dd></div>
    <div><dt>Volta a cada</dt><dd>${dias(i.intervaloMedioDias)}</dd></div>
    <div><dt>Primeira visita</dt><dd>${c.primeiraVisita ? diaCurto(c.primeiraVisita) + `/${c.primeiraVisita.slice(2, 4)}` : 'sem dado'}</dd></div>
  </dl>
  ${i.itensMaisFeitos.length ? `<p class="g-costuma">Costuma fazer: ${esc(i.itensMaisFeitos.map((x) => `${x.nome} (${x.quantidade})`).join(', '))}. Paga com ${esc(i.formas.map((x) => (x.forma === 'pix' ? x.nome : x.nome.toLowerCase())).join(', ') || 'sem dado')}.</p>` : ''}
  <p class="g-acoes"><a class="botao" href="#gestao/lancar/${esc(c.id)}">Lançar para este cliente</a><button type="button" class="botao botao-linha" data-editar>Editar</button></p>
  <form class="form g-sec" data-form hidden>
    <label class="campo">Nome<input name="nome" value="${esc(c.nome)}" required minlength="2" maxlength="60"></label>
    <label class="campo">Celular com DDD (opcional)<input name="telefone" type="tel" inputmode="tel" value="${esc(c.telefone)}"></label>
    <button class="botao" type="submit">Salvar</button>
    <p class="erro" role="alert" data-erro></p>
  </form>
  <section class="g-bloco">
    <h2 class="g-titulo">Histórico <small>${plural(f.historico.length, 'atendimento', 'atendimentos')}${i.visitas && i.visitas !== f.historico.length ? ` em ${plural(i.visitas, 'visita', 'visitas')}` : ''}</small></h2>
    ${f.historico.length ? `<ol class="g-linhas">${f.historico.map((a) => `<li><a href="#gestao/editar/${esc(a.id)}" class="g-linha">
      <span class="g-l-hora">${diaCurto(a.dia)}<small>${a.dia.slice(0, 4)}</small></span>
      <span class="g-l-corpo"><b>${esc(itensTexto(a))}</b>${a.observacao ? `<small>${esc(a.observacao)}</small>` : ''}</span>
      <span class="g-l-valor">${reais(a.totalCentavos)}<small>${esc(pagamentosTexto(a.pagamentos))}</small></span></a></li>`).join('')}</ol>` : '<p class="vazio">Nenhum atendimento ainda.</p>'}
  </section>
  <section class="g-bloco g-perigo">
    <h2 class="g-titulo">Apagar cliente</h2>
    <p class="nota">Apaga o nome, o telefone e as observações. Os valores continuam no faturamento, sem o nome. Use quando o cliente pedir (LGPD).</p>
    <p><button type="button" class="link perigo" data-apagar>Apagar ${esc(c.nome)}</button></p>
  </section>`
  const form = tela.querySelector<HTMLFormElement>('[data-form]')!
  tela.querySelector('[data-editar]')!.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.querySelector('input')!.focus() })
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const d = new FormData(form)
    try {
      await pedir('PUT', `/clientes/${c.id}`, { nome: d.get('nome'), telefone: String(d.get('telefone') ?? ''), versao: c.versao })
      invalidar()
      aviso('Cliente salvo.', undefined, 3)
      E.ctx.navegar(`clientes/${c.id}`, true)
    } catch (err) {
      form.querySelector('[data-erro]')!.textContent = err instanceof ErroGestao && err.message === 'telefone-existe' ? `Esse telefone já é de ${(err.dados.cliente as { nome: string }).nome}.` : mensagemErro(err)
    }
  })
  tela.querySelector('[data-apagar]')!.addEventListener('click', async () => {
    if (!confirm(`Apagar ${c.nome}?\n\nApaga o nome, o telefone e as observações. Os valores continuam no faturamento, sem o nome. Não dá para desfazer.`)) return
    try {
      const r = await pedir<{ atendimentosAnonimizados: number; rascunhosCitam?: number }>('DELETE', `/clientes/${c.id}`)
      invalidar()
      const n = r.atendimentosAnonimizados
      const msgs = r.rascunhosCitam ? ` ${r.rascunhosCitam === 1 ? '1 mensagem esperando conferência cita o nome' : `${r.rascunhosCitam} mensagens esperando conferência citam o nome`}: confira ou descarte em Rascunhos.` : ''
      aviso(`Cliente apagado. ${n === 1 ? '1 atendimento ficou' : `${n} atendimentos ficaram`} sem nome.${msgs}`, r.rascunhosCitam ? { rotulo: 'Rascunhos', fazer: () => E.ctx.navegar('rascunhos') } : undefined, 8)
      E.ctx.navegar('clientes', true)
    } catch (err) { aviso(mensagemErro(err), undefined, 6) }
  })
}
