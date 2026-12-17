// Outline in the supplied 299 × 446 texture. Stop at the chin, above the collar.
const outline = new Path2D(
  'M39 49 Q91 7 149 7 Q207 7 258 49 Q278 106 273 164 '
  + 'L279 154 Q287 156 287 184 L286 232 Q284 259 272 274 L269 266 '
  + 'Q266 311 250 357 L227 393 L191 431 Q150 443 106 431 L70 395 '
  + 'L47 355 Q32 314 29 266 L26 274 Q9 252 9 219 L9 181 Q11 155 18 154 '
  + 'L24 165 Q20 104 39 49Z',
)

// Project the frontal photograph onto a curved shell at the portrait's yaw.
// Cache this pass so pointer movement only has to composite the flow mask.
export function createShell(image, width, height) {
  const source = document.createElement('canvas')
  source.width = image.naturalWidth
  source.height = image.naturalHeight
  const material = source.getContext('2d')
  material.clip(outline)
  material.drawImage(image, 0, 0)
  const pixels = material.getImageData(0, 0, source.width, source.height).data

  const shell = document.createElement('canvas')
  shell.width = width
  shell.height = height
  const ctx = shell.getContext('2d')
  const frame = ctx.createImageData(width, height)
  const yaw = 0.285
  for (let x = 0; x < width; x++) {
    const normal = (x + 0.5) * 2 / width - 1
    const angle = Math.asin(normal) - yaw
    const u = 148 + 142 * Math.sin(Math.max(-Math.PI / 2, angle))
    const left = Math.floor(u)
    const mix = u - left
    for (let y = 0; y < height; y++) {
      const v = 4 + y * 436 / height
      const top = Math.floor(v)
      const row = (top * source.width + left) * 4
      const next = row + source.width * 4
      const t = v - top
      const out = (y * width + x) * 4
      for (let channel = 0; channel < 4; channel++) {
        const a = row + channel
        const b = next + channel
        frame.data[out + channel]
          = (pixels[a] * (1 - mix) + pixels[a + 4] * mix) * (1 - t)
          + (pixels[b] * (1 - mix) + pixels[b + 4] * mix) * t
      }
    }
  }
  ctx.putImageData(frame, 0, 0)
  ctx.scale(width / 480, height / 600)
  drawBack(ctx)
  // Light spilling from the two individual lenses onto the gold bevels.
  ctx.globalCompositeOperation = 'source-atop'
  for (const [x, y, tilt, span] of [[195, 332, 0.21, 74], [401, 332, -0.26, 55]]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)
    ctx.scale(span, 27)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    light.addColorStop(0, 'rgba(236,255,255,.55)')
    light.addColorStop(0.48, 'rgba(128,229,255,.23)')
    light.addColorStop(1, 'rgba(100,220,255,0)')
    ctx.fillStyle = light
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  return shell
}

// Turning the front view exposes the rear of the shell on the left.
// Draw the missing side behind the photographed faceplate.
function drawBack(ctx) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  const back = new Path2D(
    'M282 6 Q151 2 78 71 Q24 118 22 221 L20 318 '
    + 'Q24 377 63 438 L163 526 L230 559 L305 502Z',
  )
  ctx.clip(back)
  ctx.strokeStyle = '#2d0b0c'
  ctx.lineWidth = 5
  ctx.stroke(new Path2D('M29 157 L89 100 L137 88 M27 365 L98 414 L125 458'))
  const metal = ctx.createLinearGradient(5, 0, 118, 18)
  metal.addColorStop(0, '#290709')
  metal.addColorStop(0.18, '#751618')
  metal.addColorStop(0.35, '#40070c')
  metal.addColorStop(0.65, '#82161b')
  metal.addColorStop(1, '#310509')
  const gloss = ctx.createRadialGradient(102, 40, 4, 102, 40, 126)
  gloss.addColorStop(0, 'rgba(255,221,192,.74)')
  gloss.addColorStop(0.32, 'rgba(240,131,115,.33)')
  gloss.addColorStop(1, 'rgba(140,22,30,0)')
  ctx.fillStyle = gloss
  ctx.fill(back)
  ctx.fillStyle = metal
  ctx.fill(back)
  ctx.restore()
}
