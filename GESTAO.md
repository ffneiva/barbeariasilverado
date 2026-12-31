# Gestão da Silverado: desenho

Desenho da gestão do Lucas dentro do painel (https://barbeariasilverado.com.br/painel). **No ar desde 31/12/2026** (infra na AWS e front no `main`); o guia de uso vem logo abaixo. Desenvolvido no branch `gestao` (worktree `D:/dev/LP/barbeariasilverado-gestao`).

O que entra: catálogo de serviços e produtos com preço padrão e custo, CRM de clientes com o histórico de atendimentos, custos fixos do mês, relatório de lucro, lançamento rápido pelo celular, API com chave própria para automações (atendimento estruturado e texto livre como rascunho).

---

## Guia rápido para o Felipe

### Criar o usuário do Lucas

1. Entrar em https://barbeariasilverado.com.br/painel/ com o seu login (admin).
2. Aba **Usuários**, bloco "Adicionar pessoa": nome do Lucas, e-mail dele e, em Papel, **"Gestão (lança atendimentos e vê o lucro)"**. Adicionar.
3. A senha aparece uma vez só, logo abaixo da tabela. Mandar para ele e pedir para trocar em Gestão > Site e conta (ou aba Conta).
4. Esqueceu a senha ou perdeu o celular: na mesma aba, "gerar nova senha" (derruba as sessões abertas) ou "remover".
5. O login vale 12 horas. Para valer 7 dias só para o papel Gestão (decisão 1 abaixo): tirar o `#` de `PAINEL_SESSAO_HORAS_GESTAO=168` em `_infra-sites/sites/barbeariasilverado.env` e rodar `bash _infra-sites/painel-site.sh barbeariasilverado`. Atenção: esse script publica na Lambda do painel o `painel-comum/index.mjs` como estiver no momento; rodar só com o canônico testado.

### Como o Lucas usa

- Abre o painel no celular (vale pôr na tela inicial: menu do navegador > "Adicionar à tela inicial") e cai direto em **Gestão > Hoje**: o faturamento e o lucro do dia, os atendimentos do dia, o mês até agora e os avisos (custo fixo que falta lançar, item sem custo).
- **Primeira vez, uma vez só:** em **Catálogo**, o custo de cada serviço e produto (os preços já vêm do site; a calculadora faz "paguei R$ X e rende N atendimentos"). Em **Custos fixos**, o aluguel, a água, a internet, a energia, o MEI e outros do mês; nos meses seguintes a tela sugere o valor do mês anterior.
- **No balcão:** "Lançar atendimento" > buscar o cliente (ou digitar o nome e cadastrar, ou "Sem cadastro") > tocar nos serviços e produtos > forma de pagamento > Salvar. Desconto: mudar o preço da linha ou "Cobrei outro valor" no total. Duas formas: "Dividir em duas formas". Outro dia, hora ou observação: "Mais". Depois de salvar aparece "Desfazer".
- **Lucro:** o mês com faturamento, custo dos serviços e produtos, lucro bruto, custos fixos, lucro líquido, resultado por serviço e por produto, ticket médio, clientes atendidos, novos e retorno, e o faturamento do ano contra o limite do MEI.
- **Clientes:** a ficha com o histórico de visitas. "Apagar" (LGPD) some com nome, telefone e observações; os números dos meses passados continuam certos, sem ligação com a pessoa.
- **Rascunhos:** o que chegou como texto livre pela API. "Conferir" mostra o texto e abre o lançamento para o Lucas completar e salvar. "Descartar" quando não for atendimento.

### Chave de API (só o admin)

Gestão > **Chaves**: nome de quem vai usar (ex.: "WhatsApp do Lucas"), as permissões (padrão: ler o catálogo, lançar atendimento e mandar texto livre; "ver clientes" vem desligado porque mostra nomes) e "Criar chave". A chave (`slvg_...`) aparece uma vez só: copiar e guardar na automação. "revogar" na mesma tela corta na hora. Uma chave por automação.

### Contrato para a futura IA e o WhatsApp

Base `https://barbeariasilverado.com.br/api/gestao`, JSON UTF-8, cabeçalho `Authorization: Bearer slvg_...` (nenhum outro cabeçalho próprio passa pelo CloudFront). Detalhes nas seções 5.1 a 5.10.

| Rota | Escopo | Para quê |
|---|---|---|
| `GET /catalogo` | `catalogo:ler` | ids e preços dos serviços e produtos (para traduzir "corte e barba" em `corte-barba`) e as formas de pagamento |
| `POST /atendimentos` | `atendimentos:criar` | atendimento estruturado: `idExterno` (id da mensagem), `cliente` (`{nome, telefone}` ou `{id}` ou nada), `itens` (`itemId`, `quantidade`, `precoCentavos`), `pagamento` (`pix`, `dinheiro`, `debito`, `credito`, `outro`) ou `pagamentos`, `dia`, `hora`, `observacao`. 201 com o resumo; mesmo `idExterno` de novo volta 200 com `repetido: true` |
| `POST /rascunhos` | `rascunhos:criar` | texto livre (transcrição do áudio ou a mensagem): `texto`, `origem`, `idExterno`, `recebidoEm`. 202, fica pendente até o Lucas conferir |

Regras para quem automatiza: dinheiro sempre em centavos inteiros (R$ 75,00 = `7500`); datas no horário de Brasília (`dia` AAAA-MM-DD, `hora` HH:MM); erros sempre em JSON com `erro` e, na validação (422), o mapa `campos`; 401 `chave` = chave errada ou revogada; 429 = passou de 60 chamadas por minuto. Quando não conseguir montar o JSON, mandar o texto para `/rascunhos` com o mesmo `idExterno` em vez de tentar de novo. A IA nunca grava atendimento direto: ela preenche a proposta do rascunho e o Lucas confirma (seção 10).

```bash
curl -s https://barbeariasilverado.com.br/api/gestao/rascunhos \
  -H "Authorization: Bearer $CHAVE_SILVERADO" -H "Content-Type: application/json" \
  -d '{"texto":"joão pedro corte e barba 75 no pix","origem":"whatsapp","idExterno":"wa-3EB0C431A2F8"}'
```

---

## O que depende do Felipe

Cada item tem uma sugestão; dá para implementar com a sugestão e mudar depois.

1. **Duração do login do Lucas.** Hoje o login vale 12 horas para todo mundo (`SESSAO_HORAS` fixo no `painel-site.sh`). No balcão isso vira digitar a senha toda manhã. Sugestão: 7 dias só para o papel `gestao`, mantendo 12 horas para `admin` e `leitura`. Se o celular sumir, "Sair de todos os aparelhos" (aba Conta) ou "Redefinir senha" (aba Usuários) derruba a sessão na hora.
2. **Lucas vê as abas do site (Resumo, Visitantes, Contatos)?** Sugestão: sim. O papel `gestao` vê tudo o que o `leitura` vê, mais a Gestão, e cai direto na Gestão. Só a aba Usuários e as chaves de API ficam com o admin.
3. **Atendimento sem cliente cadastrado.** Sugestão: permitir ("Sem cadastro"), porque às vezes o balcão está cheio. Entra no faturamento e no lucro, não entra nas contas de retorno.
4. **Quando um cliente conta como "sumido".** Sugestão: passou 1,5 vez o intervalo médio dele entre visitas, com mínimo de 30 dias; quem veio uma vez só, 45 dias. Ajustável na tela de Catálogo e ajustes.
5. **Limite anual do MEI.** O relatório mostra o faturamento do ano contra o limite. Sugestão: começar em R$ 81.000,00, editável no painel (a lei pode mudar o valor).
6. **Prints antes de subir.** Publicado em 31/12 a pedido; os prints com dados fictícios estão em `E:/claude-tmp/silverado/gestao` e os do ar em `E:/claude-tmp/silverado/gestao-ar`. Se algo na tela incomodar, ajusta-se depois.
7. **Primeiro usuário do Lucas.** O Felipe cria pela aba Usuários com o papel novo "Gestão" depois da publicação. Nenhum usuário do Lucas é criado pela implementação.

---

## Estado da implementação (31/12/2026)

**Publicado em 31/12/2026.** Na AWS (us-east-2, tag `Project=Silverado`): tabela `silverado-gestao` (catálogo inicial com os 18 itens do site, custos vazios), role `silverado-gestao-lambda`, Lambda `silverado-gestao` com Function URL e o comportamento `/api/gestao/*` antes do `/api/*` no CloudFront. A Lambda do painel já tem `PAPEIS=admin,leitura,gestao`. Front no `main` (merge com o painel canônico de contatos, que já traz os pontos de extensão da gestão). Conferido no ar com usuário e chave temporários, apagados no fim: `testar-gestao.py` verde e o fluxo inteiro no navegador (abas antigas, criação de usuário Gestão pela aba Usuários, chave criada e revogada no painel, lançamento no celular, rascunho, apagar cliente). Nenhum dado de teste ficou na tabela.

Diferença da publicação: a concorrência reservada (5) não foi aplicada, porque a conta tem cota de 10 execuções simultâneas de Lambda e a AWS exige 10 livres. Vale o limite de 60 chamadas por minuto por chave. Para reservar, pedir aumento da cota em Service Quotas e rodar o `aws-gestao.sh` de novo.

Histórico do desenvolvimento, no branch `gestao`:

- **API**: `api/gestao/` (`rotas.mjs` com todas as rotas da seção 5, `calculo.mjs`, `validacao.mjs`, `repo-dynamo.mjs`, `repo-memoria.mjs`, `index.mjs`). Testes: `node api/gestao/teste.mjs` (37 casos, banco em memória, sem AWS), também dentro do `npm run check`, que o deploy roda.
- **Telas**: `src/painel/gestao/` (Hoje, Lançar, Clientes e ficha, Lucro, Custos fixos, Catálogo e ajustes, Rascunhos, Chaves), carregadas só quando a aba abre (chunk próprio no build). `painel/index.html` ganhou o manifest para o Lucas pôr o painel na tela inicial do celular.
- **Painel canônico** (`_infra-sites/painel-comum`): papéis por variável (`PAPEIS`, `SESSAO_HORAS_<PAPEL>`), abas extras, aba inicial por papel e `#aba/subcaminho`, no `index.mjs`, `front/painel.ts`, `front/config-tipo.ts` e README; `node teste.mjs` passa. `painel-site.sh` repassa `PAINEL_PAPEIS` e `PAINEL_SESSAO_HORAS_*`; `sites/barbeariasilverado.env` tem `PAINEL_PAPEIS=admin,leitura,gestao` e a sessão de 7 dias comentada (decisão 1).
- **Infra, ainda não rodada**: `_infra-barbeariasilverado/aws-gestao.sh`, `aws-gestao-proxy.sh` (com `--remover`) e `testar-gestao.py`. O `aws-painel-proxy.sh` agora mantém `/api/gestao/*` antes de `/api/*` quando é rodado de novo.

Como ver no computador, sem AWS:

- `npm run gestao:dev` sobe o painel em http://127.0.0.1:4195/painel/ com o mesmo código da Lambda e banco em memória, com dados fictícios de novembro e dezembro (sem `--exemplo`: `node scripts/gestao-dev.mjs`). Entrar com `lucas@teste` (papel gestao), `felipe@teste` (admin) ou `leitura@teste`, qualquer senha.
- `npm run gestao:roteiro` (Edge pelo Playwright): configura custos, lança 5 atendimentos (vários itens, desconto, cliente novo, pagamento dividido), lança custos fixos, abre o lucro, o histórico de um cliente, cria uma chave, lança pela API, manda texto livre e confirma o rascunho, no computador (1440×900) e no celular (390×844). Prints em `E:/claude-tmp/silverado/gestao`. Falha se a API devolver 403, 404 ou 5xx. Usa portas livres (ou `--porta N`, que usa N e N+1).

Diferenças em relação ao desenho abaixo:

- Rascunho: `sk` é só o id (`RASCUNHOS` / `r-...`); a ordem por chegada sai do `recebidoEm`.
- Custo informado à mão numa linha fica em `custoInformadoCentavos`; na resposta, `custoCentavos` da linha é o custo total da linha (unitário vezes quantidade).
- Quem chama com chave de API não recebe campos de custo nem de lucro na resposta.
- No celular a busca de cliente não abre o teclado sozinha (só no computador), para o Lucas ver os clientes recentes primeiro.
- Na lista do dia, pagamento dividido aparece só com os nomes ("Pix + Dinheiro"); os valores ficam na tela de editar.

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
| Lucro | Preço cobrado de verdade menos o custo vigente na data do atendimento, menos a taxa da forma de pagamento; custos fixos abatidos no mês inteiro, sem rateio por serviço |
| API externa | `Authorization: Bearer slvg_...` (chave gerada e revogada pelo admin no painel), escopos por chave, idempotência por `idExterno`, limite por minuto |
| Texto livre | `POST /api/gestao/rascunhos` guarda o texto como rascunho pendente; o Lucas confirma no painel. A IA, quando vier, só preenche a proposta do rascunho |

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
2. **O CloudFront só repassa os cabeçalhos da lista.** Passam `Authorization`, `Content-Type`, `Origin`, `User-Agent` e os de localização. Um `X-Api-Key` ou `Idempotency-Key` seria descartado no caminho. Por isso a chave de API vai no próprio `Authorization: Bearer` (distinguida pelo prefixo `slvg_`) e a idempotência vai no corpo (`idExterno`).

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
| Custo fixo | `MES#AAAA-MM` | `F#<fixoId>` | aluguel, água etc. do mês |
| Rascunho | `RASCUNHOS` | `<recebidoEm ISO>#<rascunhoId>` | texto livre pendente de confirmação |
| Chave de API | `CHAVES` | `<chaveId>` | nome, hash do segredo, escopos, último uso, revogação |
| Idempotência | `IDEM#A#<origem>` e `IDEM#R#<origem>` | `<idExterno>` | qual atendimento (A) ou rascunho (R) aquele `idExterno` criou (TTL 30 dias). Separados para um não sobrescrever o outro |
| Limite de uso | `TAXA#<chaveId>` | `AAAAMMDDHHMM` | contador por minuto da chave (TTL 10 min) |
| Auditoria | `LOG#AAAA-MM` | `<em ISO>#<aleatório>` | quem criou, mudou ou apagou o quê (só ids, sem nome nem texto; TTL 24 meses) |

Atendimentos e custos fixos do mesmo mês ficam na mesma partição: **uma Query por `pk = MES#2027-01` traz tudo o que o relatório do mês precisa** (com paginação; 30 atendimentos por dia em 26 dias são uns 800 itens de ~600 bytes, menos de 1 MB). O ano do MEI são 12 Queries em paralelo.

Volume: uma barbearia com um barbeiro tem centenas a poucos milhares de clientes. A partição `CLIENTES` inteira cabe em uma ou duas páginas de Query e é lida uma vez por sessão do front (busca instantânea no celular, sem ida ao servidor a cada letra). Nenhuma rota usa Scan.

### 3.2 Identificadores

- `itemId`: o `id` do `business.ts` (`corte`, `corte-barba`, `pomada-vision`...); itens novos ganham slug do nome.
- `clienteId`: `c-` + 10 caracteres base32 aleatórios (`c-7k2m9qxa4b`).
- `atendimentoId`: `AAAAMM-` + 10 aleatórios (`202701-k3j9x2ab7d`). O mês no id permite achar a partição sem índice. Se o Lucas mudar a data de um atendimento para outro mês, ele ganha id novo (apagar + gravar na mesma transação) e a resposta devolve o id novo.
- `fixoId`: mesmo formato do atendimento (`202701-...`).
- `chaveId`: 8 caracteres base32.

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
  "origem": "painel", "lancadoPor": "email do usuário ou chave:<chaveId>", "rascunhoId": null,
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
  "id": "202701-p2q8m1zr0c", "mes": "2027-01",
  "categoria": "agua", "descricao": "", "valorCentavos": 9870,
  "versao": 1, "criadoEm": "...", "lancadoPor": "..."
}
```

Categorias: `aluguel`, `agua`, `energia`, `internet`, `mei`, `outros` (com `descricao` obrigatória em `outros`: contador, produto de limpeza, sistema).

**Rascunho**

```json
{
  "pk": "RASCUNHOS", "sk": "2027-01-15T17:32:10.000Z#r-x81kd0q2mz",
  "id": "r-x81kd0q2mz",
  "texto": "joão pedro corte e barba 75 e levou uma pomada vision, pix",
  "origem": "whatsapp", "chave": "k3j9x2ab",
  "status": "pendente",
  "proposta": null, "avisos": [], "modelo": null,
  "atendimentoId": null, "resolvidoPor": null, "resolvidoEm": null,
  "expiraEm": null
}
```

`proposta` tem o mesmo formato do corpo de `POST /atendimentos` (vazia até a IA existir). Ao confirmar ou descartar, `texto` é apagado do item e `expiraEm` passa a 30 dias: texto livre pode conter nome de cliente e não precisa ficar guardado depois de virar atendimento.

**Chave de API**

```json
{
  "pk": "CHAVES", "sk": "k3j9x2ab",
  "nome": "WhatsApp do Lucas",
  "hash": "hex do HMAC-SHA256(SEGREDO_CHAVES, segredo)",
  "final": "Xq7w",
  "escopos": ["catalogo:ler", "atendimentos:criar", "rascunhos:criar"],
  "criadaPor": "email", "criadaEm": "...", "ultimoUso": "...", "revogadaEm": null
}
```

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

Toda rota exige `Authorization: Bearer <credencial>`:

- **Sessão do painel:** o token devolvido por `POST /api/login`. A Lambda confere a assinatura (`verificar`), lê o usuário em `silverado-usuarios`, confere `versao` (senha trocada ou "sair de todos" derruba) e o papel (`admin` ou `gestao`; `leitura` recebe 401 `permissao`).
- **Chave de API:** `slvg_<chaveId>_<segredo>`, onde o segredo tem 43 caracteres base64url (32 bytes aleatórios). A Lambda busca a chave por `chaveId` (GetItem), compara `HMAC-SHA256(SEGREDO_CHAVES, segredo)` com o hash guardado em tempo constante, recusa chave revogada e confere o escopo da rota. Chave inválida volta 401 na hora, sem espera: o segredo tem 256 bits e a comparação é em tempo constante, e uma pausa deixaria quem manda chaves falsas ocupar as 5 execuções reservadas da Lambda e travar o lançamento no balcão.

Escopos de chave:

| Escopo | Libera |
|---|---|
| `catalogo:ler` | `GET /catalogo` (para a automação traduzir "corte e barba" em `corte-barba`) |
| `clientes:ler` | `GET /clientes?busca=` (nome e id; desligado por padrão, porque expõe nomes) |
| `atendimentos:criar` | `POST /atendimentos` |
| `rascunhos:criar` | `POST /rascunhos` |

Chave nunca lê relatório, nunca edita nem apaga. O padrão de uma chave nova é `catalogo:ler`, `atendimentos:criar` e `rascunhos:criar`.

**Limite:** 60 chamadas por minuto por chave (contador `TAXA#`), além de concorrência reservada da Lambda em 5. Passou do limite: 429.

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
| 401 | `chave` | chave inexistente, errada ou revogada |
| 401 | `permissao` | papel ou escopo não libera a rota (nunca 403, ver 2.3) |
| 409 | `versao` | edição sobre dado desatualizado (`versao` enviada difere da gravada); a resposta traz o registro atual |
| 409 | `telefone-existe` | cliente novo com telefone de outro cliente; traz `cliente: { id, nome }` |
| 409 | `idexterno-rascunho` | `POST /atendimentos` com um `idExterno` que já chegou como texto livre (`POST /rascunhos`); traz `rascunho: { id }`. O Lucas confere o rascunho no painel |
| 422 | `validacao` | campos inválidos, com o mapa `campos` |
| 422 | `nao-encontrado` | id de cliente, atendimento, fixo, rascunho, item ou chave que não existe |
| 422 | `cliente-ambiguo` | cliente por nome sem telefone e há mais de um com o mesmo nome; traz `candidatos: [{ id, nome, ultimaVisita }]` (sessão ou chave com `clientes:ler`) ou só `quantidade` (chave sem `clientes:ler`) |
| 422 | `rascunho-resolvido` | confirmar ou descartar rascunho que já não está pendente |
| 429 | `limite` | limite da chave; traz `tentarEmSegundos` |
| 429 | `rascunhos-cheio` | já há 200 rascunhos pendentes; traz `pendentes`. Conferir ou descartar no painel libera |
| 500 | `interno` | falha inesperada; nada foi gravado pela metade (gravações são transações) |

