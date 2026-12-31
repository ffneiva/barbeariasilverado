// Rascunhos (texto livre por mensagem, para conferir) e chaves de API (admin).
import { ESCOPOS, ESCOPOS_PADRAO } from '../../../api/gestao/calculo.mjs'
import { E, invalidar, pedir } from './api'
import type { Chave, Rascunho } from './api'
import { aviso, esc, mensagemErro } from './comum'

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export async function telaRascunhos(tela: HTMLElement) {
  const { rascunhos } = await pedir<{ rascunhos: Rascunho[] }>('GET', '/rascunhos?status=pendente')
  if (E.inicio) E.inicio.rascunhosPendentes = rascunhos.length
  tela.innerHTML = `
  <p class="nota">Lançamentos que chegaram como texto livre (mensagem, áudio transcrito, automação). Nada entra no faturamento antes de você conferir.</p>
  ${rascunhos.length ? `<ol class="g-linhas">${rascunhos.map((r) => `<li class="g-rasc">
    <blockquote class="g-rascunho"><p>${esc(r.texto)}</p><small>${esc(r.origem || 'mensagem')}, ${quando(r.recebidoEm)}${r.antigo ? ', há mais de 30 dias' : ''}</small></blockquote>
    <p class="g-acoes"><a class="botao pequeno" href="#gestao/conferir/${esc(r.id)}">Conferir</a><button type="button" class="link perigo" data-descartar="${esc(r.id)}">Descartar</button></p>
  </li>`).join('')}</ol>` : '<p class="vazio">Nenhuma mensagem esperando conferência.</p>'}
  <details class="g-sec"><summary>Escrever ou ditar um lançamento para conferir depois</summary>
    <form class="form" data-novo>
      <label class="campo">Texto<textarea name="texto" rows="3" maxlength="2000" required placeholder="ex.: joão pedro corte e barba 75 pix"></textarea></label>
      <p class="nota">Dá para usar o microfone do teclado do celular. O texto fica guardado até você conferir.</p>
      <button class="botao botao-linha" type="submit">Guardar</button>
    </form>
  </details>`
  tela.querySelectorAll<HTMLButtonElement>('[data-descartar]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Descartar esta mensagem? Nada é lançado e o texto é apagado.')) return
    try {
      await pedir('POST', `/rascunhos/${b.dataset.descartar}/descartar`, {})
      invalidar()
      E.ctx.navegar('rascunhos', true)
    } catch (e) { aviso(mensagemErro(e), undefined, 5) }
  }))
  tela.querySelector<HTMLFormElement>('[data-novo]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target as HTMLFormElement)
    try {
      await pedir('POST', '/rascunhos', { texto: f.get('texto'), origem: 'painel' })
      invalidar()
      E.ctx.navegar('rascunhos', true)
    } catch (err) { aviso(mensagemErro(err), undefined, 5) }
  })
}

