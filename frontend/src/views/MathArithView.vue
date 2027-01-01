<script setup>
import { computed, ref, nextTick, watch, onUnmounted } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import PickerBar from '../components/PickerBar.vue'
import ClockFace from '../components/ClockFace.vue'
import WordExplain from '../components/WordExplain.vue'
import { randomSeed } from '../data/arith.js'
import { verticalLayoutVars } from '../data/arith-layout.js'
import {
  practiceTypes,
  practiceTypeValues,
  practiceCounts,
  practiceCols,
  practiceRows,
  getPracticeSpec,
} from '../data/math-practice.js'
import {
  FUN_MATH_ALL,
  selectedFunMathPages,
  funMathSheetStyle,
  funMathImageStyle,
} from '../data/fun-math.js'
import { generateFunMathPages } from '../data/fun-math-generate.js'
import { vDragScroll } from '../composables/dragScroll.js'
import { usePrintRecords, useCurrentPageSaver } from '../composables/usePrintRecords.js'

const route = useRoute()
const router = useRouter()
const { addRecord, savedNotice } = usePrintRecords()

// ---- 题型与配置：全部来自 URL query（经 registry 归一化），不另存本地状态 ----
const type = computed(() => {
  const t = String(route.query.type ?? '')
  return practiceTypeValues.includes(t) ? t : 'arith'
})
const spec = computed(() => getPracticeSpec(type.value))
const cfg = computed(() => spec.value.normalize(route.query))
const isFun = computed(() => type.value === 'fun')
// 趣味数学整份打印流都是 A4 横向：把命名页挂到根元素，
// 避免题卡之后的匿名尾部内容落回默认纵向 @page 多印一张空白页。
watch(
  isFun,
  (val) => document.documentElement.classList.toggle('print-landscape-doc', val),
  { immediate: true }
)
onUnmounted(() => document.documentElement.classList.remove('print-landscape-doc'))
const funPages = computed(() => selectedFunMathPages(cfg.value.card))
const funGenerated = computed(() => generateFunMathPages(funPages.value, cfg.value.seed))
// 竖式列宽规则见 data/arith-layout.js：按数值范围上限决定数字列位数（时间/钟表题不渲染竖式，取默认范围即可）
const verticalVars = computed(() => verticalLayoutVars(cfg.value.max ?? 20))
const gridFormat = computed(() => spec.value.gridFormat(cfg.value))
const isCalc = computed(() => ['arith', 'chain', 'muldiv'].includes(type.value))

const printMode = ref('both')

function gradeParam() {
  const g = Number(route.query.grade)
  return Number.isInteger(g) && g >= 1 && g <= 6 ? { grade: String(g) } : {}
}

// 写回 URL 时只保留当前题型会用到的参数（顺序固定，便于分享与直达）
// 应用题（word）的 grade 是「适用年级」选项（0 = 不限，不写入 URL）；其他题型沿用学科页带来的年级参数
function buildQuery(typeValue, config) {
  // 趣味数学题卡按原图等比缩放印在 A4 横向：只用 type + card + seed + 关闭答案时的 ans，不掺入题量与行列
  if (typeValue === 'fun') {
    const q = { type: 'fun' }
    if (config.card !== FUN_MATH_ALL) q.card = String(config.card)
    if (!config.ans) q.ans = '0'
    if (config.seed && config.seed !== 1) q.seed = String(config.seed)
    return q
  }
  const q = typeValue === 'word' ? {} : { ...gradeParam() }
  if (typeValue === 'word' && config.grade) q.grade = String(config.grade)
  if (typeValue !== 'arith') q.type = typeValue
  for (const key of ['mode', 'format', 'max', 'rule', 'level', 'tick', 'kind']) {
    if (config[key] !== undefined) q[key] = String(config[key])
  }
  q.count = String(config.count)
  q.cols = String(config.cols)
  q.rows = String(config.rows)
  q.ans = config.ans ? '1' : '0'
  q.seed = String(config.seed)
  return q
}

// 选项变更：走 router.replace 写回 URL，依赖 scrollBehavior 同路径保持滚动位置
function setOption(key, value) {
  const next = { ...cfg.value, [key]: value }
  const norm = spec.value.normalize(next)
  router.replace({ query: buildQuery(type.value, norm) })
}

