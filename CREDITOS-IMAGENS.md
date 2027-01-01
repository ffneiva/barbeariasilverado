# Créditos das imagens

Imagens de terceiros usadas no site, com fonte, autor e licença. Todas foram baixadas e são servidas pelo próprio site (nunca por link direto ao banco). O arquivo original fica em `assets-src/` e as versões otimizadas em `public/images/` (`npm run assets`).

Regras (pedido do Felipe, 31/12/2026):
- Só imagem com licença clara para uso comercial: domínio público, CC0, CC BY, CC BY-SA, licença Unsplash, Pexels ou Pixabay.
- Alt e legenda descrevem a cena de forma genérica. Imagem de terceiros nunca é apresentada como trabalho da Barbearia Silverado ("feito na", "nosso").
- CC BY e CC BY-SA: autor e licença escritos na legenda visível. Domínio público: a legenda diz "Domínio público, via Wikimedia Commons".
- Nada de imagem gerada por IA, de marca de terceiros em destaque ou de outra barbearia identificável.
- `scripts/validar-seo.mjs` barra o build se uma imagem livre (`data-casa="nao"`) não tiver linha aqui.

As fotos de cortes, de clientes e de produtos (`corte-*`, `cliente-*`, `produto-*`) são da própria casa e não entram nesta lista.

## Imagens livres

| Arquivo | Onde aparece | Obra | Autor | Licença | Fonte | Baixada em |
|---|---|---|---|---|---|---|
| `madame-de-pompadour-retrato-boucher-1750` | /guias/pompadour-masculino (De onde vem o nome) | "Marquise de Pompadour at the Toilet-Table", óleo, 1750 (com acréscimos posteriores, segundo o Commons) | François Boucher (1703 a 1770) | Domínio público | https://commons.wikimedia.org/wiki/File:Boucher,_Fran%C3%A7ois_-_Marquise_de_Pompadour_at_the_Toilet-Table.jpg | 31/12/2026 |
| `barbeiro-no-mercado-simonet-1897` | /guias/barbearia-classica (O que define uma barbearia clássica) | "El barbero del zoco", óleo, 1897 | Enrique Simonet (1866 a 1927) | Domínio público | https://commons.wikimedia.org/wiki/File:Enrique_Simonet_-_El_barbero_del_zoco_-_1897.jpg | 31/12/2026 |
| `barbeiro-e-cliente-gravura-1801` | /guias/barba-desenhada (O que é desenhar a barba) | "The Shaver and the Shavee", gravura colorida, 1801 | Charles Bretherton, a partir de desenho de Henry William Bunbury; Wellcome Collection (V0019707) | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) | https://commons.wikimedia.org/wiki/File:A_barber_getting_ready_to_shave_the_face_of_a_seated_custome_Wellcome_V0019707.jpg | 31/12/2026 |
| `henrique-viii-e-os-barbeiros-cirurgioes-holbein-1543` | /guias/historia-da-barbearia (O barbeiro-cirurgião) | "Henry VIII and the Barber Surgeons", painel começado por volta de 1543, com acréscimos em meados do século 16 e no século 17 (segundo o Commons) | Hans Holbein, o Jovem (1497 a 1543), com acréscimos de outros pintores, entre eles Richard Greenbury | Domínio público (PD-Art, PD-old-100) | https://commons.wikimedia.org/wiki/File:Henry_VIII_and_the_Barber_Surgeons,_by_Hans_Holbein_the_Younger,_Richard_Greenbury,_and_others.jpg | 31/12/2026 |
| `poste-de-barbeiro-listrado` | /guias/historia-da-barbearia (O poste listrado) | "Barber's pole", objeto 615460 do acervo, foto do museu | Auckland War Memorial Museum (Auckland Museum) | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) | https://commons.wikimedia.org/wiki/File:Barber%27s_pole_(AM_615460).jpg | 31/12/2026 |
| `afiacao-da-navalha-na-pedra-ilustracao-1895` | /guias/historia-da-barbearia (A navalha e o aparelho de barbear) | Ilustração da página 20 do livro "Essay on barbers' razors, razor hones, razor strops and razor honing", 1895 (Library of Congress, digitalizado pelo Internet Archive) | Napoleon Le Blanc (autor do livro); ilustrador não identificado | Sem restrição de direitos conhecida (Flickr Commons, https://www.flickr.com/commons/usage/); obra publicada nos EUA em 1895 | https://commons.wikimedia.org/wiki/File:Image_from_page_20_of_%22Essay_on_barbers%27_razors,_razor_hones,_razor_strops_and_razor_honing_..%22_(1895)_(14581593297).jpg | 31/12/2026 |
| `autorretrato-van-dyck-girassol-1633` | /guias/tipos-de-barba (Cavanhaque e as variações) | "Self-portrait with a Sunflower" (autorretrato com girassol), óleo, depois de 1633 | Anthony van Dyck (1599 a 1641) | Domínio público | https://commons.wikimedia.org/wiki/File:Anthony_van_Dyck_-_Self-portrait_with_a_Sunflower.jpg | 01/01/2027 |

Alterações feitas: todas foram reduzidas para a largura do site (1280 e 640 px) e convertidas para AVIF, WebP e JPEG. A gravura da Wellcome também passou por uma redução de ruído leve (filtro de mediana) para o arquivo ficar menor. A foto do poste de barbeiro (Auckland Museum) foi recortada embaixo, para tirar as letras cortadas de uma placa da fachada; as outras não foram recortadas.

## Avaliadas e não usadas

- "Barber Shop", Edward Hopper (1931): o Commons marca como domínio público nos EUA, mas no Brasil a obra fica protegida até 70 anos depois da morte do autor (1967), ou seja, até 2037.
- "Elvis Presley Sun Records promo portrait 1954" e "Crew Cut, Jack Kerouac, 1943": a licença da foto é livre, mas são pessoas famosas num site comercial. Ficaram de fora para não parecer associação da imagem delas com a casa.
- "Crew Cut, Semi Short Taper" (USMC): a descrição do arquivo identifica o militar pelo nome. Pessoa identificável num site comercial, fora.
- "Bucharest Barbershop 1842": domínio público, mas o original tem só 650 px de largura.
- "Barbier-1568.png" (Jost Amman, Ständebuch de 1568): domínio público, mas o arquivo tem só 462 px de largura. No lugar entrou o painel de Holbein sobre os barbeiros-cirurgiões (2124 px).
- "Closed straight razor.jpg" (CC BY-SA 3.0): a ilustração de 1895 da afiação na pedra já mostra a navalha no texto sobre ela, sem pedir crédito de compartilhamento pela mesma licença.
