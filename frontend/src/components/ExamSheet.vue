<script setup>
import { computed } from 'vue'
import PrintFoot from './PrintFoot.vue'
import PrintTitle from './PrintTitle.vue'
import {
  splitStem,
  answerParts,
  choiceParts,
  choiceLetter,
} from '../data/inline-answer.js'

const props = defineProps({
  paper: { type: Object, required: true },
  showAnswers: { type: Boolean, default: true },
  // 打印范围：paper 只印试卷 / both 试卷+答案 / answers 只印答案
  printScope: { type: String, default: 'both' },
})

function decorateQuestion(q) {
  const layout = splitStem(q.stem, q.type)
  let parts = []
  if (layout.count > 0) {
    parts =
      q.type === '选择题'
        ? choiceParts(q, layout.count)
        : answerParts(q.answer, layout.count)
  }
  let appendAnswer = ''
  if (q.type === '选择题' && layout.count === 0) appendAnswer = `（${choiceLetter(q.answer)}）`
  if (q.type === '计算题' && layout.count === 0) appendAnswer = `（${q.answer}）`
  if (q.type === '填空题' && layout.count === 0) appendAnswer = `（${q.answer}）`
  return { ...q, layout, parts, appendAnswer }
}

const examTitle = computed(() =>
  `${props.paper.subjectName}${props.paper.gradeName} · ${props.paper.preset.name}` +
  (props.paper.setLabel ? `（${props.paper.setLabel}）` : '')
)

const sections = computed(() =>
  props.paper.sections
    .filter((s) => s.questions.length)
    .map((s) => ({ ...s, questions: s.questions.map(decorateQuestion) }))
)
</script>

<template>
  <div
    class="exam"
    :class="[
      { 'exam--hide-answers': !showAnswers },
      `exam--print-${printScope}`,
    ]"
  >
    <h2 class="exam__title">
      <PrintTitle :text="examTitle" />
    </h2>

    <div class="exam__meta">
      <span>学校：____________</span>
      <span>班级：________</span>
      <span>姓名：________</span>
      <span>得分：________</span>
    </div>

    <p class="exam__notice">
      注意事项：请用黑色或蓝色笔作答；选择题把答案填在括号内；填空题把答案写在横线上；判断题在括号内写「对」或「错」；计算题要写出过程；应用题要写出算式和答句。
    </p>

    <div v-for="sec in sections" :key="sec.title" class="exam__section">
      <h3>
        <PrintTitle :text="sec.title" />
        <span class="small muted">
          （共 {{ sec.questions.length }} 题，{{ sec.score }} 分）
        </span>
      </h3>

      <div v-for="q in sec.questions" :key="q.id" class="exam__q" :class="{ 'exam__q--judge': q.type === '判断题' }">
        <div class="exam__stemline">
          <span class="no">{{ q.no }}.</span>
          <span class="exam__stemline-main">
            <template v-for="(seg, si) in q.layout.segments" :key="si">
              <template v-if="seg.text !== undefined">{{ seg.text }}</template>
              <template v-else-if="seg.kind === 'bracket'">
                <span class="exam__slot exam__slot--bracket">（<span class="exam__slot-blank">　　</span><span
                  class="exam__ans exam__ans--fill"
                >{{ q.parts[seg.blank] }}</span>）</span>
              </template>
              <template v-else-if="seg.kind === 'line'">
                <span class="exam__slot exam__slot--line"><span class="exam__slot-blank">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span><span
                  class="exam__ans exam__ans--fill"
                >{{ q.parts[seg.blank] }}</span></span>
              </template>
              <template v-else>
                <!-- 计算题结果处：不显示问号，留一条作答横线；显示答案时横线换成答案 -->
                <span class="exam__slot exam__slot--q"><span class="exam__slot-blank"></span><span
                  class="exam__ans exam__ans--fill"
                >{{ q.parts[seg.blank] }}</span></span>
              </template>
            </template>
            <span v-if="q.appendAnswer" class="exam__ans exam__ans--append">{{ q.appendAnswer }}</span>
          </span>

          <!-- 判断题：作答括号跟在题干行末（不在题下另起一行），随题就位填答案 -->
          <span v-if="q.type === '判断题'" class="exam__judge">
            （<span class="exam__slot"><span class="exam__slot-blank">　　</span><span
              class="exam__ans exam__ans--fill"
            >{{ q.answer }}</span></span>）
          </span>
        </div>

        <div v-if="q.options && q.options.length" class="exam__options">
          <span v-for="opt in q.options" :key="opt">{{ opt }}</span>
        </div>
        <div v-if="q.type === '填空题' && q.layout.count === 0" class="exam__blank-wrap exam__writing">
          <span class="exam__blank"></span>
        </div>
        <div v-if="q.type === '计算题'" class="exam__lines exam__writing">
          <span></span><span></span>
        </div>
        <div v-if="q.type === '应用题'" class="exam__lines exam__writing">
          <span></span><span></span><span></span><span></span>
        </div>

        <!-- 应用题答案直接显示在题目下方 -->
        <div v-if="q.type === '应用题'" class="exam__ansblock">
          <p class="exam__ansblock__line">
            <span class="exam__ansblock__label">参考答案</span>
            <span class="exam__ans exam__ans--block">{{ q.answer }}</span>
          </p>
          <p class="exam__analysis">解析：{{ q.analysis }}</p>
        </div>
        <p v-else class="exam__analysis">解析：{{ q.analysis }}</p>
      </div>
    </div>

    <footer class="exam__foot">
      <PrintFoot />
    </footer>
  </div>
</template>
