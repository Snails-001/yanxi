<script setup>
import { computed } from 'vue'
import PrintFoot from './PrintFoot.vue'
import PrintTitle from './PrintTitle.vue'
import HanziCell from './HanziCell.vue'
import { BOOKLET_PAGE } from '../data/booklet.js'
import {
  HANZI_CELL,
  HANZI_GUIDE_CELL,
  HANZI_PINYIN_H,
  HANZI_BOOKLET_MARGIN,
  HANZI_BOOKLET_USABLE,
  hanziPinyinOf,
  pinyinDisplay,
  stepLinesOf,
  padStepLine,
  blockFillerRowCount,
} from '../data/hanzi-practice.js'
import { usePinyinAnswers, pinyinAnswerKey } from '../composables/usePinyinAnswers.js'

// 一页汉字书写练习纸：
//   variant = 'a4'      210 × 297 mm，带页眉（标题 / 姓名班级日期栏）与正文 250 mm
//   variant = 'booklet' 32 开小册子单页 122 × 175 mm，不设页眉，页脚为标题与品牌标（沿用 .paper--booklet 样式）
const props = defineProps({
  variant: { type: String, default: 'a4' },
  type: { type: String, required: true },
  layout: { type: Object, required: true },
  page: { type: Object, default: null },
  glyphs: { type: Object, default: () => new Map() },
  pageNo: { type: Number, default: 1 },
  total: { type: Number, default: 1 },
  title: { type: String, default: '' },
})

const isBooklet = computed(() => props.variant === 'booklet')
const isPinyinWord = computed(() => props.type === 'pinyin-word')
const isRowType = computed(() => !['bishun', 'miaohong-bishun', 'pinyin-word'].includes(props.type))
const isPinyinRow = computed(() => props.type === 'miaohong-pinyin' || props.type === 'pinyin-write')

// 看拼音写词括号格：一个词一组括号（括号内 1–4 个位，按空格决定，组内拼音之间不隔开），尺寸全部来自 layout（毫米）；
// 每个位上方直接印拼音（不用四线格），正下方可单独打字，字居中显示在该拼音正下方
const pwStyle = computed(() => ({
  '--pw-slot-w': `${props.layout.slotW ?? 13}mm`,
  '--pw-slot-gap': `${props.layout.slotGap ?? 1.2}mm`,
  '--pw-pad': `${props.layout.padX ?? 2}mm`,
  '--pw-word-gap': `${props.layout.wordGap ?? 4.5}mm`,
  '--pw-pinyin': `${props.layout.pinyinH ?? 8}mm`,
  '--pw-bracket': `${props.layout.bracketH ?? 10}mm`,
  '--pw-row-h': `${props.layout.rowH ?? 31}mm`,
  '--pw-py-size': `${props.layout.pinyinSize ?? 10}pt`,
  '--pw-char-size': `${props.layout.charSize ?? 15}pt`,
}))

const pageStyle = computed(() =>
  isBooklet.value
    ? {
        width: `${BOOKLET_PAGE.w}mm`,
        height: `${BOOKLET_PAGE.h}mm`,
        padding: `${HANZI_BOOKLET_MARGIN.top}mm ${HANZI_BOOKLET_MARGIN.x}mm ${HANZI_BOOKLET_MARGIN.bottom}mm`,
      }
    : null
)

const bodyStyle = computed(() =>
  isBooklet.value
    ? { width: `${HANZI_BOOKLET_USABLE.w}mm`, height: `${HANZI_BOOKLET_USABLE.h}mm` }
    : null
)

const blocks = computed(() => (props.page && props.page.blocks ? props.page.blocks : []))

// 行式版面（字帖 / 描红 / 看拼音写字）：每页固定 layout.rows 行，有内容的行按内容渲染，
// 其余用空白格填满整页（自定义内容不够整页时也把整页格子印满）
const gridRows = computed(() => {
  const list = props.page && Array.isArray(props.page.rows) ? props.page.rows : []
  return Array.from({ length: props.layout.rows || 0 }, (_, ri) => list[ri] || null)
})

// 字块版面（按笔顺描红 / 汉字描红带笔顺）：在本页字块下方按剩余高度补空白田字格行，把页面填满
const blockFillerRows = computed(() => {
  if (!props.layout || typeof props.layout.rows !== 'number' || !props.layout.rowH) return 0
  if (!props.page || !Array.isArray(props.page.blocks)) return 0
  return blockFillerRowCount(props.layout, props.page.blocks)
})