Códigos usados em `campos`: `obrigatorio`, `centavos` (não é inteiro de 0 a 1.000.000), `quantidade` (inteiro de 1 a 20), `item-desconhecido`, `item-inativo`, `itens` (lista vazia ou com mais de 20), `dia` (formato), `dia-futuro`, `dia-antigo` (mais de 400 dias atrás), `hora`, `pagamento` (forma desconhecida), `pagamentos-soma` (partes não somam o total), `telefone`, `nome`, `texto-longo`, `categoria`, `mes`.

### 5.3 Atendimentos

**`POST /atendimentos`** (sessão `admin`/`gestao`, ou chave com `atendimentos:criar`)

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
| `idExterno` | opcional, até 80 caracteres. Mesmo `idExterno` da mesma origem (a chave, ou o usuário no painel) em até 30 dias não cria outro atendimento: devolve o primeiro com 200 e `repetido: true`. O front do painel sempre manda um (gerado ao abrir a tela de lançar), o que resolve toque duplo e reenvio com internet ruim. Automações devem mandar o id da mensagem. Se o atendimento mudar de mês (o id muda), o registro passa a apontar para o id novo. Se o mesmo `idExterno` já chegou como texto livre: 409 `idexterno-rascunho` |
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
| `GET /clientes?busca=joao` | sessão ou chave `clientes:ler` | até 10 por nome ou telefone; para chave, só `id`, `nome` e `ultimaVisita` |
| `POST /clientes` | sessão | `{ "nome": "João Pedro", "telefone": "62991234567" }`; nome de 2 a 60 caracteres; telefone opcional. 201 com o cliente; telefone repetido: 409 `telefone-existe` |
| `GET /clientes/{id}` | sessão | perfil + histórico completo (pelo índice `por-cliente`) + `indicadores` (visitas, gasto total, ticket médio, intervalo médio, itens mais feitos, formas de pagamento) |
| `PUT /clientes/{id}` | sessão | `{ "nome"?, "telefone"?, "versao" }`; renomear atualiza `clienteNome` nos atendimentos dele |
| `DELETE /clientes/{id}` | sessão | **apagar por LGPD**: apaga o perfil e, em cada atendimento dele, remove `cli`, `clienteNome` e `observacao` e grava `anon` (id aleatório `x-...`, o mesmo para todos os atendimentos dele, sem ligação com a pessoa) e `anonPrimeira` (dia da primeira visita). Na tela aparecem como "sem cadastro"; faturamento, clientes atendidos e novos dos meses passados não mudam (só o "retorno dos novos" e o intervalo médio, que vêm da lista de clientes de hoje). Resposta `{ "apagado": true, "atendimentosAnonimizados": 7, "rascunhosCitam": 1 }`: `rascunhosCitam` conta as mensagens pendentes com o nome no texto, para o Lucas conferir ou descartar |
| `POST /clientes/{id}/juntar` | sessão | `{ "outroId": "c-..." }`: move os atendimentos do outro para este e apaga o outro (cliente cadastrado duas vezes). Fase 2 |

