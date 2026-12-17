// Simulate velocity on a padded grid so eddies can cross the silhouette.
const W = 96
const H = 120
const pad = 12
const stride = W + 2 * pad
const size = stride * (H + 2 * pad)
const field = () => new Float32Array(size)
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

function sample(data, x, y) {
  const i = Math.floor(x) + Math.floor(y) * stride
  const u = x % 1
  const v = y % 1
  return (data[i] * (1 - u) + data[i + 1] * u) * (1 - v)
    + (data[i + stride] * (1 - u) + data[i + stride + 1] * u) * v
}

export function createHelmetFlow() {
  const vx = field()
  const vy = field()
  const ax = field()
  const ay = field()
  const divergence = field()
  let pressure = field()
  let scratch = field()
  const strength = field()
  const mask = new ImageData(W * 5, H * 5)

  function push(x, y, dx, dy) {
    const cx = x * W + pad
    const cy = y * H + pad
    const r = 23
    for (let j = Math.max(1, Math.floor(cy - r)); j <= Math.min(H + 2 * pad - 2, cy + r); j++) {
      for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(stride - 2, cx + r); i++) {
        const a = (i - cx) / r
        const b = (j - cy) / r
        const falloff = Math.max(0, 1 - a * a - b * b) ** 2
        const k = j * stride + i
        vx[k] += dx * falloff
        vy[k] += dy * falloff
      }
    }
  }

  function advance(dt) {
    const decay = 0.964 ** dt
    for (let j = 1; j < H + 2 * pad - 1; j++) {
      for (let i = 1; i < stride - 1; i++) {
        const k = j * stride + i
        const x = clamp(i - vx[k] * dt, 0, stride - 1.01)
        const y = clamp(j - vy[k] * dt, 0, H + 2 * pad - 1.01)
        ax[k] = decay * sample(vx, x, y)
        ay[k] = decay * sample(vy, x, y)
      }
    }
    // Project out divergence to curl the two sides of each stroke.
    const end = size - stride - 1
    for (let k = stride + 1; k < end; k++)
      divergence[k] = (ax[k + 1] - ax[k - 1] + ay[k + stride] - ay[k - stride]) * 0.5
    for (let n = 0; n < 8; n++) {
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
      strength[k] = Math.sqrt(x * x + y * y) * clamp(1 - x * 0.23, 0.16, 1.8)
      peak = Math.max(peak, strength[k])
    }
    return peak > 0.17
  }

  // Upsample before thresholding to keep the liquid cuts crisp on high-DPI screens.
  function stencil() {
    let offset = 3
    for (let j = 0; j < mask.height; j++) {
      const row = (pad + Math.floor(j / 5)) * stride + pad
      const t = (j % 5) / 5
      let v = strength[row] * (1 - t) + strength[row + stride] * t
      for (let i = 1; i <= W; i++) {
        const k = row + i
        const next = strength[k] * (1 - t) + strength[k + stride] * t
        const step = (next - v) / 5
        for (let n = 0; n < 5; n++) {
          mask.data[offset] = (v - 0.21) * 16000
          offset += 4
          v += step
        }
        v = next
      }
    }
    return mask
  }

  return { push, advance, stencil }
}
