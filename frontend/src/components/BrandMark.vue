<script setup>
import { useId } from 'vue'

// 打印纸品牌标：砚池图形 +「砚习」字标。
// 颜色随所在纸张（currentColor 墨色 + 朱砂点），尺寸由父级 font-size 控制；
// 打印时保留图形与朱砂点颜色（print-color-adjust）。
const props = defineProps({
  // 只显示图形（用于空间局促处）
  markOnly: { type: Boolean, default: false },
})

const clipId = `yanxi-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
</script>

<template>
  <span class="brandmark" aria-label="砚习">
    <svg class="brandmark__logo" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <defs>
        <clipPath :id="clipId">
          <rect x="107" y="107" width="298" height="298" rx="75" />
        </clipPath>
      </defs>
      <rect x="92" y="92" width="328" height="328" rx="90" fill="none" stroke="currentColor" stroke-width="30" />
      <g :clip-path="`url(#${clipId})`">
        <path d="M107 270 Q256 310 405 270 L405 405 L107 405 Z" fill="currentColor" />
      </g>
      <circle cx="188" cy="188" r="32" fill="var(--accent)" />
    </svg>
    <span v-if="!props.markOnly" class="brandmark__name">砚习</span>
  </span>
</template>
