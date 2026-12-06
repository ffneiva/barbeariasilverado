// Tipo da configuração de cada site (canônico: painel-comum/front/config-tipo.ts).
export type ConfigPainel = {
  /** Nome no cabeçalho e na tela de entrar. */
  nome: string
  /** Endereço da API, sem barra no fim: '/api' (Worker) ou 'https://api-x.ffneiva.com.br/api'. */
  api: string
  /** Prefixo das chaves do localStorage (ex.: 'thm' guarda 'thm.painel.token'). */
  prefixo: string
  /** Chave de "não contar este aparelho" (a mesma do rastro.ts). Padrão: '<prefixo>.nao-contar'. */
  chaveNaoContar?: string
  /** Tipo de clique principal (o número grande): 'whatsapp' (padrão), 'telefone', 'agendamento'... */
  principal?: string
  /** Região em destaque ("De Goiás", "Cidades de Goiás"). Padrão GO / Goiás. */
  regiaoFoco?: { uf: string; nome: string }
  /** Nome amigável de cada caminho: { '/': 'Início', '/servicos/': 'Serviços' }. */
  paginas?: Record<string, string>
  /** Para caminhos fora da lista acima (ex.: '/cortes/degrade/' → 'Corte: degradê'). */
  nomePagina?: (caminho: string) => string | undefined
  /** Nome da seção onde estava o botão (data-s / contexto do rastro). */
  contextos?: Record<string, string>
  /** Nome e ação de tipos de clique próprios ou para renomear (ex.: agendamento → 'Agendador'). */
  tipos?: Record<string, { nome: string; acao: string }>
  /** Nomes dos exercícios (só a Thaynara usa). */
  exercicios?: Record<string, string>
}
