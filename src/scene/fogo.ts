// Fogo preto: simulação de fluido (Navier-Stokes) na GPU, em WebGL2.
//
// É o fogo do site da Tordo (tordomarketing/src/fogo.ts) com outra pele: em vez
// de chama laranja sobre fundo opaco, o canvas é TRANSPARENTE e a tinta vira
// chama preta com a borda em prata. O miolo denso tapa o que está atrás (preto
// de verdade); a faixa de densidade média acende em aço.
//
// Duas grades: a de velocidade (pequena, barata) e a de tinta (maior, é o que
// se vê). A cada quadro: empuxo → vorticidade → divergência → pressão (Jacobi)
// → subtrai o gradiente → advecta velocidade e tinta.
//
// A navalha da marca emite chamas: uma máscara (o contorno desfocado menos a
// silhueta) solta tinta e empuxo para cima. O ponteiro mexe o fluido.

type Alvo = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }
type Duplo = { ler: Alvo; escrever: Alvo; trocar(): void }
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

export type Cor = [number, number, number]
export type Retangulo = { left: number; top: number; width: number; height: number }

const VERT = `#version 300 es
precision highp float;
in vec2 aPos;
uniform vec2 uTexel;
out vec2 vUv, vL, vR, vT, vB;
void main(){
  vUv = aPos * .5 + .5;
  vL = vUv - vec2(uTexel.x, 0.); vR = vUv + vec2(uTexel.x, 0.);
  vT = vUv + vec2(0., uTexel.y); vB = vUv - vec2(0., uTexel.y);
  gl_Position = vec4(aPos, 0., 1.);
}`

const CAB = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv, vL, vR, vT, vB;
out vec4 cor;
`

const FRAG = {
  splat: CAB + `
uniform sampler2D uAlvo; uniform float uAspecto, uRaio; uniform vec3 uCor; uniform vec2 uPonto;
void main(){
  vec2 p = vUv - uPonto; p.x *= uAspecto;
  vec3 s = exp(-dot(p, p) / uRaio) * uCor;
  cor = vec4(texture(uAlvo, vUv).xyz + s, 1.);
}`,
  advecta: CAB + `
uniform sampler2D uVel, uFonte; uniform vec2 uTexelVel; uniform float uDt, uDissipa;
void main(){
  vec2 c = vUv - uDt * texture(uVel, vUv).xy * uTexelVel;
  cor = texture(uFonte, c) / (1. + uDissipa * uDt);
}`,
  divergencia: CAB + `
uniform sampler2D uVel;
void main(){
  float L = texture(uVel, vL).x, R = texture(uVel, vR).x, T = texture(uVel, vT).y, B = texture(uVel, vB).y;
  vec2 C = texture(uVel, vUv).xy;
  if (vL.x < 0.) L = -C.x; if (vR.x > 1.) R = -C.x; if (vT.y > 1.) T = -C.y; if (vB.y < 0.) B = -C.y;
  cor = vec4(.5 * (R - L + T - B), 0., 0., 1.);
}`,
  rotacional: CAB + `
uniform sampler2D uVel;
void main(){
  float L = texture(uVel, vL).y, R = texture(uVel, vR).y, T = texture(uVel, vT).x, B = texture(uVel, vB).x;
  cor = vec4(.5 * (R - L - T + B), 0., 0., 1.);
}`,
  vorticidade: CAB + `
uniform sampler2D uVel, uRot; uniform float uForca, uDt;
void main(){
  float L = texture(uRot, vL).x, R = texture(uRot, vR).x, T = texture(uRot, vT).x, B = texture(uRot, vB).x, C = texture(uRot, vUv).x;
  vec2 f = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f /= length(f) + .0001; f *= uForca * C; f.y *= -1.;
  cor = vec4(texture(uVel, vUv).xy + f * uDt, 0., 1.);
}`,
  pressao: CAB + `
