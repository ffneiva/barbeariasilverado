import type { ReactNode } from 'react'
import { ArrowRight, Clock, MapPin, MessageCircle } from 'lucide-react'
import { Button } from '@/components/Button'
import { PageHero } from '@/components/PageHero'
import { Picture } from '@/components/Picture'
import { Reveal } from '@/components/Reveal'
import { BUSINESS, CUTS, GOOGLE_PROFILE, SERVICES, whatsappUrl } from '@/lib/business'
import { cutMessage } from '@/lib/booking'
import { type Figura, medidas } from '@/lib/figuras'
import { GUIAS, GUIAS_DE_CORTE, RELACIONADOS_GUIA } from '@/lib/guias'
import {
  COMO_ESCOLHER,
  HORARIO,
  NAO_FAZ,
  PAGINAS_CORTE,
  PAGINAS_SERVICO,
  PERGUNTAS_CHEGAR,
  PERGUNTAS_CORTES,
  PERGUNTAS_GERAIS,
  PERGUNTAS_GOIANIA,
  PERGUNTAS_SERVICOS,
  PERGUNTAS_SOBRE,
  type Pergunta,
  precoTexto,
} from '@/lib/paginas'
import { cn, precoSemQuebra } from '@/lib/utils'

/**
 * "R$" e o número na mesma linha no lead (no celular o "47" caía sozinho na
 * linha de baixo). Só na hora de desenhar: o texto de guias.ts, o llms.txt e o
 * JSON-LD continuam com espaço comum. Replace por função, nunca por string
 * com "$" (rodada 5: o "$&" colava o #root no HTML). Rodada 10 de SEO.
 * Rodada 16: também nos parágrafos dos guias ("R$ 47" quebrava no corpo do
 * guia do permanente no celular).
 * Rodada 18: o helper foi para src/lib/utils.ts (o FAQ da home usa também).
 */

/**
 * As páginas de conteúdo: serviços, cortes e perguntas frequentes.
 *
 * Existem para a busca: cada serviço e cada corte tem uma URL própria que
 * responde direto o que se pergunta ao Google e às IAs (preço, tempo, onde,
 * horário). Os links são `<a href>` de verdade (o App intercepta e navega sem
 * recarregar), para que robôs sigam a estrutura do site.
 */

const cls = {
  secao: 'pb-16 sm:pb-24',
  link: 'text-steel-200 underline decoration-steel-700 underline-offset-4 transition-colors hover:text-steel-50 hover:decoration-steel-300',
}