### 5.5 Catálogo e ajustes

| Rota | Acesso | O que faz |
|---|---|---|
| `GET /catalogo` | sessão ou chave `catalogo:ler` | itens (`id`, `tipo`, `nome`, `precoCentavos`, `aPartirDe`, `ativo`, `ordem`; para sessão também `custos` e `custoAtualCentavos`) e as formas de pagamento. Chave não vê custo |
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

### 5.6 Custos fixos

| Rota | Acesso | O que faz |
|---|---|---|
| `GET /fixos?mes=2027-01` | sessão | lançamentos do mês, total e `sugestoes`: os lançamentos do mês anterior cujas categorias (e descrição, em `outros`) ainda não foram lançadas neste mês, com o valor anterior |
| `POST /fixos` | sessão | `{ "mes": "2027-01", "categoria": "agua", "valorCentavos": 9870, "descricao"? }` |
| `PUT /fixos/{id}` | sessão | `{ "categoria"?, "valorCentavos"?, "descricao"?, "versao" }` |
| `DELETE /fixos/{id}` | sessão | apaga |

### 5.7 Relatório e tela inicial

**`GET /inicio`** (sessão): tudo o que a primeira tela precisa em uma chamada:

```json
{
  "hoje": { "dia": "2027-01-15", "atendimentos": 9, "faturamentoCentavos": 61200, "lucroBrutoCentavos": 54300, "lista": [ "...atendimentos de hoje..." ] },
  "mes": { "mes": "2027-01", "ateDia": 15, "faturamentoCentavos": 812000, "lucroBrutoCentavos": 701000, "fixosLancadosCentavos": 180000, "lucroLiquidoAteAgoraCentavos": 521000,
           "anteriorMesmoPeriodo": { "faturamentoCentavos": 760000, "lucroBrutoCentavos": 655000 } },
  "rascunhosPendentes": 2,
  "avisos": [
    { "tipo": "sem-custo", "itens": ["pomada-vision", "botox"] },
    { "tipo": "fixo-faltando", "categorias": [{ "categoria": "agua", "mesAnteriorCentavos": 9870 }] }
  ],
  "maisUsados": ["corte", "corte-barba", "barba", "pezinho", "pomada-vision"]
}
```

