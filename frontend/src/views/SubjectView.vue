<script setup>
import { computed, ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import QuestionCard from '../components/QuestionCard.vue'
import PickerBar from '../components/PickerBar.vue'
import { getSubject, questionTypesOf } from '../data/index.js'
import { useWrongBook } from '../composables/useWrongBook.js'
import { useQuestionPractice } from '../composables/useQuestionPractice.js'
import { usePrintRecords } from '../composables/usePrintRecords.js'

const props = defineProps({
  subjectKey: { type: String, required: true },
})

const route = useRoute()
const router = useRouter()
const { ids: wrongIds } = useWrongBook()
const { resetAll: resetAllPractice, stateOf } = useQuestionPractice()
const { addRecord, pendingRestore, savedNotice } = usePrintRecords()

// 「全部重新作答」：清空本学科全部题目的作答与判定结果，错题本保留；
// 操作条上给一条短暂的反馈提示
const clearedNote = ref('')
let clearedTimer = null
function clearAllAnswers() {
  const ids = subject.value.grades.flatMap((g) => g.questions.map((q) => q.id))
  const n = resetAllPractice(ids)
  clearedNote.value = n ? `已清空 ${n} 道题的作答` : '当前没有已作答的题目'
  if (clearedTimer) clearTimeout(clearedTimer)
  clearedTimer = setTimeout(() => {
    clearedNote.value = ''
    clearedTimer = null
  }, 2400)
}
onBeforeUnmount(() => {
  if (clearedTimer) clearTimeout(clearedTimer)
})

const subject = computed(() => getSubject(props.subjectKey))

const gradeOptions = computed(() =>
  subject.value.grades.map((g) => ({ value: g.grade, label: g.name }))
)

const grade = ref(1)
const selectedType = ref('all')
const selectedDifficulty = ref('all')
const keyword = ref('')
const onlyWrong = ref(false)

// 页签：guide 学什么 / questions 题目练习；「试卷与练习」是独立页面 /x/paper
const tabValues = ['guide', 'questions']
const activeTab = ref('questions')

function syncGradeFromQuery() {
  const q = Number(route.query.grade)
  const valid = subject.value.grades.some((g) => g.grade === q)
  grade.value = valid ? q : 1
}

// 页签支持链接直达：?tab=guide | questions
function syncTabFromQuery() {
  const q = String(route.query.tab || '')
  activeTab.value = tabValues.includes(q) ? q : 'questions'
}

// 旧链接兼容：/math?preset=unit-test&set=37&print=paper 或 ?tab=paper
// 自动跳到独立试卷页 /math/paper，原有参数原样带过去
const PAPER_QUERY_KEYS = ['preset', 'scope', 'set', 'print']
function migrateLegacyPaperQuery() {
  const q = route.query
  const hasPaperKey = PAPER_QUERY_KEYS.some((k) => k in q)
  if (!hasPaperKey && q.tab !== 'paper') return false
  const rest = { ...q }
  delete rest.tab
  router.replace({ path: `/${props.subjectKey}/paper`, query: rest })
  return true
}

const tabShellRef = ref(null)

function setTab(tab) {
  if (tab === activeTab.value) return
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } })
  // 页面已滚过页签栏（页签栏吸顶）时，把文档滚回页签栏位置，让新页签内容从头显示；
  // 还停在页签栏上方则保持当前滚动位置不动
  nextTick(() => {
    const shell = tabShellRef.value
    if (!shell) return
    const header = document.querySelector('.site-header')
    const headerH = header ? header.getBoundingClientRect().height : 0
    const top = shell.getBoundingClientRect().top + window.scrollY - headerH
    if (window.scrollY > top + 1) window.scrollTo(0, Math.max(0, top))
  })
}

function resetFilters() {
  selectedType.value = 'all'
  selectedDifficulty.value = 'all'
  keyword.value = ''
  onlyWrong.value = false
}