/** Perguntas abertas (sem sanfona): o texto visível é o que as IAs citam. */
function Respostas({ itens, titulo = 'Perguntas frequentes' }: { itens: Pergunta[]; titulo?: string }) {
  return (
    <section className={cls.secao} aria-labelledby="perguntas">
      <div className="container-x">
        <h2 id="perguntas" className="text-3xl text-steel-100 sm:text-4xl">
          {titulo}
        </h2>
        <dl className="mt-8 divide-y divide-steel-900 border-y border-steel-900">
          {itens.map((p) => (
            <div key={p.q} className="grid gap-2 py-6 sm:grid-cols-[0.9fr_1.1fr] sm:gap-10">
              <dt className="text-base font-medium text-steel-100 sm:text-lg">{p.q}</dt>
              <dd className="text-sm leading-relaxed text-steel-400 sm:text-base">{precoSemQuebra(p.a)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/** Links no meio do texto: "A, B e C". */
function ListaDeLinks({ itens }: { itens: [string, string][] }) {
  return (
    <>
      {itens.map(([rotulo, href], i) => (
        <span key={href}>
          {i > 0 && (i === itens.length - 1 ? ' e ' : ', ')}
          <a href={href} className={cls.link}>
            {rotulo}
          </a>
        </span>
      ))}
    </>
  )
}

/**
 * Figuras com legenda: o mesmo quadro de foto de /cortes/<id>, no aspecto
 * real da imagem (nada cortado, para o Google Imagens e para quem lê).
 * Retrato fica estreito para não virar uma coluna de tela inteira.
 * `data-casa` separa foto da casa de imagem livre: scripts/validar-seo.mjs
 * confere o texto e o crédito de cada uma.
 */
function Figuras({ itens }: { itens: Figura[] }) {
  const dupla = itens.length > 1
  return (
    <div className={cn('mt-8 grid gap-8', dupla && 'sm:grid-cols-2')}>
      {itens.map((f) => {
        const { aspecto } = medidas(f.imagem)
        const retrato = aspecto < 1.1
        return (
          <figure
            key={f.imagem}
            data-casa={f.casa ? 'sim' : 'nao'}
            data-imagem={f.imagem}
            className={retrato ? 'max-w-sm' : 'max-w-2xl'}
          >
            <div className="relative overflow-hidden bg-steel-900" style={{ aspectRatio: aspecto }}>
              <Picture
                name={f.imagem}
                alt={f.alt}
                className="h-full w-full"
                sizes={
                  dupla
                    ? '(min-width: 1024px) 340px, (min-width: 640px) 50vw, 100vw'
                    : retrato
                      ? '(min-width: 640px) 384px, 100vw'
                      : '(min-width: 1024px) 672px, 100vw'
                }
              />
            </div>
            <figcaption className="mt-3 text-sm leading-relaxed text-steel-400">{f.legenda}</figcaption>
          </figure>
        )
      })}
    </div>
  )
}

function Chamada({ mensagem }: { mensagem: string }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button href={whatsappUrl(mensagem)} size="lg" magnetic={false}>
        <MessageCircle className="h-4 w-4" strokeWidth={1.6} />
        Chamar no WhatsApp
      </Button>
      <Button href="/agendar" variant="outline" size="lg" magnetic={false} external={false}>
        Escolher dia e horário
      </Button>
    </div>
  )
}

function Trilha({ itens }: { itens: [string, string?][] }) {
  return (
    <nav aria-label="Você está em" className="container-x pt-28 sm:pt-32">
      <ol className="flex flex-wrap items-center gap-2 font-mono text-[0.65rem] tracking-[0.2em] text-steel-600 uppercase">
        {itens.map(([nome, href], i) => (
          <li key={nome} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {href ? (
              <a href={href} className="transition-colors hover:text-steel-200">
                {nome}
              </a>
            ) : (
              <span className="text-steel-400">{nome}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

// ── Serviços ────────────────────────────────────────────────────────────────

/**
 * Rodada 21: o lead dizia "Selagem e botox variam com o comprimento do
 * cabelo", mas desde 06/12/2026 o botox tem preço fechado (R$ 80) e só a
 * selagem é "a partir de". A frase agora sai de SERVICES (fromPrice).
 */
const VARIAM = SERVICES.filter((s) => s.fromPrice).map((s) => s.id)
const TEXTO_PRECO_VARIA =
  VARIAM.join() === 'selagem'
    ? 'Só a selagem varia com o comprimento do cabelo, e o valor é combinado antes de começar.'
    : 'Os serviços "a partir de" variam com o comprimento do cabelo, e o valor é combinado antes de começar.'

export function Servicos() {
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Serviços']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Jardim América, Goiânia"
        title="Serviços e preços"
        lead={precoSemQuebra(
          `Tabela de preços da Barbearia Silverado, no Jardim América, em Goiânia: corte ${precoTexto(SERVICES[0])} em qualquer modelo, com preço fechado, igual ao da parede. ${TEXTO_PRECO_VARIA}`,
        )}
      >
        <Chamada mensagem="Olá! Queria agendar um horário na Silverado." />
      </PageHero>
      <section className={cls.secao}>
        <ul className="container-x grid gap-px border border-steel-900 bg-steel-900 sm:grid-cols-2 lg:grid-cols-3">
          {PAGINAS_SERVICO.map(({ servico: s, path }) => (
            <li key={s.id} className="bg-void">
              <a href={path} className="group flex h-full flex-col gap-3 p-6 transition-colors hover:bg-white/[0.03] sm:p-7">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-display text-2xl text-steel-100 uppercase">{s.name}</span>
                  <span className="font-display text-xl whitespace-nowrap text-steel-300">{precoTexto(s)}</span>
                </span>
                <span className="text-sm leading-relaxed text-steel-400">{s.description}</span>
                <span className="mt-auto flex items-center justify-between pt-2 font-mono text-[0.65rem] tracking-[0.2em] text-steel-600 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3 w-3" strokeWidth={1.5} /> {s.minutes} min
                  </span>
                  <span className="flex items-center gap-1.5 transition-colors group-hover:text-steel-200">
                    Ver detalhes <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <Respostas itens={PERGUNTAS_SERVICOS} titulo="Antes de vir" />
    </main>
  )
}

export function Servico({ path }: { path: string }) {
  const p = PAGINAS_SERVICO.find((x) => x.path === path)
  if (!p) return null
  const s = p.servico
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Serviços', '/servicos'], [s.name]]} />
      <PageHero compacto eyebrow={`${BUSINESS.shortName} · ${BUSINESS.address.district}, Goiânia`} title={p.h1} lead={precoSemQuebra(p.lead)}>
        <dl className="mb-8 flex flex-wrap gap-x-10 gap-y-4">
          <div>
            <dt className="label-mono">Preço</dt>
            <dd className="mt-1 font-display text-4xl text-steel-100">{precoTexto(s)}</dd>
          </div>
          <div>
            <dt className="label-mono">Duração média</dt>
            <dd className="mt-1 font-display text-4xl text-steel-100">{s.minutes} min</dd>
          </div>
        </dl>
        <Chamada mensagem={`Olá! Queria agendar ${s.name.toLowerCase()} na Silverado.`} />
      </PageHero>

      <section className={cls.secao}>
        <div className="container-x grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16">
          <Reveal>
            <h2 className="text-3xl text-steel-100 sm:text-4xl">Como é feito</h2>
            <p className="mt-5 max-w-2xl leading-relaxed text-steel-300">{p.detalhe}</p>
            {s.id === 'corte' && (
              <p className="mt-5 max-w-2xl leading-relaxed text-steel-400">
                Modelos mais pedidos:{' '}
                {CUTS.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && ', '}
                    <a href={`/cortes/${c.id}`} className={cls.link}>
                      {c.name}
                    </a>
                  </span>
                ))}
                .
              </p>
            )}
            {p.guias.length > 0 && (
              <p className="mt-5 max-w-2xl leading-relaxed text-steel-400">
                Para ler antes de vir: <ListaDeLinks itens={p.guias} />.
              </p>
            )}
            {p.figura && <Figuras itens={[p.figura]} />}
          </Reveal>
          <Reveal delay={0.1} className="border border-steel-900 p-6">
            <span className="label-mono">Endereço</span>
            <p className="mt-3 flex gap-2.5 text-sm leading-relaxed text-steel-300">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                {BUSINESS.address.street}
                <br />
                {BUSINESS.address.district}, {BUSINESS.address.city}/{BUSINESS.address.state}
              </span>
            </p>
            <a href={BUSINESS.mapsLink} target="_blank" rel="noopener noreferrer" className={`mt-4 inline-block text-sm ${cls.link}`}>
              Abrir no Google Maps
            </a>
          </Reveal>
        </div>
      </section>

      <Respostas itens={p.perguntas} />

      {p.relacionados.length > 0 && (
        <section className={cls.secao}>
          <div className="container-x">
            <h2 className="text-2xl text-steel-100 sm:text-3xl">Também na Silverado</h2>
            <ul className="mt-6 flex flex-wrap gap-3">
              {p.relacionados.map((o) => (
                <li key={o.id}>
                  <a
                    href={`/servicos/${o.id}`}
                    className="inline-flex items-center gap-2 rounded-full border border-steel-800 px-5 py-2.5 text-sm text-steel-300 transition-colors hover:border-steel-500 hover:text-steel-100"
                  >
                    {o.name} · {precoTexto(o)}
                  </a>
                </li>
              ))}
              <li>
                <a href="/servicos" className="inline-flex px-2 py-2.5 text-sm text-steel-500 transition-colors hover:text-steel-200">
                  Todos os serviços →
                </a>
              </li>
            </ul>
          </div>
        </section>
      )}
    </main>
  )
}

// ── Cortes ──────────────────────────────────────────────────────────────────

export function Cortes() {
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Cortes']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Jardim América, Goiânia"
        title="Tipos de corte masculino"
        lead={precoSemQuebra(`Os tipos de corte masculino, com nome e foto de corte feito na casa: o que é cada um, para quem combina e de quanto em quanto tempo retocar. Na Silverado, em Goiânia, qualquer um deles sai pelo preço do corte, ${precoTexto(SERVICES[0])}, com o contorno terminado na navalha.`)}
      >
        <Chamada mensagem="Olá! Queria agendar um corte na Silverado." />
      </PageHero>
      <section className={cls.secao}>
        <ul className="container-x grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PAGINAS_CORTE.map(({ corte: c, path }) => (
            <li key={c.id}>
              <a href={path} className="group block">
                <div className="relative aspect-3/4 overflow-hidden bg-steel-900">
                  <Picture
                    name={c.image}
                    alt={c.alt}
                    className="h-full w-full transition-transform duration-700 group-hover:scale-[1.03]"
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  />
                </div>
                <h2 className="mt-4 text-2xl text-steel-100">{c.name}</h2>
                <p className="mt-1 text-sm leading-relaxed text-steel-400">{c.blurb}</p>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className={cls.secao} aria-labelledby="escolher">
        <div className="container-x">
          <h2 id="escolher" className="text-3xl text-steel-100 sm:text-4xl">
            Como escolher
          </h2>
          <div className="mt-8 grid gap-x-12 gap-y-8 border-t border-steel-900 pt-8 lg:grid-cols-3">
            {COMO_ESCOLHER.map((b) => (
              <div key={b.titulo}>
                <h3 className="text-lg font-medium text-steel-100">{b.titulo}</h3>
                <p className="mt-3 text-sm leading-relaxed text-steel-400 sm:text-base">{b.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className={cls.secao} aria-labelledby="guias">
        <div className="container-x">
          <h2 id="guias" className="text-3xl text-steel-100 sm:text-4xl">
            Para ir mais fundo
          </h2>
          <ListaGuias ids={GUIAS_DE_CORTE} />
          <p className="mt-8 text-sm leading-relaxed text-steel-400 sm:text-base">
            A lista completa está em{' '}
            <a href="/guias" className={cls.link}>
              todos os guias
            </a>
            .
          </p>
        </div>
      </section>
      <Respostas itens={PERGUNTAS_CORTES} titulo="Dúvidas de quem está escolhendo" />
    </main>
  )
}

export function Corte({ path }: { path: string }) {
  const p = PAGINAS_CORTE.find((x) => x.path === path)
  if (!p) return null
  const c = p.corte
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Cortes', '/cortes'], [c.name]]} />
      <PageHero compacto eyebrow={`${c.family} · ${BUSINESS.shortName}, Goiânia`} title={p.h1} lead={precoSemQuebra(p.lead)} showStatus={false}>
        <Chamada mensagem={cutMessage(c.name)} />
      </PageHero>
      <section className={cls.secao}>
        <div className="container-x grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16">
          <div className="relative aspect-3/4 overflow-hidden bg-steel-900">
            <Picture
              name={c.image}
              alt={c.alt}
              className="h-full w-full"
              sizes="(min-width: 1024px) 45vw, 100vw"
              priority
            />
          </div>
          <div>
            <h2 className="text-3xl text-steel-100 sm:text-4xl">O que é o {c.name}</h2>
            <p className="mt-5 leading-relaxed text-steel-300">{p.guia.oque}</p>
            <h2 className="mt-10 text-2xl text-steel-100">Para quem combina</h2>
            <p className="mt-3 leading-relaxed text-steel-400">{p.guia.combina}</p>
            <h2 className="mt-10 text-2xl text-steel-100">De quanto em quanto tempo retocar</h2>
            <p className="mt-3 leading-relaxed text-steel-400">{p.guia.manutencao}</p>
            <h2 className="mt-10 text-2xl text-steel-100">Como pedir o {c.name}</h2>
            <p className="mt-3 leading-relaxed text-steel-400">
              {p.guia.pedir} Uma foto de referência resolve o resto: o barbeiro confere o formato do rosto e o tipo
              de cabelo antes de começar e termina o contorno e a nuca na navalha. Preço do corte:{' '}
              <a href="/servicos/corte" className={cls.link}>
                {precoTexto(SERVICES[0])}
              </a>
              . Veja <a href="/barbearia-em-goiania" className={cls.link}>onde a barbearia fica em Goiânia</a>.
              {p.guias.length > 0 && (
                <>
                  {' '}
                  Mais detalhes {p.guias.length > 1 ? 'nos guias' : 'no guia'} <ListaDeLinks itens={p.guias} />.
                </>
              )}
            </p>
            <h2 className="mt-12 text-2xl text-steel-100">Outros cortes</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {CUTS.filter((o) => o.id !== c.id).map((o) => (
                <li key={o.id}>
                  <a
                    href={`/cortes/${o.id}`}
                    className="inline-flex rounded-full border border-steel-800 px-4 py-2 text-sm text-steel-300 transition-colors hover:border-steel-500 hover:text-steel-100"
                  >
                    {o.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <Respostas itens={p.perguntas} />
    </main>
  )
}

// ── Perguntas ───────────────────────────────────────────────────────────────

export function Perguntas() {
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Perguntas frequentes']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Jardim América, Goiânia"
        title="Perguntas frequentes"
        lead="Preço, horário, agendamento, pagamento e o que a casa faz (e não faz), em respostas curtas."
      >
        <Chamada mensagem="Olá! Tenho uma dúvida sobre a Silverado." />
      </PageHero>
      <Respostas itens={PERGUNTAS_GERAIS} titulo="Respostas" />
      <section className={cls.secao}>
        <p className="container-x text-sm text-steel-500">
          Veja também a <a href="/servicos" className={cls.link}>tabela de serviços</a>, os{' '}
          <a href="/cortes" className={cls.link}>modelos de corte</a> e quem é a casa, em{' '}
          <a href="/sobre-a-barbearia" className={cls.link}>sobre a barbearia</a>.
        </p>
      </section>
    </main>
  )
}

// ── Como chegar ─────────────────────────────────────────────────────────────

/**
 * Página de referência: quem procura "barbearia perto da Videira Bueno" ou
 * "barbearia no Setor Bueno" não digita Jardim América, e a casa fica a 300 m.
 */
export function ComoChegar() {
  const passos = [
    {
      titulo: 'Vindo do Setor Bueno',
      texto:
        'Siga a Avenida T-7 no sentido do Jardim América. Depois da Igreja Videira Bueno a avenida muda de nome para C-4, e a barbearia aparece cerca de 300 metros adiante, no número 73.',
    },
    {
      titulo: 'A pé, da Videira Bueno',
      texto:
        'São uns 4 minutos de caminhada, sem sair da mesma avenida. A barbearia abre de segunda a sábado.',
    },
    {
      titulo: 'Vindo do Jardim América',
      texto:
        'A Avenida C-4 corta o bairro. A barbearia fica na Quadra 490, Lote 09, no trecho encostado no Setor Bueno.',
    },
    // Rotas de carro do OpenStreetMap (OSRM), medidas em 31/12/2026 do centro
    // de cada bairro: só a distância arredondada e as avenidas principais.
    {
      titulo: 'Vindo da Nova Suíça',
      texto:
        'São cerca de 3 km de carro, quase todos pela Avenida C-233. No fim, ruas do Jardim América levam até a barbearia, na Avenida C-4.',
    },
    {
      titulo: 'Vindo do Setor Oeste',
      texto:
        'São cerca de 4 km de carro. A rota do mapa passa pela Avenida Perimetral e segue cerca de 1 km pela Avenida T-6 até chegar à Avenida C-4.',
    },
    {
      titulo: 'Vindo do Marista',
      texto:
        'São cerca de 5 km de carro. A rota do mapa segue pela Avenida T-9 e depois pelas Avenidas C-197 e C-198, no Jardim América, até a barbearia.',
    },
  ]
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Como chegar']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Jardim América e Setor Bueno, Goiânia"
        title="Barbearia perto do Setor Bueno e da Videira"
        lead="A Silverado fica na Avenida C-4, nº 73, na divisa do Jardim América com o Setor Bueno, a cerca de 300 metros da Igreja Videira Bueno."
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button href={BUSINESS.mapsLink} size="lg" magnetic={false}>
            <MapPin className="h-4 w-4" strokeWidth={1.6} />
            Abrir a rota no mapa
          </Button>
          <Button href="/agendar" variant="outline" size="lg" magnetic={false} external={false}>
            Escolher dia e horário
          </Button>
        </div>
      </PageHero>
      <section className={cls.secao}>
        <ul className="container-x grid gap-px border border-steel-900 bg-steel-900 lg:grid-cols-3">
          {passos.map((p) => (
            <li key={p.titulo} className="bg-void p-6 sm:p-7">
              <h2 className="font-display text-2xl text-steel-100 uppercase">{p.titulo}</h2>
              <p className="mt-3 text-sm leading-relaxed text-steel-400 sm:text-base">{p.texto}</p>
            </li>
          ))}
        </ul>
        <p className="container-x mt-8 text-sm leading-relaxed text-steel-500">
          Endereço completo: {BUSINESS.address.street}, {BUSINESS.address.district}, {BUSINESS.address.city}/
          {BUSINESS.address.state}. As distâncias são da rota de carro no OpenStreetMap, do centro de cada bairro,
          sem contar o trânsito. Veja também a <a href="/servicos" className={cls.link}>tabela de serviços</a> e os{' '}
          <a href="/cortes" className={cls.link}>modelos de corte</a>.
        </p>
      </section>
      <Respostas itens={PERGUNTAS_CHEGAR} titulo="Antes de sair de casa" />
    </main>
  )
}

// ── Em Goiânia ──────────────────────────────────────────────────────────────

/**
 * Página da cidade. Quem pergunta "onde cortar cabelo em Goiânia" não cita
 * bairro; esta página responde no nível da cidade, com o que a casa faz.
 */
/**
 * "O que a casa faz" da página da cidade, cada serviço com link para a página
 * dele (rodada 21 de SEO): antes a lista era texto corrido, sem caminho para
 * os serviços que geram contato pelo Google de Goiânia (selagem, botox,
 * pintura). Caminho sempre de PAGINAS_SERVICO; o build falha se faltar um.
 */
const SERVICOS_NA_CIDADE: [string, string][] = (
  [
    ['Corte masculino em todos os modelos', 'corte'],
    ['barba', 'barba'],
    ['corte e barba', 'corte-barba'],
    ['acabamento pezinho', 'pezinho'],
    ['sobrancelha', 'sobrancelha'],
    ['pintura de barba', 'pintura-barba'],
    ['pintura de cabelo', 'pintura-cabelo'],
    ['as duas juntas', 'pintura-barba-cabelo'],
    ['hidratação', 'hidratacao'],
    ['selagem ou progressiva', 'selagem'],
    ['botox capilar', 'botox'],
    ['depilação de nariz e orelha', 'depilacao'],
  ] as const
).map(([rotulo, id]) => {
  const pagina = PAGINAS_SERVICO.find((p) => p.servico.id === id)
  if (!pagina) throw new Error(`serviço sem página: ${id}`)
  return [rotulo, pagina.path]
})

export function EmGoiania() {
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Barbearia em Goiânia']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Goiânia"
        title="Onde cortar cabelo masculino em Goiânia"
        lead={`Na Barbearia Silverado, na Avenida C-4, nº 73, divisa do Jardim América com o Setor Bueno. Corte ${precoTexto(SERVICES[0])}, de segunda a sábado, com o contorno terminado na navalha.`}
      >
        <Chamada mensagem="Olá! Queria agendar um corte na Silverado." />
      </PageHero>
      <section className={cls.secao}>
        <div className="container-x grid gap-x-16 gap-y-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl text-steel-100 sm:text-4xl">O que a casa faz</h2>
            <p className="mt-5 leading-relaxed text-steel-300">
              {SERVICOS_NA_CIDADE.map(([rotulo, path], i) => (
                <span key={path}>
                  {i === 0 ? '' : i === SERVICOS_NA_CIDADE.length - 1 ? ' e ' : rotulo === 'as duas juntas' ? ' ou ' : ', '}
                  <a href={path} className={cls.link}>
                    {rotulo}
                  </a>
                </span>
              ))}
              . A <a href="/servicos" className={cls.link}>tabela de serviços</a> tem o preço e a duração de cada um.
            </p>
            <ul className="mt-6 divide-y divide-steel-900 border-y border-steel-900">
              {PAGINAS_CORTE.map(({ corte: c, path }) => (
                <li key={c.id}>
                  <a href={path} className="group flex items-baseline justify-between gap-6 py-3">
                    <span className="text-steel-100 transition-colors group-hover:text-steel-50">{c.name}</span>
                    <span className="text-right text-sm text-steel-500">{c.family}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-3xl text-steel-100 sm:text-4xl">Como é o atendimento</h2>
            <p className="mt-5 leading-relaxed text-steel-300">
              Você chega com a foto de referência ou só com a ideia. O barbeiro escuta, confere o formato do rosto e
              o tipo de cabelo e só então começa. O corte termina quando bate com o que foi combinado, e o contorno
              e a nuca são fechados na navalha.
            </p>
            <h2 className="mt-12 text-2xl text-steel-100">Onde fica</h2>
            <p className="mt-3 leading-relaxed text-steel-400">
              {BUSINESS.address.street}, {BUSINESS.address.district}, {BUSINESS.address.city}/{BUSINESS.address.state}.
              É a continuação da Avenida T-7, a cerca de 300 metros da Igreja Videira Bueno. O caminho está em{' '}
              <a href="/como-chegar" className={cls.link}>como chegar</a>.
            </p>
            <h2 className="mt-12 text-2xl text-steel-100">Tesoura e barba</h2>
            <p className="mt-3 leading-relaxed text-steel-400">
              São o forte da casa. Os guias de <a href="/guias/corte-na-tesoura" className={cls.link}>corte na tesoura</a>,{' '}
              <a href="/guias/cabelo-longo-masculino" className={cls.link}>cabelo longo masculino</a> e{' '}
              <a href="/guias/barba-desenhada" className={cls.link}>barba desenhada</a> explicam como a casa trabalha.
              Quem atende e o que a casa não faz estão em{' '}
              <a href="/sobre-a-barbearia" className={cls.link}>sobre a barbearia</a>.
            </p>
            <h2 className="mt-12 text-2xl text-steel-100">Ainda escolhendo o corte</h2>
            <p className="mt-3 leading-relaxed text-steel-400">
              A página de <a href="/cortes" className={cls.link}>tipos de corte masculino</a> mostra cada corte com
              foto de corte feito na casa, e o guia de{' '}
              <a href="/guias/tipos-de-degrade" className={cls.link}>tipos de degradê</a> explica a diferença entre
              low, mid e skin fade e qual dura mais.
            </p>
          </div>
        </div>
      </section>
      <Respostas itens={PERGUNTAS_GOIANIA} titulo="Perguntas de quem procura barbearia em Goiânia" />
    </main>
  )
}

// ── Sobre ───────────────────────────────────────────────────────────────────

/**
 * A ficha da casa num lugar só: quem é, quem atende, o que faz, o que não faz
 * e os dados de contato. É a página que um assistente de IA (ChatGPT,
 * Perplexity, Copilot) cita quando alguém pergunta "o que é a Barbearia
 * Silverado". Por isso o primeiro parágrafo se sustenta sozinho, em terceira
 * pessoa e com o nome da casa, e tudo sai de business.ts e paginas.ts.
 */
export function Sobre() {
  const a = BUSINESS.address
  const endereco = `${a.street}, ${a.district}, ${a.city}/${a.state}, CEP ${a.zip}`
  const dados: [string, ReactNode][] = [
    ['Nome', BUSINESS.name],
    [
      'No Google Maps',
      <>
        Aparece como{' '}
        <a href={GOOGLE_PROFILE} target="_blank" rel="noopener noreferrer" className={cls.link}>
          {BUSINESS.nomeNoGoogle}
        </a>
        : é o mesmo endereço, na divisa do Jardim América com o Setor Bueno.
      </>,
    ],
    ['Endereço', `${endereco}. Na divisa com o Setor Bueno, na continuação da Avenida T-7.`],
    [
      'Telefone e WhatsApp',
      <a href={whatsappUrl('Olá! Vim pelo site da Silverado.')} target="_blank" rel="noopener noreferrer" className={cls.link}>
        {BUSINESS.phoneDisplay}
      </a>,
    ],
    ['Horário', `Abre ${HORARIO}.`],
    [
      'Agendamento',
      <>
        Pelo WhatsApp ou na página{' '}
        <a href="/agendar" className={cls.link}>
          agendar
        </a>
        . Sem hora marcada também dá: é chegar e fazer o encaixe.
      </>,
    ],
    ['Pagamento', 'Pix, dinheiro e cartões de débito e crédito.'],
    ['Crianças', 'Atende. Avise ao agendar.'],
    [
      'Instagram',
      <a href={BUSINESS.instagram} target="_blank" rel="noopener noreferrer" className={cls.link}>
        {BUSINESS.instagramHandle}
      </a>,
    ],
    ['E-mail', BUSINESS.email],
    ['Razão social', `${BUSINESS.legal.razaoSocial}, CNPJ ${BUSINESS.legal.cnpj} (${BUSINESS.legal.regime}).`],
  ]

  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Sobre a barbearia']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Jardim América, Goiânia"
        title="Sobre a Barbearia Silverado"
        lead="Barbearia clássica na Avenida C-4, nº 73, Jardim América, Goiânia, na divisa com o Setor Bueno. O dono e barbeiro é o Lucas, e o forte da casa é tesoura, cabelo comprido, cortes clássicos e barba desenhada na navalha."
      >
        <Chamada mensagem="Olá! Queria agendar um horário na Silverado." />
      </PageHero>

      <section className={cls.secao}>
        <div className="container-x grid gap-x-16 gap-y-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl text-steel-100 sm:text-4xl">Em poucas palavras</h2>
            <p className="mt-5 leading-relaxed text-steel-300">
              A {BUSINESS.name} é uma barbearia clássica na {a.street}, {a.district}, {a.city}/{a.state}, na divisa
              com o Setor Bueno. O barbeiro e dono é o Lucas. O forte da casa é o corte na tesoura, o cabelo médio e
              comprido, os cortes clássicos e a barba desenhada na navalha, e o degradê sai todos os dias. O corte
              custa {precoTexto(SERVICES[0])}, a barba R$ 47 e os dois juntos R$ 80. Atende {HORARIO}, com horário
              marcado pelo WhatsApp {BUSINESS.phoneDisplay} ou por encaixe.
            </p>
            <h2 className="mt-12 text-2xl text-steel-100">Quem atende</h2>
            <p className="mt-3 leading-relaxed text-steel-400">
              O Lucas, barbeiro e dono da casa, cresceu dentro de barbearia tradicional e trabalha do mesmo jeito até
              hoje. O atendimento começa pela conversa: você mostra a foto de referência ou explica o que quer, e ele
              confere o formato do rosto e o tipo de cabelo antes de começar. O contorno e a nuca terminam na navalha.
              Os guias de <a href="/guias/corte-na-tesoura" className={cls.link}>corte na tesoura</a> e de{' '}
              <a href="/guias/barbearia-classica" className={cls.link}>barbearia clássica</a> contam como a casa
              trabalha, e o de{' '}
              <a href="/guias/historia-da-barbearia" className={cls.link}>história da barbearia</a> conta de onde vem
              o ofício.
            </p>
          </div>
          <div>
            <h2 className="text-3xl text-steel-100 sm:text-4xl">O que a casa faz</h2>
            <ul className="mt-6 divide-y divide-steel-900 border-y border-steel-900">
              {PAGINAS_SERVICO.map(({ servico: sv, path }) => (
                <li key={sv.id}>
                  <a href={path} className="group flex items-baseline justify-between gap-6 py-3">
                    <span className="text-steel-100 transition-colors group-hover:text-steel-50">{sv.name}</span>
                    <span className="text-right text-sm whitespace-nowrap text-steel-500">{precoTexto(sv)}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 leading-relaxed text-steel-400">
              Cortes com página e foto:{' '}
              <ListaDeLinks itens={PAGINAS_CORTE.map(({ corte: c, path }) => [c.name, path] as [string, string])} />.
              Todos saem pelo preço do corte.
            </p>
          </div>
        </div>
      </section>

      <section className={cls.secao} aria-labelledby="nao-faz">
        <div className="container-x">
          <h2 id="nao-faz" className="text-3xl text-steel-100 sm:text-4xl">
            O que a casa não faz
          </h2>
          <div className="mt-8 grid gap-x-12 gap-y-8 border-t border-steel-900 pt-8 lg:grid-cols-3">
            {NAO_FAZ.map((n) => (
              <div key={n.titulo}>
                <h3 className="text-lg font-medium text-steel-100">{n.titulo}</h3>
                <p className="mt-3 text-sm leading-relaxed text-steel-400 sm:text-base">
                  {n.texto} Mais em{' '}
                  <a href={n.link[1]} className={cls.link}>
                    {n.link[0]}
                  </a>
                  .
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={cls.secao} aria-labelledby="dados">
        <div className="container-x">
          <h2 id="dados" className="text-3xl text-steel-100 sm:text-4xl">
            Dados da casa
          </h2>
          <dl className="mt-8 divide-y divide-steel-900 border-y border-steel-900">
            {dados.map(([rotulo, valor]) => (
              <div key={rotulo} className="grid gap-2 py-4 sm:grid-cols-[0.5fr_1.5fr] sm:gap-10">
                <dt className="text-sm font-medium text-steel-100 sm:text-base">{rotulo}</dt>
                <dd className="text-sm leading-relaxed text-steel-400 sm:text-base">{valor}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-steel-500">
            O caminho no mapa está em <a href="/como-chegar" className={cls.link}>como chegar</a>.
          </p>
        </div>
      </section>

      <Respostas itens={PERGUNTAS_SOBRE} />
    </main>
  )
}

// ── Guias ───────────────────────────────────────────────────────────────────

/** Sem `ids`, todos os guias (/guias); com `ids`, só esses, na ordem dada (/cortes e os relacionados de cada guia). */
function ListaGuias({ ids }: { ids?: string[] }) {
  const itens = ids ? ids.flatMap((id) => GUIAS.filter((g) => g.id === id)) : GUIAS
  return (
    <ul className="mt-8 divide-y divide-steel-900 border-y border-steel-900">
      {itens.map((g) => (
        <li key={g.id}>
          <a href={g.path} className="group grid gap-2 py-6 sm:grid-cols-[0.9fr_1.1fr] sm:gap-10">
            <span className="text-xl text-steel-100 transition-colors group-hover:text-steel-50 sm:text-2xl">
              {g.h1}
            </span>
            <span className="text-sm leading-relaxed text-steel-400 sm:text-base">{precoSemQuebra(g.lead)}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export function Guias() {
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Guias']]} />
      <PageHero
        compacto
        eyebrow="Barbearia Silverado · Goiânia"
        title="Guias de corte, barba e cabelo"
        lead="O que a casa aprendeu na cadeira, por escrito: cortes e degradês, cabelo comprido e cacheado, barba, química, a história do ofício e o que a casa não faz. Para ler antes de escolher o corte e onde fazer."
      >
        <Chamada mensagem="Olá! Queria agendar um horário na Silverado." />
      </PageHero>
      <section className={cls.secao}>
        <div className="container-x">
          <ListaGuias />
        </div>
      </section>
    </main>
  )
}

export function Guia({ path }: { path: string }) {
  const g = GUIAS.find((x) => x.path === path)
  if (!g) return null
  return (
    <main id="conteudo">
      <Trilha itens={[['Início', '/'], ['Guias', '/guias'], [g.h1]]} />
      <PageHero compacto eyebrow="Guia · Barbearia Silverado, Goiânia" title={g.h1} lead={precoSemQuebra(g.lead)}>
        <Chamada mensagem={`Olá! Li o guia "${g.h1}" no site e queria agendar um horário.`} />
      </PageHero>
      <article className={cls.secao}>
        <div className="container-x divide-y divide-steel-900 border-y border-steel-900">
          {g.secoes.map((s) => (
            <section key={s.titulo} className="grid gap-4 py-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <h2 className="text-2xl text-steel-100 sm:text-3xl">{s.titulo}</h2>
              <div className="space-y-4">
                {s.paragrafos.map((p) => (
                  <p key={p} className="leading-relaxed text-steel-300">
                    {precoSemQuebra(p)}
                  </p>
                ))}
                {s.figuras && <Figuras itens={s.figuras} />}
              </div>
            </section>
          ))}
        </div>
        <p className="container-x mt-8 text-sm leading-relaxed text-steel-400 sm:text-base">
          Continue por aqui:{' '}
          {g.links.map(([rotulo, href], i) => (
            <span key={href}>
              {i > 0 && ', '}
              <a href={href} className={cls.link}>
                {rotulo}
              </a>
            </span>
          ))}
          .
        </p>
      </article>
      <Respostas itens={g.perguntas} titulo="Perguntas sobre o assunto" />
      <section className={cls.secao} aria-labelledby="guias-relacionados">
        <div className="container-x">
          <h2 id="guias-relacionados" className="text-3xl text-steel-100 sm:text-4xl">
            Guias relacionados
          </h2>
          <ListaGuias ids={RELACIONADOS_GUIA[g.id] ?? []} />
          <p className="mt-8 text-sm leading-relaxed text-steel-400 sm:text-base">
            A lista completa está em{' '}
            <a href="/guias" className={cls.link}>
              todos os guias
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  )
}