export async function telaChaves(tela: HTMLElement) {
  const { chaves } = await pedir<{ chaves: Chave[] }>('GET', '/chaves')
  const u = E.ctx.util
  const base = `${location.origin}${E.ctx.api}/gestao`
  tela.innerHTML = `
  <p class="nota">Chaves para automações (WhatsApp, atalhos, a IA que vai ler a fala do Lucas). Cada automação tem a sua; revogar uma não afeta as outras. Chave nunca lê relatório, nunca edita e nunca apaga.</p>
  ${u.bloco('Chaves', chaves.length ? `<table class="tabela simples"><thead><tr><th>Nome</th><th>Pode</th><th>Final</th><th>Último uso</th><th>Situação</th><th></th></tr></thead><tbody>${chaves.map((k) => `<tr>
    <td data-rotulo="Nome">${esc(k.nome)}<small class="sub">criada em ${quando(k.criadaEm)}</small></td>
    <td data-rotulo="Pode">${esc(k.escopos.map((s) => ESCOPOS[s] ?? s).join('; '))}</td>
    <td data-rotulo="Final"><code>…${esc(k.final)}</code></td>
    <td data-rotulo="Último uso">${k.ultimoUso ? quando(k.ultimoUso) : '<small>nunca</small>'}</td>
    <td data-rotulo="Situação">${k.revogadaEm ? `revogada em ${quando(k.revogadaEm)}` : 'ativa'}</td>
    <td class="acoes-linha">${k.revogadaEm ? '' : `<button type="button" class="link perigo" data-revogar="${esc(k.id)}" data-nome="${esc(k.nome)}">revogar</button>`}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhuma chave criada.</p>', { largo: true })}
  <div data-nova-chave></div>
  ${u.bloco('Nova chave', `<form class="form" data-nova>
    <label class="campo">Nome (quem vai usar)<input name="nome" required maxlength="60" placeholder="ex.: WhatsApp do Lucas" autocomplete="off"></label>
    <fieldset class="g-escopos"><legend>O que a chave pode fazer</legend>
      ${Object.entries(ESCOPOS).map(([k, t]) => `<label class="g-check"><input type="checkbox" name="escopo" value="${k}"${ESCOPOS_PADRAO.includes(k) ? ' checked' : ''}><span>${esc(t)}<small>${k}${k === 'clientes:ler' ? ', desligado por padrão porque mostra nomes' : ''}</small></span></label>`).join('')}
    </fieldset>
    <button class="botao" type="submit">Criar chave</button><p class="erro" role="alert" data-erro></p>
  </form>`, { largo: true })}
  ${u.bloco('Como usar', `<p class="nota">Endereço: <code>${esc(base)}</code>. A chave vai no cabeçalho <code>Authorization: Bearer slvg_...</code>. Contrato completo em GESTAO.md (seção 5), no repositório do site.</p>
  <pre class="g-codigo">curl -s ${esc(base)}/atendimentos \\
  -H "Authorization: Bearer $CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{"idExterno":"wa-123","cliente":{"nome":"João Pedro","telefone":"62991234567"},"itens":[{"itemId":"corte-barba","precoCentavos":7500}],"pagamento":"pix"}'

curl -s ${esc(base)}/rascunhos \\
  -H "Authorization: Bearer $CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{"texto":"joão pedro corte e barba 75 pix","origem":"whatsapp","idExterno":"wa-124"}'</pre>
  <p class="nota">Erro de validação volta 422 com o mapa <code>campos</code>. Quando a automação não conseguir montar o JSON, ela deve mandar o texto para /rascunhos.</p>`, { largo: true })}`
  tela.querySelectorAll<HTMLButtonElement>('[data-revogar]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Revogar a chave "${b.dataset.nome}"? A próxima chamada com ela já é recusada.`)) return
    try {
      await pedir('POST', `/chaves/${b.dataset.revogar}/revogar`, {})
      E.ctx.navegar('chaves', true)
    } catch (e) { aviso(mensagemErro(e), undefined, 5) }
  }))
  tela.querySelector<HTMLFormElement>('[data-nova]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const f = new FormData(form)
    const escopos = f.getAll('escopo').map(String)
    if (!escopos.length) { tela.querySelector('[data-erro]')!.textContent = 'Marque pelo menos uma permissão.'; return }
    try {
      const r = await pedir<Chave & { chave: string }>('POST', '/chaves', { nome: f.get('nome'), escopos })
      const caixa = tela.querySelector<HTMLElement>('[data-nova-chave]')!
      caixa.innerHTML = u.bloco(`Chave criada: ${esc(r.nome)}`, `<p class="g-alerta">Copie agora. Ela aparece só esta vez; o painel guarda só uma impressão dela e não consegue mostrar de novo.</p>
        <p class="g-chave"><code data-chave>${esc(r.chave)}</code></p>
        <p><button type="button" class="botao" data-copiar>Copiar a chave</button> <button type="button" class="link" data-pronto>Pronto, já copiei</button></p>`, { largo: true })
      caixa.querySelector('[data-copiar]')!.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(r.chave); aviso('Chave copiada.', undefined, 3) } catch { aviso('Não deu para copiar: selecione o texto e copie.', undefined, 4) }
      })
      caixa.querySelector('[data-pronto]')!.addEventListener('click', () => E.ctx.navegar('chaves', true))
      form.reset()
      caixa.scrollIntoView({ block: 'start' })
    } catch (err) { tela.querySelector('[data-erro]')!.textContent = mensagemErro(err) }
  })
}
