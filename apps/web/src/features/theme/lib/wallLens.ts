import { BASE, IOR, START, bezelOf } from './lens'

/*
 * 뒤에 홈 배경 그림만 있는 유리(위젯 카드 · 사이드바) — 배경 그림을 WebGL 로 휘어 요소 안 canvas 에 그린다.
 * 휘는 곳은 둥근 가장자리뿐이라 그 띠 네 개만 그리고 가운데는 비워 뒤의 진짜 배경이 비친다. 띠는 그림판 하나에 모아 그려 한 번에 옮긴다
 * — 카드마다 통째로 그려 옮기면 약한 그래픽에서 스크롤 한 프레임이 두 배 가까이 걸렸다.
 * 자리가 바뀔 때만 그리므로 가만히 있으면 아무 일도 하지 않는다. canvas 가 요소에 붙어 있어 스크롤 · 끌기에도 유리와 내용이 어긋나지 않는다
 */

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const FRAG = `precision highp float;
uniform sampler2D wall; uniform vec2 view, at, size, cell; uniform float dpr, r, bezel, shine;
float bend(float t){
  float u=(1.-t)*${START}, h=pow(1.-pow(u,4.),.25), a=atan(u*u*u/(h*h*h));
  return tan(a-asin(sin(a)/${IOR.toFixed(2)}))*(h+${BASE.toFixed(2)});
}
void main(){
  vec2 px=vec2(gl_FragCoord.x-cell.x, cell.y-gl_FragCoord.y)/dpr, c=px-size*.5, q=abs(c)-(size*.5-r);
  bool corner=q.x>0.&&q.y>0.;
  float len=corner?length(q):max(q.x,q.y), t=clamp((r-len)/bezel,0.,1.);
  vec2 n=sign(c)*(corner?q/len:(q.x>=q.y?vec2(1.,0.):vec2(0.,1.)));
  vec2 d=t<1.?-n*bend(t)*bezel:vec2(0.);
  vec2 o=at+px;
  // 색마다 조금 다르게 휜다(분산)
  vec3 col=vec3(texture2D(wall,(o+d*.96)/view).r, texture2D(wall,(o+d)/view).g, texture2D(wall,(o+d*1.04)/view).b);
  // 왼쪽 위에서 온 빛과 맞은편으로 빠져나온 빛 — 선이 아니라 둥근 모서리를 따라 번진다
  float l=dot(n,normalize(vec2(-.6,-.8)));
  col+=shine*pow(1.-t,2.)*(max(l,0.)+.45*max(-l,0.));
  // 띠 안쪽 끝은 옅어지며 뒤의 배경으로 이어진다
  gl_FragColor=vec4(col,1.)*smoothstep(1.,.85,t);
}`

interface Pane {
  el: HTMLElement
  /** 위 · 아래 · 왼쪽 · 오른쪽 띠 — 띠 크기만큼만이라 넓은 카드도 합성이 가볍다 */
  strips: CanvasRenderingContext2D[]
  key: string
}

/** 가장자리 띠 네 개(위 · 아래 · 왼쪽 · 오른쪽)가 놓일 곳 — [유리 안 x, y, 폭, 높이, 그림판 x, y]. 가로 띠는 왼쪽에 쌓고 세로 띠는 그 오른쪽에 나란히 */
const bands = ({ cw, ch, band }: { cw: number; ch: number; band: number }, left: number, n: { x: number; y: number }) => {
  const { x, y } = n
  n.x += band * 2
  n.y += band * 2
  const side = Math.max(1, ch - band * 2)
  return [
    [0, 0, cw, band, 0, y],
    [0, ch - band, cw, band, 0, y + band],
    [0, band, band, side, left + x, 0],
    [cw - band, band, band, side, left + x + band, 0],
  ]
}