// 切换题型：保留题量、行列、答案显示与题组编号，题型专属选项用该题型默认值；
// 从数学学科页带年级进入时，应用题沿用该年级作为「适用年级」的默认值
function switchType(nextType) {
  if (nextType === type.value) return
  const nextSpec = getPracticeSpec(nextType)
  const keep = {
    count: cfg.value.count,
    cols: cfg.value.cols,
    rows: cfg.value.rows,
    ans: cfg.value.ans,
    seed: cfg.value.seed,
    grade: Number(route.query.grade) || 0,
  }
  const norm = nextSpec.normalize(keep)
  router.replace({ query: buildQuery(nextType, norm) })
}

function toggleAnswers() {
  setOption('ans', cfg.value.ans ? 0 : 1)
}

// ---- 打印记录：换一套前与打印时存档，重新生成后仍能找回旧套答案 ----
function currentAnswerGroups() {
  if (isFun.value) {
    return funPages.value.map((page, pi) => ({
      label: page.title,
      items: (funGenerated.value[pi]?.flowers || []).map((f, fi) =>
        `第 ${fi + 1} 朵 · 花心 ${f.target}：${f.petals.map((p) => p.text).join('、')}`
      ),
    }))
  }
  return [
    {
      label: `${sheetTitle.value} · 题组编号 ${cfg.value.seed}`,
      items: problems.value.map((p) => `${p.no}. ${p.ansPrefix || ''}${p.ansText ?? p.answerText ?? ''}`),
    },
  ]
}

function recordCurrent(printScope = '') {
  const q = buildQuery(type.value, cfg.value)
  const targets = funGenerated.value.flatMap((g) => g.flowers.map((f) => f.target))
  return addRecord({
    subjectKey: 'math',
    source: isFun.value ? 'fun' : 'arith',
    title: isFun.value
      ? `数学 · 趣味数学 · 种子 ${cfg.value.seed}`
      : `数学专项 · ${spec.value.generatorName} · 题组 ${cfg.value.seed}`,
    summary: isFun.value
      ? `${funPages.value.length} 张 A4 横向题卡 · 花心：${targets.join('、')}`
      : `${cfg.value.count} 题 · ${sheetMeta.value}`,
    route: { path: '/math/arith', query: q },
    printScope,
    answerGroups: currentAnswerGroups(),
  })
}

useCurrentPageSaver(recordCurrent)

// 换一套：取新的随机种子，不设上限，可无限重新生成
function reseed() {
  let next = randomSeed()
  let guard = 0
  while (next === cfg.value.seed && guard < 20) {
    next = randomSeed()
    guard += 1
  }
  const norm = spec.value.normalize({ ...cfg.value, seed: next })
  router.replace({ query: buildQuery(type.value, norm) })
}

function printWith(withAnswers) {
  printMode.value = withAnswers ? 'both' : 'paper'
  nextTick(() => window.print())
}

// ---- 选项 ----
const groups = computed(() => spec.value.groups(cfg.value))
const countOptions = practiceCounts.map((n) => ({ value: n, label: `${n} 题` }))
const colOptions = practiceCols.map((n) => ({ value: n, label: `${n} 列` }))
const rowOptions = practiceRows.map((n) => ({ value: n, label: `${n} 行` }))
// 下拉型分组（应用题类型）：把选项按 optgroup 分组，保持连续同名选项聚在一组
function optionGroups(options) {
  const out = []
  for (const o of options) {
    const label = o.group || ''
    const last = out[out.length - 1]
    if (!last || last.label !== label) out.push({ label, items: [o] })
    else last.items.push(o)
  }
  return out
}

// ---- 生成 ----
const generated = computed(() => spec.value.generate(cfg.value))
const problems = computed(() => generated.value.problems)
const uniqueCount = computed(() => generated.value.uniqueCount)
const duplicateCount = computed(() => cfg.value.count - uniqueCount.value)
// 该设置下不同算式总数（题池展开成功时由生成器给出）：用于在重复提示里说明上限
const poolCount = computed(() => generated.value.poolCount ?? null)

const perPage = computed(() => cfg.value.rows * cfg.value.cols)
const perPageText = computed(() =>
  cfg.value.cols === 1
    ? `每页 ${cfg.value.rows} 题（每题一行）`
    : `每页 ${cfg.value.rows} 行 × ${cfg.value.cols} 列（${perPage.value} 题）`
)
const pages = computed(() => {
  const list = problems.value
  const size = perPage.value
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
})

