# SEO, GEO e AEO da Barbearia Silverado

Objetivo: aparecer quando alguém procura barbearia no Jardim América (Google,
Google Maps) e quando pergunta a um assistente de IA (ChatGPT, Gemini,
Perplexity, Claude, Copilot) por uma barbearia em Goiânia.

## O que está no site

- **Conteúdo no HTML.** Cada página é pré-renderizada no build
  (`scripts/prerender.mjs`, Chromium): o texto vai no HTML, porque robôs de IA
  não executam JavaScript. Antes, o corpo era vazio para eles.
- **Páginas que respondem perguntas.**
  - 12 serviços em `/servicos/<serviço>`, com preço, duração, como é feito e perguntas.
  - 9 cortes em `/cortes/<corte>`, com foto.
  - `/servicos`, `/cortes` e `/perguntas-frequentes`.
  - O conteúdo sai de `src/lib/paginas.ts` e de `business.ts`. Preço e horário vêm de uma fonte só.
- **Dados estruturados (`src/lib/seo.ts`).**
  - `HairSalon` com endereço, coordenadas, horário, faixa de preço, pagamento, `sameAs` (Instagram, Threads e perfil do Google) e catálogo de serviços.
  - Por página: `Service` com `Offer`, `FAQPage` (só onde as perguntas aparecem na tela), `ImageObject`, `BreadcrumbList` e `WebPage`.
  - Avaliações do Google NÃO são marcadas: é proibido republicar como dado estruturado.
  - Rodada 29: o `areaServed` do HairSalon sai de `BAIRROS_PERTO` (`src/lib/business.ts`): o bairro da casa e os 5 com distância medida e visível em `DISTANCIAS` (Setor Bueno, Nova Suíça, Setor Oeste, Parque Amazônia, Setor Marista). Bairro novo ali só com distância medida e escrita no site. Saiu o Jardim Goiás (7 km, citado só no JSON-LD desde a rodada 11). O `validar-seo.mjs` falha com "Jardim Goiás" no JSON-LD e com bairro do areaServed que não aparece no `llms.txt`.
  - Rodada 22: o grafo é um só, serviço a serviço. Cada oferta do catálogo (`hasOfferCatalog`, em toda página) tem `url` da página do serviço e o `itemOffered` com o `@id` do nó `Service` daquela página (`/servicos/<id>#servico`); na própria página do serviço o item do catálogo é só a referência ao `#servico` dela, para não ficar com duas descrições. As 9 `/cortes/<id>` têm um `Service` próprio ("Corte X", com o preço do corte da tabela em `Offer` e `isRelatedTo` o serviço Corte) e o `WebPage.mainEntity` aponta para ele. O `validar-seo.mjs` FALHA com oferta do catálogo sem `url` (ou fora do sitemap) ou sem `@id`, com serviço cujo item do catálogo não é o `#servico` da página e com corte sem `mainEntity` num `Service` com o preço do corte. Não voltar ao `Service` anônimo no catálogo.
- **Para assistentes de IA.**
  - `/llms.txt` (resumo) e `/llms-full.txt` (tudo por extenso), gerados no build.
  - `robots.txt` libera GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended e outros, e bloqueia `/painel/`.
- **Prévias.** Título, descrição e imagem próprios em cada página: WhatsApp, Instagram e Google.
- **Sitemap** gerado das rotas, com `lastmod` em duas etapas (rodada 29):
  - no build, a data do git de cada grupo de páginas (`lastmodDe` em `vite.config.ts`; guias pela data `atualizado` do próprio guia);
  - no deploy, `scripts/lastmod-do-ar.py` (logo depois do `indexnow-mudadas.py`) devolve a data que já estava no ar a toda página cujo HTML não mudou. A que mudou fica com a data do build, ou a do deploy se a do build for mais antiga. Guias não mudam ali (lastmod = `dateModified` do Article, conferido). Sem a lista de mudadas, sem rede ou com data fora do formato, o script avisa e não mexe em nada: nunca derruba o deploy. O `npm run build` local não faz a segunda etapa.
