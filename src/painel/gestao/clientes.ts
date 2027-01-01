// Clientes: lista com busca (e os que sumiram) e a ficha com o histórico.
import { normalizar } from '../../../api/gestao/calculo.mjs'
import { E, ErroGestao, clientes, invalidar, pedir } from './api'
import type { Atendimento, Cliente } from './api'
import { aviso, botaoLancar, diaCurto, esc, haQuanto, itensTexto, mensagemErro, pagamentosTexto, plural, reais } from './comum'

const filtro = { busca: '', sumidos: false, limite: 60 }
const wa = (tel: string) => `https://wa.me/55${tel}`
const telTexto = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t)

export async function telaClientes(tela: HTMLElement) {
  const cls = await clientes()
  const nSumidos = cls.filter((c) => c.sumido).length
  tela.innerHTML = `
  <label class="campo g-busca"><span class="sr">Buscar cliente</span><input type="search" placeholder="Buscar pelo nome ou celular" value="${esc(filtro.busca)}" data-busca autocomplete="off"></label>
  <div class="segmentos g-filtro" role="radiogroup" aria-label="Quais clientes">
    <button type="button" role="radio" aria-checked="${!filtro.sumidos}" data-sumidos="0">Todos (${cls.length})</button>
    <button type="button" role="radio" aria-checked="${filtro.sumidos}" data-sumidos="1">Sumidos (${nSumidos})</button>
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
    const ls = cls.filter((c) => (!filtro.sumidos || c.sumido) && (!b || normalizar(c.nome).includes(b) || (dig.length >= 3 && c.telefone.includes(dig))))
      .sort((x, y) => String(y.ultimaVisita ?? '').localeCompare(String(x.ultimaVisita ?? '')) || x.nome.localeCompare(y.nome, 'pt-BR'))
    const caixa = tela.querySelector<HTMLElement>('[data-lista]')!
    if (!ls.length) { caixa.innerHTML = `<p class="vazio">${cls.length ? 'Ninguém encontrado.' : 'Nenhum cliente ainda. Eles entram quando você lança um atendimento.'}</p>`; return }
    caixa.innerHTML = `${filtro.sumidos ? '<p class="nota">Passaram do tempo em que costumam voltar. Toque no celular para chamar no WhatsApp.</p>' : ''}
    <ol class="g-linhas">${ls.slice(0, filtro.limite).map((c) => `<li class="g-linha-dupla"><a href="#gestao/clientes/${esc(c.id)}" class="g-linha">
      <span class="g-l-corpo"><b>${esc(c.nome)}</b><small>${c.ultimaVisita ? `veio ${esc(haQuanto(c.ultimaVisita))}, ${plural(c.visitas, 'vez', 'vezes')}` : 'ainda sem atendimento'}</small></span>
      <span class="g-l-valor">${reais(c.totalCentavos)}</span></a>${filtro.sumidos && c.telefone ? `<a class="g-wa" href="${wa(c.telefone)}" target="_blank" rel="noopener">${esc(telTexto(c.telefone))}</a>` : ''}</li>`).join('')}</ol>
    ${ls.length > filtro.limite ? '<p><button type="button" class="botao botao-linha mais" data-mais>Mostrar mais</button></p>' : ''}`
    caixa.querySelector('[data-mais]')?.addEventListener('click', () => { filtro.limite += 60; desenhar() })
  }
  tela.querySelector<HTMLInputElement>('[data-busca]')!.addEventListener('input', (e) => { filtro.busca = (e.target as HTMLInputElement).value; filtro.limite = 60; desenhar() })
  tela.querySelectorAll<HTMLButtonElement>('[data-sumidos]').forEach((b) => b.addEventListener('click', () => {
    filtro.sumidos = b.dataset.sumidos === '1'
    tela.querySelectorAll('[data-sumidos]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
    desenhar()
  }))
  tela.querySelector<HTMLFormElement>('[data-novo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    try {
      const r = await pedir<{ cliente: Cliente }>('POST', '/clientes', { nome: f.get('nome'), telefone: String(f.get('telefone') || '') || undefined })
      invalidar()
      E.ctx.navegar(`clientes/${r.cliente.id}`)
    } catch (err) {
      tela.querySelector('[data-erro-novo]')!.textContent = err instanceof ErroGestao && err.message === 'telefone-existe' ? `Esse celular já é de ${(err.dados.cliente as { nome: string }).nome}.` : mensagemErro(err)
    }
  })
  desenhar()
}

type Ficha = {
  cliente: Cliente; historico: Atendimento[]
  indicadores: { visitas: number; atendimentos: number; totalCentavos: number; intervaloMedioDias: number | null; diasDesdeUltima: number | null; itensMaisFeitos: { nome: string; quantidade: number }[] }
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
  const frases = [
    c.ultimaVisita ? `Veio ${plural(i.visitas, 'vez', 'vezes')}. A última foi ${haQuanto(c.ultimaVisita)} (${diaCurto(c.ultimaVisita)}).` : 'Ainda sem atendimento.',
    i.intervaloMedioDias != null ? `Costuma voltar a cada ${Math.round(i.intervaloMedioDias)} dias${c.sumido ? ' e já passou do tempo' : ''}.` : c.sumido ? 'Já passou do tempo em que costuma voltar.' : '',
    i.totalCentavos ? `Gastou ${reais(i.totalCentavos)} no total.` : '',
    i.itensMaisFeitos.length ? `Costuma fazer ${i.itensMaisFeitos.slice(0, 2).map((x) => x.nome).join(' e ')}.` : '',
  ].filter(Boolean)
  tela.innerHTML = `
  <p class="g-voltar"><a href="#gestao/clientes">‹ Clientes</a></p>
  <h2 class="g-titulo">${esc(c.nome)}</h2>
  <p class="g-ficha-tel">${c.telefone ? `<a href="${wa(c.telefone)}" target="_blank" rel="noopener">${esc(telTexto(c.telefone))}</a> <small>abre o WhatsApp</small>` : '<small>sem celular</small>'}</p>
  <p class="g-frases">${esc(frases.join(' '))}</p>
  <p class="g-acoes"><a class="botao" href="#gestao/lancar/cliente/${esc(c.id)}">Lançar atendimento para ${esc(c.nome.split(' ')[0])}</a><button type="button" class="link" data-editar>Editar nome ou celular</button></p>
  <form class="form g-sec" data-form hidden>
    <label class="campo">Nome<input name="nome" value="${esc(c.nome)}" required minlength="2" maxlength="60"></label>
    <label class="campo">Celular com DDD (opcional)<input name="telefone" type="tel" inputmode="tel" value="${esc(c.telefone)}"></label>
    <button class="botao" type="submit">Salvar</button>
    <p class="erro" role="alert" data-erro></p>
  </form>
  <h2 class="g-titulo g-bloco">Atendimentos</h2>
  ${f.historico.length ? `<ol class="g-linhas">${f.historico.map((a) => `<li><a href="#gestao/editar/${esc(a.id)}" class="g-linha">
    <span class="g-l-corpo"><b>${diaCurto(a.dia)}/${a.dia.slice(2, 4)}</b><small>${esc(itensTexto(a))}${a.observacao ? `. ${esc(a.observacao)}` : ''}</small></span>
    <span class="g-l-valor">${reais(a.totalCentavos)}<small>${esc(pagamentosTexto(a.pagamentos))}</small></span></a></li>`).join('')}</ol>` : '<p class="vazio">Nenhum atendimento ainda.</p>'}
  <section class="g-bloco g-perigo">
    <p class="nota">Se o cliente pedir para apagar os dados dele: o nome, o celular e as anotações somem; os valores continuam nas contas, sem o nome.</p>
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
      form.querySelector('[data-erro]')!.textContent = err instanceof ErroGestao && err.message === 'telefone-existe' ? `Esse celular já é de ${(err.dados.cliente as { nome: string }).nome}.` : mensagemErro(err)
    }
  })
  tela.querySelector('[data-apagar]')!.addEventListener('click', async () => {
    if (!confirm(`Apagar ${c.nome}?\n\nO nome, o celular e as anotações somem. Os valores continuam nas contas, sem o nome. Não dá para desfazer.`)) return
    try {
      await pedir('DELETE', `/clientes/${c.id}`)
      invalidar()
      aviso('Cliente apagado.', undefined, 5)
      E.ctx.navegar('clientes', true)
    } catch (err) { aviso(mensagemErro(err), undefined, 6) }
  })
}
