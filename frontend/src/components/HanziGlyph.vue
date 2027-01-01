<script setup>
import { computed } from 'vue'

// 汉字字形：用笔顺数据里的笔画轮廓 SVG 绘制（楷体字形，按书写顺序排列），
// 没有笔顺数据（字库未收录或仍在加载）时回退为普通字体显示。
// variant：
//   model 范字（黑色实心）
//   trace 描红（淡色整字）
//   step  按笔顺描红：只画前 count 笔，之前的笔画淡、当前笔稍深
//   guide 笔顺示范：只画前 count 笔，之前的笔画灰、当前笔黑色
const props = defineProps({
  ch: { type: String, default: '' },
  strokes: { type: Array, default: null },
  variant: { type: String, default: 'model' },
  count: { type: Number, default: 0 },
})

const partial = computed(() => props.variant === 'step' || props.variant === 'guide')

const visible = computed(() => {
  if (!props.strokes || !props.strokes.length) return []
  if (!partial.value) return props.strokes
  const n = props.count > 0 ? Math.min(props.count, props.strokes.length) : props.strokes.length
  return props.strokes.slice(0, n)
})

function pathClass(i) {
  if (!partial.value) return ''
  return i === visible.value.length - 1 ? 'is-cur' : 'is-prev'
}
</script>

<template>
  <svg
    v-if="strokes && strokes.length"
    class="hz-glyph"
    :class="`hz-glyph--${variant}`"
    viewBox="0 0 1024 1024"
    aria-hidden="true"
    focusable="false"
  >
    <g transform="translate(0, 900) scale(1, -1)">
      <path v-for="(d, i) in visible" :key="i" :d="d" :class="pathClass(i)" />
    </g>
  </svg>
  <span v-else class="hz-fallback" :class="`hz-fallback--${variant}`" aria-hidden="true">{{ ch }}</span>
</template>
