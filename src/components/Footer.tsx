import { Mail, MapPin } from 'lucide-react'
import { InstagramIcon } from './BrandIcons'
import { Logo } from './Logo'
import { BUSINESS, SCHEDULE_SUMMARY } from '@/lib/business'

/**
 * Links de página de verdade (com href), não âncoras.
 *
 * O `href` importa: é ele que o rastreador do Google segue e que o usuário vê
 * ao passar o mouse. O `preventDefault` mantém a navegação instantânea do
 * cliente, sem recarregar tudo.
 */
const PAGES = [
  { path: '/agendar', label: 'Agendar horário' },
  { path: '/servicos', label: 'Serviços e preços' },
  { path: '/cortes', label: 'Cortes' },
  { path: '/guias', label: 'Guias' },
  { path: '/produtos', label: 'Produtos' },
  { path: '/perguntas-frequentes', label: 'Perguntas frequentes' },
  { path: '/como-chegar', label: 'Como chegar' },
  { path: '/barbearia-em-goiania', label: 'Barbearia em Goiânia' },
  { path: '/sobre-a-barbearia', label: 'Sobre a barbearia' },
]

const NAV = [
  { id: 'manifesto', label: 'A casa' },
  { id: 'agendar', label: 'Agendar' },
  { id: 'servicos', label: 'Serviços' },
  { id: 'cortes', label: 'Cortes' },
  { id: 'depoimentos', label: 'Depoimentos' },
  { id: 'loja', label: 'Produtos' },
  { id: 'duvidas', label: 'Dúvidas' },
  { id: 'localizacao', label: 'Onde estamos' },
]

export function Footer({
  onNavigate,
  onSection,
}: {
  onNavigate: (path: string) => void
  onSection: (id: string) => void
}) {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-steel-900 bg-ink">
      <div className="container-x py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr_1fr_1.1fr]">
          <div>
            <Logo variant="wordmark" className="w-40" />
            <p className="mt-6 max-w-xs text-sm leading-relaxed text-steel-500">
              {BUSINESS.tagline}. Barbearia clássica no Jardim América, em Goiânia: corte na tesoura,
              degradê, cabelo comprido e barba desenhada na navalha.
            </p>
            <div className="mt-6 flex gap-3">
              <a
                href={BUSINESS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram ${BUSINESS.instagramHandle}`}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-steel-800 text-steel-400 transition-colors hover:border-steel-500 hover:text-steel-100"
              >
                <InstagramIcon />
              </a>
              <a
                href={`mailto:${BUSINESS.email}`}
                aria-label={`E-mail ${BUSINESS.email}`}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-steel-800 text-steel-400 transition-colors hover:border-steel-500 hover:text-steel-100"
              >
                <Mail className="h-4 w-4" strokeWidth={1.5} />
              </a>
            </div>
          </div>

          <nav aria-label="Rodapé">
            <span className="label-mono">Navegar</span>
            <ul className="mt-5 space-y-2.5">
              {NAV.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSection(item.id)}
                    className="text-sm text-steel-400 transition-colors hover:text-steel-100"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>

            {/* Páginas próprias: são o destino dos anúncios e, aqui, o link
                interno que o Google segue para descobri-las. */}
            <span className="label-mono mt-7 block">Páginas</span>
            <ul className="mt-4 space-y-2.5">
              {PAGES.map((page) => (
                <li key={page.path}>
                  <a
                    href={page.path}
                    onClick={(e) => {
                      e.preventDefault()
                      onNavigate(page.path)
                    }}
                    className="text-sm text-steel-400 transition-colors hover:text-steel-100"
                  >
                    {page.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <span className="label-mono">Horários</span>
            <ul className="mt-5 space-y-3 text-sm">
              {SCHEDULE_SUMMARY.map((row) => (
                <li key={row.days}>
                  <span className="block text-steel-300">{row.days}</span>
                  <span className="block text-steel-600">
                    {row.hours}
                    {row.lunch && ` · ${row.lunch}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <span className="label-mono">Endereço</span>
            <a
              href={BUSINESS.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex items-start gap-2.5 text-sm text-steel-400 transition-colors hover:text-steel-100"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                {BUSINESS.address.street}
                <br />
                {BUSINESS.address.district}
                <br />
                {BUSINESS.address.city}/{BUSINESS.address.state} · {BUSINESS.address.zip}
              </span>
            </a>
            <a
              href={`tel:+${BUSINESS.whatsapp}`}
              className="mt-4 block font-mono text-sm text-steel-300 transition-colors hover:text-white"
            >
              {BUSINESS.phoneDisplay}
            </a>
          </div>
        </div>

        <div className="hairline my-12" />

        {/* Rodapé legal — MEI exige a identificação do prestador. */}
        <div className="flex flex-col gap-5 text-xs text-steel-600 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-2xl leading-relaxed">
            © {year} {BUSINESS.name}. {BUSINESS.legal.razaoSocial} · CNPJ {BUSINESS.legal.cnpj} ·{' '}
            {BUSINESS.legal.regime}. Todos os direitos reservados.
          </p>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href="/politica-de-privacidade"
              onClick={(e) => {
                e.preventDefault()
                onNavigate('/politica-de-privacidade')
              }}
              className="transition-colors hover:text-steel-300"
            >
              Política de privacidade
            </a>
            <a
              href="https://ffneiva.com.br"
              target="_blank"
              rel="noopener"
              className="transition-colors hover:text-steel-300"
            >
              Desenvolvido por Felipe Neiva
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
