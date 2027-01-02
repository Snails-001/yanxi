<script setup>
import { computed } from 'vue'
import PrintFoot from './PrintFoot.vue'
import PrintTitle from './PrintTitle.vue'
import { paletteVars } from '../data/paperColors.js'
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
  // 配色：{ theme, line, bg } 色卡 id；不传则用默认配色（墨黑 / 标准灰 / 纯白）
  palette: { type: Object, default: null },
})

const isBooklet = computed(() => props.variant === 'booklet')

// 版面参数：优先用外部传入的（小册子推导版式），否则用模板自带的 A4 版式
const L = computed(() => props.layout || props.template.layout)

const isLandscape = computed(() => !isBooklet.value && props.template.orientation === '横向')

const paperStyle = computed(() => {
  const vars = props.palette ? paletteVars(props.palette) : {}
  if (isBooklet.value) {
    return {
      ...vars,
      width: `${BOOKLET_PAGE.w}mm`,
      height: `${BOOKLET_PAGE.h}mm`,
      padding: `${BOOKLET_MARGIN.top}mm ${BOOKLET_MARGIN.x}mm ${BOOKLET_MARGIN.bottom}mm`,
    }
  }
  return {
    ...vars,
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

// 口算练习纸：顶部自评栏的题号总数
const oralTotal = computed(() => L.value.perRow * L.value.rows)

// 空白钟面（kind: 'clock'）：与 ClockFace 同一套刻度几何，只是不画指针
const clockPos = (deg, radius) => {
  const rad = ((deg - 90) * Math.PI) / 180
  return { x: 50 + radius * Math.cos(rad), y: 50 + radius * Math.sin(rad) }
}
const clockTicks = Array.from({ length: 60 }, (_, i) => {
  const major = i % 5 === 0
  const p1 = clockPos(i * 6, major ? 42 : 44.5)
  const p2 = clockPos(i * 6, 47)
  return { i, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, major }
})
const clockNums = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1
  const p = clockPos(n * 30, 34.5)
  return { n, x: p.x, y: p.y }
})
</script>

<template>
  <div
    class="paper"
    :class="{ 'paper--landscape': isLandscape, 'paper--booklet': isBooklet }"
    :style="paperStyle"
  >
    <!-- A4 版式保留页眉信息栏；小册子练习页与奖状不设页眉 -->
    <div v-if="!isBooklet && L.kind !== 'cert'" class="paper__head">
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

      <!-- 生字组词本：田字格 + 组词横线 -->
      <div v-else-if="L.kind === 'zici'" class="p-zici">
        <div v-for="r in L.rows" :key="r" class="p-zici__row" :style="{ height: `${L.rowH}mm` }">
          <div
            class="p-grid p-zici__cells"
            :style="{ gridTemplateColumns: `repeat(${L.cells}, ${L.cell}mm)`, gridAutoRows: `${L.cell}mm` }"
          >
            <span v-for="c in L.cells" :key="c" class="p-cell p-cell--tianzi"></span>
          </div>
          <div class="p-zici__side">
            <span v-for="ln in L.lines" :key="ln" class="p-zici__line"></span>
          </div>
        </div>
      </div>

      <!-- 读书记录卡：信息栏 + 分段摘抄 -->
      <div v-else-if="L.kind === 'reading'" class="p-reading">
        <div class="p-reading__meta">
          <span>书名<i></i></span>
          <span>作者<i></i></span>
          <span>日期<i></i></span>
        </div>
        <section v-for="b in L.blocks" :key="b.label" class="p-reading__block">
          <h4 class="p-reading__label">{{ b.label }}</h4>
          <div
            v-for="r in b.rows"
            :key="r"
            class="p-reading__line"
            :style="{ height: `${L.lineH}mm` }"
          ></div>
        </section>
        <div class="p-reading__foot">
          <span>推荐指数：☆☆☆☆☆</span>
          <span>家长签字：<i></i></span>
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

      <!-- 单词抄写本：四线三格 + 右侧中文横线 -->
      <div v-else-if="L.kind === 'wordcopy'" class="p-wordcopy">
        <div v-for="r in lineRows" :key="r" class="p-wordcopy__row" :style="{ height: `${L.lineH}mm` }">
          <div class="p-fourline p-wordcopy__fourline" :style="fourlineRowStyle">
            <i></i><i></i><i></i><i></i>
          </div>
          <div class="p-wordcopy__cn" :style="{ width: `${L.sideW}mm` }"></div>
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

      <!-- 口算答题位（顶部带用时与正确率自评栏） -->
      <template v-else-if="L.kind === 'oral'">
        <div class="p-oral__meta">
          <span>用时<i></i>分<i></i>秒</span>
          <span>正确率<i></i>/ {{ oralTotal }}</span>
        </div>
        <div class="p-blocks" :style="blockGridStyle">
          <div v-for="n in blockNumbers" :key="n" class="p-oral">
            <span class="p-oral__no">{{ n }}.</span>
            <span class="p-oral__line"></span>
          </div>
        </div>
      </template>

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

      <!-- 钟表认读练习纸：空白钟面 + 读时间填空 -->
      <div v-else-if="L.kind === 'clock'" class="p-blocks" :style="blockGridStyle">
        <div v-for="n in blockNumbers" :key="n" class="p-clock">
          <svg
            class="p-clock__face"
            viewBox="0 0 100 100"
            :style="{ width: `${L.dial}mm`, height: `${L.dial}mm` }"
          >
            <circle cx="50" cy="50" r="47" />
            <line
              v-for="t in clockTicks"
              :key="t.i"
              :x1="t.x1"
              :y1="t.y1"
              :x2="t.x2"
              :y2="t.y2"
              :class="t.major ? 'p-clock__tick p-clock__tick--major' : 'p-clock__tick'"
            />
            <text v-for="nn in clockNums" :key="nn.n" :x="nn.x" :y="nn.y">{{ nn.n }}</text>
            <circle cx="50" cy="50" r="2" class="p-clock__pin" />
          </svg>
          <div class="p-clock__ans"><i></i>时<i></i>分</div>
        </div>
      </div>

      <!-- 奖状：横向，标题 / 正文 / 落款 -->
      <div v-else-if="L.kind === 'cert'" class="p-cert">
        <div class="p-cert__frame">
          <div class="p-cert__title">奖 状</div>
          <div class="p-cert__name"><i></i>同学：</div>
          <p class="p-cert__text">在本学期的学习与成长中表现优异，被评为</p>
          <div class="p-cert__honor"><i></i></div>
          <p class="p-cert__text">特发此状，以资鼓励。</p>
          <div class="p-cert__sign">
            <div class="p-cert__sign-line"><i></i></div>
            <div class="p-cert__date"><i></i>年<i></i>月<i></i>日</div>
          </div>
        </div>
      </div>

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
