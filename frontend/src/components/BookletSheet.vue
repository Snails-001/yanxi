<script setup>
import { computed } from 'vue'
import PaperSheet from './PaperSheet.vue'
import BookletCover from './BookletCover.vue'
import { IMPOSITION, pageOf } from '../data/booklet.js'

// 一张 A4 横向印张的其中一面：并排两页 32 开小册子页面。
// 正面左 = 末页、右 = 封面（对折后封面朝外）；反面左 = 第 2 页、右 = 倒数第 2 页。
// rotate 为 true 时整面旋转 180°，用于适配打印机的「长边翻转」双面方式。
const props = defineProps({
  template: { type: Object, required: true },
  layout: { type: Object, required: true },
  booklet: { type: Object, required: true },
  sheet: { type: Object, required: true },
  side: { type: String, required: true },
  capacity: { type: String, default: '' },
  rotate: { type: Boolean, default: false },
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

const sideLabel = computed(() => (props.side === 'front' ? '正面' : '反面'))
</script>

<template>
  <div class="imposition" :class="`imposition--${side}`">
    <div class="imposition__caption no-print">
      <span class="imposition__no">第 {{ sheet.index }} 张 · {{ sideLabel }}</span>
      <span class="imposition__order">
        左 第 {{ slots[0] }} 页　|　右 第 {{ slots[1] }} 页
      </span>
      <span class="imposition__hint">
        {{ side === 'front' ? '对折后右半页朝外' : '对折后位于内页' }}
      </span>
    </div>

    <div class="imposition__sheet" :style="sheetStyle">
      <div class="imposition__fold no-print"></div>
      <div class="imposition__pair" :class="{ 'imposition__pair--rotated': rotate }">
        <div v-for="slot in slotPages" :key="slot.no" class="imposition__slot">
          <BookletCover
            v-if="slot.info && slot.info.type === 'cover'"
            :template="template"
            :layout="layout"
            :capacity="capacity"
            :total="booklet.total"
            :practice="booklet.practice"
            :palette="palette"
          />
          <PaperSheet
            v-else
            :template="template"
            :page="slot.no"
            variant="booklet"
            :layout="layout"
            :total="booklet.total"
            :palette="palette"
          />
        </div>
      </div>
    </div>
  </div>
</template>
