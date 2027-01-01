"""Lista as URLs que o IndexNow deve receber neste deploy.

Roda ANTES de subir o dist para o S3: compara cada página do sitemap novo
(dist/) com a mesma página no ar. Sai só o que é novo, o que mudou e o que saiu
do sitemap (para o buscador tirar do índice). As orientações do IndexNow e do
Bing pedem isso: reenviar as 65 URLs a cada deploy, mudando ou não, parece envio
repetido (rodada 11 de SEO, 01/01/2027).

"Mudou" é o HTML pré-renderizado diferente no <head> (título, description,
JSON-LD) ou do <main> até o fim do rodapé, tirando os nomes com hash dos
arquivos de /assets/, que trocam a cada build mesmo sem mudar o texto. O menu
do cabeçalho fica de fora: o item aceso sai diferente de um pré-render para
outro sem nada mudar (medido em /agendar). Uma página que não abre no ar conta
como mudada (na dúvida, avisa).

Uso: python3 scripts/indexnow-mudadas.py dist https://barbeariasilverado.com.br saida.json
Sem o sitemap no ar, a lista sai com todas as URLs do sitemap novo.
"""
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ASSET = re.compile(r'/assets/[^"\'\s)>]+')


def normalizar(html: str) -> str:
    cabeca = html[: html.find('</head>')]
    inicio, fim = html.find('<main'), html.rfind('</footer>')
    corpo = html[inicio:fim] if inicio >= 0 and fim > inicio else html[len(cabeca):]
    return ASSET.sub('/assets/*', cabeca + corpo).strip()


def baixar(url: str) -> str | None:
    pedido = urllib.request.Request(url, headers={'User-Agent': 'silverado-deploy-indexnow'})
    try:
        with urllib.request.urlopen(pedido, timeout=20) as r:
            if r.status != 200:
                return None
            return r.read().decode('utf-8')
    except Exception:
        return None


def locs(xml: str) -> list[str]:
    return re.findall(r'<loc>([^<]+)</loc>', xml)


def arquivo(dist: Path, site: str, url: str) -> Path:
    caminho = url[len(site):].strip('/')
    return dist / caminho / 'index.html' if caminho else dist / 'index.html'


def main() -> None:
    dist, site, saida = Path(sys.argv[1]), sys.argv[2].rstrip('/'), sys.argv[3]
    novas = locs((dist / 'sitemap.xml').read_text(encoding='utf-8'))
    antigo = baixar(f'{site}/sitemap.xml')
    if antigo is None:
        print('IndexNow: sitemap no ar não abriu, vão todas as URLs')
        Path(saida).write_text(json.dumps(novas), encoding='utf-8')
        return
    no_ar = set(locs(antigo))

    def mudou(url: str) -> bool:
        if url not in no_ar:
            return True
        local = arquivo(dist, site, url)
        if not local.exists():
            return True
        remoto = baixar(url)
        return remoto is None or normalizar(remoto) != normalizar(local.read_text(encoding='utf-8'))

    with ThreadPoolExecutor(8) as pool:
        marcas = list(pool.map(mudou, novas))
    lista = [u for u, m in zip(novas, marcas) if m] + sorted(no_ar - set(novas))
    for u in lista:
        print(f'IndexNow: {u}')
    print(f'IndexNow: {len(lista)} de {len(novas)} URLs para avisar')
    Path(saida).write_text(json.dumps(lista), encoding='utf-8')


if __name__ == '__main__':
    main()
