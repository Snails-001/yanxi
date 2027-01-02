<script setup>
import { computed } from 'vue'
import HanziPage from './HanziPage.vue'
import HanziCover from './HanziCover.vue'
import { IMPOSITION, pageOf } from '../data/booklet.js'
import { bookletPracticePage, getHanziType, hanziCoverMeta } from '../data/hanzi-practice.js'

// 一张 A4 横向印张的其中一面：并排两页 32 开小册子页面（封面 / 练习页）。
// 页序与模板库小册子相同：正面左 = 末页、右 = 封面；反面左 = 第 2 页、右 = 倒数第 2 页。
// 补齐到 4 的倍数产生的空白页不显示任何内容（留白占位），整张无内容的印张由视图直接略去。
const props = defineProps({
  doc: { type: Object, required: true },
  booklet: { type: Object, required: true },
  sheet: { type: Object, required: true },
  side: { type: String, required: true },
  glyphs: { type: Object, default: () => new Map() },
})

const slots = computed(() => (props.side === 'front' ? props.sheet.front : props.sheet.back))

const slotPages = computed(() =>
  slots.value.map((no) => {
    const { info, page } = bookletPracticePage(props.booklet, props.doc, no)
    return { no, info, page }
  })
)

const sheetStyle = computed(() => ({
  width: `${IMPOSITION.sheet.w}mm`,
  height: `${IMPOSITION.sheet.h}mm`,
  padding: `${IMPOSITION.padY}mm ${IMPOSITION.padX}mm`,
}))

const pageTitle = computed(() => getHanziType(props.doc.type).label)
const cover = computed(() => hanziCoverMeta(props.doc))
</script>

<template>
  <div class="imposition" :class="`imposition--${side}`">
    <div class="imposition__sheet" :style="sheetStyle">
      <div class="imposition__fold no-print"></div>
      <div class="imposition__pair">
        <div
          v-for="slot in slotPages"
          :key="slot.no"
          class="imposition__slot"
          :class="{ 'imposition__slot--blank': slot.info && slot.info.padded }"
        >
          <template v-if="!(slot.info && slot.info.padded)">
            <HanziCover
              v-if="slot.info && slot.info.type === 'cover'"
              :eyebrow="cover.eyebrow"
              :title="cover.title"
              :spec="cover.spec"
              :excerpt="cover.excerpt"
              :note="cover.note"
            />
            <HanziPage
              v-else
              variant="booklet"
              :type="doc.type"
              :layout="doc.layout"
              :page="slot.page"
              :glyphs="glyphs"
              :title="pageTitle"
            />
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
