<script setup>
import { computed, ref, watch } from 'vue'
import { difficultyLabel } from '../data/labels.js'
import { useWrongBook } from '../composables/useWrongBook.js'
import { useQuestionPractice } from '../composables/useQuestionPractice.js'
import WordFigure from './WordFigure.vue'
import {
  splitStem,
  answerParts,
  choiceParts,
  choiceLetter,
  optionLetter,
  checkQuestion,
} from '../data/inline-answer.js'

const props = defineProps({
  question: { type: Object, required: true },
  index: { type: Number, default: 0 },
})

const { has, toggle, add } = useWrongBook()
const { stateOf, reset } = useQuestionPractice()
const inWrongBook = computed(() => has(props.question.id))

const q = computed(() => props.question)
const layout = computed(() => splitStem(q.value.stem, q.value.type))
const isChoice = computed(() => q.value.type === '选择题')
const isFill = computed(() => q.value.type === '填空题')
const isJudge = computed(() => q.value.type === '判断题')
const isCalc = computed(() => q.value.type === '计算题')
const isWord = computed(() => q.value.type === '应用题')
const hasSlots = computed(() => ['填空题', '计算题'].includes(q.value.type) && layout.value.count > 0)

// 正确答案按空拆分（选择题多空时按正确选项内容拆，如关联词）
const correctParts = computed(() => {
  const item = q.value
  if (item.type === '选择题') return choiceParts(item, layout.value.count)
  if (layout.value.count > 0) return answerParts(item.answer, layout.value.count)
  return [String(item.answer ?? '')]
})

const correctText = computed(() => {
  const item = q.value
  if (item.type === '判断题' || item.type === '应用题') return item.answer
  if (item.type === '选择题') return correctParts.value.filter(Boolean).join(' / ')
  return correctParts.value.filter(Boolean).join(' / ')
})

const st = stateOf(props.question.id)

function ensureSlots() {
  const need = hasSlots.value ? layout.value.count : 0
  if (st.values.length !== need) {
    st.values = Array.from({ length: need }, (_, i) => st.values[i] || '')
  }
}
ensureSlots()
watch(
  () => [props.question.id, layout.value.count],
  ensureSlots
)

// 提交后或手动「显示答案」后，作答位改为显示正确答案
const showFilled = computed(() => st.submitted || st.revealed)

// bank 应用题的结构化解析（示意图 + 思路 + 分步），由题库生成器 enrichWord 注入
const explain = computed(() => (isWord.value && q.value.explain ? q.value.explain : null))
// 渐进揭示：默认只看第 1 步，点「下一步」逐步展开（先想后看）
const stepShown = ref(1)
watch(showFilled, (v) => {
  if (v) stepShown.value = 1
})
const visibleSteps = computed(() => (explain.value ? explain.value.steps.slice(0, stepShown.value) : []))
const stepsLeft = computed(() => (explain.value ? explain.value.steps.length - visibleSteps.value.length : 0))
function nextStep() {
  stepShown.value = Math.min(stepShown.value + 1, explain.value.steps.length)
}
function allSteps() {
  stepShown.value = explain.value.steps.length
}

const correctLetter = computed(() => choiceLetter(q.value.answer))

const canSubmit = computed(() => {
  if (st.submitted) return false
  if (isChoice.value) return !!st.choice
  if (isJudge.value) return !!st.judge
  if (hasSlots.value) return st.values.every((v) => String(v || '').trim())
  if (isCalc.value || isWord.value) return !!String(st.text || '').trim()
  return false
})

function slotText(seg) {
  if (showFilled.value) return correctParts.value[seg.blank] || ''
  if (isChoice.value) return seg.blank === 0 ? st.choice || '' : ''
  return ''
}

function inputWidth(blankIndex) {
  const len = (correctParts.value[blankIndex] || '').length || 2
  const w = Math.min(10, Math.max(2.4, len * 1.15 + 0.9))
  return `${w}em`
}

function buildUserText() {
  if (isChoice.value) return st.choice
  if (isJudge.value) return st.judge
  if (hasSlots.value) return st.values.map((v) => String(v || '').trim()).filter(Boolean).join('，')
  return String(st.text || '').trim()
}

function submit() {
  if (!canSubmit.value) return
  const result = checkQuestion(q.value, {
    choice: st.choice,
    judge: st.judge,
    values: st.values,
    text: st.text,
  })
  st.userText = buildUserText()
  st.correct = result.correct
  st.submitted = true
  if (!result.correct) add(q.value.id)
}

function redo() {
  reset(props.question.id)
  ensureSlots()
}

function reveal() {
  st.revealed = true
}

function hideReveal() {
  st.revealed = false
}

function optionBody(opt) {
  return String(opt).replace(/^[A-Fa-f][.、．\s]+/, '')
}
</script>

