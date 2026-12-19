// One velocity field drives the paper trail and the sharper reveal on the face.
// A short padded border lets eddies cross the edges without wrapping around.
const pad = 4
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

function sample(data, x, y, stride) {
  const column = Math.floor(x)
  const row = Math.floor(y)
  const i = column + row * stride
  const u = x - column
  const v = y - row
  return (data[i] * (1 - u) + data[i + 1] * u) * (1 - v)
    + (data[i + stride] * (1 - u) + data[i + stride + 1] * u) * v
}

export function createHelmetFlow(aspect, paper) {
  const height = clamp(Math.round(145 / Math.sqrt(aspect)), 72, 170)
  const width = Math.round(height * clamp(aspect, 0.35, 3))
  const stride = width + 2 * pad
  const rows = height + 2 * pad
  const size = stride * rows
  const field = () => new Float32Array(size)
  const vx = field()
  const vy = field()
  const ax = field()
  const ay = field()
  const divergence = field()
  let pressure = field()
  let scratch = field()
  const strength = field()
  const mask = new ImageData(480, 600)
  const columns = new Uint16Array(mask.width)
  const weights = new Float32Array(mask.width)
  const line = new Float32Array(stride)
  paper.width = width
  paper.height = height
  const ctx = paper.getContext('2d')
  const ink = ctx.createImageData(width, height)
  const radius = Math.min(width * 0.23, height * 0.16)

  // Spread one frame's movement along the whole segment. Cap the impulse,
  // so a coalesced pointer event doesn't break the trail into little islands.
  function push(from, to) {
    const dx = (to.x - from.x) * width
    const dy = (to.y - from.y) * height
    const length = Math.hypot(dx, dy)
    if (length < 0.025)
      return
    const steps = Math.min(32, Math.ceil(length / (radius * 0.34)))
    const force = Math.min(3.2, 0.63 * length ** 0.78) / (length * Math.min(steps, 3))
    for (let step = 1; step <= steps; step++) {
      const cx = from.x * width + pad + dx * step / steps
      const cy = from.y * height + pad + dy * step / steps
      const minX = Math.max(1, Math.floor(cx - radius))
      const maxX = Math.min(stride - 2, cx + radius)
      for (let j = Math.max(1, Math.floor(cy - radius)); j <= Math.min(rows - 2, cy + radius); j++) {
        for (let i = minX; i <= maxX; i++) {
          const a = (i - cx) / radius
          const b = (j - cy) / radius
          const falloff = Math.max(0, 1 - a * a - b * b) ** 2
          const k = j * stride + i
          vx[k] += dx * force * falloff
          vy[k] += dy * force * falloff
        }
      }
    }
  }

  function advance(dt) {
    const decay = 0.951 ** dt
    const persistence = 0.8 ** dt
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < stride - 1; i++) {
        const k = j * stride + i
        const x = clamp(i - vx[k] * dt, 0, stride - 1.01)
        const y = clamp(j - vy[k] * dt, 0, rows - 1.01)
        ax[k] = decay * sample(vx, x, y, stride)
        ay[k] = decay * sample(vy, x, y, stride)
      }
    }
    // Project out divergence to curl the two sides of each stroke.
    const end = size - stride - 1
    for (let k = stride + 1; k < end; k++)
      divergence[k] = (ax[k + 1] - ax[k - 1] + ay[k + stride] - ay[k - stride]) * 0.5
    for (let n = 0; n < 6; n++) {
      for (let k = stride + 1; k < end; k++)
        scratch[k] = (pressure[k - 1] + pressure[k + 1] + pressure[k - stride] + pressure[k + stride] - divergence[k]) * 0.25
      const swap = pressure
      pressure = scratch
      scratch = swap
    }
    let peak = 0
    for (let k = stride + 1; k < end; k++) {
      const x = ax[k] - (pressure[k + 1] - pressure[k - 1]) * 0.5
      const y = ay[k] - (pressure[k + stride] - pressure[k - stride]) * 0.5
      vx[k] = x
      vy[k] = y
      const speed = Math.sqrt(x * x + y * y) * clamp(1 - x * 0.16, 0.5, 1.5)
      // A brief persistence joins successive strokes without freezing the edge.
      strength[k] = Math.max(speed, strength[k] * persistence)
      peak = Math.max(peak, strength[k])
    }
    let offset = 3
    for (let j = 0; j < height; j++) {
      const row = (pad + j) * stride + pad
      for (let i = 0; i < width; i++) {
        ink.data[offset] = (strength[row + i] - 0.095) * 2450
        offset += 4
      }
    }
    ctx.putImageData(ink, 0, 0)
    return peak > 0.09
  }

  // Sample only the part under the moving helmet at full canvas resolution.
  function stencil(face) {
    const left = pad + face.x * width
    const top = pad + face.y * height
    const dx = face.width * width / mask.width
    const dy = face.height * height / mask.height
    // Reuse the same horizontal weights for all 600 lines of the mask.
    for (let i = 0; i < mask.width; i++) {
      const x = clamp(left + i * dx, 0, stride - 1.01)
      columns[i] = Math.floor(x)
      weights[i] = x - columns[i]
    }
    let offset = 3
    for (let j = 0; j < mask.height; j++) {
      const y = clamp(top + j * dy, 0, rows - 1.01)
      const row = Math.floor(y) * stride
      const v = y - Math.floor(y)
      for (let k = columns[0]; k <= columns[mask.width - 1] + 1; k++)
        line[k] = strength[row + k] * (1 - v) + strength[row + k + stride] * v
      for (let i = 0; i < mask.width; i++) {
        const k = columns[i]
        const speed = line[k] + weights[i] * (line[k + 1] - line[k])
        mask.data[offset] = (speed - 0.21) * 4400
        offset += 4
      }
    }
    return mask
  }

  return { push, advance, stencil }
}
