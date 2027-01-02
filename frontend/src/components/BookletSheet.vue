<script setup>
import { computed } from 'vue'
import PaperSheet from './PaperSheet.vue'
import BookletCover from './BookletCover.vue'
import { IMPOSITION, pageOf } from '../data/booklet.js'

// 一张 A4 横向印张的其中一面：并排两页 32 开小册子页面。
// 正面左 = 末页、右 = 封面（对折后封面朝外）；反面左 = 第 2 页、右 = 倒数第 2 页。
// 工作台只预览与打印第 1 张正面；不显示整册页序标注与封面页数。
const props = defineProps({
  template: { type: Object, required: true },
  layout: { type: Object, required: true },
  booklet: { type: Object, required: true },
  sheet: { type: Object, required: true },
  side: { type: String, required: true },
  capacity: { type: String, default: '' },
  palette: { type: Object, default: null },
})

const slots = computed(() => (props.side === 'front' ? props.sheet.front : props.sheet.back))

const slotPages = computed(() =>
  slots.value.map((no) => ({
    no,
    info: pageOf(props.booklet, no),
  }))
)

const sheetStyle = computed(() => ({
  width: `${IMPOSITION.sheet.w}mm`,
  height: `${IMPOSITION.sheet.h}mm`,
  padding: `${IMPOSITION.padY}mm ${IMPOSITION.padX}mm`,
}))
</script>

<template>
  <div class="imposition" :class="`imposition--${side}`">
    <div class="imposition__sheet" :style="sheetStyle">
      <div class="imposition__fold no-print"></div>
      <div class="imposition__pair">
        <div v-for="slot in slotPages" :key="slot.no" class="imposition__slot">
          <BookletCover
            v-if="slot.info && slot.info.type === 'cover'"
            :template="template"
            :layout="layout"
            :capacity="capacity"
            :palette="palette"
          />
          <PaperSheet
            v-else
            :template="template"
            :page="slot.no"
            variant="booklet"
            :layout="layout"
            :palette="palette"
          />
        </div>
      </div>
    </div>
  </div>
</template>