`maisUsados`: itens ordenados pelo uso dos últimos 60 dias (ordem dos botões na tela de lançar).

**`GET /relatorio?mes=2027-01`** (sessão): todos os números da seção 4 para o mês, mais `anterior` (o mês anterior inteiro) e `ano` (faturamento acumulado e limite do MEI). Formato:

```json
{
  "mes": "2027-01", "fechado": false,
  "totais": { "tabelaCentavos": 0, "descontoCentavos": 0, "faturamentoCentavos": 0, "custoItensCentavos": 0, "taxasCentavos": 0, "lucroBrutoCentavos": 0, "fixosCentavos": 0, "lucroLiquidoCentavos": 0,
              "atendimentos": 0, "ticketMedioCentavos": 0, "clientesAtendidos": 0, "semCadastro": 0, "novos": 0, "voltaram": 0, "recorrencia": 0, "retornoNovosMesAnterior": null,
              "custoFixoPorAtendimentoCentavos": 0, "pontoEquilibrioAtendimentos": 0 },
  "porItem": [{ "itemId": "corte", "tipo": "servico", "nome": "Corte", "quantidade": 0, "faturamentoCentavos": 0, "descontoCentavos": 0, "custoCentavos": 0, "lucroCentavos": 0, "semCusto": false }],
  "porPagamento": [{ "forma": "pix", "pagamentos": 0, "valorCentavos": 0, "taxasCentavos": 0 }],
  "porDia": [{ "dia": "2027-01-02", "atendimentos": 0, "faturamentoCentavos": 0, "lucroBrutoCentavos": 0 }],
  "porSemana": [{ "semana": 1, "atendimentos": 0, "faturamentoCentavos": 0 }],
  "fixos": [{ "categoria": "aluguel", "descricao": "", "valorCentavos": 0 }],
  "anterior": { "...": "mesmos totais do mês anterior" },
  "ano": { "faturamentoCentavos": 0, "limiteMeiCentavos": 8100000 },
  "avisos": []
}
```