<template>
  <article class="q" :class="{ 'q--answered': st.submitted }">
    <div class="q__head">
      <span class="q__no">第 {{ index + 1 }} 题</span>
      <span class="tag">{{ question.type }}</span>
      <span class="tag">{{ question.knowledge }}</span>
      <span class="tag" :class="{ 'tag--accent': question.difficulty === 3 }">
        {{ difficultyLabel(question.difficulty) }}
      </span>
      <span v-if="question.gradeName" class="tag">{{ question.gradeName }}</span>
    </div>

    <!-- 题干：括号 / 横线 / 问号作答位直接渲染成输入框，提交或显示答案后填回正确答案 -->
    <p class="q__stem">
      <template v-for="(seg, si) in layout.segments" :key="si">
        <template v-if="seg.text !== undefined">{{ seg.text }}</template>
        <template v-else-if="seg.kind === 'bracket'">
          （<template v-if="showFilled"><span
            class="q__fill-ans"
          >{{ slotText(seg) }}</span></template>
          <template v-else-if="isChoice"><span class="q__pick-text">{{ slotText(seg) || '　' }}</span></template>
          <template v-else><input
            v-model="st.values[seg.blank]"
            class="q__blank-input"
            :style="{ width: inputWidth(seg.blank) }"
            :aria-label="`第 ${index + 1} 题第 ${seg.blank + 1} 空`"
            autocomplete="off"
            @keyup.enter="submit"
          /></template>）
        </template>
        <template v-else-if="seg.kind === 'line'">
          <span class="q__slot q__slot--line">
            <template v-if="showFilled"><span class="q__fill-ans">{{ slotText(seg) }}</span></template>
            <template v-else-if="isChoice"><span class="q__pick-text">{{ slotText(seg) || '　　' }}</span></template>
            <template v-else><input
              v-model="st.values[seg.blank]"
              class="q__blank-input q__blank-input--line"
              :style="{ width: inputWidth(seg.blank) }"
              :aria-label="`第 ${index + 1} 题第 ${seg.blank + 1} 空`"
              autocomplete="off"
              @keyup.enter="submit"
            /></template>
          </span>
        </template>
        <template v-else>
          <template v-if="showFilled"><span class="q__fill-ans">{{ slotText(seg) }}</span></template>
          <template v-else><input
            v-model="st.values[seg.blank]"
            class="q__blank-input q__blank-input--q"
            :style="{ width: inputWidth(seg.blank) }"
            :aria-label="`第 ${index + 1} 题第 ${seg.blank + 1} 空`"
            autocomplete="off"
            @keyup.enter="submit"
          /></template>
        </template>
      </template>

      <!-- 选择题题干里没有括号时，把所选 / 正确答案补在句末括号里 -->
      <template v-if="isChoice && layout.count === 0">
        （<span class="q__pick-text" :class="{ 'q__fill-ans': showFilled }">{{ showFilled ? correctParts[0] : st.choice || '　' }}</span>）
      </template>

      <!-- 判断题：句末括号显示所选 / 正确的对错，与试卷「判断入括号」一致 -->
      <template v-if="isJudge">
        （<span class="q__pick-text" :class="{ 'q__fill-ans': showFilled }">{{ showFilled ? question.answer : (st.judge || '　　') }}</span>）
      </template>
    </p>

    <!-- 选择题：点选作答 -->
    <div v-if="question.options && question.options.length" class="q__options q__options--interactive">
      <button
        v-for="opt in question.options"
        :key="opt"
        type="button"
        class="q__option"
        :class="{
          'is-selected': !st.submitted && st.choice === optionLetter(opt),
          'is-correct': showFilled && optionLetter(opt) === correctLetter,
          'is-wrong': st.submitted && st.choice === optionLetter(opt) && optionLetter(opt) !== correctLetter,
        }"
        :disabled="showFilled"
        @click="st.choice = optionLetter(opt)"
      >
        <span class="q__option-letter">{{ optionLetter(opt) }}</span>
        <span class="q__option-body">{{ optionBody(opt) }}</span>
      </button>
    </div>

    <!-- 判断题：点选对 / 错 -->
    <div v-if="isJudge" class="q__judge">
      <button
        v-for="opt in ['对', '错']"
        :key="opt"
        type="button"
        class="q__judge-btn"
        :class="{
          'is-selected': !st.submitted && st.judge === opt,
          'is-correct': showFilled && opt === question.answer,
          'is-wrong': st.submitted && st.judge === opt && opt !== question.answer,
        }"
        :disabled="showFilled"
        @click="st.judge = opt"
      >
        {{ opt }}
      </button>
    </div>

    <!-- 计算题没有问号占位：在题下给一个答案输入框 -->
    <div v-if="isCalc && layout.count === 0" class="q__entry">
      <span class="q__entry-label">答案：</span>
      <template v-if="showFilled"><span class="q__fill-ans">{{ question.answer }}</span></template>
      <input
        v-else
        v-model="st.text"
        class="input q__entry-input"
        autocomplete="off"
        :aria-label="`第 ${index + 1} 题答案`"
        @keyup.enter="submit"
      />
    </div>

    <!-- 应用题：下方写出算式与答句 -->
    <div v-if="isWord && !showFilled" class="q__work">
      <textarea
        v-model="st.text"
        class="q__textarea"
        rows="3"
        placeholder="在电脑上写出算式与答句（至少写出最后的得数）"
        :aria-label="`第 ${index + 1} 题作答`"
      ></textarea>
    </div>

    <!-- 提交后的判定结果 -->
    <div v-if="st.submitted" class="q__result" :class="st.correct ? 'q__result--ok' : 'q__result--bad'">
      <strong>{{ st.correct ? '回答正确' : '回答错误' }}</strong>
      <span v-if="!st.correct" class="q__result__detail">你的答案：{{ st.userText || '（空）' }}；正确答案：{{ correctText }}</span>
      <span v-else class="q__result__detail">正确答案：{{ correctText }}</span>
      <span v-if="!st.correct" class="small muted">已自动加入错题本</span>
    </div>

    <!-- 答案与解析：应用题排在题目下方（提交或点「显示答案」后出现） -->
    <div v-if="st.submitted || st.revealed" class="q__answer">
      <!-- 应用题带结构化解析：示意图 + 思路 + 渐进分步（先想后看） -->
      <template v-if="explain">
        <dl style="margin-top: 0">
          <dt>参考答案</dt>
          <dd>{{ question.answer }}</dd>
        </dl>
        <div class="word-expl word-expl--inline">
          <div class="word-expl__top">
            <WordFigure v-if="explain.figure" :figure="explain.figure" class="word-expl__fig" />
            <div class="word-expl__block">
              <span class="word-card__label">思路分析</span>
              <p class="word-card__idea">{{ explain.idea }}</p>
            </div>
          </div>
          <div class="word-expl__block word-expl__block--steps">
            <span class="word-card__label">分步解答</span>
            <ol class="word-card__steps">
              <li v-for="(s, i) in visibleSteps" :key="i" class="word-card__step">
                <span class="word-card__step-no">{{ i + 1 }}</span>
                <span class="word-card__step-body">
                  <span class="word-card__step-title">{{ s.title }}</span>
                  <span class="word-card__step-expr">{{ s.expr }}</span>
                </span>
              </li>
            </ol>
            <div v-if="stepsLeft > 0" class="word-expl__stepbtns">
              <button type="button" class="btn btn--quiet" @click="nextStep">下一步（还剩 {{ stepsLeft }} 步）</button>
              <button type="button" class="btn btn--quiet" @click="allSteps">一次全部展开</button>
            </div>
          </div>
        </div>
        <dl>
          <template v-if="question.mistakeNote">
            <dt>易错提醒</dt>
            <dd>{{ question.mistakeNote }}</dd>
          </template>
          <template v-if="question.method">
            <dt>思想方法</dt>
            <dd>{{ question.method }}</dd>
          </template>
        </dl>
      </template>
      <!-- 其余题型保持纯文本解析 -->
      <dl v-else style="margin-top: 0">
        <dt>参考答案</dt>
        <dd>{{ question.answer }}</dd>
        <dt>解题过程</dt>
        <dd>{{ question.analysis }}</dd>
        <template v-if="question.mistakeNote">
          <dt>易错提醒</dt>
          <dd>{{ question.mistakeNote }}</dd>
        </template>
        <template v-if="question.method">
          <dt>思想方法</dt>
          <dd>{{ question.method }}</dd>
        </template>
      </dl>
    </div>

    <div class="q__actions">
      <div class="q__action-btns">
        <button v-if="!showFilled" type="button" class="btn btn--solid" :disabled="!canSubmit" @click="submit">
          提交答案
        </button>
        <button v-if="showFilled" type="button" class="btn btn--quiet" @click="redo">重新作答</button>
        <button v-if="!showFilled && !st.revealed" type="button" class="btn btn--quiet" @click="reveal">
          显示答案
        </button>
        <button v-if="st.revealed && !st.submitted" type="button" class="btn btn--quiet" @click="hideReveal">
          隐藏答案
        </button>
      </div>
      <div class="q__action-meta">
        <span class="small muted">编号 {{ question.id }}</span>
        <button type="button" class="btn btn--quiet" @click="toggle(question.id)">
          {{ inWrongBook ? '移出错题本' : '加入错题本' }}
        </button>
      </div>
    </div>
  </article>
</template>