const sheetTitle = computed(() => spec.value.sheetTitle(cfg.value))
const sheetMeta = computed(() => spec.value.sheetMeta(cfg.value))
const cardBody = computed(() => spec.value.cardBody(cfg.value, uniqueCount.value))

const itemClass = computed(() => {
  if (type.value === 'time') return 'arith-item--time'
  if (type.value === 'clock') return 'arith-item--clock'
  if (type.value === 'word') return 'arith-item--word'
  return `arith-item--${cfg.value.format}`
})

function exprText(p) {
  if (type.value === 'chain') return `${p.a}${p.op1}${p.b}${p.op2}${p.c}`
  return `${p.a}${p.op}${p.b}`
}

// ---- 页签跳转（带回学科页的年级参数，如有） ----
const gradeQuery = computed(() => gradeParam())
const guideLink = computed(() => ({ path: '/math', query: { ...gradeQuery.value, tab: 'guide' } }))
const questionsLink = computed(() => ({ path: '/math', query: { ...gradeQuery.value, tab: 'questions' } }))
const paperLink = computed(() => ({ path: '/math/paper', query: { ...gradeQuery.value } }))
</script>

<template>
  <div class="practice-page" :class="{ 'arith-page--wide': isFun }">
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">{{ spec.eyebrow }}</span>
        <h1>{{ spec.heading }}</h1>
        <p class="lead">{{ spec.lead }}</p>
      </div>
    </section>

    <div class="tab-shell">
      <div class="tab-bar-wrap no-print">
        <div class="wrap">
          <nav class="tab-bar" aria-label="学科页面分区">
            <RouterLink :to="guideLink" class="tab-bar__item">学什么</RouterLink>
            <RouterLink :to="questionsLink" class="tab-bar__item">题目练习</RouterLink>
            <RouterLink :to="paperLink" class="tab-bar__item">试卷与练习</RouterLink>
            <span class="tab-bar__item is-active" aria-current="page">专项练习</span>
          </nav>
        </div>
      </div>

      <section class="section tab-panel">
        <div class="wrap">
          <div class="type-bar no-print" role="tablist" aria-label="专项练习题型">
            <button
              v-for="t in practiceTypes"
              :key="t.value"
              type="button"
              role="tab"
              class="type-bar__item"
              :class="{ 'is-active': type === t.value }"
              :aria-selected="type === t.value"
              @click="switchType(t.value)"
            >
              {{ t.label }}
            </button>
          </div>

          <div class="section-head no-print">
            <h2>{{ spec.generatorName }}</h2>
            <span v-if="isFun" class="more muted small">
              共 {{ funPages.length }} 页 · A4 横向（297 × 210 mm）· 原图等比缩放
            </span>
            <span v-else class="more muted small">
              共 {{ cfg.count }} 题 · {{ perPageText }} · 共 {{ pages.length }} 页
            </span>
          </div>

          <div class="practice-layout">
            <aside class="practice-side no-print" aria-label="练习设置">
              <template v-if="isFun">
                <div class="practice-side__scroll">
                  <div class="filter-bar">
                    <div class="filter-bar__group">
                      <span class="label">题卡选择</span>
                      <PickerBar
                        :model-value="cfg.card"
                        :options="spec.groups(cfg)[0].options"
                        compact
                        label="题卡选择"
                        @update:model-value="(v) => setOption('card', v)"
                      />
                    </div>
                    <span class="field__hint filter-bar__hint">{{ spec.hint }}</span>
                  </div>
                  <div class="card card--flat practice-side__note">
                    <div class="card__meta">{{ sheetTitle }} · {{ sheetMeta }}</div>
                    <p class="card__body" style="margin-top: 8px">{{ cardBody }}</p>
                  </div>
                </div>
                <div class="practice-actions-bar">
                  <div class="practice-seed">
                    <span class="practice-seed__label">题卡</span>
                    <span class="small muted">共 {{ funPages.length }} 张 A4 横向题卡</span>
                    <span v-if="savedNotice" class="small muted practice-cleared">{{ savedNotice }}</span>
                  </div>
                  <div class="btn-row practice-actions">
                    <button type="button" class="btn btn--solid" @click="reseed" title="换一套（重新随机生成花心与花瓣算式）">换一套</button>
                    <button
                      type="button"
                      class="btn btn--quiet"
                      :class="{ 'btn--solid': cfg.ans }"
                      @click="toggleAnswers"
                    >
                      {{ cfg.ans ? '关闭答案' : '显示答案' }}
                    </button>
                    <button type="button" class="btn" @click="printWith(cfg.ans ? 1 : 0)">
                      {{ cfg.ans ? '打印题卡（含答案）' : '打印题卡（无答案）' }}
                    </button>
                    <button
                      type="button"
                      class="btn btn--quiet practice-actions__wide"
                      @click="recordCurrent"
                    >
                      手动保存记录
                    </button>
                  </div>
                </div>
              </template>
              <template v-else>
              <div class="practice-side__scroll">
                <div class="filter-bar">
                  <div v-for="g in groups" :key="g.key" class="filter-bar__group">
                    <span class="label">{{ g.label }}</span>
                    <select
                      v-if="g.control === 'select'"
                      class="select select--compact practice-select"
                      :value="g.value"
                      :aria-label="g.label"
                      @change="(e) => setOption(g.key, e.target.value)"
                    >
                      <template v-for="(grp, gi) in optionGroups(g.options)" :key="gi">
                        <optgroup v-if="grp.label" :label="grp.label">
                          <option v-for="o in grp.items" :key="o.value" :value="o.value">{{ o.label }}</option>
                        </optgroup>
                        <template v-else>
                          <option v-for="o in grp.items" :key="o.value" :value="o.value">{{ o.label }}</option>
                        </template>
                      </template>
                    </select>
                    <PickerBar
                      v-else
                      :model-value="g.value"
                      :options="g.options"
                      compact
                      :label="g.label"
                      @update:model-value="(v) => setOption(g.key, v)"
                    />
                  </div>
                  <div class="filter-bar__group">
                    <span class="label">题量</span>
                    <PickerBar
                      :model-value="cfg.count"
                      :options="countOptions"
                      compact
                      label="题量"
                      @update:model-value="(v) => setOption('count', v)"
                    />
                  </div>
                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">{{ spec.dimsLabel || '行列布局（每行题数 × 每页行数，行数可选到 25 行）' }}</span>
                    <div class="arith-dims">
                      <label v-if="!spec.colsFixed" class="arith-dim">
                        <span class="arith-dim__label">每行题数</span>
                        <select
                          class="select select--compact"
                          :value="cfg.cols"
                          aria-label="每行题数（列）"
                          @change="(e) => setOption('cols', Number(e.target.value))"
                        >
                          <option v-for="o in colOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                        </select>
                      </label>
                      <label class="arith-dim">
                        <span class="arith-dim__label">每页行数</span>
                        <select
                          class="select select--compact"
                          :value="cfg.rows"
                          aria-label="每页行数（行）"
                          @change="(e) => setOption('rows', Number(e.target.value))"
                        >
                          <option v-for="o in rowOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                        </select>
                      </label>
                    </div>
                  </div>
                  <span class="field__hint filter-bar__hint">{{ spec.hint }}</span>
                </div>

                <div class="card card--flat practice-side__note">
                  <div class="card__meta">
                    {{ sheetTitle }} · {{ sheetMeta }}
                  </div>
                  <p class="card__body" style="margin-top: 8px">{{ cardBody }}</p>
                  <p v-if="duplicateCount > 0" class="small" style="margin-top: 10px; color: var(--accent-ink)">
                    <template v-if="poolCount">
                      当前设置下最多只能出 {{ poolCount }} 道不同题目（调换两个数的位置已算作不同的题），
                      本套 {{ cfg.count }} 题中有 {{ duplicateCount }} 道重复，重复题已分散排列；
                    </template>
                    <template v-else>
                      当前设置下可出的不重复题目有限，本套有 {{ duplicateCount }} 道重复；
                    </template>
                    可调整选项（如更换类型、扩大数值范围、放宽规则或减少题量），也可点「换一套」换一组。
                  </p>
                </div>

                <p class="small muted practice-side__tip">
                  屏幕上的参考答案直接显示在题目中（横式在等号后、竖式在横线下方或商的位置、时间换算填在括号里、钟表题在钟面下方、应用题在每题「答：」后，并在每题下方直接展开示意图与解题思路）；
                  打印时应用题解析与示意图同样印在每题下方，参考答案另起一页；只打印练习不含答案与解析。打印请把缩放设为 100% 并关闭浏览器页眉页脚。
                </p>
              </div>

              <div class="practice-actions-bar">
                <div class="practice-seed">
                  <span class="practice-seed__label">题组编号</span>
                  <code class="arith-seed">{{ cfg.seed }}</code>
                  <span class="small muted">同一配置 + 编号结果相同，刷新不变</span>
                  <span v-if="savedNotice" class="small muted practice-cleared">{{ savedNotice }}</span>
                </div>
                <div class="btn-row practice-actions">
                  <button type="button" class="btn btn--solid" @click="reseed" title="换一套（重新生成）">换一套</button>
                  <button
                    type="button"
                    class="btn btn--quiet"
                    :class="{ 'btn--solid': cfg.ans }"
                    @click="toggleAnswers"
                  >
                    {{ cfg.ans ? '已显示参考答案' : '显示参考答案' }}
                  </button>
                  <button type="button" class="btn" @click="printWith(true)">打印练习 + 答案</button>
                  <button type="button" class="btn" @click="printWith(false)">只打印练习</button>
                  <button
                    type="button"
                    class="btn btn--quiet practice-actions__wide"
                    @click="recordCurrent"
                  >
                    手动保存记录
                  </button>
                </div>
              </div>
              </template>
            </aside>

            <div class="practice-main">
              <div v-if="isFun" class="arith-scroll arith-scroll--fun" v-drag-scroll>
                <div class="arith arith--type-fun">
                  <div
                    v-for="(page, pi) in funPages"
                    :key="page.id"
                    class="arith-sheet arith-sheet--fun"
                    :style="funMathSheetStyle"
                  >
                    <div class="fun-math__canvas" :style="funMathImageStyle">
                      <img
                        class="fun-math__img"
                        :src="page.src"
                        :alt="`${page.title}：${page.desc}`"
                        draggable="false"
                      />
                      <svg
                        v-if="funGenerated[pi]"
                        class="fun-math__overlay"
                        viewBox="0 0 2000 2000"
                        aria-hidden="true"
                      >
                        <g v-for="(f, fi) in funGenerated[pi].flowers" :key="`text-${fi}`">
                          <text
                            class="fun-math__center"
                            :x="f.x"
                            :y="f.y"
                            :style="{ fontSize: `${f.size}px` }"
                            text-anchor="middle"
                            dominant-baseline="central"
                          >{{ f.target }}</text>
                          <template v-if="cfg.ans">
                            <text
                              v-for="(p, qi) in f.petals"
                              :key="qi"
                              class="fun-math__expr"
                              :x="p.x"
                              :y="p.y"
                              :style="{ fontSize: `${p.size}px` }"
                              text-anchor="middle"
                              dominant-baseline="central"
                            >{{ p.text }}</text>
                          </template>
                        </g>
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
              <div v-else class="arith-scroll">
            <div
              class="arith"
              :class="[
                `arith--print-${printMode}`,
                `arith--type-${type}`,
                { 'arith--hide-answers': !cfg.ans, 'arith--word-inline': type === 'word' && cfg.ans },
              ]"
              :style="verticalVars"
            >
              <div v-for="(sheet, si) in pages" :key="`sheet-${si}`" class="arith-sheet">
                <header class="arith-sheet__head">
                  <h2 class="arith-sheet__title">{{ sheetTitle }}</h2>
                  <p class="arith-sheet__sub">
                    {{ sheetMeta }}
                    <template v-if="pages.length > 1"> · 第 {{ si + 1 }} / {{ pages.length }} 页</template>
                  </p>
                  <div class="arith-sheet__info">
                    <span>姓名：____________</span>
                    <span>日期：____________</span>
                    <span>用时：________</span>
                  </div>
                </header>

                <div
                  class="arith-grid"
                  :class="[`arith-grid--cols-${cfg.cols}`, `arith-grid--rows-${cfg.rows}`, `arith-grid--kind-${gridFormat}`]"
                  :style="{ '--cols': cfg.cols, '--rows': cfg.rows }"
                >
                  <div v-for="p in sheet" :key="p.no" class="arith-item" :class="itemClass">
                    <span class="arith-item__no">{{ p.no }}.</span>

                    <!-- 加减 / 连加连减 / 乘除：横式 -->
                    <template v-if="isCalc && cfg.format === 'horizontal'">
                      <span class="arith-item__expr">{{ exprText(p) }} =</span>
                      <span class="arith-item__ans" aria-hidden="true">{{ p.result }}</span>
                      <span class="arith-item__blank" aria-hidden="true"></span>
                    </template>

                    <!-- 加减：竖式 -->
                    <div v-else-if="type === 'arith'" class="arith-v">
                      <span class="arith-v__a">{{ p.a }}</span>
                      <span class="arith-v__op">{{ p.op }}</span>
                      <span class="arith-v__b">{{ p.b }}</span>
                      <span class="arith-v__line"></span>
                      <span class="arith-v__space" aria-hidden="true"></span>
                      <span class="arith-v__ans" aria-hidden="true">{{ p.result }}</span>
                    </div>

                    <!-- 连加连减：竖式（三行数字 + 两次运算） -->
                    <div v-else-if="type === 'chain'" class="arith-v arith-v--chain">
                      <span class="arith-v__a">{{ p.a }}</span>
                      <span class="arith-v__op">{{ p.op1 }}</span>
                      <span class="arith-v__b">{{ p.b }}</span>
                      <span class="arith-v__op2">{{ p.op2 }}</span>
                      <span class="arith-v__c">{{ p.c }}</span>
                      <span class="arith-v__line"></span>
                      <span class="arith-v__space" aria-hidden="true"></span>
                      <span class="arith-v__ans" aria-hidden="true">{{ p.result }}</span>
                    </div>

                    <!-- 乘法：竖式 -->
                    <div v-else-if="type === 'muldiv' && p.op === '×'" class="arith-v">
                      <span class="arith-v__a">{{ p.a }}</span>
                      <span class="arith-v__op">×</span>
                      <span class="arith-v__b">{{ p.b }}</span>
                      <span class="arith-v__line"></span>
                      <span class="arith-v__space" aria-hidden="true"></span>
                      <span class="arith-v__ans" aria-hidden="true">{{ p.result }}</span>
                    </div>

                    <!-- 除法：竖式（商在横线上方，除数在左侧，被除数在横线下方） -->
                    <div v-else-if="type === 'muldiv' && p.op === '÷'" class="arith-d">
                      <span class="arith-d__q"><span class="arith-d__ans" aria-hidden="true">{{ p.result }}</span></span>
                      <span class="arith-d__divisor">{{ p.b }}</span>
                      <span class="arith-d__dividend">{{ p.a }}</span>
                    </div>

                    <!-- 时间单位换算：括号填空 -->
                    <span v-else-if="type === 'time'" class="time-q">
                      <template v-for="(seg, i) in p.segments" :key="i">
                        <template v-if="seg.text !== undefined">{{ seg.text }}</template>
                        <span v-else class="time-blank" :style="{ '--w': seg.ans.length }">(<span class="time-val">{{ seg.ans }}</span>)</span>
                      </template>
                    </span>

                    <!-- 认识钟表：钟面 + 时刻 -->
                    <span v-else-if="type === 'clock'" class="clock-box">
                      <ClockFace :hour="p.hour" :minute="p.minute" />
                      <span class="clock-ans">{{ p.answerText }}</span>
                    </span>

                    <!-- 应用题：题干 + 答语 + 解析（屏幕显示答案时可见；打印「练习+答案」时印在题项下方）
                         解析始终渲染，屏幕按 .arith--hide-answers 隐藏，打印按 .arith--print-both 显示 -->
                    <div v-else-if="type === 'word'" class="word-q">
                      <p class="word-q__text">{{ p.text }}</p>
                      <p class="word-q__ansline">
                        <span>答：</span><span class="word-ans">{{ p.answerText }}</span><span class="word-blank" aria-hidden="true"></span>
                      </p>
                      <div class="word-inline">
                        <WordExplain :problem="p" :grade="cfg.grade" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <section class="arith__answers">
                <h3 class="serif">参考答案</h3>
                <p class="arith__answers__meta">
                  {{ sheetTitle }} · {{ sheetMeta }} · 题组编号 {{ cfg.seed }}
                </p>
                <div class="arith-answers" :style="{ '--cols': cfg.cols }">
                  <span
                    v-for="p in problems"
                    :key="`ans-${p.no}`"
                    class="arith-answer"
                    :class="{ 'arith-answer--word': !!p.solution }"
                  >
                    <span class="arith-answer__no">{{ p.no }}.</span>
                    <template v-if="p.ansPrefix">{{ p.ansPrefix }}<strong>{{ p.ansText }}</strong></template>
                    <template v-else>
                      <strong>{{ p.answerText }}</strong>
                      <span v-if="p.solution" class="arith-answer__sol">{{ p.solution }}</span>
                    </template>
                  </span>
                </div>
              </section>
            </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