watch(
  () => props.subjectKey,
  () => {
    resetFilters()
    syncGradeFromQuery()
    if (!migrateLegacyPaperQuery()) syncTabFromQuery()
  },
  { immediate: true }
)

watch(
  () => route.query.grade,
  () => syncGradeFromQuery()
)

watch(
  () => route.query.tab,
  () => {
    if (!migrateLegacyPaperQuery()) syncTabFromQuery()
  }
)

function setGrade(value) {
  grade.value = value
  router.replace({ query: { ...route.query, grade: String(value) } })
}

const currentGrade = computed(
  () => subject.value.grades.find((g) => g.grade === grade.value) || subject.value.grades[0]
)

// 「试卷与练习」页签：跳到独立试卷页，带上当前年级
const paperLink = computed(() => ({
  path: `/${props.subjectKey}/paper`,
  query: { grade: String(grade.value) },
}))
// 「专项练习」页签：数学到 /math/arith（加减 / 连加连减 / 乘除 / 时间换算 / 认识钟表 / 应用题），
// 语文到 /chinese/hanzi（汉字字帖 / 按笔顺描红 / 描红 / 看拼音写字 / 看拼音写词）
const practiceLink = computed(() => ({
  path: props.subjectKey === 'chinese' ? '/chinese/hanzi' : `/${props.subjectKey}/arith`,
  query: { grade: String(grade.value) },
}))
const hasPractice = computed(() => ['math', 'chinese'].includes(props.subjectKey))

const typeOptions = computed(() => [
  { value: 'all', label: '全部题型' },
  ...questionTypesOf(props.subjectKey).map((t) => ({ value: t, label: t })),
])

const difficultyOptions = [
  { value: 'all', label: '全部难度' },
  { value: 1, label: '基础' },
  { value: 2, label: '进阶' },
  { value: 3, label: '挑战' },
]

const gradeQuestions = computed(() => currentGrade.value.questions)

// 每次进入页面（含刷新、路由重进）抽一次洗牌种子：本次浏览内题目顺序保持稳定，
// 重新打开或刷新页面后顺序重新洗牌。按「题目 id + 种子」派生的伪随机键排序，
// 因此筛出任意子集（题型/难度/关键词/只看错题）时剩余题目相对顺序仍稳定，翻页不乱跳。
const shuffleSeed = Math.floor(Math.random() * 0x7fffffff)

function shuffleKey(id, seed) {
  let h = (2166136261 ^ seed) >>> 0
  const s = String(id)
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  let t = (h + 0x6d2b79f5) >>> 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const shuffleKeys = computed(() => {
  const map = new Map()
  gradeQuestions.value.forEach((q) => map.set(q.id, shuffleKey(q.id, shuffleSeed)))
  return map
})

const filteredQuestions = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const keys = shuffleKeys.value
  return gradeQuestions.value
    .filter((q) => {
      if (selectedType.value !== 'all' && q.type !== selectedType.value) return false
      if (selectedDifficulty.value !== 'all' && q.difficulty !== selectedDifficulty.value) return false
      if (onlyWrong.value && !wrongIds.value.includes(q.id)) return false
      if (kw) {
        const haystack = `${q.stem} ${q.knowledge} ${q.analysis}`.toLowerCase()
        if (!haystack.includes(kw)) return false
      }
      return true
    })
    .sort((a, b) => keys.get(a.id) - keys.get(b.id))
})

// 题目列表分页：每页题数可选 10 / 20 / 50，默认 10
const pageSizeChoices = [
  { value: 10, label: '10 题' },
  { value: 20, label: '20 题' },
  { value: 50, label: '50 题' },
]
const pageSize = ref(10)
const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(filteredQuestions.value.length / pageSize.value)))
const pagedQuestions = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredQuestions.value.slice(start, start + pageSize.value)
})
const pageItems = computed(() => {
  const total = pageCount.value
  const cur = page.value
  const nums = [...new Set([1, cur - 2, cur - 1, cur, cur + 1, cur + 2, total].filter((n) => n >= 1 && n <= total))]
    .sort((a, b) => a - b)
  const items = []
  let prev = 0
  nums.forEach((n) => {
    if (prev && n - prev > 1) items.push({ gap: true })
    items.push({ n })
    prev = n
  })
  return items
})
// 筛选条件、年级或每页题数变化时回到第 1 页
watch([filteredQuestions, pageSize], () => {
  page.value = 1
})