function compile(gl: WebGLRenderingContext) {
  const program = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)
    if (!sh) return null
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    gl.attachShader(program, sh)
  }
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** 배경 유리 그림판. 배경 그림이 없거나 WebGL 이 없으면 아무것도 입히지 않는다 */
export function wallLenses() {
  const panes = new Map<HTMLElement, Pane>()
  const screen = document.createElement('canvas')
  const gl = screen.getContext('webgl', { antialias: false })
  if (!gl) return null
  let lost = false
  screen.addEventListener('webglcontextlost', () => {
    lost = true
    delete document.documentElement.dataset.wallLens
    for (const el of [...panes.keys()]) remove(el)
  })

  const program = compile(gl)
  if (!program) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  const u = (name: string) => gl.getUniformLocation(program, name)
  const U = { view: u('view'), at: u('at'), size: u('size'), cell: u('cell'), dpr: u('dpr'), r: u('r'), bezel: u('bezel'), shine: u('shine') }

  const flat = document.createElement('canvas')
  let wallKey = ''
  let view = { w: 0, h: 0 }

  /** 화면에 깔린 모습 그대로(자리 · 확대 · 덮개)의 배경을 텍스처로 — 가운데로 비치는 진짜 배경과 이어지게 같은 크기로. 바뀐 것이 없으면 그대로 쓴다 */
  const upload = (img: HTMLImageElement) => {
    const box = img.parentElement
    const ctx = flat.getContext('2d')
    if (!box || !ctx) return false
    const root = getComputedStyle(document.documentElement)
    const veil = parseFloat(root.getPropertyValue('--wall-veil')) || 0.55
    const bg = root.getPropertyValue('--color-bg')
    view = { w: box.offsetWidth, h: box.offsetHeight }
    const next = [img.src, img.style.cssText, view.w, view.h, veil, bg].join()
    if (next === wallKey) return true
    const [x, y] = img.style.objectPosition.split(' ').map((v) => parseFloat(v) / 100)
    const s = Math.max(view.w / img.naturalWidth, view.h / img.naturalHeight) * (parseFloat(img.style.scale) || 1)
    const [w, h] = [img.naturalWidth * s, img.naturalHeight * s]
    flat.width = Math.ceil(view.w)
    flat.height = Math.ceil(view.h)
    ctx.scale(flat.width / view.w, flat.height / view.h)
    ctx.drawImage(img, (view.w - w) * x, (view.h - h) * y, w, h)
    ctx.globalAlpha = veil
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, view.w, view.h)
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, flat)
    } catch {
      return false // 다른 곳 그림이라 읽지 못한다
    }
    wallKey = next
    return true
  }

  /** 다시 그릴 유리의 자리 — 화면에서 멀거나 자리 · 크기 · 배경이 그대로면 undefined */
  const place = (pane: Pane, dpr: number, shine: number) => {
    const { el, strips } = pane
    const b = el.getBoundingClientRect()
    // 한 번도 안 그린 카드는 멀어도 미리 그린다 — 스크롤해 들어올 때 한 프레임 늦게 유리가 되지 않게
    if (!b.width || (pane.key && (b.bottom < -150 || b.top > innerHeight + 150 || b.right < 0 || b.left > innerWidth))) return
    const [w, h] = [el.offsetWidth, el.offsetHeight]
    const key = [b.left.toFixed(1), b.top.toFixed(1), w, h, dpr, shine, wallKey].join()
    if (key === pane.key) return
    pane.key = key
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)]
    const bezel = bezelOf(w, h)
    const r = Math.min(Math.max(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, bezel), w / 2, h / 2)
    return { strips, x: b.left, y: b.top, w, h, cw, ch, bezel, r, band: Math.ceil(r * dpr) }
  }
  /** 하나라도 새로 그렸으면 true */
  const draw = () => {
    const img = document.querySelector<HTMLImageElement>('.wallpaper:not([data-muted]) img[data-decor]')
    // 유리를 끈 뒤 남은 프레임이 표시를 되살리지 않게 — 그릴 카드가 없으면 멈춘다
    if (lost || !panes.size || !img?.naturalWidth || !upload(img)) return false
    // 휘어 번진 그림이라 고해상도 화면에서도 1배로 충분하다
    const dpr = Math.min(devicePixelRatio, 1)
    const shine = document.documentElement.dataset.theme === 'dark' ? 0.14 : 0.2
    // 카드는 이 표시로 새 유리가 된다(styles/glass.css). 다른 화면에 다녀와도 남아 있어 홈의 카드가 처음부터 새 유리로 그려진다
    document.documentElement.dataset.wallLens ??= 'on'
    const todo = [...panes.values()].map((p) => place(p, dpr, shine)).filter((p) => !!p)
    if (!todo.length) return false
    const left = Math.max(...todo.map((p) => p.cw))
    const n = { x: 0, y: 0 }
    const cells = todo.map((p) => bands(p, left, n))
    const [W, H] = [Math.max(screen.width, left + n.x), Math.max(screen.height, n.y, ...todo.map((p) => p.ch))]
    // 같은 값을 적어도 그림판을 새로 만든다 — 모자랄 때만 키운다
    if (screen.width < W || screen.height < H) Object.assign(screen, { width: W, height: H })
    gl.uniform2f(U.view, view.w, view.h)
    gl.uniform1f(U.dpr, dpr)
    gl.uniform1f(U.shine, shine)
    todo.forEach((p, i) => {
      gl.uniform2f(U.at, p.x, p.y)
      gl.uniform2f(U.size, p.w, p.h)
      gl.uniform1f(U.bezel, p.bezel)
      gl.uniform1f(U.r, p.r)
      for (const [x, y, w, h, sx, sy] of cells[i]) {
        gl.uniform2f(U.cell, sx - x, screen.height - sy + y)
        gl.viewport(sx, screen.height - sy - h, w, h)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
    })
    todo.forEach(({ strips }, i) => {
      cells[i].forEach(([x, y, w, h, sx, sy], k) => {
        const { canvas } = strips[k]
        const css = `left:${x / dpr}px;top:${y / dpr}px;width:${w / dpr}px;height:${h / dpr}px`
        // 스크롤하는 동안은 크기가 그대로다 — 같은 값도 적으면 배치를 다시 잰다
        if (canvas.dataset.at !== css) {
          Object.assign(canvas, { width: w, height: h })
          canvas.style.cssText = canvas.dataset.at = css
        }
        strips[k].globalCompositeOperation = 'copy'
        strips[k].drawImage(screen, sx, sy, w, h, 0, 0, w, h)
      })
    })
    return true
  }

  // 자리를 바꿀 만한 일이 생기면 깨어나, 움직임이 멎고 스무 프레임 뒤 쉰다
  let idle = 0
  let frame = 0
  const tick = () => {
    idle = draw() ? 0 : idle + 1
    frame = idle < 20 && panes.size ? requestAnimationFrame(tick) : 0
  }
  const wake = () => {
    idle = 0
    frame ||= requestAnimationFrame(tick)
  }
  for (const e of ['scroll', 'resize', 'pointerdown', 'keydown', 'transitionrun', 'animationstart', 'load']) addEventListener(e, wake, { capture: true, passive: true })

  // 끌 때만 — 마우스를 그냥 움직일 때는 자리가 바뀌지 않는다(올렸을 때 뜨는 카드는 transitionrun 이 깨운다)
  addEventListener('pointermove', (e) => e.buttons && wake(), { capture: true, passive: true })

  const add = (el: HTMLElement) => {
    if (lost) return
    const strips = Array.from({ length: 4 }, () => document.createElement('canvas').getContext('2d')).filter((c) => !!c)
    const box = document.createElement('div')
    box.className = 'lens-rim'
    box.setAttribute('aria-hidden', 'true')
    box.append(...strips.map((c) => c.canvas))
    el.append(box)
    panes.set(el, { el, strips, key: '' })
    if (el.matches('aside')) el.dataset.lens = 'wall'
  }
  const remove = (el: HTMLElement) => {
    panes.get(el)?.strips[0].canvas.parentElement?.remove()
    panes.delete(el)
    delete el.dataset.lens
  }
  /** 이번 프레임에 바로 그린다 — 다음 프레임으로 미루면 흐린 유리로 한 번, 새 유리로 또 한 번 화면을 두 번 칠한다 */
  const now = () => {
    draw()
    wake()
  }
  return { add, remove, now }
}