**`GET /relatorio?de=2026-08&ate=2027-01`** (sessão, até 12 meses): só os `totais` de cada mês, para a linha de evolução.

O CSV sai no próprio front, com o `baixarCsv` do painel (ponto e vírgula, BOM, proteção contra fórmula).

### 5.8 Rascunhos de texto livre

**`POST /rascunhos`** (sessão, ou chave com `rascunhos:criar`)

```json
{
  "texto": "joão pedro corte e barba 75 e levou uma pomada vision, pix",
  "origem": "whatsapp",
  "idExterno": "wa-3EB0C431A2F8",
  "recebidoEm": "2027-01-15T17:32:10.000Z"
}
```

| Campo | Regra |
|---|---|
| `texto` | obrigatório, 1 a 2.000 caracteres (transcrição de áudio ou mensagem digitada) |
| `origem` | opcional, até 30 caracteres (`whatsapp`, `voz`, `atalho`...) |
| `idExterno` | opcional, mesma idempotência do atendimento. Se esse `idExterno` já virou atendimento, a resposta é 200 com `repetido: true` e o `atendimento` (não cria rascunho) |
| `recebidoEm` | opcional; padrão agora. Serve de data sugerida do atendimento. Fora da janela de 400 dias para trás a 5 minutos para a frente, vale agora |

Resposta 202:

```json
{ "rascunho": { "id": "r-x81kd0q2mz", "status": "pendente", "recebidoEm": "2027-01-15T17:32:10.000Z" }, "repetido": false }
```

Nada vira atendimento sem o Lucas confirmar.

| Rota | Acesso | O que faz |
|---|---|---|
| `GET /rascunhos?status=pendente` | sessão | pendentes (padrão) ou `confirmado`/`descartado` dos últimos 30 dias |
| `POST /rascunhos/{id}/confirmar` | sessão | corpo = um atendimento (mesmo formato do `POST /atendimentos`, já revisado pelo Lucas). Cria o atendimento e marca o rascunho como confirmado na mesma transação. Resposta igual à do `POST /atendimentos` |
| `POST /rascunhos/{id}/descartar` | sessão | marca como descartado |

Rascunho pendente há mais de 30 dias aparece com aviso e some sozinho com 90 dias (TTL; a lista mostra quantos dias faltam). No máximo 200 pendentes: o 201º recebe 429 `rascunhos-cheio`.

### 5.9 Chaves de API (só admin, só por sessão)

| Rota | O que faz |
|---|---|
| `GET /chaves` | lista: `id`, `nome`, `escopos`, `final` (4 últimos caracteres), `criadaEm`, `ultimoUso`, `revogadaEm` |
| `POST /chaves` | `{ "nome": "WhatsApp do Lucas", "escopos": ["catalogo:ler", "atendimentos:criar", "rascunhos:criar"] }` → 201 `{ "id": "k3j9x2ab", "chave": "slvg_k3j9x2ab_..." }`. A chave completa aparece **só nesta resposta**; o banco guarda só o HMAC |
| `POST /chaves/{id}/revogar` | revoga na hora (a próxima chamada com ela já recebe 401 `chave`) |

`ultimoUso` é gravado no máximo uma vez por minuto por chave (junto com o contador de limite), para não gerar uma escrita a cada chamada.

### 5.10 Exemplo para automação

```bash
curl -s https://barbeariasilverado.com.br/api/gestao/atendimentos \
  -H "Authorization: Bearer $CHAVE_SILVERADO" \
  -H "Content-Type: application/json" \
  -d '{"idExterno":"wa-3EB0C431A2F8","cliente":{"nome":"João Pedro","telefone":"62991234567"},"itens":[{"itemId":"corte-barba","precoCentavos":7500}],"pagamento":"pix"}'
```

Erro de validação volta 422 com `campos`; a automação deve mandar o texto original para `POST /rascunhos` quando não conseguir montar o JSON, em vez de insistir.

---

## 6. Telas

