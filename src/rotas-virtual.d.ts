/** Lista das rotas gerada no build (vite.config.ts, plugin silverado-rotas-do-app). */
declare module 'virtual:silverado-rotas' {
  const rotas: readonly import('./lib/rotas-base.ts').Route[]
  export default rotas
}
