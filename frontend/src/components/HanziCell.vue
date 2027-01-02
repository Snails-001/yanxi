<script setup>
import { computed } from 'vue'
import HanziGlyph from './HanziGlyph.vue'
import {
  HANZI_CELL,
  HANZI_PINYIN_H,
  PINYIN_FONT,
  PINYIN_SIZE_RATIO,
  pinyinDisplay,
} from '../data/hanzi-practice.js'

// 一个书写单位：可选上方拼音四线格 + 下方田字格（格子尺寸由 HanziPage 按模板库参数经 --cell / --hz-py-h 传入）。
// mode：blank 空格 / model 范字 / trace 描红 / step 按笔顺描红 / guide 笔顺示范（配合 count 显示前几笔）。
const props = defineProps({
  ch: { type: String, default: '' },
  strokes: { type: Array, default: null },
  mode: { type: String, default: 'blank' },
  count: { type: Number, default: 0 },
  pinyin: { type: String, default: '' },
  showPinyin: { type: Boolean, default: false },
  stepNo: { type: Number, default: 0 },
  small: { type: Boolean, default: false },
})

const pyText = computed(() => pinyinDisplay(props.pinyin))

// 用 canvas 按同一字体栈量音节宽度：比格子还宽的音节（如 zhuāng）横向压进格内，不越格压到邻格
let measureCtx = null
function emWidthOf(text) {
  if (!text || typeof document === 'undefined') return 0
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return 0
  measureCtx.font = `100px ${PINYIN_FONT}`
  return measureCtx.measureText(text).width / 100
}
const PY_PAD = 1.8 // mm 音节左右留白（长音节压缩后也不贴格线）
const pyGlyphStyle = computed(() => {
  const em = HANZI_PINYIN_H * PINYIN_SIZE_RATIO
  const width = emWidthOf(pyText.value) * em
  const avail = HANZI_CELL - PY_PAD
  return width > avail && width > 0 ? { transform: `scaleX(${(avail / width).toFixed(3)})` } : null
})
</script>

<template>
  <div class="hz-unit" :class="{ 'hz-unit--small': small }">
    <div v-if="showPinyin" class="hz-py">
      <i></i><i></i>
      <span class="hz-py__text" :style="{ fontFamily: PINYIN_FONT }">
        <span class="hz-py__glyph" :style="pyGlyphStyle">{{ pyText }}</span>
      </span>
    </div>
    <div class="hz-cell" :class="{ 'hz-cell--small': small }">
      <span v-if="stepNo" class="hz-step__no">{{ stepNo }}</span>
      <HanziGlyph v-if="mode !== 'blank'" :ch="ch" :strokes="strokes" :variant="mode" :count="count" />
    </div>
  </div>
</template>
