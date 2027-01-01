<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import PickerBar from '../components/PickerBar.vue'
import ExamSheet from '../components/ExamSheet.vue'
import { getSubject } from '../data/index.js'
import { paperPresets, paperScopes, paperSetCount, buildPaper } from '../data/papers.js'
import { usePrintRecords, useCurrentPageSaver } from '../composables/usePrintRecords.js'

const props = defineProps({
  subjectKey: { type: String, required: true },
})

const route = useRoute()
const router = useRouter()
const { addRecord, savedNotice } = usePrintRecords()

const subject = computed(() => getSubject(props.subjectKey))

const gradeOptions = computed(() =>
  subject.value.grades.map((g) => ({ value: g.grade, label: g.name }))
)

const grade = ref(1)
const presetId = ref('lesson-quiz')
const scope = ref('grade')
const paperSet = ref(1)
const showAnswers = ref(true)
const printScope = ref('both')

function syncGradeFromQuery() {
  const q = Number(route.query.grade)
  const valid = subject.value.grades.some((g) => g.grade === q)
  grade.value = valid ? q : 1
}

// 打印范围支持链接直达：?print=paper | both | answers
function syncPrintScopeFromQuery() {
  const q = String(route.query.print || '')
  printScope.value = ['paper', 'both', 'answers'].includes(q) ? q : 'both'
}

// 套号支持链接直达：?set=1–100
function syncSetFromQuery() {
  const q = Number(route.query.set)
  paperSet.value = Number.isInteger(q) && q >= 1 && q <= paperSetCount ? q : 1
}

// 卷型与抽题范围支持链接直达：?preset=unit-test&scope=grade
function syncPresetFromQuery() {
  const q = String(route.query.preset || '')
  presetId.value = paperPresets.some((p) => p.id === q) ? q : 'lesson-quiz'
}

function syncScopeFromQuery() {
  const q = String(route.query.scope || '')
  scope.value = ['grade', 'subject'].includes(q) ? q : 'grade'
}

function setGrade(value) {
  grade.value = value
  router.replace({ query: { ...route.query, grade: String(value) } })
}

function setPreset(value) {
  presetId.value = value
  router.replace({ query: { ...route.query, preset: value } })
}

function setScope(value) {
  scope.value = value
  router.replace({ query: { ...route.query, scope: value } })
}

function setPaperSet(value) {
  const next = Math.min(Math.max(Math.trunc(Number(value)) || 1, 1), paperSetCount)
  paperSet.value = next
  router.replace({ query: { ...route.query, set: String(next) } })
}

function onSetInput(event) {
  setPaperSet(event.target.value)
  // 输入非法被 clamp 时把输入框同步回实际套号
  event.target.value = String(paperSet.value)
}

watch(
  () => props.subjectKey,
  () => {
    syncGradeFromQuery()
    syncPrintScopeFromQuery()
    syncSetFromQuery()
    syncPresetFromQuery()
    syncScopeFromQuery()
  },
  { immediate: true }
)

watch(
  () => route.query.grade,
  () => syncGradeFromQuery()
)

watch(
  () => route.query.print,
  () => syncPrintScopeFromQuery()
)

watch(
  () => route.query.set,
  () => syncSetFromQuery()
)

watch(
  () => route.query.preset,
  () => syncPresetFromQuery()
)

watch(
  () => route.query.scope,
  () => syncScopeFromQuery()
)

const currentGrade = computed(
  () => subject.value.grades.find((g) => g.grade === grade.value) || subject.value.grades[0]
)

// 顶部页签：回到本学科页的「学什么 / 题目练习」，当前页是「试卷与练习」
const guideLink = computed(() => ({
  path: `/${props.subjectKey}`,
  query: { grade: String(grade.value), tab: 'guide' },
}))
const questionsLink = computed(() => ({
  path: `/${props.subjectKey}`,
  query: { grade: String(grade.value), tab: 'questions' },
}))
const arithLink = computed(() => ({
  path: `/${props.subjectKey}/arith`,
  query: { grade: String(grade.value) },
}))

// ---- 试卷与练习 ----
const presetOptions = paperPresets.map((p) => ({ value: p.id, label: p.name }))

const currentPreset = computed(
  () => paperPresets.find((p) => p.id === presetId.value) || paperPresets[0]
)

