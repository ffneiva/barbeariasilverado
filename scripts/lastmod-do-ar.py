"""Devolve ao sitemap novo o lastmod do ar nas páginas que não mudaram.

O build (vite.config.ts, lastmodDe) dá a data de cada página pelo último
commit que tocou os arquivos de onde ela tira o texto. Serviços, cortes, home e
páginas fixas dividem business.ts, paginas.ts e Conteudo.tsx: um commit que
muda o texto de UM serviço marca todas essas páginas com a data do dia. Com
deploys quase diários, o sitemap diria que tudo muda todo dia, e o Google
aprende a ignorar um lastmod assim (rodada 29 de SEO, 01/01/2027).

Este script roda no deploy.yml logo depois do scripts/indexnow-mudadas.py, que
já comparou cada página do dist com a do ar (head e main até o rodapé, sem os
nomes com hash). Para cada URL que está nos dois sitemaps e NÃO está na lista
de mudadas, a data do build é trocada pela do ar quando a do ar é mais antiga.
As mudadas e as novas ficam com a data do build, ou com a data do deploy
(horário de Brasília) se o build der uma data mais antiga (a mudança pode ter
vindo de um arquivo fora das fontes do lastmodDe, como seo.ts ou guias.ts).

Guias (/guias/<id>) não mudam aqui: o lastmod deles é o `atualizado` de
guias.ts, a mesma data do Article.dateModified e do article:modified_time no
HTML, e o script só confere que as três batem (avisa se não baterem).

Nunca derruba o deploy: sem a lista de mudadas, sem rede, sem o sitemap no ar
ou com data fora do formato AAAA-MM-DD, avisa, não mexe no que não conferiu e
sai com código 0.

Uso: python3 scripts/lastmod-do-ar.py dist https://barbeariasilverado.com.br /tmp/indexnow-urls.json
"""
import json
import re
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

DATA = re.compile(r'^\d{4}-\d{2}-\d{2}$')
URL = re.compile(r'(<url>\s*<loc>([^<]+)</loc>\s*<lastmod>)([^<]*)(</lastmod>)')


def baixar(url: str) -> str | None:
    pedido = urllib.request.Request(url, headers={'User-Agent': 'silverado-deploy-lastmod'})
    try:
        with urllib.request.urlopen(pedido, timeout=20) as r:
            return r.read().decode('utf-8') if r.status == 200 else None
    except Exception:
        return None


def data_do_guia(dist: Path, site: str, loc: str) -> str | None:
    """dateModified do Article no HTML do guia (None se não achar)."""
    arquivo = dist / loc[len(site):].strip('/') / 'index.html'
    if not arquivo.exists():
        return None
    achado = re.search(r'"dateModified":"(\d{4}-\d{2}-\d{2})', arquivo.read_text(encoding='utf-8'))
    return achado.group(1) if achado else None


def main() -> int:
    if len(sys.argv) != 4:
        print('lastmod: uso: lastmod-do-ar.py <dist> <site> <lista-de-mudadas.json>')
        return 0
    dist, site, lista = Path(sys.argv[1]), sys.argv[2].rstrip('/'), Path(sys.argv[3])
    mapa = dist / 'sitemap.xml'
    if not mapa.exists():
        print('::warning::lastmod: dist/sitemap.xml não existe; nada feito')
        return 0
    if not lista.exists():
        print('::warning::lastmod: sem a lista de mudadas do IndexNow; o sitemap fica com as datas do build')
        return 0
    try:
        mudadas = set(json.loads(lista.read_text(encoding='utf-8')))
    except Exception as erro:
        print(f'::warning::lastmod: lista de mudadas ilegível ({erro}); o sitemap fica com as datas do build')
        return 0
    antigo = baixar(f'{site}/sitemap.xml')
    if antigo is None:
        print('::warning::lastmod: o sitemap no ar não abriu; o sitemap fica com as datas do build')
        return 0
    no_ar = {loc: data for _, loc, data, _ in URL.findall(antigo)}
    hoje = datetime.now(timezone(timedelta(hours=-3))).strftime('%Y-%m-%d')
    contas = {'do ar': 0, 'do build': 0, 'do deploy': 0}

    def trocar(m: re.Match) -> str:
        loc, build = m.group(2), m.group(3)
        if not DATA.match(build):
            print(f'::warning::lastmod: {loc} com data do build fora do formato ({build}); mantida')
            return m.group(0)
        final, chave = build, 'do build'
        if loc.startswith(f'{site}/guias/'):
            html = data_do_guia(dist, site, loc)
            if html != build:
                print(f'::warning::lastmod: {loc} com lastmod {build} e dateModified {html} no HTML')
        elif loc in no_ar and loc not in mudadas:
            ar = no_ar[loc]
            if DATA.match(ar) and ar < build:
                final, chave = ar, 'do ar'
        elif loc in mudadas and build < hoje:
            final, chave = hoje, 'do deploy'
        contas[chave] += 1
        if final != build:
            print(f'lastmod: {loc} {build} -> {final}')
        return f'{m.group(1)}{final}{m.group(4)}'

    novo = URL.sub(trocar, mapa.read_text(encoding='utf-8'))
    with open(mapa, 'w', encoding='utf-8', newline='\n') as saida:
        saida.write(novo)
    print(
        f"lastmod: {contas['do ar']} com a data do ar, {contas['do deploy']} com a data do deploy ({hoje}), "
        f"{contas['do build']} com a data do build"
    )
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as erro:  # nunca derruba o deploy
        print(f'::warning::lastmod: erro inesperado ({erro}); o sitemap pode ter ficado com as datas do build')
        sys.exit(0)
