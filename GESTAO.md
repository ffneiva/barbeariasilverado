# Gestão da Silverado: desenho

Desenho da gestão do Lucas dentro do painel (https://barbeariasilverado.com.br/painel). **No ar desde 31/12/2026** (infra na AWS e front no `main`); o guia de uso vem logo abaixo. Desenvolvido no branch `gestao` (worktree `D:/dev/LP/barbeariasilverado-gestao`).

O que entra: catálogo de serviços e produtos com preço padrão e custo, CRM de clientes com o histórico de atendimentos, contas e despesas com o dia em que foram pagas, relatório de lucro por período, lançamento rápido pelo celular.

**Versão 2 (01/2027, branch `gestao`, ainda não publicada):** a gestão ficou mais simples e pensada para o celular, com quatro telas (Início, Clientes, Custos, Relatório), navegação por mês e por período em todas as telas que dependem de data e custos com a data do pagamento. Saíram as chaves de API e os rascunhos de texto livre (seção 10).

---

## Guia rápido para o Felipe

### Criar o usuário do Lucas

1. Entrar em https://barbeariasilverado.com.br/painel/ com o seu login (admin).
2. Aba **Usuários**, bloco "Adicionar pessoa": nome do Lucas, e-mail dele e, em Papel, **"Gestão (lança atendimentos e vê o lucro)"**. Adicionar.
3. A senha aparece uma vez só, logo abaixo da tabela. Mandar para ele e pedir para trocar na aba Conta (link "Visitas do site e sua conta" no fim do Início).
4. Esqueceu a senha ou perdeu o celular: na mesma aba, "gerar nova senha" (derruba as sessões abertas) ou "remover".
5. O login vale 12 horas. Para valer 7 dias só para o papel Gestão (decisão 1 abaixo): tirar o `#` de `PAINEL_SESSAO_HORAS_GESTAO=168` em `_infra-sites/sites/barbeariasilverado.env` e rodar `bash _infra-sites/painel-site.sh barbeariasilverado`. Atenção: esse script publica na Lambda do painel o `painel-comum/index.mjs` como estiver no momento; rodar só com o canônico testado.

### Como o Lucas usa

Quatro telas, na barra do topo da Gestão: **Início, Clientes, Custos, Relatório**. Em Início e Relatório, a barra `‹ Janeiro de 2027 ›` troca de mês (a seta para a frente some no mês atual) e "trocar" abre outros períodos: hoje, esta semana, este mês, mês passado, um dia, uma semana, um mês, um ano ou de/até.

- **Início** (abre direto nela): quanto entrou, os custos e o lucro do período, com os avisos em frase simples (serviço sem custo, conta do mês passado que ainda falta lançar). Embaixo, os atendimentos agrupados por dia ("Hoje", "Ontem", "Quinta, 14/01"). Tocar num atendimento abre a edição. O botão "Lançar atendimento" fica no rodapé.
- **Lançar atendimento:** o dia (Hoje, Ontem ou Outro dia, com a data à vista) > o cliente (buscar, "Vieram por último", "Cliente novo: nome" ou "Sem cadastro") > tocar nos serviços e produtos (tocar de novo soma mais um) > "Total cobrado" já vem com a soma; mudar o valor é o desconto > forma de pagamento ("Pagou com duas formas" divide) > Salvar. Depois de salvar aparece "Desfazer". Editar: tocar no atendimento; na mesma tela há "Apagar atendimento".
- **Custos:** "Contas e despesas" do mês, cada uma com o dia em que foi paga. Em "Falta lançar" aparecem as contas do mês anterior que ainda não entraram neste ("Lançar igual" usa o mesmo valor e o mesmo dia do mês; água e energia sempre pedem o valor). "Lançar conta ou despesa" pede o dia, o valor, o tipo (Aluguel, Água, Energia, Internet, MEI, Outros), a descrição e, se quiser, como pagou. Mais de uma conta do mesmo tipo no mês é normal. Logo abaixo, **"Custo de cada serviço e produto"**: um campo por item e um botão "Salvar custos". Serviço ou produto novo e as taxas da maquininha ficam no fim.
- **Relatório:** os números do período, cada serviço e cada produto em lista (quantas vezes, quanto entrou, quanto sobrou), como pagaram, mês a mês (quando o período tem mais de um mês), as contas do período, quantos clientes vieram e o faturamento do ano contra o limite do MEI. "Baixar planilha" gera o CSV.
- **Clientes:** busca, "Todos" ou "Sumidos" (com link para o WhatsApp), a ficha com o histórico de visitas e "Lançar atendimento para ela(e)". "Apagar cliente" (LGPD) some com nome, telefone e observações; os números dos meses passados continuam certos, sem ligação com a pessoa.

### Integração futura com o WhatsApp

Não é o foco agora. Quando vier, a ideia é usar o **Evolution** (pode rodar na EC2 que já roda coisas da Tordo) ligado ao WhatsApp do Lucas, conversando com esta mesma API. O formato dos atendimentos (`idExterno` para não lançar em dobro) e dos custos (`origem` e `idExterno`, pensados também para puxar as despesas do extrato do banco) já comporta isso. As chaves de API e os rascunhos de texto livre da versão 1 saíram em 01/2027: a forma de autenticar a integração será decidida quando ela existir.

---

## O que depende do Felipe

Cada item tem uma sugestão; dá para implementar com a sugestão e mudar depois.

1. **Duração do login do Lucas.** Hoje o login vale 12 horas para todo mundo (`SESSAO_HORAS` fixo no `painel-site.sh`). No balcão isso vira digitar a senha toda manhã. Sugestão: 7 dias só para o papel `gestao`, mantendo 12 horas para `admin` e `leitura`. Se o celular sumir, "Sair de todos os aparelhos" (aba Conta) ou "Redefinir senha" (aba Usuários) derruba a sessão na hora.
2. **Lucas vê as abas do site (Resumo, Visitantes, Contatos)?** Sugestão: sim. O papel `gestao` vê tudo o que o `leitura` vê, mais a Gestão, e cai direto na Gestão. Só a aba Usuários fica com o admin.
3. **Atendimento sem cliente cadastrado.** Sugestão: permitir ("Sem cadastro"), porque às vezes o balcão está cheio. Entra no faturamento e no lucro, não entra nas contas de retorno.
4. **Quando um cliente conta como "sumido".** Sugestão: passou 1,5 vez o intervalo médio dele entre visitas, com mínimo de 30 dias; quem veio uma vez só, 45 dias. Ajustável em Custos, "Taxas da maquininha e outros ajustes".
5. **Limite anual do MEI.** O relatório mostra o faturamento do ano contra o limite. Sugestão: começar em R$ 81.000,00, editável no painel (a lei pode mudar o valor).
6. **Prints antes de subir.** A versão 1 foi publicada em 31/12 (prints em `E:/claude-tmp/silverado/gestao` e `gestao-ar`). A versão 2 espera a revisão do Felipe: prints com dados fictícios em `E:/claude-tmp/silverado/gestao-v2`.
8. **Compra de produto para revender.** O custo de cada produto já desconta o lucro na venda. Lançar a compra do estoque também em Contas e despesas conta duas vezes. Sugestão: não lançar a compra de produto de revenda (a tela avisa). Se o Lucas preferir controlar pelo caixa, a alternativa é zerar o custo dos produtos e lançar as compras.
7. **Primeiro usuário do Lucas.** O Felipe cria pela aba Usuários com o papel novo "Gestão" depois da publicação. Nenhum usuário do Lucas é criado pela implementação.

---

## Estado da implementação

**Publicado em 31/12/2026.** Na AWS (us-east-2, tag `Project=Silverado`): tabela `silverado-gestao` (catálogo inicial com os 18 itens do site, custos vazios), role `silverado-gestao-lambda`, Lambda `silverado-gestao` com Function URL e o comportamento `/api/gestao/*` antes do `/api/*` no CloudFront. A Lambda do painel já tem `PAPEIS=admin,leitura,gestao`. Front no `main` (merge com o painel canônico de contatos, que já traz os pontos de extensão da gestão). Conferido no ar (versão 1) com usuário e chave temporários, apagados no fim: `testar-gestao.py` verde e o fluxo inteiro no navegador (abas antigas, criação de usuário Gestão pela aba Usuários, chave criada e revogada no painel, lançamento no celular, rascunho, apagar cliente). Nenhum dado de teste ficou na tabela.

Diferença da publicação: a concorrência reservada (5) não foi aplicada, porque a conta tem cota de 10 execuções simultâneas de Lambda e a AWS exige 10 livres. Para reservar, pedir aumento da cota em Service Quotas e rodar o `aws-gestao.sh` de novo.

**Versão 2 (01/2027), no branch `gestao`:** telas refeitas (`index.ts` com Início, `lancar.ts`, `clientes.ts`, `custos.ts`, `relatorio.ts`, `periodo.ts` com a barra de período; saíram `lucro.ts`, `fixos.ts`, `catalogo.ts` e `extras.ts`), `GET /periodo` novo, custos com `dia`, `forma`, `origem` e `idExterno`, rotas de chaves e rascunhos removidas. Para ir ao ar: merge no `main` (o push publica o front) e `bash _infra-barbeariasilverado/aws-gestao.sh` (publica a Lambda com o código novo). Os endereços antigos (`#gestao/lucro`, `#gestao/fixos`, `#gestao/catalogo`, `#gestao/hoje`) levam às telas novas.

Histórico do desenvolvimento, no branch `gestao`:

- **API**: `api/gestao/` (`rotas.mjs` com todas as rotas da seção 5, `calculo.mjs`, `validacao.mjs`, `repo-dynamo.mjs`, `repo-memoria.mjs`, `index.mjs`). Testes: `node api/gestao/teste.mjs` (34 casos na versão 2, banco em memória, sem AWS), também dentro do `npm run check`, que o deploy roda.
- **Telas**: `src/painel/gestao/` (Início, Lançar, Clientes e ficha, Custos, Relatório), carregadas só quando a aba abre (chunk próprio no build). `painel/index.html` ganhou o manifest para o Lucas pôr o painel na tela inicial do celular.
- **Painel canônico** (`_infra-sites/painel-comum`): papéis por variável (`PAPEIS`, `SESSAO_HORAS_<PAPEL>`), abas extras, aba inicial por papel e `#aba/subcaminho`, no `index.mjs`, `front/painel.ts`, `front/config-tipo.ts` e README; `node teste.mjs` passa. `painel-site.sh` repassa `PAINEL_PAPEIS` e `PAINEL_SESSAO_HORAS_*`; `sites/barbeariasilverado.env` tem `PAINEL_PAPEIS=admin,leitura,gestao` e a sessão de 7 dias comentada (decisão 1).
- **Infra, ainda não rodada**: `_infra-barbeariasilverado/aws-gestao.sh`, `aws-gestao-proxy.sh` (com `--remover`) e `testar-gestao.py`. O `aws-painel-proxy.sh` agora mantém `/api/gestao/*` antes de `/api/*` quando é rodado de novo.

Como ver no computador, sem AWS:

- `npm run gestao:dev` sobe o painel em http://127.0.0.1:4195/painel/ com o mesmo código da Lambda e banco em memória, com dados fictícios de novembro e dezembro (sem `--exemplo`: `node scripts/gestao-dev.mjs`). Entrar com `lucas@teste` (papel gestao), `felipe@teste` (admin) ou `leitura@teste`, qualquer senha.
- `npm run gestao:roteiro` (Edge pelo Playwright): troca de mês e de período, lança com desconto, lança em outro dia com cliente novo e pagamento dividido, edita, apaga, lança e edita contas, salva custos dos itens, abre clientes, ficha e relatório, no celular (390×844) e no computador (1440×900). Prints em `E:/claude-tmp/silverado/gestao-v2`. Falha se houver rolagem lateral no celular, erro no console ou se a API devolver 403, 404 ou 5xx. Usa portas livres (ou `--porta N`, que usa N e N+1).

Diferenças em relação ao desenho abaixo:

- Custo informado à mão numa linha fica em `custoInformadoCentavos`; na resposta, `custoCentavos` da linha é o custo total da linha (unitário vezes quantidade).
- No celular a busca de cliente não abre o teclado sozinha (só no computador), para o Lucas ver os clientes recentes primeiro.
- Na lista, pagamento dividido aparece só com os nomes ("Pix + Dinheiro"); os valores ficam na tela de editar.
- Custo (conta ou despesa) conta no dia em que foi pago: num período de um dia ou de uma semana entram só as contas pagas nele. Custo antigo sem `dia` vale como dia 1 do mês dele.

---

## 1. Decisões principais, em uma página

| Assunto | Decisão |
|---|---|
| Onde roda | Lambda própria `silverado-gestao` (us-east-2, nodejs22.x, tag `Project=Silverado`), atrás do CloudFront em `/api/gestao/*` |
| Login | O mesmo do painel: o token do `/api/login` vale na gestão. A Lambda nova confere o token com a função `verificar` da Lambda canônica e lê o usuário em `silverado-usuarios` (versão e papel) |
| Papéis | `admin` (Felipe, tudo), `gestao` (Lucas: gestão + números do site), `leitura` (só números do site, sem dado financeiro) |
| Banco | Tabela nova `silverado-gestao` no DynamoDB, uma tabela só, sob demanda, com um índice por cliente |
| Dinheiro | Inteiros em centavos em todo lugar; campos da API terminam em `Centavos` |
| Datas | `dia` (AAAA-MM-DD) e `hora` (HH:MM) no horário de Brasília (UTC−3 fixo, o mesmo `horaLocal` do painel); `em` em ISO UTC para o momento exato |
| Lucro | Preço cobrado de verdade menos o custo vigente na data do atendimento, menos a taxa da forma de pagamento; custos (contas e despesas) abatidos no período em que foram pagos, sem rateio por serviço |
| Integração | Só o login do painel. Chaves de API e rascunhos saíram em 01/2027; a integração com o WhatsApp (Evolution) vem depois, sem data. Idempotência por `idExterno` em atendimentos e custos |

---

## 2. Arquitetura

### 2.1 Lambda própria ou extensão da atual

**Escolha: Lambda própria `silverado-gestao`, reusando o código de sessão da Lambda do painel.**

Por quê:

- **A Lambda do painel é canônica.** `api/painel/index.mjs` é cópia de `_infra-sites/painel-comum/index.mjs`, que também roda no painel da Thaynara e nos próximos sites. Pôr regra de barbearia lá dentro obrigaria a separar a Silverado da fonte única (e perder as melhorias futuras do painel) ou a carregar catálogo de barbearia no painel de uma psicóloga.
- **Raio de dano menor.** A Lambda do painel recebe `POST /e` anônimo de qualquer visitante do site. A gestão guarda faturamento, nome e telefone de cliente. Com Lambda e role separadas, a role do painel continua sem acesso nenhum aos dados financeiros, e a role da gestão só lê a tabela de usuários (GetItem), sem gravar nela.
- **Publicação independente.** Atualizar a gestão não reimplanta o coletor de visitas, e um erro na gestão não derruba o painel nem a coleta.
- **Reuso sem cópia de lógica.** O zip da Lambda nova leva `painel/index.mjs` (a cópia que já está no repositório) e `gestao/*.mjs`. A gestão importa `verificar` e `horaLocal` de lá; assim a conferência do token é literalmente a mesma função. O segredo do JWT vem do mesmo arquivo (`_infra-sites/segredos/barbeariasilverado-painel.json`) nas duas Lambdas.

Custo da escolha: o segredo do JWT fica configurado em duas Lambdas. Para trocar o segredo, rodar `painel-site.sh barbeariasilverado` e depois `aws-gestao.sh` (os dois leem o mesmo arquivo).

### 2.2 Caminho de uma chamada

```
celular do Lucas ou automação
  └─ https://barbeariasilverado.com.br/api/gestao/...
       CloudFront do site (o ID da distribuição fica fora do repositório, como no workflow)
         comportamento /api/gestao/*  (fica ANTES do /api/*)
           origem "gestao-lambda" = Function URL da silverado-gestao
           + cabeçalho x-geo-proxy = segredo próprio da gestão
         └─ Lambda silverado-gestao
              ├─ DynamoDB silverado-gestao   (leitura e escrita)
              └─ DynamoDB silverado-usuarios (só GetItem)
```

- O comportamento novo reusa a cache policy `silverado-painel-api` (sem cache, repassa `Authorization` e a query string), a origin request policy `silverado-painel-api` e a Response Headers Policy do site. Mesmo domínio: nada muda na CSP (`connect-src 'self'` já cobre).
- O CloudFront avalia os comportamentos na ordem da lista: `/api/gestao/*` precisa entrar na posição 0, antes do `/api/*`.
- Function URL com `EXIGIR_PROXY=1`: quem chamar a URL direto, sem o segredo do CloudFront, recebe 401.
- Por que não OAC (Function URL com AWS_IAM assinada pelo CloudFront): com OAC, POST e PUT exigem que o cliente mande o hash SHA-256 do corpo no cabeçalho `x-amz-content-sha256`. Isso complica toda automação externa. O segredo do proxy é o mesmo padrão do painel.

### 2.3 Duas armadilhas do CloudFront atual que moldam a API

1. **403 e 404 viram a página HTML do site.** A distribuição tem respostas de erro personalizadas (403 e 404 → `/404.html`, cache de 10 s) que valem para todos os caminhos, inclusive `/api/*`. Uma automação que recebesse HTML no lugar de `{"erro": ...}` ficaria perdida. Por isso **a API da gestão nunca responde 403 nem 404**: falta de permissão é 401 com `erro: "permissao"`, registro inexistente é 422 com `erro: "nao-encontrado"`, rota inexistente é 400 com `erro: "rota"`. (O painel atual já tem esse efeito em `/usuarios/remover` com e-mail inexistente; não atrapalha porque o front não depende do corpo.)
2. **O CloudFront só repassa os cabeçalhos da lista.** Passam `Authorization`, `Content-Type`, `Origin`, `User-Agent` e os de localização. Um `X-Api-Key` ou `Idempotency-Key` seria descartado no caminho. Por isso toda credencial vai no próprio `Authorization: Bearer` e a idempotência vai no corpo (`idExterno`).

### 2.4 Front

- `src/painel/painel.ts` é sincronizado de `painel-comum` e é sobrescrito a cada `sincronizar.sh`. A gestão **não** entra nele: fica em `src/painel/gestao/` (TypeScript puro, sem React, como o painel), carregada por `import()` só quando a aba Gestão abre. Quem tem papel `leitura` nunca baixa o código da gestão.
- O painel canônico ganha três pontos de extensão genéricos (servem a qualquer site, ver 9.2): abas extras declaradas no `config.ts`, aba inicial por papel e lista de papéis no formulário de usuários. O `config.ts` da Silverado declara a aba `gestao`.
- As contas puras (rateio de desconto, custo vigente, totais) ficam em `api/gestao/calculo.mjs`, importado pela Lambda e pelo front. O total que o Lucas vê ao lançar é calculado pelo mesmo código que grava.
- Preços do site: o front da gestão importa `SERVICES` e `PRODUCTS` de `src/lib/business.ts` (23 kB, sem imports) para mostrar "no site: R$ X" quando o preço padrão da gestão diferir do site.

---

## 3. Modelo de dados (DynamoDB)

Tabela **`silverado-gestao`**, us-east-2, sob demanda (PAY_PER_REQUEST), tag `Project=Silverado`, **PITR ligado** (35 dias de volta no tempo; centavos por mês neste volume), **proteção contra exclusão ligada**, TTL no atributo `expiraEm` (o mesmo nome da tabela de eventos).

Chave primária: `pk` (S) + `sk` (S). Um índice secundário global:

| Índice | Partição | Ordenação | Projeção | Quem tem |
|---|---|---|---|---|
| `por-cliente` | `cli` (S) = id do cliente | `quando` (S) = `AAAA-MM-DDTHH:MM` | ALL | só atendimentos com cliente (índice esparso) |

### 3.1 Itens

| Entidade | pk | sk | Para quê |
|---|---|---|---|
| Item do catálogo | `CATALOGO` | `<itemId>` | serviço ou produto, preço padrão, custos com vigência |
| Ajustes | `AJUSTES` | `GERAL` | taxas por forma de pagamento (com vigência), limite do MEI, regra de "sumido" |
| Cliente | `CLIENTES` | `<clienteId>` | nome, telefone, resumo recalculado (visitas, primeira e última, total) |
| Atendimento | `MES#AAAA-MM` | `A#<atendimentoId>` | o que foi feito, valor cobrado, pagamento, observação |
| Custo (conta ou despesa) | `MES#AAAA-MM` do dia pago | `F#<fixoId>` | aluguel, água, produto de limpeza etc., com o dia em que foi pago |
| Idempotência | `IDEM#A#usuario:<email>` e `IDEM#F` | `<idExterno>` (no custo, `<origem>:<idExterno>`) | qual atendimento ou custo aquele `idExterno` criou. Atendimento: TTL 30 dias. Custo: sem TTL, para o extrato do banco nunca entrar duas vezes |
| Auditoria | `LOG#AAAA-MM` | `<em ISO>#<aleatório>` | quem criou, mudou ou apagou o quê (só ids, sem nome nem texto; TTL 24 meses) |

Atendimentos e custos fixos do mesmo mês ficam na mesma partição: **uma Query por `pk = MES#2027-01` traz tudo o que o relatório do mês precisa** (com paginação; 30 atendimentos por dia em 26 dias são uns 800 itens de ~600 bytes, menos de 1 MB). O ano do MEI são 12 Queries em paralelo.

Volume: uma barbearia com um barbeiro tem centenas a poucos milhares de clientes. A partição `CLIENTES` inteira cabe em uma ou duas páginas de Query e é lida uma vez por sessão do front (busca instantânea no celular, sem ida ao servidor a cada letra). Nenhuma rota usa Scan.

### 3.2 Identificadores

- `itemId`: o `id` do `business.ts` (`corte`, `corte-barba`, `pomada-vision`...); itens novos ganham slug do nome.
- `clienteId`: `c-` + 10 caracteres base32 aleatórios (`c-7k2m9qxa4b`).
- `atendimentoId`: `AAAAMM-` + 10 aleatórios (`202701-k3j9x2ab7d`). O mês no id permite achar a partição sem índice. Se o Lucas mudar a data de um atendimento para outro mês, ele ganha id novo (apagar + gravar na mesma transação) e a resposta devolve o id novo.
- `fixoId`: mesmo formato do atendimento (`202701-...`).

### 3.3 Atributos

**Item do catálogo**

```json
{
  "pk": "CATALOGO", "sk": "corte-barba",
  "tipo": "servico",
  "nome": "Corte + Barba",
  "precoCentavos": 8000,
  "aPartirDe": false,
  "ativo": true,
  "ordem": 3,
  "custos": [
    { "desde": null, "custoCentavos": 600 },
    { "desde": "2027-03-01", "custoCentavos": 750 }
  ],
  "versao": 4, "criadoEm": "2027-01-02T12:00:00.000Z", "atualizadoEm": "..."
}
```

`custos` é a lista com vigência (no máximo 200 entradas). `desde: null` é "desde sempre": a primeira vez que o Lucas informa um custo, ele vale também para os atendimentos já lançados, porque os custos começam vazios e ele vai preenchendo aos poucos. Item nunca é apagado (o histórico aponta para ele): sai de cena com `ativo: false`.

**Ajustes**

```json
{
  "pk": "AJUSTES", "sk": "GERAL",
  "taxas": {
    "pix":      [{ "desde": null, "bps": 0 }],
    "dinheiro": [{ "desde": null, "bps": 0 }],
    "debito":   [{ "desde": null, "bps": 0 }],
    "credito":  [{ "desde": null, "bps": 0 }, { "desde": "2027-02-01", "bps": 498 }],
    "outro":    [{ "desde": null, "bps": 0 }]
  },
  "limiteMeiCentavos": 8100000,
  "sumido": { "fator": 1.5, "minimoDias": 30, "umaVisitaDias": 45 },
  "versao": 2
}
```

Taxa em pontos-base inteiros (`498` = 4,98%), começa zerada para o Lucas preencher com a da maquininha dele.

**Cliente**

```json
{
  "pk": "CLIENTES", "sk": "c-7k2m9qxa4b",
  "nome": "João Pedro", "nomeBusca": "joao pedro",
  "telefone": "62991234567",
  "visitas": 7, "primeiraVisita": "2026-09-02", "ultimaVisita": "2027-01-15",
  "totalCentavos": 51400,
  "versao": 3, "criadoEm": "...", "atualizadoEm": "..."
}
```

`telefone` é opcional, só dígitos, sempre DDD + 9 dígitos (11 no total); se vier com 10 dígitos de celular, o 9 é acrescentado. `nomeBusca` é o nome em minúsculas sem acento. Os campos de resumo (`visitas`, `primeiraVisita`, `ultimaVisita`, `totalCentavos`) são **recalculados** a partir do índice `por-cliente` depois de cada gravação que mexe naquele cliente (uma Query pequena). Recalcular em vez de somar e subtrair deixa o resumo sempre certo, mesmo depois de editar ou apagar atendimento.

**Atendimento**

```json
{
  "pk": "MES#2027-01", "sk": "A#202701-k3j9x2ab7d",
  "id": "202701-k3j9x2ab7d",
  "dia": "2027-01-15", "hora": "14:32", "quando": "2027-01-15T14:32",
  "cli": "c-7k2m9qxa4b", "clienteNome": "João Pedro",
  "itens": [
    { "itemId": "corte-barba", "tipo": "servico", "nome": "Corte + Barba", "quantidade": 1, "precoPadraoCentavos": 8000, "precoCentavos": 7500 },
    { "itemId": "pomada-vision", "tipo": "produto", "nome": "Pomada Vision", "quantidade": 1, "precoPadraoCentavos": 3000, "precoCentavos": 3000 }
  ],
  "totalCentavos": 10500,
  "pagamentos": [{ "forma": "pix", "valorCentavos": 10500 }],
  "observacao": "Prefere tesoura em cima",
  "origem": "painel", "lancadoPor": "email do usuário",
  "versao": 1, "criadoEm": "...", "atualizadoEm": "..."
}
```

- `precoPadraoCentavos` é a foto do preço padrão no momento do lançamento: mudar a tabela depois não reescreve o desconto do passado.
- `nome` do item também é foto (o relatório antigo continua legível se o item for renomeado).
- `clienteNome` é cópia para a lista do mês sair sem buscar cliente por cliente. Ao renomear o cliente, os atendimentos dele são atualizados pelo índice.
- `custoCentavos` opcional numa linha: custo informado na hora, que vale só para aquela linha (selagem em cabelo comprido gasta mais produto). Sem ele, vale o custo vigente do catálogo.
- Custo e lucro **não** são gravados: são calculados no relatório a partir da vigência (seção 4). Assim, preencher ou corrigir um custo hoje conserta os relatórios de trás.

**Custo fixo**

```json
{
  "pk": "MES#2027-01", "sk": "F#202701-p2q8m1zr0c",
  "id": "202701-p2q8m1zr0c", "mes": "2027-01", "dia": "2027-01-12",
  "categoria": "agua", "descricao": "", "valorCentavos": 9870,
  "forma": "pix", "origem": "manual", "idExterno": null,
  "versao": 1, "criadoEm": "...", "lancadoPor": "..."
}
```

Categorias: `aluguel`, `agua`, `energia`, `internet`, `mei`, `outros` (com `descricao` obrigatória em `outros`: contador, produto de limpeza, sistema). Vários do mesmo tipo no mesmo mês são permitidos.

- `dia`: o dia em que foi pago (AAAA-MM-DD, Brasília). O mês (`pk` e `mes`) é sempre o mês do `dia`. Até 62 dias para a frente (conta agendada) e 400 para trás.
- `forma`: opcional, uma das formas de pagamento.
- `origem`: `manual` (padrão, o Lucas lançou) ou `banco` (futuro: puxado do extrato). `idExterno`: opcional, até 80 caracteres, o id do lançamento no extrato; com ele, o mesmo lançamento enviado de novo devolve o custo já gravado (`IDEM#F`, chave `<origem>:<idExterno>`).
- Custos gravados antes de 01/2027 não têm `dia`: a API devolve `dia` = primeiro dia do mês deles, sem regravar.

Itens antigos de `RASCUNHOS`, `CHAVES` e `TAXA#` que ficaram na tabela da versão 1 são ignorados (as chaves param de funcionar; a API responde 401 `chave` a qualquer `slvg_...`).

---

## 4. Regras de cálculo

Tudo em centavos inteiros. Porcentagem só na hora de mostrar.

### 4.1 Por linha de atendimento

```
receita       = precoCentavos × quantidade
custoUnitario = custoCentavos da linha, se veio; senão custoVigente(item, dia)
custo         = custoUnitario × quantidade
desconto      = (precoPadraoCentavos − precoCentavos) × quantidade   (pode ser negativo: cobrou acima da tabela)
lucro         = receita − custo
```

**Custo vigente** de um item num dia: a entrada de `custos` com o maior `desde` que seja menor ou igual ao dia; se nenhuma tiver `desde` menor ou igual (todas são posteriores), vale a mais antiga. Item sem nenhuma entrada de custo conta custo zero e aparece no aviso "itens sem custo: o lucro está maior do que o real".

### 4.2 Desconto no total (rateio)

O Lucas pode corrigir o preço de cada linha ou informar só o total cobrado (`totalCentavos`). Quando o total informado difere da soma das linhas, a diferença é **rateada proporcionalmente ao preço de cada linha** pelo método do maior resto:

1. parte de cada linha = diferença × receitaLinha ÷ somaDasLinhas, arredondada para baixo;
2. os centavos que sobram vão, um a um, para as linhas com maior parte fracionária (empate: a linha de maior receita);
3. o preço unitário da linha passa a ser receitaNova ÷ quantidade; se não dividir exato, a linha é desdobrada em duas (quantidade − 1 com o preço inteiro, 1 com o resto). Assim a soma gravada bate sempre com o total cobrado.

Exemplo: corte 4.700 + barba 4.700 + sobrancelha 1.500 = 10.900; cobrou 10.000. Diferença 900. Partes exatas: 388,07 / 388,07 / 123,85. Para baixo: 388 / 388 / 123 = 899; o centavo que falta vai para a sobrancelha (maior fração, 0,85). Preços gravados: 4.312 / 4.312 / 1.376 = 10.000.

Preço zero é permitido (cortesia): desconto de 100%, receita zero, o custo continua contando.

### 4.3 Taxa da forma de pagamento

```
taxa = arredondar(valorCentavos × bps ÷ 10.000), meio para cima, por pagamento
```

`bps` é a taxa vigente da forma de pagamento no dia do atendimento, pela mesma regra de vigência dos custos. Pagamento dividido (parte Pix, parte dinheiro) soma as taxas de cada parte. A taxa é custo variável do mês e entra antes do lucro bruto.

### 4.4 Mês

```
Faturamento a preço de tabela  = Σ precoPadrao × quantidade
− Descontos dados              = Σ desconto (informativo)
= Faturamento                  = Σ receita
− Custo dos serviços e produtos = Σ custo
− Taxas de pagamento           = Σ taxa
= Lucro bruto                  (margem = lucro bruto ÷ faturamento)
− Custos fixos do mês          = Σ valor dos fixos com mes = AAAA-MM
= Lucro líquido do mês
```

- **Custos fixos não são rateados por serviço.** Dividir o aluguel entre corte e barba depende de um critério arbitrário (tempo? quantidade? receita?) e muda o "lucro do corte" conforme o mês teve mais ou menos movimento. O relatório por serviço e por produto mostra o **lucro bruto** (contribuição) de cada um; os fixos entram uma vez só, no mês. Para dar a noção do peso dos fixos sem ratear, o relatório mostra duas medidas:
  - **custo fixo por atendimento** = fixos do mês ÷ atendimentos do mês;
  - **ponto de equilíbrio** = fixos ÷ lucro bruto médio por atendimento, em número de atendimentos ("faltam 12 atendimentos para pagar os fixos de janeiro").
- **Mês em andamento:** os fixos ainda não lançados não entram na conta, mas o relatório avisa "falta lançar: água, energia (em dezembro foram R$ 98,70 e R$ 210,00)". O lucro líquido do mês corrente aparece como "até agora".
- **Competência, não caixa.** Comprar 10 pomadas não diminui o lucro do mês da compra: o custo da pomada entra quando ela é vendida (custo do produto na linha). O material de serviço (lâmina, toalha, tinta) entra pelo custo de cada serviço. A tela de custos fixos avisa para não lançar compra de produto ou material lá (contaria duas vezes).
- **Lucro líquido aqui é antes do pró-labore do Lucas** e não substitui a contabilidade; o DAS do MEI entra como custo fixo na categoria `mei`.

### 4.5 Indicadores

| Indicador | Conta |
|---|---|
| Atendimentos | número de atendimentos do mês |
| Ticket médio | faturamento ÷ atendimentos |
| Clientes atendidos | clientes distintos com cadastro + atendimentos sem cadastro (cada um conta 1) |
| Novos | clientes cuja `primeiraVisita` cai no mês |
| Voltaram | clientes atendidos no mês com `primeiraVisita` antes do mês |
| Recorrência | voltaram ÷ (novos + voltaram), só clientes com cadastro |
| Retorno dos novos | dos clientes novos do mês anterior, quantos já voltaram (aparece a partir do 2º mês de uso) |
| Intervalo médio | média, entre clientes com 2+ visitas, de (última − primeira) ÷ (visitas − 1), em dias |
| Sumidos | clientes cuja última visita passou do limite da regra de "sumido" (seção O que depende do Felipe, item 4) |
| Por serviço e por produto | quantidade, faturamento, descontos, custo, lucro bruto, margem, participação no faturamento |
| Por forma de pagamento | valor, número de pagamentos, taxas |
| Por dia | faturamento e lucro bruto por dia do mês; por dia da semana |
| MEI | faturamento de janeiro até o mês ÷ limite anual |
| Comparação | os mesmos números do mês anterior (e, no mês corrente, do mês anterior até o mesmo dia) |

### 4.6 Arredondamento e fuso

- Toda conta é inteira; a única divisão gravada é o rateio (4.2), que fecha no centavo.
- `dia` e `hora` padrão: agora em Brasília (`horaLocal` do painel, UTC−3 fixo). Um atendimento lançado às 23h30 de 31/01 em Brasília é de janeiro, mesmo sendo 02h30 de 01/02 em UTC.
- O mês do relatório é o `AAAA-MM` do `dia` do atendimento, nunca da data de gravação.

---

## 5. Contrato da API

Base: `https://barbeariasilverado.com.br/api/gestao`. Corpo e resposta em JSON UTF-8 (`Content-Type: application/json`), corpo até 16 kB. Métodos: GET, POST, PUT, DELETE.

### 5.1 Autenticação

Toda rota exige `Authorization: Bearer <token>`, o token devolvido por `POST /api/login` do painel. A Lambda confere a assinatura (`verificar`), lê o usuário em `silverado-usuarios`, confere `versao` (senha trocada ou "sair de todos" derruba) e o papel (`admin` ou `gestao`; `leitura` recebe 401 `permissao`). Credencial no formato antigo `slvg_...` recebe 401 `chave` ("As chaves de API foram desativadas."). As rotas `/chaves` e `/rascunhos` não existem mais (400 `rota`).

### 5.2 Erros

Sempre JSON, nunca HTML:

```json
{
  "erro": "validacao",
  "mensagem": "Confira os campos marcados.",
  "campos": { "itens[1].itemId": "item-desconhecido", "pagamentos[0].forma": "pagamento" }
}
```

| Status | `erro` | Quando |
|---|---|---|
| 400 | `corpo` | JSON inválido, não é objeto ou passou de 16 kB |
| 400 | `rota` | rota ou método que não existe (nunca 404, ver 2.3) |
| 401 | `sessao` | sem credencial, token vencido ou derrubado. O front volta para o login só neste caso |
| 401 | `chave` | credencial `slvg_...` (chaves de API desativadas em 01/2027) |
| 401 | `permissao` | o papel não libera a rota (nunca 403, ver 2.3) |
| 409 | `versao` | edição sobre dado desatualizado (`versao` enviada difere da gravada); a resposta traz o registro atual |
| 409 | `telefone-existe` | cliente novo com telefone de outro cliente; traz `cliente: { id, nome }` |
| 422 | `validacao` | campos inválidos, com o mapa `campos` |
| 422 | `nao-encontrado` | id de cliente, atendimento, custo ou item que não existe |
| 422 | `cliente-ambiguo` | cliente por nome sem telefone e há mais de um com o mesmo nome; traz `candidatos: [{ id, nome, ultimaVisita }]` |
| 500 | `interno` | falha inesperada; nada foi gravado pela metade (gravações são transações) |

Códigos usados em `campos`: `obrigatorio`, `centavos` (não é inteiro de 0 a 1.000.000), `quantidade` (inteiro de 1 a 20), `item-desconhecido`, `item-inativo`, `itens` (lista vazia ou com mais de 20), `dia` (formato), `dia-futuro`, `dia-antigo` (mais de 400 dias atrás), `hora`, `pagamento` (forma desconhecida), `pagamentos-soma` (partes não somam o total), `telefone`, `nome`, `texto-longo`, `categoria`, `mes`, `dia-futuro` (custo a mais de 62 dias), `origem`, `idExterno`.

### 5.3 Atendimentos

**`POST /atendimentos`** (sessão `admin`/`gestao`)

```json
{
  "idExterno": "wa-3EB0C431A2F8",
  "dia": "2027-01-15",
  "hora": "14:30",
  "cliente": { "id": "c-7k2m9qxa4b" },
  "itens": [
    { "itemId": "corte-barba", "precoCentavos": 7500 },
    { "itemId": "pomada-vision", "quantidade": 1 }
  ],
  "totalCentavos": null,
  "pagamento": "pix",
  "observacao": "Prefere tesoura em cima"
}
```

| Campo | Regra |
|---|---|
| `idExterno` | opcional, até 80 caracteres. Mesmo `idExterno` do mesmo usuário em até 30 dias não cria outro atendimento: devolve o primeiro com 200 e `repetido: true`. O front do painel sempre manda um (gerado ao abrir a tela de lançar), o que resolve toque duplo e reenvio com internet ruim. Uma integração futura deve mandar o id da mensagem. Se o atendimento mudar de mês (o id muda), o registro passa a apontar para o id novo. |
| `dia`, `hora` | opcionais; padrão agora em Brasília. Dia futuro recusado; mais de 400 dias atrás recusado |
| `cliente` | um de: `{ "id": "c-..." }`; `{ "nome": "...", "telefone": "..." }` (acha pelo telefone, senão pelo nome exato normalizado se for único, senão cria); `{ "nome": "..." }` (o mesmo, sem telefone; dois ou mais com o nome: 422 `cliente-ambiguo`); `null` ou ausente para sem cadastro |
| `itens` | 1 a 20 linhas. `itemId` do catálogo, ativo. `quantidade` padrão 1. `precoCentavos` padrão o preço padrão do item. `custoCentavos` opcional (custo unitário só desta linha; a edição pela tela mantém) |
| `totalCentavos` | opcional. Se vier e diferir da soma das linhas, a diferença é rateada (4.2) |
| `pagamento` ou `pagamentos` | `pagamento`: `pix`, `dinheiro`, `debito`, `credito`, `outro`. Ou `pagamentos: [{ "forma": "pix", "valorCentavos": 5000 }, { "forma": "dinheiro", "valorCentavos": 5500 }]`, somando o total (com uma forma só também: valor diferente do total dá 422 `pagamentos-soma`) |
| `observacao` | opcional, até 280 caracteres, caracteres de controle removidos |

Resposta 201 (ou 200 com `repetido: true`):

```json
{
  "repetido": false,
  "atendimento": {
    "id": "202701-k3j9x2ab7d", "dia": "2027-01-15", "hora": "14:30", "versao": 1,
    "cliente": { "id": "c-7k2m9qxa4b", "nome": "João Pedro", "novo": false },
    "itens": [
      { "itemId": "corte-barba", "nome": "Corte + Barba", "quantidade": 1, "precoPadraoCentavos": 8000, "precoCentavos": 7500, "descontoCentavos": 500, "custoCentavos": 600, "lucroCentavos": 6900 },
      { "itemId": "pomada-vision", "nome": "Pomada Vision", "quantidade": 1, "precoPadraoCentavos": 3000, "precoCentavos": 3000, "descontoCentavos": 0, "custoCentavos": 1700, "lucroCentavos": 1300 }
    ],
    "totalCentavos": 10500, "descontoCentavos": 500, "custoCentavos": 2300, "taxaCentavos": 0, "lucroBrutoCentavos": 8200,
    "pagamentos": [{ "forma": "pix", "valorCentavos": 10500 }],
    "observacao": "Prefere tesoura em cima",
    "avisos": []
  }
}
```

Os números de custo e lucro da resposta são os de agora (se o custo mudar depois, o relatório recalcula). `avisos` não impede a gravação: item sem custo cadastrado, e preço de linha abaixo de 10% do preço padrão sem ser zero (provável valor em reais no lugar de centavos: `47` em vez de `4700`).

**`GET /atendimentos?mes=2027-01`** ou **`?dia=2027-01-15`**: lista do mês ou do dia, mais recente primeiro, no formato da resposta acima. Sessão.

**`GET /atendimentos/{id}`**: um atendimento. Sessão.

**`PUT /atendimentos/{id}`**: mesmo corpo do POST mais `versao` (obrigatória). Troca o atendimento inteiro. Mudou de mês: id novo na resposta. Sessão.

**`DELETE /atendimentos/{id}`**: apaga (fica na auditoria só o id e quem apagou). Usado pelo "Desfazer" logo depois de lançar. Sessão.

### 5.4 Clientes

| Rota | Acesso | O que faz |
|---|---|---|
| `GET /clientes` | sessão | todos: `id`, `nome`, `telefone`, `visitas`, `primeiraVisita`, `ultimaVisita`, `totalCentavos`, `sumido` (bool). O front filtra e ordena no aparelho |
| `GET /clientes?busca=joao` | sessão | até 10 por nome ou telefone |
| `POST /clientes` | sessão | `{ "nome": "João Pedro", "telefone": "62991234567" }`; nome de 2 a 60 caracteres; telefone opcional. 201 com o cliente; telefone repetido: 409 `telefone-existe` |
| `GET /clientes/{id}` | sessão | perfil + histórico completo (pelo índice `por-cliente`) + `indicadores` (visitas, gasto total, ticket médio, intervalo médio, itens mais feitos, formas de pagamento) |
| `PUT /clientes/{id}` | sessão | `{ "nome"?, "telefone"?, "versao" }`; renomear atualiza `clienteNome` nos atendimentos dele |
| `DELETE /clientes/{id}` | sessão | **apagar por LGPD**: apaga o perfil e, em cada atendimento dele, remove `cli`, `clienteNome` e `observacao` e grava `anon` (id aleatório `x-...`, o mesmo para todos os atendimentos dele, sem ligação com a pessoa) e `anonPrimeira` (dia da primeira visita). Na tela aparecem como "sem cadastro"; faturamento, clientes atendidos e novos dos meses passados não mudam (só o "retorno dos novos" e o intervalo médio, que vêm da lista de clientes de hoje). Resposta `{ "apagado": true, "atendimentosAnonimizados": 7 }` |
| `POST /clientes/{id}/juntar` | sessão | `{ "outroId": "c-..." }`: move os atendimentos do outro para este e apaga o outro (cliente cadastrado duas vezes). Fase 2 |

### 5.5 Catálogo e ajustes

| Rota | Acesso | O que faz |
|---|---|---|
| `GET /catalogo` | sessão | itens (`id`, `tipo`, `nome`, `precoCentavos`, `aPartirDe`, `ativo`, `ordem`, `custos` e `custoAtualCentavos`) e as formas de pagamento |
| `POST /catalogo` | sessão | `{ "tipo": "servico", "nome": "Relaxamento", "precoCentavos": 6000, "aPartirDe": false, "custoCentavos": 900 }` |
| `PUT /catalogo/{itemId}` | sessão | `{ "nome"?, "precoCentavos"?, "aPartirDe"?, "ativo"?, "ordem"?, "versao" }`. Mudar o preço padrão não altera atendimentos já lançados |
| `POST /catalogo/{itemId}/custos` | sessão | `{ "custoCentavos": 750, "desde": "2027-03-01" }`; `desde` ausente: hoje; se for o primeiro custo do item, vira `null` (vale para trás) e, se veio data, a resposta traz `avisos: [{ "tipo": "primeiro-custo" }]`. A vigência é por dia: um custo novo com data de hoje vale também para o que já foi lançado hoje |
| `PUT /catalogo/{itemId}/custos` | sessão | `{ "custos": [...], "versao" }`: troca a lista inteira (corrigir um custo digitado errado) |
| `GET /ajustes` | sessão | taxas, limite do MEI, regra de sumido |
| `PUT /ajustes` | sessão | `{ "taxas"?: { "credito": { "bps": 498, "desde": "2027-02-01" } }, "limiteMeiCentavos"?, "sumido"?, "versao" }`. Primeira taxa de uma forma sem `desde`: vale para trás. Com `desde`: a taxa zero continua valendo antes da data |

Catálogo inicial (gravado pelo script de infra a partir de `src/lib/business.ts`, só se o item ainda não existir; custos vazios):

| Serviço | Preço | | Produto | Preço |
|---|---|---|---|---|
| Corte | 4.700 | | Minoxidil manipulado 5% (60 ml) | 9.000 |
| Barba | 4.700 | | Derma roller | 4.500 |
| Corte + Barba | 8.000 | | Óleo para barba Classe A (30 ml) | 4.000 |
| Acabamento pezinho | 1.500 | | Pomada Vision (70 g) | 3.000 |
| Sobrancelha | 1.500 | | Pomada Infinity Classic 80 g | 4.500 |
| Pintura de barba | 2.500 | | Pomada Infinity Classic 160 g | 8.000 |
| Pintura de cabelo | 2.500 | | | |
| Pintura de barba e cabelo | 4.000 | | | |
| Hidratação capilar | 3.500 | | | |
| Selagem / Progressiva (a partir de) | 10.500 | | | |
| Botox capilar | 8.000 | | | |
| Depilação nariz e orelha | 2.500 | | | |

(Valores em centavos, conferidos no `business.ts` de 31/12/2026. A fonte é o arquivo no momento do seed, não esta tabela. Os produtos com o mesmo nome ganham o tamanho no nome.)

### 5.6 Custos (contas e despesas)

| Rota | Acesso | O que faz |
|---|---|---|
| `GET /fixos?mes=2027-01` | sessão | custos do mês em ordem de dia, total e `sugestoes`: os do mês anterior cujas categorias (e descrição, em `outros`) ainda não entraram neste mês, com o valor e o `diaAnterior` (dia do mês em que foi pago; nulo em água e energia sem histórico) |
| `POST /fixos` | sessão | `{ "dia": "2027-01-12", "categoria": "agua", "valorCentavos": 9870, "descricao"?, "forma"?, "origem"?, "idExterno"? }`. Sem `dia`, vale hoje; o formato antigo com só `mes` ainda é aceito (hoje, se for o mês atual, senão o dia 1). Com `idExterno` repetido volta 200 `repetido: true` com o custo já gravado |
| `PUT /fixos/{id}` | sessão | `{ "dia"?, "categoria"?, "valorCentavos"?, "descricao"?, "forma"?, "versao" }`. Mudar o `dia` para outro mês troca o id (a resposta traz `idAnterior`) |
| `DELETE /fixos/{id}` | sessão | apaga |

### 5.7 Período, tela inicial e relatório

**`GET /periodo?de=2027-01-01&ate=2027-01-31`** (sessão): o que as telas Início e Relatório mostram, para qualquer período de até 370 dias (um dia, uma semana, um mês, um ano, de/até). Lê os meses do período; atendimentos contam pelo `dia`, custos pelo dia pago.

```json
{
  "de": "2027-01-01", "ate": "2027-01-31", "hoje": "2027-01-15",
  "totais": { "faturamentoCentavos": 0, "descontoCentavos": 0, "custoItensCentavos": 0, "taxasCentavos": 0, "lucroBrutoCentavos": 0, "fixosCentavos": 0, "lucroLiquidoCentavos": 0,
              "atendimentos": 0, "clientesAtendidos": 0, "semCadastro": 0, "novos": 0, "voltaram": 0 },
  "fixos": [{ "id": "...", "dia": "2027-01-05", "categoria": "aluguel", "valorCentavos": 120000, "origem": "manual" }],
  "porItem": [{ "itemId": "corte", "tipo": "servico", "nome": "Corte", "quantidade": 0, "faturamentoCentavos": 0, "custoCentavos": 0, "lucroCentavos": 0, "semCusto": false }],
  "porPagamento": [{ "forma": "pix", "nome": "Pix", "valorCentavos": 0, "taxasCentavos": 0 }],
  "porMes": [{ "mes": "2026-12", "faturamentoCentavos": 0, "lucroLiquidoCentavos": 0 }],
  "atendimentos": [ "...os mais novos primeiro, até 400..." ], "atendimentosTotal": 0,
  "ano": { "faturamentoCentavos": 0, "limiteMeiCentavos": 8100000 },
  "avisos": [{ "tipo": "sem-custo", "itens": ["botox"] }, { "tipo": "fixo-faltando", "mes": "2027-01", "categorias": [{ "categoria": "agua" }] }]
}
```

`porMes` só vem quando o período tem mais de um mês; `ano` só com `&ano=1`; `&lista=0` tira a lista de atendimentos (o relatório não usa). O aviso `fixo-faltando` só aparece quando o período é um mês inteiro até o mês atual.

**`GET /inicio`** continua existindo: a tela de lançar usa o `maisUsados` dele (itens ordenados pelo uso dos últimos 60 dias). **`GET /relatorio?mes=`** também continua, sem uso nas telas novas.

O CSV sai no próprio front, com o `baixarCsv` do painel (ponto e vírgula, BOM, proteção contra fórmula).

---

## 6. Telas

Linha do painel atual: fundo escuro, Bebas Neue nos títulos, Inter no texto, tabelas e linhas finas (`.bloco`, `.tabela`, `.campo`, `.segmentos`, `.botao`). Sem cartões com sombra, sem pílulas, sem emojis, sem rótulo em caixa-alta, sem círculos numerados, sem travessão nos textos. Celular primeiro: tudo pensado em 390 px, alvo de toque de 44 px no mínimo, `inputmode="decimal"` nos valores (teclado numérico), `inputmode="tel"` no telefone.

Navegação: aba principal **Gestão** (primeira para o papel `gestao`) e, dentro dela, quatro botões que cabem lado a lado em 390 px: **Início · Clientes · Custos · Relatório**. Endereços com hash, para o voltar do celular funcionar: `#gestao/inicio/2027-01`, `#gestao/lancar`, `#gestao/lancar/dia/2027-01-14`, `#gestao/editar/<id>`, `#gestao/clientes`, `#gestao/clientes/<id>`, `#gestao/custos/2027-01`, `#gestao/custos/itens`, `#gestao/custos/item/<id>`, `#gestao/relatorio/2026`. Endereços da versão 1 levam às telas novas. O painel tem `manifest` próprio para o Lucas pôr na tela inicial do celular.

**Período** (`periodo.ts`), em Início e Relatório: `‹ Janeiro de 2027 ›`, com a seta para a frente escondida quando o próximo período começa depois de hoje. "trocar" abre atalhos (Hoje, Esta semana, Este mês, Mês passado) e a escolha Dia · Semana · Mês · Ano · De/até com o campo certo. O período vai no endereço: `2027-01` (mês), `2027-01-14` (dia), `s2027-01-11` (semana que começa nessa segunda), `2027` (ano), `2027-01-01_2027-01-20` (de/até).

### 6.1 Início (primeira tela do Lucas)

1. Barra de período.
2. Três números grandes: **Entrou**, **Custos** e **Lucro**, com uma frase curta explicando o que entrou nos custos e os avisos (serviço sem custo, com link para Custos; "Falta lançar a água de janeiro").
3. Atendimentos do período agrupados por dia ("Hoje", "Ontem", "Quinta, 14/01"), cada um com cliente, itens, valor e forma. Tocar abre a edição. "Mostrar mais" quando são muitos.
4. Botão "Lançar atendimento" fixo no rodapé (com período de um dia no passado: "Lançar atendimento em 14/01").
5. Link "Visitas do site e sua conta" para as abas do site.

### 6.2 Lançar e editar atendimento

Uma coluna, de cima para baixo:

1. **Dia**: Hoje · Ontem · Outro dia (o campo de data aparece e fica à vista).
2. **Cliente**: busca; sem digitar, "Vieram por último" (4 clientes). Não achou: "Cliente novo: *nome*" (telefone opcional) ou "Sem cadastro".
3. **O que fez**: grade de botões com os serviços e produtos na ordem de `maisUsados`. Tocar marca; tocar de novo num marcado soma mais um; o resumo embaixo tem − e + por linha.
4. **Total cobrado**: vem com a soma. Mudar o valor é o desconto (ou acréscimo), rateado nas linhas (4.2), com a frase "Desconto de R$ 9,00". Mexer nos itens volta o total para a soma.
5. **Pagamento**: Pix · Dinheiro · Débito · Crédito · Outro. "Pagou com duas formas" abre a segunda forma e o valor dela.
6. Observação (opcional). **Salvar**. Volta para o Início com "Lançado: ... Desfazer".

Editar é a mesma tela, preenchida, com "Apagar atendimento" no fim. Lançamento em andamento fica guardado na aba (sessionStorage) com o mesmo `idExterno`, para o voltar do celular não perder nada nem lançar em dobro.

### 6.3 Clientes

- Busca, Todos · Sumidos, lista com nome, última visita e quantas vezes veio. "Cadastrar cliente" no fim.
- **Ficha**: telefone com link do WhatsApp, frases simples ("Veio 5 vezes, gastou R$ 400,00, costuma fazer Corte e barba"), histórico, "Lançar atendimento para ...", editar e **Apagar cliente** com a explicação do que some.
- Observação com o aviso fixo: "Anote preferências de corte. Não anote dado de saúde, religião ou documentos."

### 6.4 Custos

- Seletor de mês (até o mês que vem, para conta agendada).
- **Falta lançar**: contas do mês anterior que ainda não entraram, uma por linha, com "Lançar igual" (mesmo valor, mesmo dia do mês) e "Outro valor". Água e energia só têm "Lançar".
- **Contas e despesas** do mês em ordem de dia (dia, tipo ou descrição, valor, como pagou), total no fim. Tocar abre a edição ali mesmo, com Apagar.
- **Lançar conta ou despesa**: dia (padrão hoje), valor, tipo, descrição (obrigatória em Outros), como pagou (opcional). Aviso: "Compra de produto para revender não entra aqui: o custo dele já está em Custo de cada serviço e produto."
- **Custo de cada serviço e produto**: um campo por item, com o preço ao lado, e "Salvar custos" grava só os que mudaram (custo novo vale desde hoje; no primeiro custo de um item, vale também para o que já foi lançado). Tocar no nome abre o item: nome, preço, "a partir de", ativo e o histórico de custos.
- No fim, fechados: "Serviço ou produto novo" e "Taxas da maquininha e outros ajustes" (taxa por forma, limite do MEI, prazo de sumido).

### 6.5 Relatório

Barra de período e, em listas simples (sem tabela larga): os três números; **Serviços** e **Produtos** (quantas vezes, quanto entrou, quanto sobrou, ou "falta o custo"); **Como pagaram**; **Mês a mês** quando o período tem mais de um mês; **Contas e despesas** do período; uma frase sobre os clientes (quantos vieram, quantos novos); a barra do MEI do ano; "Baixar planilha" (CSV).

### 6.6 Usuários (painel canônico)

O seletor de papel ganha "Gestão (lança atendimentos e vê o lucro)" entre "Só vê os números" e "Administra". A coluna Papel mostra o rótulo de cada um.

---

## 7. Segurança e LGPD

- **Login e sessão** do painel, sem mudança: scrypt, bloqueio progressivo, token HMAC com versão do usuário. A gestão confere a versão a cada chamada (senha trocada derruba a gestão também).
- **Papéis**: `leitura` não vê nada da gestão (dado financeiro). `gestao` não gerencia usuários. Desde 01/2027 não há chave de API: só o login do painel entra.
- **Usuário sem `papel`** gravado em `silverado-usuarios` conta como `admin` (regra herdada do painel, para o usuário do Felipe criado antes dos papéis). Antes de publicar, conferir que só o Felipe está sem papel.
- **Proxy**: Function URL só aceita chamada com o segredo do CloudFront (`EXIGIR_PROXY=1`, segredo próprio da gestão).
- **IAM mínimo** (role `silverado-gestao-lambda`): `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, `Query`, `ConditionCheckItem` em `silverado-gestao` e no índice `por-cliente`; só `GetItem` em `silverado-usuarios`; logs. Sem Scan. A role do painel não ganha nada.
- **Validação** de tudo no servidor: tipos, inteiros, limites de tamanho, listas fechadas (forma de pagamento, categoria, origem), caracteres de controle removidos (`limpar`). O front escapa tudo com `esc()`. CSV com proteção contra fórmula (já existe no `baixarCsv`).
- **Concorrência**: `versao` em cada registro editável, condição na gravação (409 `versao`). Criar atendimento e gravar a idempotência são uma transação; custo com `idExterno` também.
- **Logs**: a Lambda não registra corpo de requisição nem nome de cliente; só rota, status, código de erro e duração. Retenção de 30 dias.
- **Auditoria** (`LOG#`): quem criou, editou ou apagou atendimento, cliente, custo, item; com ids, sem nome nem texto.
- **Backup**: PITR (35 dias) e proteção contra exclusão da tabela. Exportação completa em JSON para o admin na fase 2.
- **Custo**: sob demanda, o uso normal fica em centavos por mês; rota com id fora do formato volta 400 antes de tocar no banco.
- **LGPD**: do cliente, só nome e telefone (opcional). Apagar cliente remove nome, telefone e observações e desvincula o histórico (5.4). Observação limitada a 280 caracteres com o aviso de não anotar dado sensível. Os dados dos clientes são da barbearia (controladora); o Felipe opera o sistema. Vale o Lucas avisar no balcão que guarda nome e telefone para o histórico. A política de privacidade do site fala dos visitantes do site e não precisa mudar por isto.

---

## 8. Testes

### 8.1 Funções puras (`api/gestao/calculo.mjs`, `validacao.mjs`)

Testes em `api/gestao/teste.mjs` (`node:assert`, como o `painel-comum/teste.mjs`) e chamados também pelo `scripts/check-logic.ts`, que o deploy já roda (`npm run check`): regressão quebra o deploy.

- Rateio: 10.000 sobre 4.700 + 4.700 + 1.500 dá 4.312 + 4.312 + 1.376; a soma sempre fecha (teste com 1.000 combinações aleatórias); quantidade 3 com preço que não divide desdobra a linha; total maior que a soma (acréscimo); total zero.
- Custo vigente: antes, no dia e depois de cada `desde`; só entradas futuras (vale a mais antiga); sem custo (zero e aviso); custo informado na linha.
- Taxa: arredondamento meio para cima; pagamento dividido; mudança de taxa no meio do mês.
- Fuso: 23h30 de 31/01 em Brasília cai em janeiro; `dia-futuro` às 22h de Brasília (já é amanhã em UTC) não recusa o dia de hoje.
- Validação: `47` em vez de `4700` passa (é inteiro), mas volta com o aviso de preço abaixo de 10% da tabela; `47.5` e `"47"` recusam com `centavos`; negativo; item inativo; 21 itens; pagamentos que não somam; telefone com 10 dígitos ganha o 9; nome de 1 letra.
- Relatório: demonstrativo de um mês montado à mão confere linha a linha; novos e voltaram; recorrência; ponto de equilíbrio com lucro bruto zero não divide por zero; fixos faltando.
- Custos com data: vários do mesmo tipo no mês, dia dentro do período, mudar de mês troca o id, `idExterno` de extrato sem duplicar, custo antigo sem `dia`, sugestão com `diaAnterior`.
- Período: um dia, virada de mês, um mês; custos pelo dia pago.

### 8.2 Handler com banco em memória

O handler recebe o acesso ao banco por uma interface (`repo`), com duas implementações: DynamoDB (produção) e memória (testes). Testes de ponta a ponta do handler, sem AWS:

- Fluxo completo: catálogo, cliente novo pelo telefone, atendimento, relatório, apagar cliente (valores ficam, nome some), relatório igual.
- Idempotência: mesmo `idExterno` duas vezes cria um atendimento e devolve `repetido: true`; outro usuário com o mesmo `idExterno` cria outro.
- Permissões: `leitura` recebe 401 `permissao` em todas as rotas; credencial `slvg_...` recebe 401 `chave`; `/chaves` e `/rascunhos` dão 400 `rota`; token de versão antiga.
- **Nenhuma resposta 403 ou 404**: o teste percorre todos os caminhos de erro e falha se aparecer um desses status (2.3).
- Editar com `versao` velha dá 409; mudar atendimento de mês troca o id e mantém o cliente certo.
- Editar com desconto e duas formas de pagamento, depois apagar: os totais do cliente voltam a zero.

### 8.3 Contra a API no ar

`_infra-barbeariasilverado/testar-gestao.py`, no espírito do `testar-api.py` do painel: sem token dá 401 JSON (prova que o `/api/gestao/*` chega na Lambda certa e não no painel); chamada direta à Function URL sem o segredo dá 401; `/api/resumo` e `POST /api/e` do painel continuam respondendo. Com um usuário admin temporário: `/periodo`, `/chaves` dando 400 `rota`, credencial `slvg_` dando 401 `chave`, um atendimento com cliente "Teste automático" e um custo com `idExterno` de extrato (repetidos sem duplicar); depois apaga tudo, inclusive o usuário. O teste roda num mês passado de propósito (`dia` de 300 dias atrás) para não aparecer na tela de hoje.

### 8.4 Front

- `npm run lint`, `tsc` e `npm run build` (de `/D/dev/...`, com D maiúsculo).
- Prints com dados fictícios (no molde do `painel-comum/teste-visual.mjs`, Playwright com a API interceptada): celular 390×844 e computador 1440×900, em todas as telas da Gestão; os prints vão para `E:\claude-tmp\silverado\gestao-v2` para a aprovação.
- Roteiro cronometrado no Playwright: do toque em "Lançar" ao "Lançado" com cliente recente, Corte + Barba e Pix: 4 toques; com cliente novo: nome e mais 4 toques.
- Medida com CPU 4× e rede 4G: a aba Gestão abre com o `/periodo` do mês; o código da gestão chega só para quem abre a aba.

---

## 9. Plano de publicação

Nada vai para o `main` antes do ok do Felipe nos prints. A ordem abaixo mantém o painel atual funcionando em todos os passos.

### 9.1 Infra (invisível para quem usa o site)

Scripts novos em `D:/dev/LP/_infra-barbeariasilverado`, idempotentes, no padrão dos atuais:

1. `aws-gestao.sh`:
   - tabela `silverado-gestao` com o índice `por-cliente`, TTL `expiraEm`, PITR, proteção contra exclusão, tag `Project=Silverado`;
   - role `silverado-gestao-lambda` com as permissões da seção 7;
   - segredos novos em `segredos/gestao.json` (`SEGREDO_PROXY` da gestão e `SEGREDO_CHAVES`, sem uso desde 01/2027), gerados uma vez; o `SEGREDO_JWT` lido de `_infra-sites/segredos/barbeariasilverado-painel.json` (nunca impressos);
   - Lambda `silverado-gestao` (nodejs22.x, 512 MB, 20 s, concorrência reservada 5) com o zip de `api/gestao/*.mjs` + `api/painel/index.mjs`, handler `gestao/index.handler`; variáveis `TABELA_GESTAO`, `TABELA_USUARIOS`, `SEGREDO_JWT`, `SEGREDO_PROXY`, `SEGREDO_CHAVES`, `EXIGIR_PROXY=1`, `PAPEIS_GESTAO=admin,gestao`;
   - Function URL (auth NONE) e as duas permissões (a `InvokeFunction` com `InvokedViaFunctionUrl` por boto3, como no painel);
   - logs com retenção de 30 dias;
   - seed do catálogo a partir do `business.ts` (gerado por `scripts/catalogo-gestao.mjs` do repositório), só com `attribute_not_exists` (nunca sobrescreve o que o Lucas editou) e os `AJUSTES` iniciais.
2. `aws-gestao-proxy.sh`: origem `gestao-lambda` com o cabeçalho `x-geo-proxy` da gestão e o comportamento `/api/gestao/*` **na primeira posição**, com as mesmas políticas do `/api/*`. `--remover` tira o comportamento e a origem (volta atrás em um comando).
3. Conferir: `testar-gestao.py` (8.3). Até o passo 2, `/api/gestao/*` cai na Lambda do painel e volta 404: nada quebra porque ninguém chama.

### 9.2 Painel canônico (`_infra-sites/painel-comum`)

Mudanças genéricas, com os padrões de hoje mantidos (a Thaynara não muda nada se não configurar):

1. `index.mjs`: `PAPEIS` vem da variável `PAPEIS` (padrão `admin,leitura`); `SESSAO_HORAS_<PAPEL>` opcional (decisão 1 do Felipe). `painel-site.sh`: passa `PAINEL_PAPEIS` e `PAINEL_SESSAO_HORAS_*` para a Lambda; `sites/barbeariasilverado.env` ganha `PAINEL_PAPEIS=admin,leitura,gestao`.
2. `front/config-tipo.ts` e `front/painel.ts`: `abas` extras (id, nome, papéis que veem, `carregar(alvo, ctx)` por `import()`), `abaInicial(eu)`, `papeis` (valor e rótulo) para o formulário e a coluna de Usuários, e o hash com subcaminho (`#gestao/clientes` mantém a aba `gestao` em vez de cair no Resumo).
3. `node teste.mjs` no painel-comum; `sincronizar.sh` para o worktree `gestao` (não para o diretório principal); `bash painel-site.sh barbeariasilverado` atualiza a Lambda do painel com os papéis. A Lambda nova aceita o front antigo (ninguém tem papel `gestao` ainda), então este passo pode ir ao ar antes do front.

### 9.3 Front no branch `gestao`

1. `src/painel/gestao/` (telas, `api.ts`, `dinheiro.ts`, `gestao.css` com as variáveis do `painel-site.css`), `api/gestao/` (Lambda, `calculo.mjs`, `index.d.mts`, testes), `scripts/catalogo-gestao.mjs`, `config.ts` com a aba e a aba inicial, `painel/manifest` da tela inicial, entradas novas no `check-logic.ts`.
2. Build e testes (seção 8), prints para o Felipe.
3. Commits no `gestao` com `git -c user.name="Felipe Neiva" -c user.email="95257914+ffneiva@users.noreply.github.com" commit`, sem Co-Authored-By.

### 9.4 Ir ao ar

0. Antes do front: `bash painel-site.sh barbeariasilverado` com `PAINEL_PAPEIS=admin,leitura,gestao` (sem isso, o `POST /usuarios` com papel `gestao` cai em `leitura` em silêncio) e conferir em `silverado-usuarios` que só o Felipe está sem `papel` (sem papel conta como admin).
1. Com o ok: `git fetch` e rebase do `gestao` sobre o `main` atual (outros agentes publicam no `main`; os conflitos possíveis estão em `src/painel/*` e `scripts/check-logic.ts`). Conferir que o `painel.ts` do `main` não recebeu outra sincronização no meio; se recebeu, sincronizar de novo a partir do painel-comum.
2. Merge no `main` e `git push origin main`: o GitHub Actions faz lint, `check` (já com os testes da gestão), build e publica. A aba Gestão aparece só para quem é `admin` (o Felipe) até existir alguém com papel `gestao`.
3. Conferência no ar: painel abre para o Felipe, Resumo igual, aba Gestão carrega, lançamento de teste em dia passado e apagado, `testar-gestao.py` verde.
4. O Felipe cria o usuário do Lucas (papel Gestão) pela aba Usuários e manda a senha.
5. Volta atrás, se precisar: reverter o commit do front no `main` (o painel volta a ser o de hoje); `aws-gestao-proxy.sh --remover` desliga a API; a tabela fica guardada (proteção contra exclusão e PITR).

### 9.5 Fases

| Fase | Entra |
|---|---|
| 1 | Tudo das seções 3 a 7, menos o que está abaixo |
| 2 | Fila sem internet no lançamento; juntar clientes duplicados; exportação completa em JSON; "Lançar para este cliente" com os itens da última visita |
| 3 | WhatsApp pelo Evolution e custos puxados do extrato do banco (seção 10) |

---

## 10. Preparado para o futuro

### 10.1 WhatsApp pelo Evolution (não é o foco agora)

- A ideia é ligar o WhatsApp do Lucas a uma instância do **Evolution** (pode ser na EC2 que já roda coisas da Tordo) e, dali, conversar com esta API: por exemplo, o Lucas manda "corte e barba 75 no pix" e recebe "Lançado" de volta.
- O que já está pronto para isso: `POST /atendimentos` com `idExterno` (o id da mensagem; reenviar não lança em dobro) e o catálogo com ids estáveis.
- O que falta decidir quando for a hora: como a integração se autentica (as chaves de API da versão 1 saíram), se o texto livre vira lançamento direto ou passa por uma confirmação do Lucas, e quem interpreta a mensagem.

### 10.2 Custos puxados do banco

- Cada custo já tem `dia`, `origem` (`manual` ou `banco`) e `idExterno`. Uma importação do extrato grava com `origem: "banco"` e o id do lançamento no extrato: mandar o mesmo extrato de novo não duplica nada.
- Falta: a importação em si (arquivo OFX/CSV do banco ou a API do banco) e a regra de qual lançamento do extrato vira qual tipo de custo.

### 10.3 Fora do escopo agora

- Controle de estoque (quantas pomadas restam).
- Mais de um barbeiro e comissão (o atendimento ganharia um campo `barbeiro`; o modelo comporta sem migração).
- Agenda e lembrete automático para cliente sumido (a lista de sumidos já existe; mandar mensagem continua manual).
- Nota fiscal e contabilidade.

---

## Arquivos que a implementação cria ou muda

| Onde | Arquivo | O quê |
|---|---|---|
| repositório | `api/gestao/index.mjs`, `rotas.mjs`, `calculo.mjs`, `validacao.mjs`, `repo-dynamo.mjs`, `repo-memoria.mjs`, `index.d.mts`, `teste.mjs` | Lambda da gestão e testes |
| repositório | `src/painel/gestao/*.ts`, `gestao.css` | telas |
| repositório | `src/painel/config.ts` | aba Gestão, aba inicial, papéis |
| repositório | `src/painel/painel.ts`, `config-tipo.ts` | só por sincronização do painel-comum |
| repositório | `scripts/catalogo-gestao.mjs`, `scripts/check-logic.ts`, `scripts/gestao-dev.mjs`, `scripts/gestao-roteiro.mjs` | seed do catálogo; testes no deploy; painel local e roteiro de prints |
| repositório | `painel/index.html`, manifest do painel | ícone na tela inicial |
| infra | `_infra-barbeariasilverado/aws-gestao.sh`, `aws-gestao-proxy.sh`, `testar-gestao.py`, `segredos/gestao.json` | AWS da gestão |
| infra | `_infra-sites/painel-comum/index.mjs`, `front/painel.ts`, `front/config-tipo.ts`, `README.md`, `teste.mjs` | papéis por variável, abas extras, aba inicial |
| infra | `_infra-sites/painel-site.sh`, `sites/barbeariasilverado.env` | `PAINEL_PAPEIS`, sessão por papel |