- **Velocidade (rodada 29):**
  - HTML na borda: o deploy sobe o HTML com `public,max-age=0,s-maxage=31536000,must-revalidate`. O navegador confere a cada visita, e quem responde é a borda da CloudFront, não o S3 em us-east-2 (com `no-cache` cada pedido era `RefreshHit`, 0,42 a 0,49 s; em `Hit`, 0,07 s). A invalidação de `/*` do fim do deploy troca tudo. **Só o CI publica HTML**: subir HTML à mão sem invalidar `/*` deixa a página velha na borda.
  - Fontes reserva com as medidas das fontes do site em `src/index.css` (`Bebas Neue Reserva`, `Inter Reserva`, `JetBrains Mono Reserva` e as variantes Larga/Roboto): o quadro antes de a fonte chegar tem a mesma altura do quadro final, e o Chrome não conta um segundo LCP na remontagem. **Não voltar a `'Arial Narrow'` pura nem tirar o `unicode-range` da Bebas** (caixa baixa e números têm medida própria). Mexeu em fonte, tamanho ou texto do cabeçalho? Rodar `node scripts/medir-fonte.mjs <base>` (meta: até 4 px de diferença) e `scripts/medir-cls.mjs` com uma página de aquecimento antes (a primeira página de cada execução sai 1 s mais lenta, por causa do navegador frio). O patch dos guias separados da rodada 22 não precisa voltar: a causa do LCP lento era esta.
- **IndexNow.** Chave em `public/e85b8f0df860ea9d95cebf836dd9472b.txt`. Script em `D:\dev\LP\_infra-sites\indexnow-silverado.sh`.
  - No deploy (desde a rodada 11, 01/01/2027) o CI avisa só as URLs novas, mudadas ou tiradas do sitemap: antes do upload, `scripts/indexnow-mudadas.py` compara cada página do `dist/` com a que está no ar (o `<head>` e do `<main>` ao fim do rodapé, sem os nomes com hash de `/assets/`; o menu fica de fora porque o item aceso varia entre pré-renders). Lista vazia: a API não é chamada. Sem o sitemap no ar, ou se o passo falhar, vão todas, como antes.
  - Testado em 01/01/2027: build local do mesmo commit contra o site no ar deu 0 de 65; uma cópia com uma página mudada, uma URL nova e uma tirada deu 3; o build da rodada 11 (endereço do JSON-LD em todas) deu 65 de 65.
  - Para testar: `python scripts/indexnow-mudadas.py dist https://barbeariasilverado.com.br saida.json` depois do build.

## Como manter

```bash
npm run build      # tsc + vite + pré-render + validar-seo (falha se algo quebrar)
git push origin main   # publica (GitHub Actions → S3 + CloudFront)
bash ../_infra-sites/indexnow-silverado.sh   # avisa Bing/IndexNow das páginas
```

