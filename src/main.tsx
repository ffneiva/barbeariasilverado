import './index.css'

/**
 * Entrada mínima. O app (React e o resto) chega num arquivo à parte.
 *
 * Com o app aqui dentro, o navegador baixava o bundle junto com o HTML e o
 * EXECUTAVA antes de pintar a primeira tela: no primeiro acesso, num celular
 * médio, ~1,5 s de tela preta mesmo com o herói já pronto no HTML
 * pré-renderizado (06/12/2026). Com o import dinâmico, a primeira tela pinta
 * enquanto o app ainda está chegando pela rede.
 */
import('./iniciar')