const paper = computed(
  () =>
    buildPaper({
      subjectKey: props.subjectKey,
      grade: grade.value,
      presetId: presetId.value,
      scope: scope.value,
      set: paperSet.value,
    }) || {
      preset: currentPreset.value,
      subjectKey: props.subjectKey,
      subjectName: subject.value ? subject.value.name : '',
      grade: grade.value,
      gradeName: currentGrade.value.name,
      scope: scope.value,
      scopeLabel: '',
      sections: [],
      totalCount: 0,
      totalScore: 0,
      shortSections: [],
      duration: '',
      set: paperSet.value,
      setCount: paperSetCount,
      setLabel: '',
    }
)

// ---- 打印记录：按学科 / 年级 / 卷型 / 范围 / 套号存档答案，换套后仍可找回 ----
const printScopeText = {
  both: '打印试卷 + 答案',
  paper: '只打印试卷',
  answers: '只打印参考答案',
}

function recordCurrent(scope = printScope.value) {
  const p = paper.value
  const groups = p.sections
    .filter((s) => s.questions.length)
    .map((s) => ({
      label: s.title,
      items: s.questions.map((q) => `${q.no}. ${q.answer}`),
    }))
  return addRecord({
    subjectKey: props.subjectKey,
    source: 'paper',
    title: `${subject.value.name}试卷 · ${currentPreset.value.name} · ${p.setLabel}`,
    summary: `${p.gradeName} · ${p.scopeLabel} · 共 ${p.totalCount} 题${p.totalScore ? `，满分 ${p.totalScore} 分` : ''}`,
    route: {
      path: `/${props.subjectKey}/paper`,
      query: {
        grade: String(grade.value),
        preset: presetId.value,
        scope: scope.value,
        set: String(paperSet.value),
        print: scope,
      },
    },
    printScope: printScopeText[scope] || '',
    answerGroups: groups,
  })
}

useCurrentPageSaver(recordCurrent)

function printPaper(scope = 'both') {
  printScope.value = scope
  nextTick(() => {
    window.print()
  })
}
</script>