- **Mudou preço, horário ou texto?** Edite só `src/lib/business.ts`: a página, o JSON-LD, o `llms.txt` e as perguntas acompanham.
- **Serviço novo?** Entre em `SERVICES` e acrescente um texto em `DETALHE` e um lead em `LEAD_SERVICO` (`src/lib/paginas.ts`). A página nova nasce sozinha. O lead (rodada 17) abre a página: o que é, no termo da busca, e depois preço, tempo e cidade pelo helper `naCasa`; o `description` de `SERVICES` fica só para a tabela da home, /servicos e o OfferCatalog. O `validar-seo.mjs` avisa lead de serviço sem "R$" ou sem metade das palavras do h1, e falha se o `WebSite` da home perder o `alternateName` igual ao do `HairSalon` (é dele que o Google tira o nome do site no resultado).
- **O que `scripts/validar-seo.mjs` barra:** mais de um `h1`, título acima de 60 caracteres, descrição fora de 50 a 160, canonical ausente, `og:image` inexistente, imagem sem `alt`, JSON-LD quebrado e travessão. Desde a rodada 8: Product sem `image`, página indexável sem nó WebPage, guia sem `og:type` article ou sem o Article ligado à página, e URL do sitemap sem link no `llms.txt`. Desde a rodada 11: "a poucos minutos de..." em qualquer HTML ou nos llms (as distâncias medidas ficam em `DISTANCIAS`, `src/lib/business.ts`) e resposta de "Perguntas frequentes a assistentes" do `llms.txt` sem "Silverado" e "Goiânia".
- **FAQ e llms para IA (rodada 18):** toda resposta do `FAQ` (`src/lib/business.ts`) e dos llms fica em terceira pessoa, com o nome da casa ("A Barbearia Silverado faz...", nunca "Fazemos", "Vendemos" ou "a gente encaixa"), porque o assistente cita a resposta sozinha, sem a pergunta nem a página; preços e minutos do FAQ saem de `SERVICES` e `PRODUCTS`. O `llms-full.txt` tem ordem fixa: fatos, o que a casa não faz, perguntas (as de assistente primeiro), serviços (lead e como é feito), cortes, produtos e, por último, os guias. Os guias são mais de 80% do arquivo; quando vinham antes, as perguntas da casa só começavam perto dos 147 kB e quem corta o arquivo ficava sem preço, horário e endereço. A mesma pergunta com outra redação sai pelo `EQUIVALENTES` de `src/lib/llms.ts`. O `url` do `HairSalon` e do `WebSite` é a canônica da home, com a barra. O `validar-seo.mjs` falha com primeira pessoa numa resposta de FAQPage ou nos llms, com "## Guias" fora do fim do `llms-full.txt`, com "### " repetido ou a pergunta de criança duas vezes, e com `url` da home diferente da canônica.
- **Imagens para o Google Imagens (rodada 19):** imagem nova vale mais que repetir foto da casa. O Google Imagens costuma mostrar cada arquivo com uma página só, então a sexta página com a foto do militar quase não abre entrada nova; um arquivo novo, com nome, alt e legenda próprios, abre. Foto da casa repetida só quando é a única que mostra o que o texto diz (as figuras das rodadas 5, 12 e 13 ficam como estão). O `validar-seo.mjs` avisa a conta de arquivos distintos contra o total de `image:loc` do sitemap e lista os arquivos usados em 4 páginas ou mais, e FALHA se uma imagem livre (crédito que não é o da casa) tiver licença fora da lista do PLANO (domínio público, CC0, CC BY, CC BY-SA, Pixabay, Pexels, Unsplash, e a "sem restrição conhecida" do Flickr Commons, da ilustração de 1895) ou não tiver a página da fonte. O alt das 9 fotos de corte está em `CUTS[].alt` (`src/lib/business.ts`): diz o que a foto mostra, só com o que se vê nela, e vale na grade de /cortes, no topo de /cortes/<id>, na home, no og:image:alt e na legenda do ImageObject. Foto da casa no JSON-LD leva `AUTORIA_CASA` (`src/lib/figuras.ts`: creditText, creator e copyrightHolder apontando para o #barbearia), sem license, porque a casa não licencia as fotos dela.
- **Química e ilustrações (rodada 26):** foto de banco de cabelo tratado continua fora dos serviços (pareceria resultado, rodadas 5, 12 e 19). Micrografia do fio (Wellcome Collection, CC BY 4.0) pode entrar, porque é ilustração técnica, sem pessoa nem resultado: /servicos/botox, /servicos/selagem e o guia de selagem/botox usam `LIVRES.fioMicroscopio` e `LIVRES.fioCorFalsa`, com legenda só do que a fonte diz (nada de "fecha" ou "preenche a cutícula"). Serviço com imagem livre fica com o /og.jpg na prévia (`routes.ts`: só foto da casa vira og:image de serviço). Desenho feito para o site (sem pessoa, sem IA) vai em `ILUSTRACOES` (`src/lib/figuras.ts`), como imagem da casa, e entra no perfil `livre` do `optimize-images.mjs` pela lista `ILUSTRACOES`; o primeiro é o esquema dos formatos de rosto. Rodada 30: a tabela dos pentes em milímetros (`ILUSTRACOES.pentesEmMm`, números da tabela de comprimentos da Wahl, sem marca de máquina nem dizer qual a casa usa) e os 4 tipos de fio (`ILUSTRACOES.tiposDeFio`). Tabela ou esquema próprio só com número ou forma que o texto da seção diz, com a fonte no texto. Fotos do Pexels (licença Pexels) valem como as do Pixabay: sem rosto, marca legível ou salão identificável, crédito na legenda.
- **Gravuras e pessoas famosas (rodada 27):** gravura de hachura fina (a prancha de perucas da Encyclopédie, no guia de prótese capilar) vai no perfil `gravura` do `optimize-images.mjs` (lista `GRAVURAS`), com o AVIF começando em 60, porque no 50 a hachura perdia mais de 0,5 dB; prancha alta demais é recortada para não passar de cerca de 280 kB em 1280 px. Foto de pessoa famosa continua fora mesmo em domínio público (Elvis, Kerouac e, na rodada 27, Rudolph Valentino): o fato histórico entra só no texto, com a fonte. A resposta de "Precisa agendar" nos serviços e nos cortes leva o nome e os minutos de `SERVICES` (era a mesma em 17 FAQPage).
- **Perguntas das páginas de corte e das locais (rodada 21):** resposta de FAQ não repete parágrafo da própria página. Nas 9 `/cortes/<id>` saíram "De quanto em quanto tempo retocar o X?" (era o parágrafo da seção de retoque) e "Como pedir o X do jeito que eu quero?" (igual nas 9); no lugar, `GUIA_CORTE[id].pergunta`, a diferença que se busca antes de pedir (degradê x fade, low fade x low taper, mid x low fade, skin fade x degradê comum, militar x buzz cut, V em qualquer altura, tempo até o mullet, social e o taper clássico, americano x social), que também vai no llms-full. A primeira pergunta continua sendo "Onde fazer" (o llms.txt usa a posição). Pergunta sobre a casa (preço, horário, agendar, tempo, onde fica) leva "Barbearia Silverado" na pergunta ou na resposta, e preço sempre por `precoTexto`. O `validar-seo.mjs` avisa resposta de FAQPage igual a um parágrafo visível fora da lista de perguntas e resposta de pergunta da casa sem "Silverado" (`DIST=<pasta> node scripts/validar-seo.mjs` roda contra outro build). /barbearia-em-goiania lista os 12 serviços com link para cada página (`SERVICOS_NA_CIDADE`, `src/pages/Conteudo.tsx`).
- **Lead, título e descrição dos guias (rodadas 10, 17 e 24):** o lead é o que o Google usa no resumo e o que as IAs citam. Molde: começa pelo termo da busca e diz o que é, depois um número (prazo de retoque, centímetros, sessões) e o preço por `precoTexto`, só com fatos que já estão nas seções do guia e sem repetir o primeiro parágrafo delas (semelhança abaixo de 0,5). Nos guias do que a casa não faz, a primeira frase continua sendo o aviso ("A Silverado não faz X: ..."), e a segunda é a definição, nunca um texto sobre o guia ("Este guia explica..."); a descrição diz o que é e termina em "A Silverado não faz." O `validar-seo.mjs` FALHA com "Este guia" no lead de um guia e, desde a rodada 31, AVISA quando o lead de um guia passa de 0,5 de semelhança com o primeiro parágrafo da primeira seção (o mesmo aviso de /servicos e /cortes). Prazo igual em todo o site: o flow leva de 5 a 6 meses saindo de um degradê (guia de como deixar crescer), nunca "alguns meses". `precoSemQuebra` junta também o número ao "mm" e ao "cm" no desenho da página. Título: o termo e o que a página responde ("o que é", "como pedir", "nomes e origem"), nada de ": guia". Nos guias a trilha do JSON-LD vem do h1, então trocar o título não mexe nela. **FAQ não vira mais resultado rico no Google:** o Google parou de mostrar o FAQ como resultado rico para todos os sites em 07/05/2026 (aviso na documentação do FAQPage, segundo o Search Engine Roundtable e o Search Engine Journal). O FAQPage continua válido e fica, porque o Bing, as IAs e o "as pessoas também perguntam" leem as perguntas; para o clique no Google, o que conta é título, descrição e lead.
- **Resposta de "Onde ... em Goiânia?" e repetição no FAQ (rodada 25):** é a resposta que as IAs recortam para "onde fazer X em Goiânia". Até a rodada 24, 27 guias fechavam o FAQ com a constante `ONDE` pura (endereço e horário, o mesmo texto em 27 FAQPage). Molde: `onde(trecho)` em `src/lib/guias.ts`, que dá "Na Barbearia Silverado: <endereço>, na divisa com o Setor Bueno. <trecho> A casa abre <horário>."; o trecho é uma frase com o que a casa faz naquele assunto (como e por quanto, preço por `precoTexto`, minutos de `SERVICES`), só com fatos das seções do guia, sem repetir o lead nem um parágrafo (semelhança do trecho abaixo de 0,5). Nos guias do que a casa não faz, a resposta começa por "A Barbearia Silverado não faz X." e depois vem o `onde(...)` com o que ela faz de mais próximo. A pergunta diz o assunto por extenso ("Onde escolher o corte pelo formato do rosto em Goiânia?", nunca "Onde ter essa conversa?"). As perguntas do `FAQ` levam o nome da casa (menos a do plano). `/perguntas-frequentes` mostra só o `FAQ` (`PERGUNTAS_GERAIS`); as 3 de /servicos ficam em `PERGUNTAS_SERVICOS`. O `validar-seo.mjs` FALHA com duas respostas de FAQPage parecidas na mesma página (semelhança de 0,6 ou mais) e com a mesma resposta de "Onde ... em Goiânia?" em dois guias, e AVISA a mesma resposta de FAQPage em 3 páginas ou mais (a home e /perguntas-frequentes contam como uma).
- **Endereço por extenso clicável e "Onde fazer" dos serviços e cortes (rodada 28):** as respostas continuam escrevendo o caminho por extenso ("barbeariasilverado.com.br/guias/low-taper") para a IA citar, mas na página ele é link: `respostaComLinks` (`src/lib/resposta.tsx`) desenha as respostas de `Respostas` (Conteudo.tsx) e da sanfona da home (Faq.tsx), com o mesmo texto visível e `cls.link`; na sanfona fechada o link tem `tabindex="-1"`. FAQPage, llms.txt e llms-full.txt seguem com o texto puro. Nos 12 serviços e nos 9 cortes, a resposta de "Onde fazer ... em Goiânia?" é "Na Barbearia Silverado: <endereço>, na divisa com o Setor Bueno. <miolo> A casa abre <horário>.", com o miolo em `ONDE_SERVICO` e em `GUIA_CORTE[id].onde` (`src/lib/paginas.ts`): como aquele serviço ou corte sai na casa e por quanto, só com fatos da própria página. O `validar-seo.mjs` FALHA com endereço por extenso fora de um `<a>`, com link cujo href não é o caminho escrito ou não está no sitemap, e com dois miolos de "Onde fazer" de /servicos e /cortes com semelhança de 0,6 ou mais; o aviso de resposta repetida vale a partir de 2 páginas.
- **Respostas das páginas locais e nomes do degradê (rodada 32):** em /barbearia-em-goiania, /como-chegar e /sobre-a-barbearia toda resposta do FAQPage diz "Silverado" (e, quando cabe, o bairro, Goiânia e o preço), mesmo quando a pergunta já diz, porque a IA cita a resposta sozinha; o `validar-seo.mjs` AVISA a resposta sem o nome nessas três páginas. "Disfarce" e "degradê navalhado" são os nomes que as pessoas usam: o guia de tipos de degradê explica os dois, e /cortes/skin-fade diz que na casa a base sai no zero da máquina ou na navalha, como for combinado (pendência do Lucas; nunca só navalha). O `llms.txt` tem as perguntas de barba, corte e barba, como agendar e bairros vizinhos.
- **Velocidade (CLS e LCP):** `node scripts/medir-cls.mjs` mede no ar (celular com CPU 4x e 4G lento, e computador); `node scripts/medir-cls.mjs http://localhost:4173` mede o build local (`npx vite preview --port 4173`). No Git Bash, rode com `MSYS_NO_PATHCONV=1` quando passar caminhos (`/cortes`). Meta: CLS abaixo de 0,05 e LCP abaixo de 2,5 s nas internas. As páginas internas esperam o arquivo da página (`src/pages/carregar.ts`) antes da primeira montagem; montar sem ele deixava o rodapé no topo e dava CLS de ~1,0.
- **Peso do app e das imagens (rodada 15):** o app (`src/iniciar.tsx` e o que ele importa) usa as rotas de `src/lib/rotas-app.ts`, que vêm prontas do build (módulo virtual `virtual:silverado-rotas` no `vite.config.ts`), e nunca `src/lib/routes.ts`: este importa `guias.ts` e `paginas.ts`, e o texto inteiro ia no `iniciar.js` de toda visita (470 kB; sem ele, 294 kB, 76 kB comprimido). O `validar-seo.mjs` barra o `iniciar-*.js` acima de 350 kB ou com texto de guia. Imagens: o AVIF tem qualidade própria em `scripts/optimize-images.mjs` (cortes 52, livres 50, fotos da casa e produtos 48, textura 30) e precisa sair abaixo de 90% do WebP, sem perder mais de 0,5 dB de PSNR para ele; o script e o `validar-seo.mjs` conferem. `/favicon.ico` e `/favicon-48.png` saem de `node scripts/favicon-ico.mjs` (rodar só se o `favicon.svg` mudar; o `npm run og` é antigo e regrava o manifest e o robots com texto velho).

## O que só a barbearia pode fazer (pesa mais que o site)

### Agora

1. **Perfil da Empresa no Google (Google Meu Negócio).**
   - Categoria principal "Barbearia". Adicionais: "Salão de cabeleireiro masculino" e "Serviço de barbearia".
   - Horário igual ao do site.
   - Link do site com UTM, para o painel separar quem vem do perfil:
     `https://barbeariasilverado.com.br/?utm_source=google&utm_medium=organic&utm_campaign=perfil-google`
   - Link de agendamento: `https://barbeariasilverado.com.br/agendar?utm_source=google&utm_medium=organic&utm_campaign=perfil-google-agendar`
2. **Serviços e produtos no Perfil**, com os mesmos nomes e preços do site.
3. **Bing Places e Bing Webmaster Tools.** Importam do Google em minutos. O Bing alimenta o ChatGPT e o Copilot.
4. **Apple Business Connect** (Mapas do iPhone).

### Toda semana

- **Pedir avaliação no Google depois do corte.** Um link curto no WhatsApp, e responder todas as avaliações.
  - Avaliação com o serviço e o bairro no texto ("degradê no Jardim América") é o que mais pesa no Maps.
- **Fotos novas no Perfil:** cortes, fachada, ambiente.
- **Uma postagem no Perfil.** Pode ser a mesma do Instagram, com link para a página do serviço.

### Ficha para colar em qualquer cadastro

Os mesmos valores do site (`src/lib/business.ts`), letra por letra. Nome, endereço e telefone iguais em todo lugar é o sinal que buscadores e IAs cruzam para saber que é a mesma casa.

- Nome: Barbearia Silverado
- Categoria: Barbearia
- Endereço: Avenida C-4, nº 73, Qd. 490, Lt. 09, Jardim América, Goiânia/GO, CEP 74265-040 (divisa com o Setor Bueno)
- Telefone e WhatsApp: (62) 99857-5858
- Site: `https://barbeariasilverado.com.br/?utm_source=<cadastro>&utm_medium=referral` (ex.: `utm_source=bing`, `apple`, `telelistas`), para o painel mostrar de onde veio
- Horário: segunda a sábado, das 9h às 12h e das 13h às 19h; domingo fechado
- Descrição curta: Barbearia clássica no Jardim América, em Goiânia. Corte na tesoura, degradê, cabelo comprido e barba desenhada na navalha. Você explica o corte que quer e sai com ele. Agendamento pelo WhatsApp.
- Instagram: https://instagram.com/barbeariasilverado

O nome da ficha do Google é "Barbearia Silverado | Setor Bueno". O site já trata isso (alternateName no JSON-LD e a frase "é o mesmo endereço" no llms.txt e em /sobre-a-barbearia). Se o nome mudar, mudar no Google e em `BUSINESS.nomeNoGoogle` juntos, nunca num lugar só.

### Onde cadastrar, por ordem (rodada 4 de SEO, 31/12/2026)

Fora do Google, a busca não acha a Silverado nem pelo nome, nem pelo domínio, nem pelo CNPJ. Os concorrentes aparecem por Booksy, Telelistas, GetNinjas e listas de portal, que são as fontes que Perplexity, Copilot e Claude citam.

1. **Bing Places** (importa do Perfil do Google). O Bing alimenta o ChatGPT e o Copilot, e o ChatGPT já é a origem que mais converte no painel.
2. **Apple Business Connect** (o TXT de verificação já está no DNS). Mapas e Siri no iPhone.
3. **Telelistas**, gratuito, categoria Barbeiros, bairro Jardim América. Em 31/12 a lista "barbeiros em Jardim América, Goiânia" tinha 1 empresa só, e era um salão.
4. **Booksy ou Trinks**, só se o Lucas quiser agenda por lá.
5. **Portais locais** (Mais Goiás, O Popular) já publicaram listas de barbearias de Goiânia: dá para sugerir a casa como pauta, sem promessa de nada.

### Sempre

- **Mesmo nome, endereço e telefone** em todo lugar: Instagram, Google, Bing, Apple, WhatsApp Business.
- **Bio do Instagram com o link do site** com UTM: `?utm_source=instagram&utm_medium=bio`.

## Ideias de próximas páginas

- Equipe: cada barbeiro com foto e especialidade (precisa de nomes e fotos reais).
- Antes e depois por corte (precisa de fotos com autorização).
- Bairros vizinhos: só com conteúdo real (trajeto, referência). Página de bairro vazia é penalizada.
