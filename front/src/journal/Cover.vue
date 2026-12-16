<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import Masthead from './Masthead.vue'
import portrait from '@/assets/zane.webp'

defineProps({ count: Number })
const field = ref(null)
const cover = ref(null)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let frame
let clearReveal
let lastTime = 0
let observer
let visible = true
let x = 0
let y = 0
let tx = 0
let ty = 0

// The contour field moves independently of the photograph.
function draw(time) {
  if (time && time - lastTime < 32 && visible && !motion.matches) {
    frame = requestAnimationFrame(draw)
    return
  }
  lastTime = time
  const t = motion.matches ? 0 : time / 3400
  x += (tx - x) * 0.065
  y += (ty - y) * 0.065
  const canvas = field.value
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.lineWidth = Math.max(1, w / 1650)
  ctx.strokeStyle = '#dedfd4'
  for (let j = -5; j < 12; j++) {
    ctx.beginPath()
    for (let i = -1; i <= 120; i++) {
      const u = i / 120
      const v = j / 7
      const px = u + 0.05 * Math.cos(v * 11 + t + 6 * u)
      const py = v + Math.sin(u * 8 + v * 4 + t * 0.56) * 0.16
        + Math.sin(u * 13 - v * 3 - t * 0.4) * 0.07
        + Math.cos(u * 4 + t * 0.3) * 0.09
      const d = (px - x - 0.5) ** 2 + (py - y - 0.5) ** 2
      ctx.lineTo((px * 1.25 - 0.125) * w, (py - 0.12 * Math.exp(-d * 14)) * h)
    }
    ctx.stroke()
  }
  if (!motion.matches && visible)
    frame = requestAnimationFrame(draw)
}
function resize() {
  const scale = Math.min(1.6, devicePixelRatio)
  field.value.width = cover.value.clientWidth * scale
  field.value.height = cover.value.clientHeight * scale
  cancelAnimationFrame(frame)
  draw(performance.now())
}
function follow(e) {
  if (motion.matches)
    return
  const box = cover.value.getBoundingClientRect()
  tx = (e.clientX - box.left) / box.width - 0.5
  ty = (e.clientY - box.top) / box.height - 0.5
  const layer = cover.value.querySelector('.ink-print')
  const bounds = layer.getBoundingClientRect()
  const px = (e.clientX - bounds.left) / bounds.width
  const py = (e.clientY - bounds.top) / bounds.height
  layer.style.setProperty('--sweep', (py * 100 + (px - .5) * 26) + '%')
  layer.classList.toggle('active', px > .06 && px < .94 && py > 0 && py < .85)
  clearTimeout(clearReveal)
  clearReveal = setTimeout(() => layer.classList.remove('active'), 650)
  cover.value.style.setProperty('--x', `${tx * 52}px`)
  cover.value.style.setProperty('--y', `${ty * 52}px`)
}
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible)
      resize()
  })
  observer.observe(cover.value)
  window.addEventListener('resize', resize)
  motion.addEventListener('change', resize)
})
onUnmounted(() => {
  clearTimeout(clearReveal)
  observer.disconnect()
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', resize)
  motion.removeEventListener('change', resize)
})
</script>

<template>
  <section ref="cover" class="cover" @pointermove="follow">
    <h1 class="sr-only">Zane 的个人博客</h1>
    <canvas ref="field" aria-hidden="true" />
    <svg class="signature" viewBox="0 0 1500 520" fill="none" aria-hidden="true">
      <path d="M-50 258Q133 125 512 90Q205 247 48 477C241 328 501 233 598 219C555 172 376 340 411 384S603 266 639 206L578 336Q575 368 685 269L822 144L718 313Q1002 30 911 205C762 486 1140 241 1177 116C1120 53 930 310 1062 316Q1176 333 1555 82" />
      <path d="M-50 484Q581 295 1550 377" />
    </svg>
    <img class="hero-photo" :src="portrait" alt="以中国健美运动员陈康为参考生成的健身主题肖像" width="1122" height="1402" fetchpriority="high">
    <img class="hero-photo ink-print" :src="portrait" alt="" width="1122" height="1402" aria-hidden="true">
    <Masthead />
    <RouterLink class="pass" to="/archives" aria-label="查看文章归档">
      <span>ARCHIVE</span>
      <svg viewBox="0 0 102 194" class="pass-line" preserveAspectRatio="none" aria-hidden="true">
        <path d="M1 25Q1 18 8 18H48C62 18 61 1 75 1H94Q101 1 101 8V186Q101 193 94 193H8Q1 193 1 186Z" />
      </svg>
      <svg class="barbell" viewBox="0 0 90 54" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true">
        <g transform="rotate(-16 45 27)">
          <path d="M3 24h84v6H3z" />
          <g v-for="i in [0, 1]" :key="i" :transform="i ? 'translate(90 0) scale(-1 1)' : ''" fill="var(--paper)">
            <rect x="10" y="15" width="7" height="24" rx="2" /><rect x="17" y="9" width="8" height="36" rx="2" /><rect x="25" y="6" width="6" height="42" rx="2" />
          </g>
        </g>
      </svg>
      <strong>{{ count || '—' }} NOTES</strong>
      <div class="barcode" />
      <b>EST. 2023</b>
    </RouterLink>
    <RouterLink class="down" to="/#journal" aria-label="向下浏览文章">
      <span>SCROLL</span>
      <svg viewBox="0 0 32 38" aria-hidden="true"><path d="M16 2v32M3 21l13 13 13-13" /></svg>
    </RouterLink>
  </section>
</template>