uniform sampler2D uPressao, uDiv;
void main(){
  float L = texture(uPressao, vL).x, R = texture(uPressao, vR).x, T = texture(uPressao, vT).x, B = texture(uPressao, vB).x;
  cor = vec4((L + R + B + T - texture(uDiv, vUv).x) * .25, 0., 0., 1.);
}`,
  gradiente: CAB + `
uniform sampler2D uPressao, uVel;
void main(){
  float L = texture(uPressao, vL).x, R = texture(uPressao, vR).x, T = texture(uPressao, vT).x, B = texture(uPressao, vB).x;
  cor = vec4(texture(uVel, vUv).xy - vec2(R - L, T - B), 0., 1.);
}`,
  escala: CAB + `
uniform sampler2D uAlvo; uniform float uValor;
void main(){ cor = uValor * texture(uAlvo, vUv); }`,
  // Fumaça quente sobe: a tinta empurra a velocidade para cima.
  empuxo: CAB + `
uniform sampler2D uVel, uTinta; uniform float uForca, uDt;
void main(){
  vec2 v = texture(uVel, vUv).xy;
  v.y += texture(uTinta, vUv).r * uForca * uDt;
  cor = vec4(v, 0., 1.);
}`,
  // A máscara da navalha: R = contorno (onde nasce a chama), G = silhueta.
  emite: CAB + `
uniform sampler2D uAlvo, uMascara; uniform vec4 uRet; uniform vec3 uCor; uniform float uTempo, uForca; uniform int uModo;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec4 a = texture(uAlvo, vUv);
  vec2 m = (vUv - uRet.xy) / uRet.zw;
  if (m.x < 0. || m.y < 0. || m.x > 1. || m.y > 1.) { cor = a; return; }
  vec2 k = texture(uMascara, vec2(m.x, 1. - m.y)).rg;
  float borda = k.r * (1. - k.g);
  // Variação contínua (sem floor): em blocos, a chama saía quadriculada.
  float pisca = .55 + .45 * sin(uTempo * 5. + m.x * 19. + sin(m.y * 13. + uTempo * 1.7) * 2.4);
  if (uModo == 0) cor = vec4(a.xyz + uCor * borda * pisca * uForca, 1.);
  else cor = vec4(a.xy + vec2((h(m + uTempo) - .5) * 2.4, 3.2 + pisca * 2.6) * borda * uForca, 0., 1.);
}`,
  // Chama preta: o miolo denso é preto opaco (tapa o que está atrás) e em
  // volta dele fica uma COROA larga e macia em prata, a faixa de densidade
  // média. Nada de aresta por gradiente: isso desenhava veios de mármore, não
  // labaredas. A leitura é suavizada (cinco amostras) pelo mesmo motivo.
  // Saída pré-multiplicada.
  tela: CAB + `
