<script setup>
import { computed } from 'vue'
import PrintFoot from './PrintFoot.vue'
import PrintTitle from './PrintTitle.vue'
import {
  BOOKLET_PAGE,
  BOOKLET_MARGIN,
  BOOKLET_USABLE,
  BOOKLET_FOOT,
  PINYIN_GAP,
  FOURLINE_GAP,
} from '../data/booklet.js'

// 按 layout 参数以毫米真实尺寸渲染一张打印纸。
// variant = 'a4'      A4 标准练习纸：纵向 210 × 297 mm，横向 297 × 210 mm，带页眉信息栏
// variant = 'booklet' 32 开小册子练习页：122 × 175 mm，不设页眉，版面全部留给书写
const props = defineProps({
  template: { type: Object, required: true },
  page: { type: Number, default: 1 },
  variant: { type: String, default: 'a4' },
  layout: { type: Object, default: null },
  total: { type: Number, default: 0 },
})

const isBooklet = computed(() => props.variant === 'booklet')

// 版面参数：优先用外部传入的（小册子推导版式），否则用模板自带的 A4 版式
const L = computed(() => props.layout || props.template.layout)

const isLandscape = computed(() => !isBooklet.value && props.template.orientation === '横向')

const paperStyle = computed(() => {
  if (isBooklet.value) {
    return {
      width: `${BOOKLET_PAGE.w}mm`,
      height: `${BOOKLET_PAGE.h}mm`,
      padding: `${BOOKLET_MARGIN.top}mm ${BOOKLET_MARGIN.x}mm ${BOOKLET_MARGIN.bottom}mm`,
    }
  }
  return {
    width: isLandscape.value ? '297mm' : '210mm',
    minHeight: isLandscape.value ? '210mm' : '297mm',
  }
})

const bodyStyle = computed(() =>
  isBooklet.value ? { height: `${BOOKLET_USABLE.h}mm`, width: `${BOOKLET_USABLE.w}mm` } : {}
)

const footStyle = computed(() => (isBooklet.value ? { height: `${BOOKLET_FOOT}mm` } : {}))

const range = (n) => Array.from({ length: Math.max(0, Number(n) || 0) }, (_, i) => i)

// 网格类：田字格 / 米字格 / 方格
const gridCells = computed(() => range(L.value.cols * L.value.rows))

// 拼音田字格：每行 = 拼音四线格 + 田字格
const pinyinRows = computed(() => range(L.value.rows))

// 横线 / 四线三格
const lineRows = computed(() => range(L.value.rows))

// 栏位类：竖式 / 横式 / 口算
const blockRows = computed(() => range(L.value.rows))
const blockCols = computed(() => range(L.value.perRow))

// 口算题号
const blockNumbers = computed(() => {
  const list = []
  let n = 0
  blockRows.value.forEach(() => {
    blockCols.value.forEach(() => {
      n += 1
      list.push(n)
    })
  })
  return list
})

// 表格类
const tableHead = computed(() => L.value.head || [])
const tableRows = computed(() => range(L.value.rows))

// 应用题解题纸
const problemRows = computed(() => range(L.value.rows))
const stemLines = computed(() => range(L.value.stemLines))

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${L.value.cols}, ${L.value.cell}mm)`,
  gridAutoRows: `${L.value.cell}mm`,
}))

const pinyinStyle = computed(() => ({
  gridTemplateColumns: `repeat(${L.value.cols}, ${L.value.cell}mm)`,
  gridAutoRows: `${L.value.cell}mm`,
}))

const blockGridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${L.value.perRow}, ${L.value.blockW}mm)`,
  gridAutoRows: `${L.value.blockH}mm`,
}))

const rowHeightStyle = computed(() => ({ height: `${L.value.lineH}mm` }))
const tableRowStyle = computed(() => ({ height: `${L.value.rowH}mm` }))

// 四线格高度扣掉与下方田字格 / 下一组四线格的间隙，避免线条重合。
// 间隙用 margin 补回，行高与容量计算不受影响。
const pinyinLineStyle = computed(() => ({
  height: `${Math.max(1, L.value.pinyinH - PINYIN_GAP)}mm`,
  marginBottom: `${PINYIN_GAP}mm`,
}))

const fourlineRowStyle = computed(() => ({
  height: `${Math.max(1, L.value.lineH - FOURLINE_GAP)}mm`,
  marginBottom: `${FOURLINE_GAP}mm`,
}))

const pageText = computed(() =>
  props.total ? `第 ${props.page} 页 / 共 ${props.total} 页` : `第 ${props.page} 页`
)
</script>

