<script setup>
// 应用题的解析内容：示意图 + 思路分析 + 数量关系（高学段）+ 分步解答 + 综合列式。
// 只用在题目下方的内联解析（MathArithView 的 .word-inline）：屏幕显示答案时可见，
// 打印「练习 + 答案」时同样印在每题下方；排版统一为单列，图在上、思路在下。
// 讲解深度按年级切换（data/word-grade.js 的 wordStageOf）：
//   low（1–2 年级）：口语化的「先想一想」+ 示意图 + 分步算式，不展示综合列式；
//   mid（3–4 年级）：思路分析 + 示意图 + 分步算式 + 综合列式；
//   high（5–6 年级）：数量关系式 + 思路分析 + 示意图 + 分步算式 + 综合列式；
//   all（不限年级）：思路分析 + 示意图 + 分步算式 + 综合列式。
import { computed } from 'vue'
import { wordModel, wordKidTip } from '../data/word-solutions.js'
import { wordStageOf } from '../data/word-grade.js'
import WordFigure from './WordFigure.vue'

const props = defineProps({
  problem: { type: Object, required: true },
  grade: { type: Number, default: 0 },
})

const stage = computed(() => wordStageOf(props.grade))
const showFormula = computed(() => stage.value !== 'low')
const idea = computed(() => (stage.value === 'low' ? wordKidTip(props.problem.kind) : props.problem.idea))
const model = computed(() => wordModel(props.problem.kind))
</script>

<template>
  <div class="word-expl" :class="`word-expl--${stage}`">
    <div class="word-expl__top">
      <WordFigure v-if="problem.figure" :figure="problem.figure" class="word-expl__fig" />
      <div class="word-expl__text">
        <div class="word-expl__block">
          <span class="word-card__label">{{ stage === 'low' ? '先想一想' : '思路分析' }}</span>
          <p class="word-card__idea">{{ idea }}</p>
        </div>
        <div v-if="stage === 'high'" class="word-expl__block word-expl__block--model">
          <span class="word-card__label">数量关系</span>
          <p class="word-card__model">{{ model }}</p>
        </div>
      </div>
    </div>

    <div class="word-expl__block word-expl__block--steps">
      <span class="word-card__label">分步解答</span>
      <ol class="word-card__steps">
        <li v-for="(s, i) in problem.steps" :key="i" class="word-card__step">
          <span class="word-card__step-no">{{ i + 1 }}</span>
          <span class="word-card__step-body">
            <span class="word-card__step-title">{{ s.title }}</span>
            <span class="word-card__step-expr">{{ s.expr }}</span>
          </span>
        </li>
      </ol>
    </div>

    <p v-if="showFormula && problem.solution" class="word-card__formula">
      <span class="word-card__label">综合列式</span>
      <span class="word-card__formula-text">{{ problem.solution }}</span>
    </p>
  </div>
</template>