Linha do painel atual: fundo escuro, Bebas Neue nos títulos, Inter no texto, tabelas e linhas finas (`.bloco`, `.tabela`, `.campo`, `.segmentos`, `.botao`). Sem cartões com sombra, sem pílulas, sem emojis, sem rótulo em caixa-alta, sem círculos numerados, sem travessão nos textos. Celular primeiro: tudo pensado em 390 px, alvo de toque de 44 px no mínimo, `inputmode="decimal"` nos valores (teclado numérico), `inputmode="tel"` no telefone.

Navegação: aba principal **Gestão** (primeira para o papel `gestao`, com aba inicial nela) e, dentro dela, uma linha de sub-abas: **Hoje · Clientes · Lucro · Custos fixos · Catálogo** (+ **Chaves** para o admin). Endereços com hash (`#gestao`, `#gestao/clientes`, `#gestao/clientes/c-7k2m9qxa4b`, `#gestao/lucro/2027-01`), para o botão voltar do celular funcionar. O painel ganha um `manifest` próprio (`start_url: /painel/#gestao`) para o Lucas pôr o painel na tela inicial do celular como um aplicativo.

### 6.1 Hoje (primeira tela do Lucas)

De cima para baixo:

1. **Botão "Lançar atendimento"**, largo, fixo no rodapé da tela no celular (ao alcance do polegar), sempre visível ao rolar.
2. **Aviso de rascunhos**, se houver: "2 lançamentos por mensagem esperando você conferir", com link.
3. **Hoje**: três números em linha (faturamento, atendimentos, lucro bruto) no estilo dos números do Resumo, sem caixa em volta.
4. **Atendimentos de hoje**: lista em linhas (hora, cliente, itens, valor, forma de pagamento). Tocar abre a edição.
5. **O mês até agora**: faturamento, lucro bruto, fixos lançados, lucro líquido até agora, com a variação contra o mesmo período do mês anterior (o mesmo `delta` do painel).
6. **Avisos** em texto simples: itens sem custo (link para o Catálogo), fixos faltando (link para Custos fixos). O resumo deles fica também embaixo do próprio número ("sem custo de 18 itens" no lucro bruto, "faltam aluguel e água" no lucro líquido), visível sem rolar.

No celular, o papel `gestao` não vê a barra principal do painel dentro da Gestão (sobra tela para o trabalho); "Site e conta", no fim das sub-abas, leva às abas do site (decisão 2 continua valendo).

### 6.2 Lançar atendimento (meta: menos de 10 segundos)

Tela cheia no celular, uma coluna, sem rolagem no caso comum:

1. **Cliente**: campo de busca com foco automático. Embaixo, sem digitar nada, os clientes atendidos nos últimos 7 dias como linhas tocáveis. Digitar 2 letras ou 4 números filtra na hora (a lista de clientes já está no aparelho). Se não achar: "Cadastrar *João Pe*" (abre o telefone, opcional) e "Sem cadastro".
2. **O que fez**: botões grandes em grade de 2 colunas com os serviços na ordem de `maisUsados`, e embaixo os produtos. Aparecem os 6 serviços e os 4 produtos mais usados; "Mostrar todos" abre o resto (fica aberto enquanto o painel estiver aberto; item marcado aparece sempre). Tocar marca (borda dupla, traço grosso à esquerda e fundo um tom acima, sem cor); tocar de novo desmarca. O último item marcado aparece no rodapé, com o preço editável ao lado do Salvar: desconto em produto sem rolar até o resumo. Cada item marcado vira uma linha no resumo com o preço padrão; tocar no preço abre o teclado numérico para mudar ("47" ou "47,50"). Quantidade: botões − e + na linha (para 2 pomadas).
3. **Total**: soma ao vivo (calculada por `calculo.mjs`); um preço de linha inválido deixa o total "valor inválido". "Cobrei outro valor" troca para um campo de total, e o desconto é rateado (4.2); a tela mostra "desconto de R$ 9,00". Mexer nos itens ou num preço depois disso volta o total para a soma, com aviso. Preço 0 aparece como "cortesia" e o Salvar pede confirmação; preço abaixo do custo do item ganha um aviso.
4. **Pagamento**: segmentos Pix · Dinheiro · Débito · Crédito · Outro, já marcado com o último usado neste aparelho. "Dividir" abre duas linhas de forma e valor.
5. **Mais** (fechado por padrão): observação, outro dia ou hora.
6. **Salvar**. Volta para Hoje com a mensagem "Lançado: Corte + Barba, R$ 80,00, Pix. Desfazer" por 10 segundos (Desfazer = `DELETE`).

Caso comum: Lançar → toca o cliente recente → Corte + Barba → Pix já marcado → Salvar. Quatro toques. Lançamento novo em andamento fica guardado na aba (sessionStorage, 2 horas, com o mesmo `idExterno`): o voltar do celular não perde o que foi marcado ("Voltou o lançamento que não foi salvo") e Cancelar pergunta antes de descartar. O `idExterno` gerado ao abrir a tela impede atendimento em dobro em toque duplo ou reenvio. Sem internet: a fase 2 guarda o lançamento no aparelho e envia quando voltar, com o mesmo `idExterno` (seguro repetir).

### 6.3 Clientes

- Busca no topo; lista em linhas: nome, última visita ("há 12 dias"), visitas, total gasto. Ordem: última visita (padrão), nome, mais gastaram.
- Filtro **Sumidos**: quem passou do prazo da regra, com o telefone como link `https://wa.me/55<telefone>` para o Lucas chamar, se quiser.
- **Ficha do cliente**: nome, telefone, primeira e última visita, visitas, gasto total, ticket médio, intervalo médio, o que costuma fazer; histórico em linhas (dia, itens, valor, pagamento, observação). Ações: Lançar para este cliente, Editar, **Apagar cliente** (confirmação que explica: "Apaga o nome, o telefone e as observações. Os valores continuam no faturamento, sem o nome.").
- Observação com o aviso fixo embaixo do campo: "Anote preferências de corte. Não anote dado de saúde, religião ou documentos."

### 6.4 Catálogo com custos

