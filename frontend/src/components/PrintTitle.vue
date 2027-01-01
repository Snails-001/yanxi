<script setup>
import { computed } from 'vue'
import { serifGlyphMetrics, serifGlyphs } from '../data/serif-glyphs.js'

/**
 * 打印标题：屏幕上仍渲染为文字；打印时改画 SVG 字形路径。
 *
 * 部分 Windows 环境里，浏览器打印预览渲染系统中文衬线字体时会写出错误的字宽，
 * 标题字符挤成一团、看起来像缺字（屏幕预览却正常）。这里在打印时完全绕开字体，
 * 用预先导出的 Noto Serif SC（600）字形轮廓绘制，任何环境下打印结果都一致。
 * 若标题里出现字形表之外的字符，则退回普通文字打印，不会漏字。
 */
const props = defineProps({
  text: { type: String, required: true },
})

const layout = computed(() => {
  const parts = []
  let x = 0
  let supported = true
  for (const ch of Array.from(String(props.text ?? ''))) {
    const g = serifGlyphs[ch]
    if (!g) {
      supported = false
      continue
    }
    if (g[1]) parts.push({ x, d: g[1] })
    x += g[0]
  }
  return { supported, width: Math.max(x, 1), parts }
})

const svgStyle = computed(() => ({
  width: `${(layout.value.width / serifGlyphMetrics.upem).toFixed(4)}em`,
  height: '1em',
}))
const viewBox = computed(() => `0 0 ${layout.value.width} ${serifGlyphMetrics.upem}`)
const glyphTransform = (x) => `translate(${x} ${serifGlyphMetrics.ascent}) scale(1 -1)`
</script>

<template>
  <span class="ptitle" :class="{ 'ptitle--path': layout.supported }">
    <span class="ptitle__text">{{ text }}</span>
    <svg
      v-if="layout.supported"
      class="ptitle__svg"
      :viewBox="viewBox"
      :style="svgStyle"
      aria-hidden="true"
      focusable="false"
    >
      <g v-for="(p, i) in layout.parts" :key="i" :transform="glyphTransform(p.x)">
        <path :d="p.d" />
      </g>
    </svg>
  </span>
</template>
