<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { createShell } from './helmetShell'
import { createHelmetFlow } from './helmetFlow'
import portrait from '@/assets/zane.webp'
import helmet from '@/assets/helmet-panel.webp'

const surface = ref(null)
const pinned = ref(false)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const image = new Image()
let flow, ctx, frame, lastTime, previous
let reveal = 0
let shell

function schedule() {
  if (shell && !frame)
    frame = requestAnimationFrame(draw)
}

function draw(now) {
  frame = 0
  const dt = Math.min(2, (now - lastTime) * 0.06 || 1)
  lastTime = now
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  if (flow) {
    if (flow.advance(dt))
      ctx.putImageData(flow.stencil(), 0, 0)
    else flow = null
  }

  // A tap or keyboard activation holds the entire helmet in view.
  const target = Number(pinned.value)
  reveal = reduced.matches ? target : Math.max(0, Math.min(1, reveal + (target ? 1 : -1) * dt / 36))
  if (reveal > 0) {
    const depth = height * reveal
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, depth)
    ctx.quadraticCurveTo(width / 2, depth + Math.sin(reveal * Math.PI) * 180, width, depth)
    ctx.lineTo(width, 0)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-in'
  ctx.drawImage(shell, 0, 0)
  if (flow && previous && !pinned.value) {
    // Keep the moving reflection inside the exposed metal.
    ctx.globalCompositeOperation = 'source-atop'
    const x = width * previous.x
    const y = height * previous.y
    const reflection = ctx.createLinearGradient(x - 100, y - 25, x + 100, y + 25)
    reflection.addColorStop(0, 'rgba(255,242,210,0)')
    reflection.addColorStop(0.5, 'rgba(255,242,210,.19)')
    reflection.addColorStop(1, 'rgba(255,242,210,0)')
    ctx.fillStyle = reflection
    ctx.fillRect(0, 0, width, height)
  }
  ctx.globalCompositeOperation = 'source-over'
  if (flow || reveal !== target)
    schedule()
}

function track(event) {
  if (event.pointerType === 'touch' || reduced.matches || pinned.value)
    return
  const rect = surface.value.getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width
  const y = (event.clientY - rect.top) / rect.height
  const prev = previous
  previous = { x, y, time: event.timeStamp }
  if (Math.hypot(x - 0.5, y - 0.5) > 0.59)
    return

  // Sample the whole sweep, even when the browser coalesces pointer events.
  const dx = prev ? x - prev.x : 0.16
  const dy = prev ? y - prev.y : -0.035
  const distance = Math.hypot(dx, dy)
  if (distance < 0.001)
    return
  const elapsed = prev ? Math.max(8, event.timeStamp - prev.time) : 16
  const force = Math.min(4.2, distance * 1150 / Math.min(50, elapsed))
  const steps = Math.min(8, Math.ceil(distance / 0.12))
  const scale = force / (distance * Math.sqrt(steps))
  flow ||= createHelmetFlow()
  for (let i = 0; i < steps; i++) {
    const f = i / steps
    flow.push(x - dx * f, y - dy * f, dx * scale, dy * scale)
  }
  schedule()
}

function toggle() {
  pinned.value = !pinned.value
  previous = null
  schedule()
}

function reset() {
  pinned.value = false
  flow = null
  previous = null
  schedule()
}

defineExpose({ track })
onMounted(() => {
  ctx = surface.value.getContext('2d')
  image.onload = () => {
    shell = createShell(image, ctx.canvas.width, ctx.canvas.height)
    schedule()
  }
  image.fetchPriority = 'low'
  image.src = helmet
  reduced.addEventListener('change', reset)
  window.addEventListener('blur', reset)
})
onUnmounted(() => {
  image.onload = null
  cancelAnimationFrame(frame)
  reduced.removeEventListener('change', reset)
  window.removeEventListener('blur', reset)
})
</script>

<template>
  <div class="hero-photo">
    <img
      :src="portrait" alt="以中国健美运动员陈康为参考生成的健身主题肖像"
      width="1122" height="1402" fetchpriority="high"
    >
    <button
      class="helmet" type="button" aria-label="切换钢铁侠头盔" :aria-pressed="pinned"
      @click="toggle" @keydown.esc="reset" @blur="reset"
    >
      <canvas ref="surface" width="480" height="600" aria-hidden="true" />
    </button>
  </div>
</template>
