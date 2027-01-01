import { useState } from 'react'
import manifest from '@/lib/image-manifest.json'
import { cn } from '@/lib/utils'

type ManifestEntry = { widths: number[]; aspect: number; lqip: string }
const IMAGES = manifest as Record<string, ManifestEntry>

type Props = {
  /** Nome base do arquivo em /images, sem extensão nem largura. */
  name: string
  alt: string
  className?: string
  imgClassName?: string
  /** Atributo `sizes` — quanto mais honesto, menos byte o browser baixa. */
  sizes?: string
  priority?: boolean
  /** Já visível desde a montagem, sem o fade do placeholder (imagem que já
   *  apareceu pelo HTML pré-renderizado; ver PageHero). */
  semFade?: boolean
  /** Parallax do quadro (lib/profundidade). */
  'data-px'?: string
  'data-px-min'?: string
  'data-mx'?: string
}

/**
 * <picture> com AVIF → WebP → JPEG e placeholder embutido.
 *
 * O LQIP (20px de largura, embutido como data URI no manifest) pinta o
 * enquadramento e a cor média antes do arquivo real chegar, então a foto
 * "revela" em vez de aparecer sobre um retângulo cinza. Como ele já vem no
 * bundle JS, não custa nenhuma requisição extra.
 */
export function Picture({ name, alt, className, imgClassName, sizes = '100vw', priority = false, semFade = false, ...dados }: Props) {
  const [loaded, setLoaded] = useState(semFade)
  const entry = IMAGES[name]

  if (!entry) {
    // Falha visível em desenvolvimento é melhor que uma imagem faltando em produção.
    if (import.meta.env.DEV) console.warn(`[Picture] "${name}" não existe no image-manifest.json`)
    return null
  }

  // Medidas do maior arquivo: o navegador reserva o espaço antes de baixar e o
  // Google lê o tamanho real. O CSS (h-full w-full) continua mandando no
  // tamanho na tela, então nada muda no layout.
  const largura = Math.max(...entry.widths)
  const altura = Math.round(largura / entry.aspect)

  const srcSet = (ext: string) =>
    entry.widths.map((w) => `/images/${name}-${w}.${ext} ${w}w`).join(', ')

  return (
    <div
      {...dados}
      className={cn('relative overflow-hidden bg-steel-900', className)}
      style={{
        backgroundImage: loaded ? undefined : `url(${entry.lqip})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <picture>
        <source type="image/avif" srcSet={srcSet('avif')} sizes={sizes} />
        <source type="image/webp" srcSet={srcSet('webp')} sizes={sizes} />
        <img
          src={`/images/${name}.jpg`}
          alt={alt}
          width={largura}
          height={altura}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-700 ease-[var(--ease-blade)]',
            loaded ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      </picture>
    </div>
  )
}