uniform sampler2D uTinta; uniform float uBrilho, uTempo; uniform vec2 uRes;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float corpo(vec2 p){ return 1. - exp(-texture(uTinta, p).r * uBrilho * 1.5); }
void main(){
  vec2 dx = (vR - vUv) * 3., dy = (vT - vUv) * 3.;
  float cm = (corpo(vUv) * 2. + corpo(vUv + dx) + corpo(vUv - dx) + corpo(vUv + dy) + corpo(vUv - dy)) / 6.;
  float massa = smoothstep(.34, .7, cm);
  float coroa = smoothstep(.03, .26, cm) * (1. - smoothstep(.3, .62, cm));
  vec3 c = mix(vec3(.3, .34, .44), vec3(.9, .93, 1.), pow(coroa, 1.6)) * coroa * .48;
  c += (h(vUv * uRes + uTempo) - .5) * coroa * .04;
  // Faixa do cabeçalho: a coroa clara atrás do menu apagava os links.
  c *= 1. - .85 * smoothstep(.84, .95, vUv.y);
  float a = clamp(max(massa * .95, coroa * .6), 0., 1.);
  cor = vec4(c, a);
}`,
}

export class Fogo {
  readonly ok: boolean
  private gl!: WebGL2RenderingContext
  private progs!: Record<keyof typeof FRAG, Prog>
  private vel!: Duplo
  private tinta!: Duplo
  private div!: Alvo
  private rot!: Alvo
  private pressao!: Duplo
  private mascara: WebGLTexture | null = null
  private retAve: [number, number, number, number] | null = null
  private simRes = 112
  private tintaRes = 448
  private iteracoes = 12
  /** Máquina fraca: simula e desenha um quadro sim, outro não (o canvas mantém o último). */
  meioQuadro = false
  private impar = false
  private ultimo = performance.now()
  private tempo = 0
  private fila: Array<{ x: number; y: number; dx: number; dy: number; cor: Cor; raio: number }> = []
  /** Força com que a navalha solta chama (0 = apagado). */
  chama = 0
  brilho = 1
  /** Vorticidade: mais alto = chama mais encaracolada. */
  redemoinho = 6
  dissipaTinta = 3.0
  /** Tinta que a navalha solta por quadro. */
  tintaChama = 0.09
  /** Quanto a tinta empurra o fluido para cima. */
  empuxo = 34
  rodando = false

  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, celular: boolean) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) { this.ok = false; return }
    this.gl = gl
    this.ok = true
    if (celular) { this.simRes = 80; this.tintaRes = 320; this.iteracoes = 10 }
    this.progs = Object.fromEntries(Object.entries(FRAG).map(([k, f]) => [k, this.programa(f)])) as Record<keyof typeof FRAG, Prog>
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.redimensionar()
  }

  private programa(frag: string): Prog {
    const gl = this.gl
    const sh = (tipo: number, src: string) => {
      const s = gl.createShader(tipo)!
      gl.shaderSource(s, src); gl.compileShader(s)
      if (import.meta.env.DEV && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s), src)
      return s
    }
    const p = gl.createProgram()!
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag))
    gl.bindAttribLocation(p, 0, 'aPos')
    gl.linkProgram(p)
    const u: Prog['u'] = {}
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
    for (let i = 0; i < n; i++) { const nome = gl.getActiveUniform(p, i)!.name; u[nome] = gl.getUniformLocation(p, nome) }
    return { p, u }
  }

  private alvo(w: number, h: number, interno: number, formato: number, filtro: number): Alvo {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, interno, w, h, 0, formato, gl.HALF_FLOAT, null)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    return { tex, fbo, w, h }
  }

  private duplo(w: number, h: number, interno: number, formato: number, filtro: number): Duplo {
    const d = { ler: this.alvo(w, h, interno, formato, filtro), escrever: this.alvo(w, h, interno, formato, filtro), trocar() { const t = d.ler; d.ler = d.escrever; d.escrever = t } }
    return d
  }

  private tam(base: number) {
    const a = this.canvas.width / this.canvas.height
    return a >= 1 ? [Math.round(base * a), base] : [base, Math.round(base / a)]
  }

  /** Chamar quando o canvas mudar de tamanho. Recria as grades (o fogo reinicia). */
  redimensionar() {
    const gl = this.gl
    const [sw, sh] = this.tam(this.simRes), [tw, th] = this.tam(this.tintaRes)
    const L = gl.LINEAR
    this.vel = this.duplo(sw, sh, gl.RG16F, gl.RG, L)
    this.tinta = this.duplo(tw, th, gl.RGBA16F, gl.RGBA, L)
    this.div = this.alvo(sw, sh, gl.R16F, gl.RED, gl.NEAREST)
    this.rot = this.alvo(sw, sh, gl.R16F, gl.RED, gl.NEAREST)
    this.pressao = this.duplo(sw, sh, gl.R16F, gl.RED, gl.NEAREST)
  }

  /**
   * A máscara da navalha, desenhada num canvas 2D: vermelho = contorno
   * desfocado, verde = silhueta. `ret` é o retângulo da navalha na tela, em
   * pixels CSS, com a rolagem já descontada.
   */
  definirAve(mascara: HTMLCanvasElement | null, ret?: Retangulo) {
    const gl = this.gl
    if (!mascara || !ret) { this.retAve = null; return }
    if (!this.mascara) this.mascara = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.mascara)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mascara)
    this.moverAve(ret)
  }

  moverAve(ret: Retangulo) {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight
    this.retAve = [ret.left / W, 1 - (ret.top + ret.height) / H, ret.width / W, ret.height / H]
  }

  /** Jato de tinta e velocidade. Coordenadas em 0..1 a partir do canto inferior esquerdo. */
  splat(x: number, y: number, dx: number, dy: number, cor: Cor, raio = 0.0022) {
    if (this.fila.length < 64) this.fila.push({ x, y, dx, dy, cor, raio })
  }

  private usar(nome: keyof typeof FRAG, texel: [number, number]) {
    const gl = this.gl, pr = this.progs[nome]
    gl.useProgram(pr.p)
    gl.uniform2f(pr.u.uTexel, texel[0], texel[1])
    return pr.u
  }

  private tex(u: WebGLUniformLocation | null, unidade: number, t: WebGLTexture) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0 + unidade); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unidade)
  }

  private para(a: Alvo | null) {
    const gl = this.gl
    if (a) { gl.viewport(0, 0, a.w, a.h); gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo) }
    else { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null) }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  quadro(cor: Cor) {
    if (this.meioQuadro && (this.impar = !this.impar)) return
    const agora = performance.now()
    const dt = Math.min((agora - this.ultimo) / 1000, 1 / 30)
    this.ultimo = agora
    this.tempo += dt
    const gl = this.gl
    const tv: [number, number] = [1 / this.vel.ler.w, 1 / this.vel.ler.h]
    const tt: [number, number] = [1 / this.tinta.ler.w, 1 / this.tinta.ler.h]
    const aspecto = this.canvas.width / this.canvas.height

    // Jatos pendentes
    for (const s of this.fila) {
      let u = this.usar('splat', tv)
      this.tex(u.uAlvo, 0, this.vel.ler.tex)
      gl.uniform1f(u.uAspecto, aspecto); gl.uniform1f(u.uRaio, s.raio)
      gl.uniform2f(u.uPonto, s.x, s.y); gl.uniform3f(u.uCor, s.dx, s.dy, 0)
      this.para(this.vel.escrever); this.vel.trocar()
      u = this.usar('splat', tt)
      this.tex(u.uAlvo, 0, this.tinta.ler.tex)
      gl.uniform1f(u.uAspecto, aspecto); gl.uniform1f(u.uRaio, s.raio)
      gl.uniform2f(u.uPonto, s.x, s.y); gl.uniform3f(u.uCor, s.cor[0], s.cor[1], s.cor[2])
      this.para(this.tinta.escrever); this.tinta.trocar()
    }
    this.fila.length = 0

    // A navalha em chamas
    if (this.chama > 0.01 && this.mascara && this.retAve) {
      for (const [modo, alvo, texel] of [[1, this.vel, tv], [0, this.tinta, tt]] as const) {
        const u = this.usar('emite', texel)
        this.tex(u.uAlvo, 0, alvo.ler.tex); this.tex(u.uMascara, 1, this.mascara)
        gl.uniform4f(u.uRet, ...this.retAve); gl.uniform3f(u.uCor, cor[0], cor[1], cor[2])
        gl.uniform1f(u.uTempo, this.tempo); // Por segundo, não por quadro: a 30 fps a chama é a mesma de 60.
        gl.uniform1f(u.uForca, this.chama * (modo ? 1.25 : this.tintaChama) * dt * 60); gl.uniform1i(u.uModo, modo)
        this.para(alvo.escrever); alvo.trocar()
      }
    }

    // Empuxo: onde há tinta, o fluido sobe.
    let u = this.usar('empuxo', tv)
    this.tex(u.uVel, 0, this.vel.ler.tex); this.tex(u.uTinta, 1, this.tinta.ler.tex)
    gl.uniform1f(u.uForca, this.empuxo); gl.uniform1f(u.uDt, dt)
    this.para(this.vel.escrever); this.vel.trocar()

    u = this.usar('rotacional', tv)
    this.tex(u.uVel, 0, this.vel.ler.tex); this.para(this.rot)

    u = this.usar('vorticidade', tv)
    this.tex(u.uVel, 0, this.vel.ler.tex); this.tex(u.uRot, 1, this.rot.tex)
    gl.uniform1f(u.uForca, this.redemoinho); gl.uniform1f(u.uDt, dt)
    this.para(this.vel.escrever); this.vel.trocar()

    u = this.usar('divergencia', tv)
    this.tex(u.uVel, 0, this.vel.ler.tex); this.para(this.div)

    u = this.usar('escala', tv)
    this.tex(u.uAlvo, 0, this.pressao.ler.tex); gl.uniform1f(u.uValor, 0.8)
    this.para(this.pressao.escrever); this.pressao.trocar()

    u = this.usar('pressao', tv)
    this.tex(u.uDiv, 1, this.div.tex)
    for (let i = 0; i < this.iteracoes; i++) {
      this.tex(u.uPressao, 0, this.pressao.ler.tex)
      this.para(this.pressao.escrever); this.pressao.trocar()
    }

    u = this.usar('gradiente', tv)
    this.tex(u.uPressao, 0, this.pressao.ler.tex); this.tex(u.uVel, 1, this.vel.ler.tex)
    this.para(this.vel.escrever); this.vel.trocar()

    u = this.usar('advecta', tv)
    this.tex(u.uVel, 0, this.vel.ler.tex); this.tex(u.uFonte, 1, this.vel.ler.tex)
    gl.uniform2f(u.uTexelVel, tv[0], tv[1]); gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uDissipa, 0.25)
    this.para(this.vel.escrever); this.vel.trocar()

    u = this.usar('advecta', tt)
    this.tex(u.uVel, 0, this.vel.ler.tex); this.tex(u.uFonte, 1, this.tinta.ler.tex)
    gl.uniform2f(u.uTexelVel, tv[0], tv[1]); gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uDissipa, this.dissipaTinta)
    this.para(this.tinta.escrever); this.tinta.trocar()

    u = this.usar('tela', tt)
    this.tex(u.uTinta, 0, this.tinta.ler.tex)
    gl.uniform1f(u.uBrilho, this.brilho); gl.uniform1f(u.uTempo, this.tempo % 100)
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height)
    this.para(null)
  }

  /**
   * Máquina fraca: a simulação desce um degrau (grades menores, menos
   * iterações de pressão). Devolve false quando já está no mínimo.
   */
  aliviar() {
    if (!this.meioQuadro) { this.meioQuadro = true; return true }
    if (this.tintaRes <= 256) return false
    this.simRes = Math.max(64, Math.round(this.simRes * 0.75))
    this.tintaRes = Math.max(256, Math.round(this.tintaRes * 0.7))
    this.iteracoes = Math.max(8, this.iteracoes - 5)
    this.redimensionar()
    return true
  }

  /** Apaga a tela (antes de parar o laço, para não sobrar um quadro congelado). */
  limpar() {
    const gl = this.gl
    for (const d of [this.tinta, this.vel]) for (const a of [d.ler, d.escrever]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo); gl.viewport(0, 0, a.w, a.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clear(gl.COLOR_BUFFER_BIT)
  }

  /**
   * O componente desmontou. Só apaga a tela: o contexto morre junto com o
   * canvas. Perder o contexto à força (WEBGL_lose_context) deixava o canvas
   * BRANCO quando o React remonta o efeito no mesmo elemento.
   */
  dispose() { if (this.ok) this.limpar() }

  /** Volta o relógio para agora: depois de uma pausa, o primeiro passo não pode ser gigante. */
  acordar() { this.ultimo = performance.now() }
}