const typeSummary = computed(() => {
  const map = new Map()
  gradeQuestions.value.forEach((q) => {
    map.set(q.type, (map.get(q.type) || 0) + 1)
  })
  return Array.from(map.entries()).map(([type, count]) => ({ type, count }))
})

const totalForSubject = computed(() =>
  subject.value.grades.reduce((sum, g) => sum + g.questions.length, 0)
)

const wrongCountInGrade = computed(
  () => gradeQuestions.value.filter((q) => wrongIds.value.includes(q.id)).length
)

// 薄弱知识点 Top3：本年级错题按知识点聚合，提示最需要巩固的方向
const weakTop = computed(() => {
  const map = new Map()
  gradeQuestions.value.forEach((q) => {
    if (!wrongIds.value.includes(q.id)) return
    map.set(q.knowledge, (map.get(q.knowledge) || 0) + 1)
  })
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
})

// ---- 打印记录：保存当前页题目、标准答案与已填作答（全三科通用） ----
function recordCurrent() {
  const items = pagedQuestions.value.map((q, idx) => {
    const s = stateOf(q.id)
    const mine = [s.choice, s.judge, s.text, ...(s.values || [])]
      .map((v) => String(v ?? '').trim())
      .filter(Boolean)
      .join('、')
    return `${(page.value - 1) * pageSize.value + idx + 1}. ${q.stem} 【答案】${q.answer}${
      mine ? ` 【我的作答】${mine}` : ''
    }`
  })
  return addRecord({
    subjectKey: props.subjectKey,
    source: 'questions',
    title: `${subject.value.name} · ${currentGrade.value.name}题目练习 · 第 ${page.value} 页`,
    summary: `题型 ${selectedType.value} · 难度 ${selectedDifficulty.value}${
      onlyWrong.value ? ' · 只看错题' : ''
    } · 每页 ${pageSize.value} 题 · 当前 ${pagedQuestions.value.length} 题`,
    route: { path: `/${props.subjectKey}`, query: { grade: String(grade.value), tab: 'questions' } },
    printScope: '题目与答案存档',
    answerGroups: [{ label: `本页 ${pagedQuestions.value.length} 题答案`, items }],
    customData: {
      filters: {
        selectedType: selectedType.value,
        selectedDifficulty: selectedDifficulty.value,
        keyword: keyword.value,
        onlyWrong: onlyWrong.value,
        pageSize: pageSize.value,
        page: page.value,
      },
    },
  })
}

// 从打印记录恢复时，还原当时的筛选条件与页码
watch(pendingRestore, (val) => {
  if (!val || !val.customData || !val.customData.filters) return
  const f = val.customData.filters
  selectedType.value = f.selectedType ?? 'all'
  selectedDifficulty.value = f.selectedDifficulty ?? 'all'
  keyword.value = typeof f.keyword === 'string' ? f.keyword : ''
  onlyWrong.value = Boolean(f.onlyWrong)
  pageSize.value = f.pageSize || 10
  nextTick(() => {
    page.value = Math.min(Math.max(1, Number(f.page) || 1), pageCount.value)
    pendingRestore.value = null
  })
}, { immediate: true })
</script>

