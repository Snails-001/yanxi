<script setup>
import { computed } from 'vue'

// 12 时制钟面：viewBox 100×100，圆心 (50,50)，半径 48。
// 角度以 12 点方向为 0° 顺时针计；时针随分钟连续移动（半点时位于两数正中）。
const props = defineProps({
  hour: { type: Number, required: true },
  minute: { type: Number, required: true },
})

const RIM = 48
const pos = (deg, radius) => {
  const rad = ((deg - 90) * Math.PI) / 180
  return { x: 50 + radius * Math.cos(rad), y: 50 + radius * Math.sin(rad) }
}

const ticks = computed(() =>
  Array.from({ length: 60 }, (_, i) => {
    const major = i % 5 === 0
    const p1 = pos(i * 6, major ? 42 : 44.5)
    const p2 = pos(i * 6, RIM - 1)
    return { i, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, major }
  })
)

const numbers = computed(() =>
  Array.from({ length: 12 }, (_, i) => {
    const n = i + 1
    const p = pos(n * 30, 34.5)
    return { n, x: p.x, y: p.y }
  })
)

const hourHand = computed(() => pos((props.hour % 12) * 30 + props.minute * 0.5, 23))
const minuteHand = computed(() => pos(props.minute * 6, 35))
</script>

<template>
  <svg class="clock-face" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <circle cx="50" cy="50" r="47" class="clock-face__rim" />
    <line
      v-for="t in ticks"
      :key="t.i"
      :x1="t.x1"
      :y1="t.y1"
      :x2="t.x2"
      :y2="t.y2"
      class="clock-face__tick"
      :class="{ 'clock-face__tick--major': t.major }"
    />
    <text v-for="n in numbers" :key="n.n" :x="n.x" :y="n.y" class="clock-face__num">{{ n.n }}</text>
    <line x1="50" y1="50" :x2="hourHand.x" :y2="hourHand.y" class="clock-face__hand clock-face__hand--hour" />
    <line x1="50" y1="50" :x2="minuteHand.x" :y2="minuteHand.y" class="clock-face__hand clock-face__hand--minute" />
    <circle cx="50" cy="50" r="2" class="clock-face__pin" />
  </svg>
</template>
