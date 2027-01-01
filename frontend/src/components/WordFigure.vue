<script setup>
// 应用题示意图：渲染 data/word-figures.js 生成的 SVG 线稿与图注。
// 仅允许白名单标签的纯静态线稿进入 v-html，杜绝外部数据触发 SVG 注入。
import { computed } from 'vue'

const props = defineProps({
  figure: { type: Object, default: null },
})

const ALLOWED_TAGS = new Set(['svg', 'circle', 'line', 'path', 'rect', 'text'])

function isSafeSvg(svg) {
  if (typeof svg !== 'string' || svg.length > 24000) return false
  if (!/^<svg\b[\s\S]*<\/svg>\s*$/.test(svg)) return false
  if (/(?:javascript|vbscript|data):|\bon[a-z]+\s*=/i.test(svg)) return false
  const tags = svg.match(/<\/?([a-zA-Z][\w:-]*)/g) || []
  return tags.every((t) => ALLOWED_TAGS.has(t.replace(/^<\/?/, '').toLowerCase()))
}

const safeSvg = computed(() => {
  const svg = props.figure && props.figure.svg
  return isSafeSvg(svg) ? svg : ''
})
</script>

<template>
  <figure v-if="figure" class="word-fig">
    <div class="word-fig__canvas" v-html="safeSvg"></div>
    <figcaption v-if="figure.caption" class="word-fig__cap">{{ figure.caption }}</figcaption>
  </figure>
</template>
