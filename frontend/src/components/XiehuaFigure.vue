<script setup>
import { computed } from 'vue'

// 题图卡：单幅或 2–4 格连环图（插图全部为 public/xiehua/*.svg 静态线稿，760 × 560）。
const props = defineProps({
  figure: { type: Object, required: true },
  compact: { type: Boolean, default: false },
})

const ratio = computed(() => {
  const r = Array.isArray(props.figure.ratio) ? props.figure.ratio : [760, 560]
  const w = Number(r[0]) > 0 ? Number(r[0]) : 760
  const h = Number(r[1]) > 0 ? Number(r[1]) : 560
  return `${w} / ${h}`
})
const panelText = computed(() => (props.figure.panels > 1 ? `共 ${props.figure.panels} 幅图` : '单幅图'))
</script>

<template>
  <figure class="xh-figure" :class="{ 'xh-figure--compact': compact }">
    <div class="xh-figure__canvas" :style="{ aspectRatio: ratio }">
      <img class="xh-figure__img" :src="figure.image" :alt="`看图写话插图：${figure.title}`" />
    </div>
    <figcaption class="xh-figure__cap">
      <span class="xh-figure__title">{{ figure.title }}</span>
      <span class="xh-figure__meta">{{ panelText }} · {{ figure.caption }}</span>
    </figcaption>
  </figure>
</template>
