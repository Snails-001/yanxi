<script setup>
import { computed } from 'vue'
import PrintFoot from './PrintFoot.vue'
import PrintTitle from './PrintTitle.vue'
import { paletteVars } from '../data/paperColors.js'
import { BOOKLET_PAGE, bookletMarginOf } from '../data/booklet.js'

// 小册子封面：122 × 175 mm。封面是唯一带标题与信息栏的一页，
// 练习页不设页眉，版面全部留给书写。
const props = defineProps({
  template: { type: Object, required: true },
  layout: { type: Object, required: true },
  capacity: { type: String, default: '' },
  total: { type: Number, default: 0 },
  practice: { type: Number, default: 0 },
  palette: { type: Object, default: null },
})

const pageStyle = computed(() => {
  const m = bookletMarginOf(props.template)
  return {
    ...(props.palette ? paletteVars(props.palette) : {}),
    width: `${BOOKLET_PAGE.w}mm`,
    height: `${BOOKLET_PAGE.h}mm`,
    padding: `${m.top}mm ${m.x}mm ${m.bottom}mm`,
  }
})
</script>

<template>
  <div class="paper paper--booklet booklet-cover" :style="pageStyle">
    <div class="booklet-cover__top">
      <div class="booklet-cover__eyebrow">
        {{ template.subjectName }} · {{ template.grades }} 年级
      </div>
      <div class="booklet-cover__title"><PrintTitle :text="template.name" /></div>
      <div class="booklet-cover__rule"></div>
      <div class="booklet-cover__spec">{{ template.cellSpec }}</div>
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
      <p>{{ template.notes }}</p>
      <p v-if="capacity">每页容量：{{ capacity }}</p>
    </div>

    <div class="booklet-cover__foot">
      <span>共 {{ total }} 页 · 练习 {{ practice }} 页</span>
      <PrintFoot />
      <span class="foot-end">32 开 122 × 175 mm</span>
    </div>
  </div>
</template>