<template>
  <div class="paper-page">
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">{{ subject.enName }} · 试卷与练习</span>
        <h1>{{ subject.name }}试卷与练习</h1>
        <p class="lead">{{ subject.tagline }}。按年级、卷型与范围自动组卷，每种卷型 100 套，可直接打印。</p>
      </div>
    </section>

    <section class="section no-print">
      <div class="wrap">
        <div class="section-head">
          <h2>选择年级</h2>
          <span class="more muted small">切换后下方试卷同步更新</span>
        </div>
        <PickerBar
          :model-value="grade"
          :options="gradeOptions"
          label="年级"
          @update:model-value="setGrade"
        />
      </div>
    </section>

    <div class="tab-shell">
      <div class="tab-bar-wrap no-print">
        <div class="wrap">
          <nav class="tab-bar" aria-label="学科页面分区">
            <RouterLink :to="guideLink" class="tab-bar__item">学什么</RouterLink>
            <RouterLink :to="questionsLink" class="tab-bar__item">题目练习</RouterLink>
            <span class="tab-bar__item is-active" aria-current="page">试卷与练习</span>
            <RouterLink v-if="subjectKey === 'math'" :to="arithLink" class="tab-bar__item">
              专项练习
            </RouterLink>
          </nav>
        </div>
      </div>

      <section class="section tab-panel">
        <div class="wrap">
          <div class="section-head no-print">
            <h2>{{ currentGrade.name }}试卷与练习</h2>
            <span class="more muted small">
              共 {{ paper.totalCount }} 题<template v-if="paper.totalScore">，满分 {{ paper.totalScore }} 分</template>
            </span>
          </div>

          <div class="practice-layout">
            <aside class="practice-side no-print" aria-label="组卷设置">
              <div class="practice-side__scroll">
                <div class="filter-bar">
                  <div class="filter-bar__group">
                    <span class="label">卷型</span>
                    <PickerBar
                      :model-value="presetId"
                      :options="presetOptions"
                      compact
                      label="卷型"
                      @update:model-value="setPreset"
                    />
                  </div>
                  <div class="filter-bar__group">
                    <span class="label">抽题范围</span>
                    <PickerBar
                      :model-value="scope"
                      :options="paperScopes"
                      compact
                      label="抽题范围"
                      @update:model-value="setScope"
                    />
                  </div>
                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">套号（共 {{ paper.setCount }} 套）</span>
                    <div class="paper-set">
                      <button
                        type="button"
                        class="btn btn--quiet"
                        :disabled="paperSet <= 1"
                        @click="setPaperSet(paperSet - 1)"
                      >
                        上一套
                      </button>
                      <input
                        class="input paper-set__input"
                        type="number"
                        inputmode="numeric"
                        min="1"
                        :max="paper.setCount"
                        :value="paperSet"
                        aria-label="套号"
                        @change="onSetInput"
                      />
                      <button
                        type="button"
                        class="btn btn--quiet"
                        :disabled="paperSet >= paper.setCount"
                        @click="setPaperSet(paperSet + 1)"
                      >
                        下一套
                      </button>
                    </div>
                  </div>
                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">参考答案（显示在题目对应位置）</span>
                    <button
                      type="button"
                      class="btn btn--quiet paper-toggle"
                      :class="{ 'btn--solid': showAnswers }"
                      @click="showAnswers = !showAnswers"
                    >
                      {{ showAnswers ? '屏幕上显示答案' : '屏幕上隐藏答案' }}
                    </button>
                  </div>
                </div>

                <div class="card card--flat practice-side__note">
                  <div class="card__meta">
                    {{ currentPreset.scene }} · {{ paper.setLabel }} · 建议用时 {{ paper.duration }}
                  </div>
                  <p class="card__body" style="margin-top: 8px">{{ currentPreset.desc }}</p>
                  <p class="card__body" style="margin-top: 8px">{{ currentPreset.notes }}</p>
                  <p class="small muted" style="margin-top: 8px">
                    同一卷型共 {{ paper.setCount }} 套（第 1–{{ paper.setCount }} 套），套内题目不重复，切换套号即可换一套新题；输入套号可直接跳到任意一套。
                  </p>
                  <p v-if="paper.shortSections.length" class="small" style="margin-top: 12px; color: var(--accent-ink)">
                    本年级题量有限，以下题型未取满：{{
                      paper.shortSections.map((s) => `${s.type} ${s.questions.length}/${s.want}`).join('、')
                    }}。把抽题范围改为「本学科全年级」可补足。
                  </p>
                </div>

                <p class="small muted practice-side__tip">
                  答案直接显示在对应题目上：选择题与填空题填在括号内 / 横线上，计算题填在等号后的横线上，判断题填在括号内，应用题排在题目下方。
                  「打印试卷 + 答案」同样印在题目对应位置；「只打印试卷」适合发给学生；「只打印参考答案」只印带答案的题面。
                  打印请把缩放设为 100% 并关闭浏览器页眉页脚。
                </p>
              </div>

              <div class="practice-actions-bar">
                <span v-if="savedNotice" class="small muted practice-cleared">{{ savedNotice }}</span>
                <div class="btn-row practice-actions">
                  <button type="button" class="btn btn--solid practice-actions__wide" @click="printPaper('both')">
                    打印试卷 + 答案
                  </button>
                  <button type="button" class="btn" @click="printPaper('paper')">
                    只打印试卷
                  </button>
                  <button type="button" class="btn" @click="printPaper('answers')">
                    只打印参考答案
                  </button>
                  <button
                    v-if="subjectKey === 'english'"
                    type="button"
                    class="btn btn--quiet practice-actions__wide"
                    @click="recordCurrent"
                  >
                    手动保存记录
                  </button>
                </div>
              </div>
            </aside>

            <div class="practice-main">
              <div class="exam-scroll">
                <ExamSheet :paper="paper" :show-answers="showAnswers" :print-scope="printScope" />
              </div>
              <p class="small muted no-print" style="margin-top: 18px; text-align: center">
                参考答案已直接标在对应题目上（括号内、横线上、计算题结果处与应用题下方）。打印请把缩放设为 100% 并关闭浏览器页眉页脚。
              </p>
            </div>
          </div>
        </div>
      </section>

      <section class="section no-print tab-panel">
        <div class="wrap">
          <div class="card">
            <h3 class="card__title">需要空白书写纸？</h3>
            <p class="card__body">
              模板库提供田字格、拼音本、竖式计算本、四线三格、课程表等可打印用纸，按 A4 真实尺寸排版。
            </p>
            <div class="btn-row" style="margin-top: 18px">
              <RouterLink to="/templates" class="btn">前往模板库</RouterLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
