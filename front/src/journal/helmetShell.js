// The Blender camera and the overlay share a fixed frame on the portrait.
// Assemble the contact lighting once, outside the pointer animation loop.
export function createShell(image) {
  const shell = document.createElement('canvas')
  shell.width = 960
  shell.height = 1200
  const ctx = shell.getContext('2d')
  ctx.scale(2, 2)

  // Confine the chin shadow to the neck so it never falls on the page.
  ctx.save()
  ctx.clip(new Path2D('M95 397L397 431L355 586L236 584L105 511Z'))
  ctx.shadowColor = 'rgba(47, 12, 3, .64)'
  ctx.shadowOffsetY = 16
  ctx.shadowBlur = 24
  ctx.drawImage(image, 0, 0, 480, 600)
  ctx.restore()
  ctx.drawImage(image, 0, 0, 480, 600)

  // The raised arm passes in front of the near temple.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fill(new Path2D('M0 100L44 171C68 199 83 240 74 286L66 299Q52 305 47 325L0 325Z'))

  // A subtle spill from the recessed lenses onto their metal surrounds.
  ctx.globalCompositeOperation = 'source-atop'
  for (const [x, y, angle, radius] of [[251, 316, 0.19, 69], [383, 316, -0.23, 53]]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(radius, 24)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    light.addColorStop(0, 'rgba(223, 253, 255, .32)')
    light.addColorStop(0.55, 'rgba(105, 215, 255, .15)')
    light.addColorStop(1, 'rgba(60, 191, 255, 0)')
    ctx.fillStyle = light
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  return shell
}