<template>
  <div class="subject-page">
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">{{ subject.enName }}</span>
        <h1>{{ subject.name }}</h1>
        <p class="lead">{{ subject.tagline }}。{{ subject.description }}</p>
        <div class="tag-row" style="margin-top: 20px">
          <span class="tag">共 {{ totalForSubject }} 道题</span>
          <span class="tag">1–6 年级</span>
          <span class="tag">含答案与解题过程</span>
        </div>
      </div>
    </section>

    <section class="section no-print">
      <div class="wrap">
        <div class="section-head">
          <h2>选择年级</h2>
          <span class="more muted small">切换后下方内容同步更新</span>
        </div>
        <PickerBar
          :model-value="grade"
          :options="gradeOptions"
          label="年级"
          @update:model-value="setGrade"
        />
      </div>
    </section>

    <div ref="tabShellRef" class="tab-shell">
      <div class="tab-bar-wrap no-print">
        <div class="wrap">
          <nav class="tab-bar" aria-label="学科页面分区">
            <button
              type="button"
              class="tab-bar__item"
              :class="{ 'is-active': activeTab === 'guide' }"
              :aria-pressed="activeTab === 'guide'"
              @click="setTab('guide')"
            >
              学什么
            </button>
            <button
              type="button"
              class="tab-bar__item"
              :class="{ 'is-active': activeTab === 'questions' }"
              :aria-pressed="activeTab === 'questions'"
              @click="setTab('questions')"
            >
              题目练习
            </button>
            <RouterLink :to="paperLink" class="tab-bar__item">试卷与练习</RouterLink>
            <RouterLink v-if="hasPractice" :to="practiceLink" class="tab-bar__item">
              专项练习
            </RouterLink>
          </nav>
        </div>
      </div>

      <template v-if="activeTab === 'guide'">
        <section class="section no-print tab-panel">
          <div class="wrap">
            <div class="section-head">
              <h2>{{ currentGrade.name }}学什么</h2>
              <span class="more muted small">{{ currentGrade.questions.length }} 道配套题目</span>
            </div>
            <p class="lead" style="max-width: 760px">{{ currentGrade.summary }}</p>

            <div class="grid grid-2" style="margin-top: 28px">
              <div class="card">
                <h3 class="card__title">能力目标</h3>
                <ul class="card__body stack" style="margin-top: 10px">
                  <li v-for="goal in currentGrade.goals" :key="goal">· {{ goal }}</li>
                </ul>
              </div>

              <div class="card">
                <h3 class="card__title">本年级题型分布</h3>
                <div class="tag-row" style="margin-top: 12px">
                  <span v-for="item in typeSummary" :key="item.type" class="tag">
                    {{ item.type }} {{ item.count }} 题
                  </span>
                </div>
                <p class="card__body" style="margin-top: 14px">
                  难度分为基础、进阶、挑战三级。基础题用于巩固概念，挑战题涉及综合运用。
                </p>
              </div>
            </div>

            <h3 class="serif" style="font-size: 18px; margin: 32px 0 14px">知识模块与课时</h3>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>模块</th>
                    <th>内容说明</th>
                    <th>建议课时</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="m in currentGrade.modules" :key="m.name">
                    <th>
                      {{ m.name }}
                      <RouterLink
                        v-if="subjectKey === 'chinese' && m.name === '说话与写话'"
                        class="xh-guide-link"
                        :to="{ path: '/chinese/xiehua', query: { grade: '1' } }"
                      >
                        看图写话专项
                      </RouterLink>
                    </th>
                    <td>{{ m.desc }}</td>
                    <td class="num">{{ m.lessons }} 课时</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="section no-print tab-panel">
          <div class="wrap">
            <div class="section-head">
              <h2>练习建议</h2>
            </div>
            <div class="grid grid-2">
              <div v-for="(item, idx) in subject.advice" :key="item" class="card card--flat">
                <div class="card__meta">建议 {{ idx + 1 }}</div>
                <p class="card__body">{{ item }}</p>
              </div>
            </div>
          </div>
        </section>
      </template>

      <template v-else>
        <section class="section no-print tab-panel">
          <div class="wrap">
            <div class="section-head">
              <h2>{{ currentGrade.name }}题目</h2>
              <span class="more muted small">
                当前显示 {{ filteredQuestions.length }} / {{ gradeQuestions.length }} 题
              </span>
            </div>

            <div class="practice-layout">
              <aside class="practice-side no-print" aria-label="筛选条件">
                <div class="practice-side__scroll">
                  <div class="filter-bar">
                    <div class="filter-bar__group">
                      <span class="label">题型</span>
                      <PickerBar v-model="selectedType" :options="typeOptions" compact label="题型" />
                    </div>
                    <div class="filter-bar__group">
                      <span class="label">难度</span>
                      <PickerBar v-model="selectedDifficulty" :options="difficultyOptions" compact label="难度" />
                    </div>
                    <div class="filter-bar__group filter-bar__group--full">
                      <span class="label">关键词</span>
                      <input
                        v-model="keyword"
                        class="input"
                        type="search"
                        placeholder="搜索题干、知识点或解析中的关键词"
                      />
                    </div>
                    <div class="filter-bar__group">
                      <span class="label">每页题数</span>
                      <PickerBar v-model="pageSize" :options="pageSizeChoices" compact label="每页题数" />
                    </div>
                  </div>
                  <p class="small muted practice-side__tip">
                    可直接在页面上作答：选择、判断点选，填空、计算落笔于括号或横线，应用题写下算式与答句。提交即判分并展开解析，答错自动编入错题本；「全部重新作答」仅清空作答，错题本保留。每次打开或刷新页面，题目顺序都会重新洗牌。
                  </p>
                </div>

                <div class="practice-actions-bar">
                  <div class="practice-seed">
                    <span class="practice-seed__label">错题本</span>
                    <span class="small muted">本年级 {{ wrongCountInGrade }} 题</span>
                    <span v-if="weakTop.length" class="small muted practice-cleared">
                      薄弱知识点：{{ weakTop.map(([k, n]) => `${k} ×${n}`).join('、') }}
                    </span>
                    <span v-if="clearedNote" class="small muted practice-cleared">{{ clearedNote }}</span>
                    <span v-if="savedNotice" class="small muted practice-cleared">{{ savedNotice }}</span>
                  </div>
                  <div class="btn-row practice-actions">
                    <button
                      type="button"
                      class="btn btn--quiet"
                      :class="{ 'btn--solid': onlyWrong }"
                      @click="onlyWrong = !onlyWrong"
                    >
                      {{ onlyWrong ? '已开启只看错题' : '只看错题' }}
                    </button>
                    <button type="button" class="btn btn--quiet" @click="resetFilters">重置筛选</button>
                    <button
                      type="button"
                      class="btn btn--quiet practice-actions__wide"
                      @click="clearAllAnswers"
                    >
                      全部重新作答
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
                <template v-if="filteredQuestions.length">
                  <QuestionCard
                    v-for="(q, idx) in pagedQuestions"
                    :key="q.id"
                    :question="q"
                    :index="(page - 1) * pageSize + idx"
                  />
                  <nav v-if="pageCount > 1" class="page-nav" aria-label="题目分页">
                    <span class="page-nav__info">
                      第 {{ page }} / {{ pageCount }} 页 · 共 {{ filteredQuestions.length }} 题（每页 {{ pageSize }} 题）
                    </span>
                    <div class="page-nav__list">
                      <button
                        type="button"
                        class="page-nav__item"
                        :disabled="page === 1"
                        @click="page -= 1"
                      >
                        上一页
                      </button>
                      <template v-for="(item, idx) in pageItems" :key="item.n || `gap-${idx}`">
                        <span v-if="item.gap" class="page-nav__gap">…</span>
                        <button
                          v-else
                          type="button"
                          class="page-nav__item"
                          :class="{ 'is-active': page === item.n }"
                          @click="page = item.n"
                        >
                          {{ item.n }}
                        </button>
                      </template>
                      <button
                        type="button"
                        class="page-nav__item"
                        :disabled="page === pageCount"
                        @click="page += 1"
                      >
                        下一页
                      </button>
                    </div>
                  </nav>
                </template>
                <div v-else class="empty">
                  当前筛选条件下没有题目。可以放宽题型、难度或清空关键词后重试。
                </div>
              </div>
            </div>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>