// ---- 看拼音写词：每页印满整页括号格（行内：一个词一组括号、组内 1–4 个位互不隔开、组与组之间留大间距；
//      空白行按 layout.blankGroups 印满空白括号组） ----
const { getAnswer, setAnswer } = usePinyinAnswers()
const pwRows = computed(() => {
  if (!isPinyinWord.value) return []
  const totalRows = props.layout.rows || 0
  const pageRows = props.page && Array.isArray(props.page.rows) ? props.page.rows : []
  return Array.from({ length: totalRows }, (_, ri) => {
    const row = pageRows[ri]
    if (row && Array.isArray(row.words) && row.words.length) {
      return { no: row.no || ri + 1, words: row.words, blank: false }
    }
    return { no: 0, words: [], blank: true }
  })
})
// 空白括号组：每行按 blankGroups（A4 为 4+4+4 位、小册子为 4+3 位）均分，组宽之和不超过版心
const pwBlankGroups = computed(() => {
  const plan = Array.isArray(props.layout && props.layout.blankGroups) ? props.layout.blankGroups : []
  return plan.length ? plan : [Math.max(1, props.layout.maxSlotsPerRow || 1)]
})

function answerOf(word, si) {
  return getAnswer(pinyinAnswerKey(word, si))
}

// 每个拼音下方单独打字：一位只留一个字（取最后输入的一个字），输入法组字期间不打断，组字结束后落位
function commitAnswer(word, si, el) {
  const chars = Array.from(String((el && el.value) || '').replace(/\s+/g, ''))
  const ch = chars.length ? chars[chars.length - 1] : ''
  if (el && el.value !== ch) el.value = ch
  setAnswer(pinyinAnswerKey(word, si), ch)
}

function onAnswerInput(word, si, e) {
  if (e && e.isComposing) return
  commitAnswer(word, si, e.target)
}

function onAnswerCompositionEnd(word, si, e) {
  commitAnswer(word, si, e.target)
}

function strokesOf(ch) {
  return props.glyphs && typeof props.glyphs.get === 'function' ? props.glyphs.get(ch) || null : null
}

function pinyinOf(ch) {
  return hanziPinyinOf(ch)
}

function stepLines(b) {
  // 每一行按每行格数补空白田字格（0 表示空），整行格子铺满版心
  return stepLinesOf(b.steps, props.layout.cols).map((line) => padStepLine(line, props.layout.cols))
}

function guideLines(b) {
  // 笔顺示范行与下方整字描红行同宽同列（14 mm 田字格 × layout.cols），行尾补空白格铺满整行
  return stepLinesOf(b.steps, props.layout.cols).map((line) => padStepLine(line, props.layout.cols))
}

// 格子边长与拼音四线格高度由模板库参数（HANZI_CELL / HANZI_PINYIN_H）写入 CSS 变量
const cellStyle = computed(() => ({ '--cell': `${HANZI_CELL}mm`, '--hz-py-h': `${HANZI_PINYIN_H}mm` }))
const smallCellStyle = computed(() => ({ '--cell': `${HANZI_GUIDE_CELL}mm` }))
</script>

