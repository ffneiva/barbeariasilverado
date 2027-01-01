import { useState } from 'react'
import { Mail, Navigation, Phone } from 'lucide-react'
import { InstagramIcon } from '@/components/BrandIcons'
import { Section, SectionHeading } from '@/components/SectionHeading'
import { Reveal } from '@/components/Reveal'
import { Button } from '@/components/Button'
import { OpenBadge } from '@/components/OpenBadge'
import { BUSINESS, SCHEDULE } from '@/lib/business'
import { label, todayIndex } from '@/lib/hours'
import { emPreRender } from '@/lib/prerender'
import { cn } from '@/lib/utils'

/**
 * Onde fica, quando abre e como falar.
 *
 * O mapa é uma IMAGEM (scripts/mapa-estatico.mjs, tiles do OpenStreetMap):
 * aparece na hora, como uma foto. O mapa embutido do Google pesava ~1 MB de
 * JavaScript e demorava a pintar no celular (06/12/2026). Ele continua a um
 * toque: "Mapa interativo" troca a imagem pelo iframe; tocar na imagem abre
 * a rota no app de mapas.
 */
export function Location() {
  // No pré-render nenhum dia é "hoje" (ver lib/prerender).
  const today = emPreRender() ? -1 : todayIndex()
  const [interativo, setInterativo] = useState(false)

  return (
    <Section id="localizacao">
      <div className="container-x">
        <SectionHeading
          eyebrow="08 · Onde estamos"
          title="Jardim América, Goiânia"
          lead="Na Avenida C-4, na divisa com o Setor Bueno: a 300 metros da Igreja Videira Bueno, seguindo a T-7."
        />

        <div className="mt-10 grid gap-3 sm:mt-14 sm:gap-4 lg:grid-cols-[1.15fr_1fr]">
          {/* Mapa */}
          <Reveal className="relative min-h-[22rem] overflow-hidden border border-steel-800 bg-steel-900 lg:min-h-[30rem]">
            {interativo ? (
              <iframe
                title={`Mapa: ${BUSINESS.name}`}
                src={BUSINESS.mapsEmbed}
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                // Dessaturado e com mais contraste para o mapa não brigar com a
                // paleta monocromática do resto da página.
                className="absolute inset-0 h-full w-full grayscale-[0.4] contrast-[1.15] brightness-[0.92]"
              />
            ) : (
              <>
                <a
                  href={BUSINESS.mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir a rota até a ${BUSINESS.name} no app de mapas`}
                  className="absolute inset-0"
                >
                  <picture>
                    <source
                      type="image/webp"
                      srcSet="/images/mapa-720.webp 720w, /images/mapa-1200.webp 1200w"
                      sizes="(min-width: 1024px) 55vw, 100vw"
                    />
                    <img
                      src="/images/mapa.jpg"
                      alt={`Mapa: a ${BUSINESS.name} na Avenida C-4, perto da Igreja Videira Bueno`}
                      loading="lazy"
                      decoding="async"
                      width={1200}
                      height={900}
                      className="h-full w-full object-cover"
                    />
                  </picture>
                </a>
                <button
                  type="button"
                  onClick={() => setInterativo(true)}
                  className="absolute right-3 bottom-3 border border-steel-700 bg-void/85 px-4 py-2.5 font-mono text-[0.65rem] tracking-[0.18em] text-steel-200 uppercase transition-colors hover:border-steel-400 hover:text-steel-50"
                >
                  Mapa interativo
                </button>
                <span className="absolute bottom-3 left-3 bg-void/70 px-1.5 py-0.5 text-[0.6rem] text-steel-400">© OpenStreetMap</span>
              </>
            )}
          </Reveal>

          {/* Ficha */}
          <div data-px="-0.06" data-px-min="1024" className="grid gap-4">
            <Reveal className="border border-steel-800 bg-white/[0.02] p-7 sm:p-8">
              <OpenBadge />

              <address className="mt-6 not-italic">
                <span className="block text-xl leading-snug text-steel-100">{BUSINESS.address.street}</span>
                <span className="mt-1 block text-steel-500">
                  {BUSINESS.address.district} · {BUSINESS.address.city}/{BUSINESS.address.state} ·{' '}
                  CEP {BUSINESS.address.zip}
                </span>
              </address>

              <div className="mt-7 flex flex-wrap gap-3">
                <Button href={BUSINESS.mapsLink} magnetic={false}>
                  <Navigation className="h-4 w-4" strokeWidth={1.6} />
                  Traçar rota
                </Button>
                <Button href={`tel:+${BUSINESS.whatsapp}`} variant="outline" magnetic={false} external={false}>
                  <Phone className="h-4 w-4" strokeWidth={1.6} />
                  {BUSINESS.phoneDisplay}
                </Button>
              </div>

              <div className="mt-7 flex flex-col gap-3 border-t border-steel-900 pt-6 text-sm">
                <a
                  href={BUSINESS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-steel-400 transition-colors hover:text-steel-100"
                >
                  <InstagramIcon />
                  {BUSINESS.instagramHandle}
                </a>
                <a
                  href={`mailto:${BUSINESS.email}`}
                  className="flex items-center gap-3 text-steel-400 transition-colors hover:text-steel-100"
                >
                  <Mail className="h-4 w-4" strokeWidth={1.5} />
                  {BUSINESS.email}
                </a>
              </div>
            </Reveal>

            {/* Grade de horários com o dia de hoje destacado */}
            <Reveal delay={0.08} className="border border-steel-800 bg-white/[0.02] p-7 sm:p-8">
              <span className="label-mono">Horário de funcionamento</span>
              <ul className="mt-5 divide-y divide-steel-900">
                {SCHEDULE.map((day, i) => (
                  <li
                    key={day.label}
                    className={cn(
                      'flex items-baseline justify-between gap-4 py-2.5 text-sm',
                      i === today ? 'text-steel-100' : 'text-steel-500',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {i === today && <span aria-hidden className="h-1 w-1 rounded-full bg-steel-200" />}
                      {day.label}
                      {i === today && <span className="label-mono">Hoje</span>}
                    </span>
                    <span className="text-right font-mono text-xs">
                      {day.shifts.length === 0
                        ? 'Fechado'
                        : day.shifts.map((s) => `${label(s.open)} às ${label(s.close)}`).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs leading-relaxed text-steel-600">
                O intervalo no meio do dia é o horário de almoço.
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </Section>
  )
}
