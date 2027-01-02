<script setup>
import HanziGlyph from './HanziGlyph.vue'

// 一个书写单位：可选上方拼音四线格 + 下方田字格（格子尺寸由 HanziPage 按模板库参数经 --cell / --hz-py-h 传入）。
// mode：blank 空格 / model 范字 / trace 描红 / step 按笔顺描红 / guide 笔顺示范（配合 count 显示前几笔）。
defineProps({
  ch: { type: String, default: '' },
  strokes: { type: Array, default: null },
  mode: { type: String, default: 'blank' },
  count: { type: Number, default: 0 },
  pinyin: { type: String, default: '' },
  showPinyin: { type: Boolean, default: false },
  stepNo: { type: Number, default: 0 },
  small: { type: Boolean, default: false },
})
</script>

<template>
  <div class="hz-unit" :class="{ 'hz-unit--small': small }">
    <div v-if="showPinyin" class="hz-py">
      <i></i><i></i><i></i><i></i>
      <span class="hz-py__text">{{ pinyin }}</span>
    </div>
    <div class="hz-cell" :class="{ 'hz-cell--small': small }">
      <span v-if="stepNo" class="hz-step__no">{{ stepNo }}</span>
      <HanziGlyph v-if="mode !== 'blank'" :ch="ch" :strokes="strokes" :variant="mode" :count="count" />
    </div>
  </div>
</template>