<template>
  <div
    class="hz-sheet"
    :class="{ 'paper paper--booklet hz-booklet-page': isBooklet }"
    :style="pageStyle"
  >
    <!-- A4 页眉：标题 + 信息栏（固定 20 mm，正文区因此固定为 250 mm） -->
    <header v-if="!isBooklet" class="hz-sheet__head">
      <h2 class="hz-sheet__title"><PrintTitle :text="title" /></h2>
      <div class="hz-sheet__info">
        <span>姓名：<i></i></span>
        <span>班级：<i></i></span>
        <span>日期：<i></i></span>
      </div>
    </header>

    <div class="hz-body" :style="bodyStyle">
      <!-- 看拼音写词：一个词一组括号（括号里 1–4 个位，按空格决定，组内拼音之间不隔开）——
           每个位上方直接印带声调拼音（不用四线格），正下方可单独打字（一位一个字），字居中显示在该拼音正下方；
           相邻括号组之间留较大间距；空白行按 blankGroups 印满空白括号组（空白行印满空白括号组） -->
      <template v-if="isPinyinWord">
        <div class="pw-rows" :style="pwStyle">
          <div
            v-for="(row, ri) in pwRows"
            :key="ri"
            class="pw-row"
            :class="{ 'pw-row--blank': row.blank }"
          >
            <template v-if="!row.blank">
              <div v-for="(word, wi) in row.words" :key="wi" class="pw-word">
                <div v-for="(syl, si) in word" :key="si" class="pw-slot">
                  <div class="pw-pinyin">{{ pinyinDisplay(syl) }}</div>
                  <div class="pw-write">
                    <input
                      class="pw-input"
                      type="text"
                      autocomplete="off"
                      autocapitalize="off"
                      spellcheck="false"
                      :value="answerOf(word, si)"
                      :aria-label="`拼音 ${syl} 下方写字`"
                      @input="onAnswerInput(word, si, $event)"
                      @compositionend="onAnswerCompositionEnd(word, si, $event)"
                    />
                  </div>
                </div>
              </div>
            </template>
            <template v-else>
              <div v-for="(n, gi) in pwBlankGroups" :key="`g${gi}`" class="pw-word pw-word--blank">
                <div v-for="ci in n" :key="`s${ci}`" class="pw-slot">
                  <div class="pw-pinyin"></div>
                  <div class="pw-write"></div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </template>

      <!-- 行式版面（字帖 / 描红 / 看拼音写字）：每页固定 layout.rows 行，
           有内容的行按内容渲染，内容不够整页时余下行用本题型对应的空白格填满整页 -->
      <template v-else-if="page && isRowType">
        <div class="hz-rows" :style="cellStyle">
          <div v-for="(row, ri) in gridRows" :key="ri" class="hz-row">
            <template v-if="row && type === 'zitie'">
              <HanziCell
                v-for="ci in layout.cols"
                :key="ci"
                :ch="row.ch"
                :strokes="strokesOf(row.ch)"
                :mode="ci === 1 ? 'model' : 'blank'"
              />
            </template>
            <template v-else-if="row">
              <HanziCell
                v-for="ci in layout.cols"
                :key="ci"
                :ch="row.ch"
                :strokes="strokesOf(row.ch)"
                :mode="type === 'pinyin-write' ? 'blank' : 'trace'"
                :pinyin="pinyinOf(row.ch)"
                show-pinyin
              />
            </template>
            <template v-else>
              <HanziCell v-for="ci in layout.cols" :key="ci" mode="blank" :show-pinyin="layout.pinyin" />
            </template>
          </div>
        </div>
      </template>

      <template v-else-if="page">
        <div
          v-for="b in blocks"
          :key="b.no"
          class="hz-block"
          :style="{ width: `${layout.blockW || layout.gridW}mm` }"
        >
          <div class="hz-block__label">
            <span class="hz-block__no">{{ b.no }}.</span>
            <span class="hz-block__ch">{{ b.ch }}</span>
            <span v-if="pinyinOf(b.ch)" class="hz-block__py">{{ pinyinDisplay(pinyinOf(b.ch)) }}</span>
            <span class="hz-block__meta">{{ b.steps ? `共 ${b.steps} 画` : '未收录笔顺，按整字描红' }}</span>
          </div>

          <!-- 按笔顺描红：第 k 格画前 k 笔，淡色供逐笔描红；每行按 13 格（A4）/ 8 格（小册子）补空白田字格铺满整行 -->
          <template v-if="b.steps && type === 'bishun'">
            <div v-for="(line, li) in stepLines(b)" :key="li" class="hz-row" :style="cellStyle">
              <template v-for="(k, ki) in line" :key="ki">
                <HanziCell
                  v-if="k"
                  :ch="b.ch"
                  :strokes="strokesOf(b.ch)"
                  mode="step"
                  :count="k"
                  :step-no="k"
                />
                <HanziCell v-else mode="blank" />
              </template>
            </div>
          </template>

          <!-- 汉字描红（带笔顺）：小格笔顺示范 + 整行整字描红；示范行同样补空白小格铺满整行 -->
          <template v-else-if="b.steps && type === 'miaohong-bishun'">
            <div v-for="(line, li) in guideLines(b)" :key="`g${li}`" class="hz-row" :style="smallCellStyle">
              <template v-for="(k, ki) in line" :key="ki">
                <HanziCell
                  v-if="k"
                  :ch="b.ch"
                  :strokes="strokesOf(b.ch)"
                  mode="guide"
                  :count="k"
                  :step-no="k"
                  small
                />
                <HanziCell v-else mode="blank" small />
              </template>
            </div>
            <div class="hz-row" :style="cellStyle">
              <HanziCell
                v-for="ci in layout.cols"
                :key="ci"
                :ch="b.ch"
                :strokes="strokesOf(b.ch)"
                mode="trace"
              />
            </div>
          </template>

          <!-- 未收录笔顺的字（或描红类的兜底）：整行整字描红 -->
          <template v-else>
            <div class="hz-row" :style="cellStyle">
              <HanziCell
                v-for="ci in layout.cols"
                :key="ci"
                :ch="b.ch"
                :strokes="strokesOf(b.ch)"
                mode="trace"
              />
            </div>
          </template>
        </div>

        <!-- 字块下方剩余高度补空白田字格行，内容少的页也把格子印满整页 -->
        <div v-if="blockFillerRows" class="hz-rows hz-rows--fill" :style="cellStyle">
          <div v-for="ri in blockFillerRows" :key="`f${ri}`" class="hz-row">
            <HanziCell v-for="ci in layout.cols" :key="ci" mode="blank" :show-pinyin="layout.pinyin" />
          </div>
        </div>
      </template>
    </div>

    <!-- A4 页脚：中间品牌标 + 地址提示，右侧页码，固定 6.5 mm -->
    <footer v-if="!isBooklet" class="hz-sheet__foot">
      <PrintFoot />
      <span class="foot-end">第 {{ pageNo }} 页 / 共 {{ total }} 页</span>
    </footer>

    <!-- 小册子练习页：无页眉，页脚为标题 + 中间品牌标与地址提示（只打印第 1 张，不显示整册页码） -->
    <div v-if="isBooklet" class="paper__foot">
      <span>{{ title }}</span>
      <PrintFoot />
    </div>
  </div>
</template>