- **Custos que faltam**, no topo enquanto houver: uma lista com um campo de custo por item; "próximo" no teclado passa para o seguinte e um botão salva todos os preenchidos de uma vez.
- Duas tabelas, Serviços e Produtos: nome, preço padrão, custo atual, lucro por unidade e margem. Item sem custo mostra "informar custo" e "falta custo" no lugar.
- Marca "no site: R$ X" quando o preço padrão difere do `business.ts` (lembrete para um dos dois ser atualizado).
- Tocar na linha abre a edição: preço padrão, "a partir de", ativo, e **custo** com "vale desde" (padrão hoje; no primeiro custo do item, "vale também para os atendimentos já lançados" vem marcado). Histórico de custos embaixo.
- Ajuda do custo, em uma linha: "Serviço: quanto de material sai em um atendimento. Produto: quanto você pagou em uma unidade." Calculadora pequena para serviço: "Paguei R$ __ e rende __ atendimentos" preenche o custo.
- Ajustes, na mesma tela: taxa de cada forma de pagamento (com "vale desde"), limite anual do MEI, prazo de "sumido".
- Novo item: tipo, nome, preço, custo.

### 6.5 Custos fixos do mês

- Seletor de mês (← dezembro de 2026 →).
- **Sugestões do mês anterior** no topo, uma por linha: "Aluguel, R$ 1.200,00 em dezembro" com "Lançar igual" e "Outro valor". Água e energia sempre pedem o valor (mudam todo mês); o campo vem vazio, com o valor do mês anterior só como dica.
- Lançamentos do mês em linhas (categoria, descrição, valor), total no fim.
- Novo: segmentos Aluguel · Água · Energia · Internet · MEI · Outros, valor, descrição (obrigatória em Outros).
- Aviso fixo: "Compra de produto para revender e material de serviço não entram aqui: entram pelo custo de cada item no Catálogo."

### 6.6 Lucro (relatório do mês)

- Seletor de mês. Mês corrente marcado como "até agora".
- **Demonstrativo** em linhas, como um extrato: faturamento a preço de tabela, descontos dados, faturamento, custo dos serviços e produtos, taxas de pagamento, lucro bruto (com margem), custos fixos, **lucro líquido**. Cada linha com a variação contra o mês anterior.
- Linha de números: atendimentos, ticket médio, clientes atendidos (novos e voltaram), recorrência, intervalo médio, custo fixo por atendimento, ponto de equilíbrio.
- **Por serviço** e **Por produto**: tabelas ordenáveis (o `tabela()` do painel): quantidade, faturamento, descontos, custo, lucro bruto, margem, participação.
- **Por forma de pagamento**: valor e taxas.
- Gráfico de colunas por dia do mês (faturamento e lucro bruto), no mesmo estilo do painel, e linha de evolução dos últimos 6 meses (faturamento e lucro líquido).
- MEI: "Faturamento em 2027: R$ X de R$ 81.000,00 (Y%)".
- Avisos (itens sem custo, fixos faltando). Botão CSV.

### 6.7 Rascunhos

Lista dos pendentes: texto recebido, quando, de onde. "Conferir" abre a tela de lançar com o texto em cima (e, quando houver IA, já preenchida com a proposta e os avisos dela). Salvar confirma; "Descartar" descarta.

### 6.8 Chaves (admin)

Lista de chaves (nome, escopos, final, último uso, situação). "Nova chave": nome e escopos (caixas de marcar com a explicação de cada um). A chave aparece uma vez, com botão copiar e o aviso de que não dá para ver de novo. "Revogar" com confirmação. Link para a seção 5 deste documento.

### 6.9 Usuários (painel canônico)

O seletor de papel ganha "Gestão (lança atendimentos e vê o lucro)" entre "Só vê os números" e "Administra". A coluna Papel mostra o rótulo de cada um.

---

## 7. Segurança e LGPD

- **Login e sessão** do painel, sem mudança: scrypt, bloqueio progressivo, token HMAC com versão do usuário. A gestão confere a versão a cada chamada (senha trocada derruba a gestão também).
- **Papéis**: `leitura` não vê nada da gestão (dado financeiro). `gestao` não gerencia usuários nem chaves. Chave de API só cria (atendimento ou rascunho) e lê catálogo sem custo; nunca lê relatório, cliente completo ou apaga. Sem `clientes:ler`, a resposta do atendimento traz só o id do cliente (nunca o nome achado pelo telefone) e o `cliente-ambiguo` só a quantidade.
- **Usuário sem `papel`** gravado em `silverado-usuarios` conta como `admin` (regra herdada do painel, para o usuário do Felipe criado antes dos papéis). Antes de publicar, conferir que só o Felipe está sem papel.
- **Chaves**: 32 bytes aleatórios, só o HMAC com pimenta (`SEGREDO_CHAVES`, fora do banco) é guardado; comparação em tempo constante; revogação imediata; limite por minuto; último uso visível.
- **Proxy**: Function URL só aceita chamada com o segredo do CloudFront (`EXIGIR_PROXY=1`, segredo próprio da gestão).
- **IAM mínimo** (role `silverado-gestao-lambda`): `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, `Query`, `ConditionCheckItem` em `silverado-gestao` e no índice `por-cliente`; só `GetItem` em `silverado-usuarios`; logs. Sem Scan. A role do painel não ganha nada.
- **Validação** de tudo no servidor: tipos, inteiros, limites de tamanho, listas fechadas (forma de pagamento, categoria, escopo), caracteres de controle removidos (`limpar`). O front escapa tudo com `esc()`. CSV com proteção contra fórmula (já existe no `baixarCsv`).
- **Concorrência**: `versao` em cada registro editável, condição na gravação (409 `versao`). Criar atendimento, atualizar idempotência e confirmar rascunho são uma transação.
- **Logs**: a Lambda não registra corpo de requisição nem nome de cliente; só rota, status, código de erro e duração. Retenção de 30 dias.
- **Auditoria** (`LOG#`): quem criou, editou ou apagou atendimento, cliente, fixo, item, chave; com ids, sem nome nem texto.
- **Backup**: PITR (35 dias) e proteção contra exclusão da tabela. Exportação completa em JSON para o admin na fase 2.
- **Custo**: concorrência reservada 5 na Lambda e limite por chave seguram um abuso; sob demanda, o uso normal fica em centavos por mês. Chave falsa é recusada sem espera (ver 5.1), rota com id fora do formato volta 400 antes de tocar no banco, e o teto de 200 rascunhos pendentes limita o que uma chave vazada consegue gravar.
- **LGPD**: do cliente, só nome e telefone (opcional). Apagar cliente remove nome, telefone e observações e desvincula o histórico (5.4). Texto de rascunho é apagado ao confirmar ou descartar, e o pendente some com 90 dias; ao apagar um cliente, o painel avisa quantos rascunhos pendentes citam o nome. Observação limitada a 280 caracteres com o aviso de não anotar dado sensível. Os dados dos clientes são da barbearia (controladora); o Felipe opera o sistema. Vale o Lucas avisar no balcão que guarda nome e telefone para o histórico. A política de privacidade do site fala dos visitantes do site e não precisa mudar por isto.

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
- Chave: gerar, conferir, segredo errado, formato errado, revogada.

