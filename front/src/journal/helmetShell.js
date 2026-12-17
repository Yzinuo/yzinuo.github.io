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
  const yaw = 0.435
  for (let x = 0; x < width; x++) {
    const normal = (x + 0.5) * 2 / width - 1
    const angle = Math.asin(normal) - yaw
    // The faceplate flattens near the bridge, curving back at both temples.
    const lateral = Math.sin(Math.max(-Math.PI / 2, angle))
    const u = 148 + 142 * lateral * (1 + 0.365 * (1 - lateral ** 2))
    const left = Math.floor(u)
    const mix = u - left
    for (let y = 0; y < height; y++) {
      const v = 4 + y * 436 / height - 4 * Math.sin(Math.PI * y / height)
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
  drawHinge(ctx)
  // Light spilling from the two individual lenses onto the gold bevels.
  ctx.globalCompositeOperation = 'source-atop'
  for (const [x, y, tilt, span] of [[259, 337, 0.21, 66], [410, 337, -0.26, 48]]) {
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

// Trace the exposed shell along the hairline, behind the raised arm, then
// under the ear and along the jaw. Positions are in 480 × 600 canvas units.
function drawBack(ctx) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  const back = new Path2D(
    'M340 9 C232 -2 128 14 76 63 Q28 100 16 169 '
    + 'Q54 219 48 311 Q25 313 23 351 Q27 407 60 441 '
    + 'Q153 538 291 580 L347 580 L380 424Z',
  )
  ctx.clip(back)
  ctx.lineWidth = 3
  ctx.strokeStyle = '#260308'
  ctx.stroke(new Path2D('M18 164 L96 96 L195 69 M31 383 L116 427 L170 492 L242 533'))
  ctx.strokeStyle = '#dc777063'
  ctx.stroke(new Path2D('M18 169 L97 101 L195 73 M32 389 L113 432 L167 497'))
  const metal = ctx.createLinearGradient(18, 0, 150, 27)
  metal.addColorStop(0, '#2d0809')
  metal.addColorStop(0.17, '#560b0c')
  metal.addColorStop(0.37, '#9c1923')
  metal.addColorStop(0.42, '#6e1119')
  metal.addColorStop(0.72, '#410207')
  metal.addColorStop(1, '#220407')
  const gloss = ctx.createRadialGradient(98, 56, 0, 98, 56, 140)
  gloss.addColorStop(0, 'rgba(255,199,171,.74)')
  gloss.addColorStop(0.35, 'rgba(234,116,106,.37)')
  gloss.addColorStop(1, 'rgba(140,22,30,0)')
  ctx.fillStyle = gloss
  ctx.fill(back)
  ctx.fillStyle = metal
  ctx.fill(back)
  ctx.restore()
}

// The nearer ear sits below the eye line in the portrait. Its rim covers
// the low-resolution edge of the frontal ear piece as it turns away.
function drawHinge(ctx) {
  ctx.save()
  ctx.translate(99, 321)
  ctx.rotate(-0.12)
  ctx.scale(0.49, 1)
  const rim = ctx.createLinearGradient(0, -99, 0, 99)
  rim.addColorStop(0, '#925348')
  rim.addColorStop(0.16, '#330609')
  rim.addColorStop(0.53, '#1c0708')
  rim.addColorStop(0.57, '#7b2d28')
  rim.addColorStop(1, '#270808')
  const enamel = ctx.createLinearGradient(0, -87, 0, 87)
  enamel.addColorStop(0, '#722325')
  enamel.addColorStop(0.22, '#4a070a')
  enamel.addColorStop(0.49, '#701015')
  enamel.addColorStop(0.52, '#9a2730')
  enamel.addColorStop(0.6, '#550a0e')
  enamel.addColorStop(1, '#290205')
  for (const [radius, color] of [[97, rim], [90, '#230507'], [86, enamel]]) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  ctx.restore()
}