<template>
  <div
    class="paper"
    :class="{ 'paper--landscape': isLandscape, 'paper--booklet': isBooklet }"
    :style="paperStyle"
  >
    <!-- A4 版式保留页眉信息栏；小册子练习页不设页眉 -->
    <div v-if="!isBooklet" class="paper__head">
      <span class="paper__title"><PrintTitle :text="template.name" /></span>
      <span class="paper__fields">
        <span>姓名<i></i></span>
        <span>班级<i></i></span>
        <span>日期<i></i></span>
      </span>
    </div>

    <div class="paper__body" :style="bodyStyle">
      <!-- 田字格 / 米字格 / 方格 -->
      <div v-if="L.kind === 'grid'" class="p-grid" :style="gridStyle">
        <span
          v-for="n in gridCells"
          :key="n"
          class="p-cell"
          :class="`p-cell--${L.variant}`"
        >
          <i v-if="L.variant === 'mizi'" class="p-diag p-diag--a"></i>
          <i v-if="L.variant === 'mizi'" class="p-diag p-diag--b"></i>
        </span>
      </div>

      <!-- 拼音田字格 -->
      <div v-else-if="L.kind === 'pinyin'" class="p-pinyin">
        <div v-for="r in pinyinRows" :key="r" class="p-pinyin__row">
          <div class="p-fourline" :style="pinyinLineStyle">
            <i></i><i></i><i></i><i></i>
          </div>
          <div class="p-grid" :style="pinyinStyle">
            <span
              v-for="c in L.cols"
              :key="`${r}-${c}`"
              class="p-cell p-cell--tianzi"
            ></span>
          </div>
        </div>
      </div>

      <!-- 横线本 -->
      <div v-else-if="L.kind === 'ruled'" class="p-ruled">
        <div
          v-for="r in lineRows"
          :key="r"
          class="p-ruled__line"
          :style="rowHeightStyle"
        ></div>
      </div>

      <!-- 四线三格 -->
      <div v-else-if="L.kind === 'fourline'" class="p-fourline-list">
        <div
          v-for="r in lineRows"
          :key="r"
          class="p-fourline"
          :style="fourlineRowStyle"
        >
          <i></i><i></i><i></i><i></i>
        </div>
      </div>

      <!-- 竖式计算格 -->
      <div v-else-if="L.kind === 'vertical'" class="p-blocks" :style="blockGridStyle">
        <div v-for="n in blockNumbers" :key="n" class="p-vblock">
          <div class="p-vblock__num">
            <i></i><i></i><i></i><i></i>
          </div>
          <div class="p-vblock__rule"></div>
          <div class="p-vblock__res"></div>
        </div>
      </div>

      <!-- 横式计算栏 -->
      <div v-else-if="L.kind === 'horizontal'" class="p-blocks" :style="blockGridStyle">
        <div v-for="n in blockNumbers" :key="n" class="p-hblock">
          <span class="p-hblock__no">{{ n }}</span>
          <span class="p-hblock__line"></span>
        </div>
      </div>

      <!-- 口算答题位 -->
      <div v-else-if="L.kind === 'oral'" class="p-blocks" :style="blockGridStyle">
        <div v-for="n in blockNumbers" :key="n" class="p-oral">
          <span class="p-oral__no">{{ n }}.</span>
          <span class="p-oral__line"></span>
        </div>
      </div>

      <!-- 表格类 -->
      <table v-else-if="L.kind === 'table'" class="p-table">
        <colgroup>
          <col v-for="(w, i) in L.widths" :key="i" :style="{ width: `${w}mm` }" />
        </colgroup>
        <thead>
          <tr>
            <th v-for="h in tableHead" :key="h">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in tableRows" :key="r" :style="tableRowStyle">
            <td v-for="h in tableHead" :key="h"></td>
          </tr>
        </tbody>
      </table>

      <!-- 应用题解题纸 -->
      <div v-else-if="L.kind === 'problem'" class="p-problem">
        <div v-for="r in problemRows" :key="r" class="p-problem__item">
          <div class="p-problem__label">第 {{ r + 1 }} 题</div>
          <div class="p-problem__stem">
            <div
              v-for="s in stemLines"
              :key="s"
              class="p-ruled__line"
              :style="{ height: `${L.lineH}mm` }"
            ></div>
          </div>
          <div class="p-problem__work" :style="{ height: `${L.workH}mm` }">
            <span class="p-problem__tag">解</span>
          </div>
          <div class="p-problem__ans" :style="{ height: `${L.ansH}mm` }">
            <span class="p-problem__tag">答</span>
            <span class="p-problem__line"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="paper__foot" :style="footStyle">
      <span>{{ isBooklet ? template.name : template.cellSpec }}</span>
      <PrintFoot />
      <span class="foot-end">{{ pageText }}</span>
    </div>
  </div>
</template>
