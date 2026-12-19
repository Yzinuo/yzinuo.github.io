<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { createShell } from './helmetShell'
import { createHelmetFlow } from './helmetFlow'
import portrait from '@/assets/zane.webp'
import helmet from '@/assets/helmet-mk3.webp'
import grid from '@/assets/helmet-grid.webp'

const figure = ref(null)
const paper = ref(null)
const surface = ref(null)
const pinned = ref(false)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const image = new Image()
const center = { x: 0.5, y: 0.5 }
let aim = center
let pose = center
let tip, flow, ctx, frame, lastTime, shell
let flowing = false
let reveal = 0

function schedule() {
  if (!frame)
    frame = requestAnimationFrame(draw)
}

function ease(from, to, rate, dt) {
  const t = 1 - Math.exp(-rate * dt)
  if (Math.abs(to.x - from.x) + Math.abs(to.y - from.y) < 0.0005)
    return to
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

// The solid shell inherits the entire pose. Only the floating sketch drifts.
function sway(dt) {
  pose = reduced.matches ? center : ease(pose, aim, 0.045, dt)
  // Scale just the pose, keeping the full pointer path for the fluid reveal.
  const u = (pose.x - 0.5) * 0.9
  const v = (pose.y - 0.5) * 0.9
  const style = figure.value.style
  style.transform = `translate3d(${-50 + u * 1.1}%, ${v * 0.6}%, 0)
    perspective(1500px) rotateY(${u * 2.8}deg) rotateX(${-v * 1.3}deg) rotateZ(${u * 0.82}deg)`
  style.setProperty('--drift', `translate3d(${-u * 1.25}%, ${-v * 0.9}%, 0)`)
}

function faceBounds() {
  const box = paper.value.getBoundingClientRect()
  const rect = surface.value.getBoundingClientRect()
  return {
    x: (rect.left - box.left) / box.width,
    y: (rect.top - box.top) / box.height,
    width: rect.width / box.width,
    height: rect.height / box.height,
  }
}

function draw(now) {
  frame = 0
  const dt = Math.min(2, (now - lastTime) * 0.06 || 1)
  lastTime = now
  if (pose !== aim)
    sway(dt)
  const target = Number(pinned.value)
  if (flowing || reveal !== target) {
    if (flowing && tip) {
      const next = ease(tip, aim, 0.46, dt)
      flow.push(tip, next)
      tip = next
    }
    if (flowing)
      flowing = flow.advance(dt)
    if (shell)
      paint(dt, target)
  }
  if (flowing || (shell && reveal !== target) || pose !== aim)
    schedule()
  else lastTime = 0
}

function paint(dt, target) {
  const { width, height } = ctx.canvas
  const face = flowing && faceBounds()
  if (face)
    ctx.putImageData(flow.stencil(face), 0, 0)
  else
    ctx.clearRect(0, 0, width, height)

  // A tap or keyboard activation holds the entire helmet in view.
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
  ctx.drawImage(shell, 0, 0, width, height)
  if (face && tip && !pinned.value) {
    ctx.globalCompositeOperation = 'source-atop'
    const x = width * (tip.x - face.x) / face.width
    const y = height * (tip.y - face.y) / face.height
    const reflection = ctx.createLinearGradient(x - 100, y - 25, x + 100, y + 25)
    reflection.addColorStop(0, 'rgba(255,242,210,0)')
    reflection.addColorStop(0.5, 'rgba(255,242,210,.19)')
    reflection.addColorStop(1, 'rgba(255,242,210,0)')
    ctx.fillStyle = reflection
    ctx.fillRect(0, 0, width, height)
  }
  ctx.globalCompositeOperation = 'source-over'
}

function track(x, y, aspect) {
  aim = { x, y }
  if (!pinned.value) {
    tip ||= { x: x - 0.04, y: y + 0.008 }
    flow ||= createHelmetFlow(aspect, paper.value)
    flowing = true
  }
  schedule()
}

function leave() {
  aim = center
  tip = null
  schedule()
}

function toggle() {
  pinned.value = !pinned.value
  tip = null
  schedule()
}

function reset() {
  pinned.value = false
  flow = null
  flowing = false
  reveal = 0
  paper.value.getContext('2d').clearRect(0, 0, paper.value.width, paper.value.height)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  leave()
}

defineExpose({ track, leave, reset })
onMounted(() => {
  ctx = surface.value.getContext('2d')
  image.onload = () => {
    shell = createShell(image)
    schedule()
  }
  image.fetchPriority = 'low'
  image.src = helmet
  window.addEventListener('blur', reset)
})
onUnmounted(() => {
  image.onload = null
  cancelAnimationFrame(frame)
  window.removeEventListener('blur', reset)
})
</script>

<template>
  <canvas ref="paper" class="wake" aria-hidden="true" />
  <div ref="figure" class="hero-photo">
    <img
      :src="portrait" alt="以中国健美运动员陈康为参考生成的健身主题肖像"
      width="1122" height="1402" fetchpriority="high"
    >
    <button
      class="helmet" type="button" aria-label="切换钢铁侠头盔" :aria-pressed="pinned"
      @click="toggle" @keydown.esc="reset" @blur="reset"
    >
      <span class="helmet-guide" aria-hidden="true">
        <img :src="grid" alt="" draggable="false">
        <span class="helmet-scan" />
      </span>
      <canvas ref="surface" width="480" height="600" aria-hidden="true" />
    </button>
  </div>
</template>
