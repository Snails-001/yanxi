<script setup>
import { computed } from 'vue'
import PrintFoot from './PrintFoot.vue'
import PrintTitle from './PrintTitle.vue'
import HanziCell from './HanziCell.vue'
import { buildXiehuaSheet } from '../data/xiehua.js'

// 看图写话 A4 练习纸（210 × 297 mm，12 mm 页边距）：
//   页眉 12 mm（标题「看图写话 · 专题」+ 姓名 / 班级 / 日期栏，同汉字专项 .hz-sheet__head）
//   + 题图 70 mm + 图注 5 mm + 支架 20 mm（3 个观察问题 + 2 个句式 + 格式提示）
//   + 写话格 154 mm（14 mm 田字格 × 13 列 × 11 行 = 143 格，第一行前两格标「空两格」）
//   + 页脚 6.5 mm（品牌标 + 第 1 页 / 共 1 页），合计 269 ≤ 270 mm，正好 1 页 A4；
//   练习纸不印下水文，直接打印给孩子手写。
const props = defineProps({
  topic: { type: Object, required: true },
  figure: { type: Object, required: true },
  grade: { type: String, default: '1' },
})

const sheet = computed(() =>
  buildXiehuaSheet({ topicId: props.topic.id, figureId: props.figure.id, grade: props.grade })
)
const indentCells = 2
</script>

<template>
  <div class="hz-sheet xh-sheet">
    <header class="hz-sheet__head">
      <h2 class="hz-sheet__title"><PrintTitle :text="sheet.title" /></h2>
      <div class="hz-sheet__info">
        <span>姓名：<i></i></span>
        <span>班级：<i></i></span>
        <span>日期：<i></i></span>
      </div>
    </header>

    <div class="hz-body xh-body">
      <div class="xh-paper__figure" :style="{ height: `${sheet.figureH}mm` }">
        <img :src="figure.image" :alt="`看图写话插图：${figure.title}`" />
      </div>

      <div class="xh-paper__caption" :style="{ height: `${sheet.captionH}mm` }">
        <span>{{ sheet.caption }}</span>
        <span class="xh-paper__caption-meta">{{ sheet.gradeLabel }} · {{ sheet.topicLabel }}</span>
      </div>

      <div class="xh-paper__scaffold" :style="{ height: `${sheet.scaffoldH}mm` }">
        <p class="xh-paper__line">
          <span class="xh-paper__tag">想一想</span>
          <span v-for="(p, i) in sheet.prompts" :key="i" class="xh-paper__item">{{ i + 1 }}. {{ p }}</span>
        </p>
        <p class="xh-paper__line">
          <span class="xh-paper__tag">用句式</span>
          <span v-for="(f, i) in sheet.frames" :key="i" class="xh-paper__item">{{ f }}</span>
        </p>
        <p class="xh-paper__line xh-paper__line--tip">
          <span class="xh-paper__tag">书写提示</span>
          <span class="xh-paper__item">{{ sheet.tip }}</span>
        </p>
      </div>

      <div class="xh-write" :style="{ '--cell': `${sheet.cell}mm` }" aria-hidden="true">
        <div v-for="ri in sheet.rows" :key="ri" class="hz-row">
          <HanziCell
            v-for="ci in sheet.cols"
            :key="ci"
            mode="blank"
            :class="{ 'xh-write__indent': ri === 1 && ci <= indentCells }"
          />
        </div>
      </div>
    </div>

    <footer class="hz-sheet__foot">
      <PrintFoot />
      <span class="foot-end">第 1 页 / 共 1 页</span>
    </footer>
  </div>
</template>
