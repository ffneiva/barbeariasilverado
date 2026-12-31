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
  /** Abas próprias do site, carregadas por import() só quando abrem (ex.: a Gestão da Silverado). */
  abas?: AbaExtra[]
  /** Aba que abre primeiro para cada papel (ex.: { gestao: 'gestao' }). Padrão: Resumo. */
  abaInicial?: Record<string, string>
  /** Papéis do formulário de usuários, na ordem. Padrão: leitura e admin. O papel precisa existir na API (PAPEIS). */
  papeis?: { valor: string; rotulo: string; curto: string }[]
}

/** Ferramentas do painel para as abas extras (as mesmas das abas de sempre). */
export type UtilPainel = {
  esc: (v: unknown) => string
  num: (n: number) => string
  dec: (n: number, d?: number) => string
  pct: (n: number, d?: number) => string
  bloco: (titulo: string, corpo: string, opc?: { info?: string; largo?: boolean; extra?: string }) => string
  tabela: <T>(id: string, linhas: T[], cols: { t: string; v: (x: T) => number | string; html: (x: T) => string; num?: boolean; info?: string }[], ordem?: number) => string
  delta: (atual: number, anterior: number, bomSobe?: boolean, fmt?: (n: number) => string) => string
  info: (texto: string) => string
  baixarCsv: (nome: string, linhas: string[][]) => void
  diaCurto: (d: string) => string
  diaLongo: (d: string) => string
}

/** O que o painel entrega para uma aba extra a cada abertura ou mudança de subcaminho. */
export type ContextoAba = {
  /** CONFIG.api (ex.: '/api'). */
  api: string
  /** Token da sessão (Authorization: Bearer). */
  token: () => string
  eu: { email: string; nome: string; papel: string; horas?: number }
  /** Subcaminho do endereço: '#gestao/clientes/c-1' dá 'clientes/c-1'. */
  sub: string
  /** Vai para outro subcaminho (entra no histórico; substituir=true não entra). */
  navegar: (sub: string, substituir?: boolean) => void
  /** Volta para o login (sessão terminada). */
  sair: (msg?: string) => void
  util: UtilPainel
}

export type AbaExtra = {
  id: string
  nome: string
  /** Papéis que veem a aba. */
  papeis: string[]
  /** Ex.: () => import('./gestao/index'). Desenha a aba em alvo. */
  carregar: () => Promise<{ default: (alvo: HTMLElement, ctx: ContextoAba) => void | Promise<void> }>
}
