<script setup>
import { computed } from 'vue'
import BrandMark from './BrandMark.vue'
import { BOOKLET_PAGE, BOOKLET_MARGIN } from '../data/booklet.js'

// 小册子封面：122 × 175 mm。沿用模板库封面的版式（.booklet-cover），
// 内容换成汉字书写练习的标题、练习内容摘要与说明。
const props = defineProps({
  eyebrow: { type: String, default: '' },
  title: { type: String, default: '' },
  spec: { type: String, default: '' },
  excerpt: { type: String, default: '' },
  note: { type: String, default: '' },
  total: { type: Number, default: 0 },
  practice: { type: Number, default: 0 },
})

const pageStyle = computed(() => ({
  width: `${BOOKLET_PAGE.w}mm`,
  height: `${BOOKLET_PAGE.h}mm`,
  padding: `${BOOKLET_MARGIN.top}mm ${BOOKLET_MARGIN.x}mm ${BOOKLET_MARGIN.bottom}mm`,
}))
</script>

<template>
  <div class="paper paper--booklet booklet-cover hz-cover" :style="pageStyle">
    <div class="booklet-cover__top">
      <div class="booklet-cover__eyebrow">{{ eyebrow }}</div>
      <div class="booklet-cover__title">{{ title }}</div>
      <div class="booklet-cover__rule"></div>
      <div class="booklet-cover__spec">{{ spec }}</div>
    </div>

    <div class="booklet-cover__fields">
      <div class="booklet-cover__field">
        <span>姓名</span><i></i>
      </div>
      <div class="booklet-cover__field">
        <span>班级</span><i></i>
      </div>
      <div class="booklet-cover__field">
        <span>学校</span><i></i>
      </div>
      <div class="booklet-cover__field">
        <span>日期</span><i></i>
      </div>
    </div>

    <div class="booklet-cover__note">
      <p>{{ excerpt }}</p>
      <p>{{ note }}</p>
    </div>

    <div class="booklet-cover__foot">
      <span class="sheet-foot-mark sheet-foot-mark--start">
        <span>共 {{ total }} 页 · 练习 {{ practice }} 页</span>
        <BrandMark />
      </span>
      <span>32 开 122 × 175 mm</span>
    </div>
  </div>
</template>
