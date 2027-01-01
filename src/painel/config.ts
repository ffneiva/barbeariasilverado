// Configuração do painel da Silverado. painel.ts, painel.css e config-tipo.ts
// vêm de _infra-sites/painel-comum/front (bash ../_infra-sites/painel-comum/sincronizar.sh .).
import './painel-site.css'
import type { ConfigPainel } from './config-tipo'
import { API_PAINEL, CHAVE_NAO_CONTAR } from '../lib/rastro'

const SERVICOS: Record<string, string> = { servicos: 'Serviços', cortes: 'Cortes' }
const NOMES: Record<string, string> = {
  '/': 'Início', '/agendar': 'Agendar', '/produtos': 'Produtos', '/loja': 'Loja (antiga)', '/servicos': 'Serviços', '/cortes': 'Tipos de corte',
  '/perguntas-frequentes': 'Perguntas frequentes', '/como-chegar': 'Como chegar', '/barbearia-em-goiania': 'Barbearia em Goiânia',
  '/sobre-a-barbearia': 'Sobre a barbearia',
  '/politica-de-privacidade': 'Privacidade',
}

export const CONFIG: ConfigPainel = {
  nome: 'Barbearia Silverado',
  api: API_PAINEL,
  prefixo: 'slv',
  chaveNaoContar: CHAVE_NAO_CONTAR,
  principal: 'whatsapp',
  regiaoFoco: { uf: 'GO', nome: 'Goiás' },
  // O site abre com e sem barra no fim (/agendar e /agendar/): os dois têm o mesmo nome.
  nomePagina: (p) => {
    const q = p.length > 1 ? p.replace(/\/$/, '') : p
    if (NOMES[q]) return NOMES[q]
    const m = q.match(/^\/(servicos|cortes)\/([^/]+)/)
    return m ? `${SERVICOS[m[1]]}: ${m[2].replace(/-/g, ' ')}` : undefined
  },
  contextos: {
    inicio: 'abertura do site', 'início': 'abertura do site', manifesto: 'a casa', numeros: 'números', servicos: 'card de serviço',
    agendar: 'agendador', agendamento: 'agendador', cortes: 'galeria de cortes', depoimentos: 'depoimentos', loja: 'produtos',
    duvidas: 'dúvidas', localizacao: 'onde estamos', fecho: 'chamada final', portal: 'foto da barbearia', topo: 'topo do site',
    'rodapé': 'rodapé', 'botão flutuante': 'botão flutuante', link: 'link',
  },
  tipos: { mapa: { nome: 'Rota no mapa', acao: 'Pediu a rota' }, agendamento: { nome: 'Pedido de horário', acao: 'Mandou o pedido de horário' } },
  // Gestão do Lucas (GESTAO.md): carregada só por quem tem o papel, só quando a aba abre.
  abas: [{ id: 'gestao', nome: 'Gestão', papeis: ['admin', 'gestao'], carregar: () => import('./gestao/index') }],
  abaInicial: { gestao: 'gestao' },
  papeis: [
    { valor: 'leitura', rotulo: 'Só vê os números do site', curto: 'só vê os números' },
    { valor: 'gestao', rotulo: 'Gestão (lança atendimentos e vê o lucro)', curto: 'gestão' },
    { valor: 'admin', rotulo: 'Administra (inclui usuários)', curto: 'administra' },
  ],
}