### 8.2 Handler com banco em memória

O handler recebe o acesso ao banco por uma interface (`repo`), com duas implementações: DynamoDB (produção) e memória (testes). Testes de ponta a ponta do handler, sem AWS:

- Fluxo completo: catálogo, cliente novo pelo telefone, atendimento, relatório, apagar cliente (valores ficam, nome some), relatório igual.
- Idempotência: mesmo `idExterno` duas vezes cria um atendimento e devolve `repetido: true`; outra chave com o mesmo `idExterno` cria outro.
- Permissões: `leitura` recebe 401 `permissao` em todas as rotas; `gestao` recebe 401 `permissao` em `/chaves`; chave sem escopo; chave revogada; token de versão antiga.
- **Nenhuma resposta 403 ou 404**: o teste percorre todos os caminhos de erro e falha se aparecer um desses status (2.3).
- Editar com `versao` velha dá 409; mudar atendimento de mês troca o id e mantém o cliente certo.
- Rascunho: criar por chave, confirmar com atendimento revisado, confirmar de novo (422 `rascunho-resolvido`), descartar; texto some depois de resolvido.

### 8.3 Contra a API no ar

`_infra-barbeariasilverado/testar-gestao.py`, no espírito do `testar-api.py` do painel: sem token dá 401 JSON (prova que o `/api/gestao/*` chega na Lambda certa e não no painel); chamada direta à Function URL sem o segredo dá 401; `/api/resumo` e `POST /api/e` do painel continuam respondendo. Com uma chave temporária criada para o teste: cria um atendimento com cliente "Teste automático" e `observacao` marcada, confere, apaga o atendimento e o cliente, revoga a chave. O teste roda num mês passado de propósito (`dia` de 300 dias atrás) para não aparecer na tela de hoje.

### 8.4 Front

- `npm run lint`, `tsc` e `npm run build` (de `/D/dev/...`, com D maiúsculo).
- Prints com dados fictícios (no molde do `painel-comum/teste-visual.mjs`, Playwright com a API interceptada): celular 390×844 e computador 1440×900, em todas as telas da Gestão; os prints vão para `E:\claude-tmp\silverado\gestao` para a aprovação.
- Roteiro cronometrado no Playwright: do toque em "Lançar" ao "Lançado" com cliente recente, Corte + Barba e Pix: 4 toques; com cliente novo: nome e mais 4 toques.
- Medida com CPU 4× e rede 4G: a aba Gestão abre com o `/inicio` em uma chamada; o código da gestão chega só para quem abre a aba.

---

## 9. Plano de publicação

Nada vai para o `main` antes do ok do Felipe nos prints. A ordem abaixo mantém o painel atual funcionando em todos os passos.

### 9.1 Infra (invisível para quem usa o site)

Scripts novos em `D:/dev/LP/_infra-barbeariasilverado`, idempotentes, no padrão dos atuais:

1. `aws-gestao.sh`:
   - tabela `silverado-gestao` com o índice `por-cliente`, TTL `expiraEm`, PITR, proteção contra exclusão, tag `Project=Silverado`;
   - role `silverado-gestao-lambda` com as permissões da seção 7;
   - segredos novos em `segredos/gestao.json` (`SEGREDO_PROXY` da gestão e `SEGREDO_CHAVES`), gerados uma vez; o `SEGREDO_JWT` lido de `_infra-sites/segredos/barbeariasilverado-painel.json` (nunca impressos);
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
| 3 | IA dos rascunhos (abaixo) e automação do WhatsApp |

---

## 10. Preparado para o futuro

### 10.1 IA a partir da fala do Lucas

- A transcrição acontece fora (áudio do WhatsApp transcrito, ou o microfone do teclado do celular no próprio campo de texto do painel). A API recebe só texto: `POST /rascunhos`.
- A IA lê o rascunho com o catálogo (`GET /catalogo`) e a lista de clientes recentes e preenche `proposta` (mesmo formato do `POST /atendimentos`), `avisos` ("não achei 'pomada preta' no catálogo") e `modelo`. Ela roda depois da gravação (invocação assíncrona da própria Lambda ou uma Lambda separada), nunca no caminho da resposta, e **nunca grava atendimento**.
- A proposta passa pela mesma validação do `POST /atendimentos` em modo "anotar" (marca os campos inválidos em `avisos` em vez de recusar), e a tela de Rascunhos abre a tela de lançar já preenchida. O Lucas confere e salva.
- Confirmação automática só depois de meses de propostas corretas, com chave de ajuste desligada por padrão.
- Como a IA envolve Claude ou outro modelo, a escolha de modelo e custo é decidida na hora, com os preços do dia.

### 10.2 WhatsApp e automações

- Uma automação (n8n, Make, a instância Evolution do Felipe) recebe a mensagem, tenta montar o JSON e chama `POST /atendimentos` com `idExterno` = id da mensagem; se não conseguir (ou se a resposta se perder), manda o texto para `POST /rascunhos` com o mesmo `idExterno`. Se o atendimento já tinha sido criado, o `/rascunhos` devolve o atendimento com `repetido: true` em vez de criar um rascunho, então não há lançamento em dobro. Responde ao Lucas com o resumo devolvido pela API ("Lançado: Corte + Barba, R$ 75,00, Pix").
- Cada automação tem a própria chave, com nome e só os escopos que usa; revogar uma não afeta as outras.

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
| repositório | `scripts/catalogo-gestao.mjs`, `scripts/check-logic.ts` | seed do catálogo; testes no deploy |
| repositório | `painel/index.html`, manifest do painel | ícone na tela inicial |
| infra | `_infra-barbeariasilverado/aws-gestao.sh`, `aws-gestao-proxy.sh`, `testar-gestao.py`, `segredos/gestao.json` | AWS da gestão |
| infra | `_infra-sites/painel-comum/index.mjs`, `front/painel.ts`, `front/config-tipo.ts`, `README.md`, `teste.mjs` | papéis por variável, abas extras, aba inicial |
| infra | `_infra-sites/painel-site.sh`, `sites/barbeariasilverado.env` | `PAINEL_PAPEIS`, sessão por papel |
