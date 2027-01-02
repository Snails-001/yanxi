<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import PickerBar from '../components/PickerBar.vue'
import XiehuaFigure from '../components/XiehuaFigure.vue'
import XiehuaSelfCheck from '../components/XiehuaSelfCheck.vue'
import XiehuaPaper from '../components/XiehuaPaper.vue'
import { usePrintRecords } from '../composables/usePrintRecords.js'
import { scopedKey } from '../composables/session.js'
import {
  XIEHUA_MAX_LEN,
  XIEHUA_GRADES,
  XIEHUA_ELEMENTS,
  xiehuaTopics,
  xiehuaStarDims,
  getXiehuaGrade,
  getXiehuaTopic,
  figuresForTopic,
  resolveXiehuaFigure,
  normalizeXiehuaQuery,
  analyzeXiehua,
  normalizeXiehuaChecks,
  normalizeXiehuaStars,
} from '../data/xiehua.js'

const route = useRoute()
const router = useRouter()
const { addRecord, pendingRestore, savedNotice } = usePrintRecords()

const MAX_LEN = XIEHUA_MAX_LEN

// ---- 年级 / 专题 / 选图：全部来自 URL query，非法值自动回落到合法值 ----
const routeState = computed(() => normalizeXiehuaQuery(route.query))
const topic = computed(() => getXiehuaTopic(routeState.value.topicId))
const figure = computed(() => resolveXiehuaFigure(routeState.value.topicId, routeState.value.figureId))
const grade = computed(() => routeState.value.grade)
const gradeInfo = computed(() => getXiehuaGrade(grade.value))
const topicFigures = computed(() => figuresForTopic(topic.value.id))

const gradeOptions = XIEHUA_GRADES.map((g) => ({ value: g.value, label: g.label }))
const topicOptions = xiehuaTopics.map((t) => ({ value: t.id, label: t.short || t.label }))

function canonicalQuery() {
  return { topic: topic.value.id, figure: figure.value.id, grade: grade.value }
}

// 地址栏统一成规范参数（缺省或非法的参数补全 / 修正后写回，直达链接可复制分享）
watch(
  () => route.query,
  () => {
    const q = route.query
    if (q.topic !== topic.value.id || q.figure !== figure.value.id || q.grade !== grade.value) {
      router.replace({ query: canonicalQuery() })
    }
  },
  { immediate: true }
)

function pushQuery(over = {}) {
  const t = over.topic ?? topic.value.id
  const rawFigure = over.figure ?? figure.value.id
  const f = resolveXiehuaFigure(t, rawFigure).id
  const g = over.grade ?? grade.value
  router.replace({ query: { topic: t, figure: f, grade: g } })
}

function setTopic(next) {
  if (next === topic.value.id) return
  // 换专题时若当前图不适用于新专题，自动落到该专题第一张可用图（由 pushQuery 内的 resolve 完成）
  pushQuery({ topic: next })
}
function setFigure(next) {
  if (next === figure.value.id) return
  pushQuery({ figure: next })
}
function setGrade(next) {
  if (next === grade.value) return
  pushQuery({ grade: next })
}

// ---- 写话文本、自查清单、星级与草稿（按账号分桶存 localStorage） ----
const textInput = ref('')
const checks = ref(normalizeXiehuaChecks([]))
const stars = ref(normalizeXiehuaStars({}))
const selfChecked = ref(false)
const showSample = ref(false)
// 「这张图的提示」两级展开：先看 3 个观察问题，线索词再点一次才给（鼓励先自己观察）
const showFigureHints = ref(false)
const showFigureClues = ref(false)
const restoreData = ref(null)

function resetFigureHints() {
  showFigureHints.value = false
  showFigureClues.value = false
}

// 五类线索词（时间 / 地点 / 人物 / 做什么 / 心情）取自图库 keywords，空类别不显示
const figureClueGroups = computed(() =>
  XIEHUA_ELEMENTS.map((el) => ({
    key: el.key,
    label: el.label,
    words: (figure.value.keywords && figure.value.keywords[el.key]) || [],
  })).filter((g) => g.words.length > 0)
)

const draftKey = computed(() => `xiehua:draft:${figure.value.id}:${topic.value.id}:${grade.value}`)

function readDraft() {
  try {
    const raw = window.localStorage.getItem(scopedKey(draftKey.value))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (e) {
    return null
  }
}

function saveDraft() {
  try {
    window.localStorage.setItem(
      scopedKey(draftKey.value),
      JSON.stringify({ text: textInput.value, checks: checks.value, stars: stars.value })
    )
  } catch (e) {
    // 本地存储不可用时静默降级为仅当前会话有效
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(scopedKey(draftKey.value))
  } catch (e) {
    // 忽略
  }
}

function loadDraft() {
  const d = readDraft()
  textInput.value = d && typeof d.text === 'string' ? d.text.slice(0, MAX_LEN) : ''
  checks.value = normalizeXiehuaChecks(d && d.checks)
  stars.value = normalizeXiehuaStars(d && d.stars)
  selfChecked.value = false
  showSample.value = false
}

function applyRestore(cd) {
  textInput.value = String(cd.xiehuaText ?? '').slice(0, MAX_LEN)
  checks.value = normalizeXiehuaChecks(cd.checks)
  stars.value = normalizeXiehuaStars(cd.stars)
  selfChecked.value = true
  showSample.value = false
  saveDraft()
}

// 切图 / 切专题 / 切年级：载入该组合的草稿；若这次切换来自「恢复历史记录」，则回填记录里的写话与自查
watch(
  () => `${routeState.value.topicId}|${routeState.value.figureId}|${routeState.value.grade}`,
  () => {
    resetFigureHints()
    const r = restoreData.value
    const s = routeState.value
    if (r && (!r.topic || (r.topic === s.topicId && r.figure === s.figureId && String(r.grade) === s.grade))) {
      restoreData.value = null
      applyRestore(r)
      return
    }
    restoreData.value = null
    loadDraft()
  },
  { immediate: true }
)

// 历史记录「恢复此套」：回填写话原文、自查勾选与星级
watch(
  pendingRestore,
  (val) => {
    if (!val) return
    const cd = val.customData
    if (!cd || typeof cd.xiehuaText !== 'string') return
    pendingRestore.value = null
    const r = { ...cd }
    const s = routeState.value
    if (!r.topic || (r.topic === s.topicId && r.figure === s.figureId && String(r.grade) === s.grade)) {
      restoreData.value = null
      applyRestore(r)
    } else {
      // 路由尚未切到记录对应的专题 / 图 / 年级：等路由变化后的 watcher 再回填
      restoreData.value = r
    }
  },
  { immediate: true }
)

function onTextInput(e) {
  const val = String(e.target.value ?? '').slice(0, MAX_LEN)
  if (val !== e.target.value) e.target.value = val
  textInput.value = val
  saveDraft()
}

function onChecks(list) {
  checks.value = normalizeXiehuaChecks(list)
  saveDraft()
}
function onStars(next) {
  stars.value = normalizeXiehuaStars(next)
  saveDraft()
}

const analysis = computed(() => analyzeXiehua(textInput.value, figure.value, topic.value, grade.value))

function doSelfCheck() {
  selfChecked.value = true
}

function clearAll() {
  textInput.value = ''
  checks.value = normalizeXiehuaChecks([])
  stars.value = normalizeXiehuaStars({})
  selfChecked.value = false
  showSample.value = false
  resetFigureHints()
  clearDraft()
}

// ---- 历史记录：打印 / 保存时存档写话原文、自查与星级；恢复时回填 ----
function currentQuery() {
  return { topic: topic.value.id, figure: figure.value.id, grade: grade.value }
}

function starText() {
  return xiehuaStarDims
    .map((d) => `${d.label} ${stars.value[d.key] ? '★'.repeat(stars.value[d.key]) : '未评'}`)
    .join('，')
}

function recordCurrent(printScope = '') {
  const a = analysis.value
  const text = textInput.value.trim()
  const selfItems = [
    `四要素线索：${XIEHUA_ELEMENTS.map(
      (el) => `${el.label}${a.missing.includes(el.key) ? '（未提到）' : '（已提到）'}`
    ).join('、')}`,
    `自查清单：${topic.value.checkItems
      .map((item, i) => `${checks.value[i] ? '☑' : '☐'} ${item}`)
      .join('；')}`,
    `星级：${starText()}`,
  ]
  return addRecord({
    subjectKey: 'chinese',
    source: 'xiehua',
    title: `语文专项 · 看图写话 · ${figure.value.title}`,
    summary: `${topic.value.label} · ${gradeInfo.value.label} · ${a.sentences} 句 ${a.chars} 字`,
    route: { path: '/chinese/xiehua', query: currentQuery() },
    printScope,
    answerGroups: [
      { label: '写话原文', items: text ? [text] : ['（还没有写话）'] },
      { label: '自查与星级', items: selfItems },
    ],
    customData: {
      xiehuaText: textInput.value,
      checks: checks.value.slice(0, 6),
      stars: {
        content: stars.value.content,
        expression: stars.value.expression,
        writing: stars.value.writing,
      },
      topic: topic.value.id,
      figure: figure.value.id,
      grade: grade.value,
    },
  })
}

function saveCurrentRecord() {
  recordCurrent('保存记录')
}

function printPaper() {
  recordCurrent('打印练习纸（A4）')
  nextTick(() => window.print())
}

// ---- 页签跳转（带回年级参数） ----
const gradeQuery = computed(() => ({ grade: grade.value }))
const guideLink = computed(() => ({ path: '/chinese', query: { ...gradeQuery.value, tab: 'guide' } }))
const questionsLink = computed(() => ({ path: '/chinese', query: { ...gradeQuery.value, tab: 'questions' } }))
const paperLink = computed(() => ({ path: '/chinese/paper', query: { ...gradeQuery.value } }))
const hanziLink = computed(() => ({ path: '/chinese/hanzi', query: { grade: grade.value } }))
</script>

<template>
  <div class="practice-page hz-page xh-page">
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">CHINESE · 看图写话</span>
        <h1>看图写话</h1>
        <p class="lead">
          看图写话专项练习：四素句、看图找要素、观察顺序、把句子写具体、动作与细节、想象补白、多幅图接龙、格式与修改 8 个训练专题，一、二年级各有句数与字数参考。可选图在线写话、自查并看范文，也可打印 A4 练习纸（14 mm 田字格，不含范文）给孩子手写。
        </p>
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
          <div class="practice-switch no-print" role="tablist" aria-label="语文专项练习">
            <RouterLink :to="hanziLink" class="practice-switch__item">汉字书写</RouterLink>
            <span class="practice-switch__item is-active" aria-current="page">看图写话</span>
          </div>

          <div class="section-head no-print">
            <h2>{{ topic.label }} · {{ figure.title }}</h2>
            <span class="more muted small">
              {{ gradeInfo.label }} · 建议 {{ gradeInfo.sentences }}（{{ gradeInfo.chars }}）
            </span>
          </div>

          <div class="practice-layout">
            <aside class="practice-side no-print" aria-label="写话设置">
              <div class="practice-side__scroll">
                <div class="filter-bar">
                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">年级</span>
                    <PickerBar
                      :model-value="grade"
                      :options="gradeOptions"
                      compact
                      label="年级"
                      @update:model-value="setGrade"
                    />
                  </div>

                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">训练专题</span>
                    <PickerBar
                      :model-value="topic.id"
                      :options="topicOptions"
                      compact
                      label="训练专题"
                      @update:model-value="setTopic"
                    />
                  </div>

                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">选择图画（{{ topicFigures.length }} 幅）</span>
                    <div class="xh-figs" role="group" aria-label="选择图画">
                      <button
                        v-for="f in topicFigures"
                        :key="f.id"
                        type="button"
                        class="xh-figs__item"
                        :class="{ 'is-active': f.id === figure.id }"
                        :aria-pressed="f.id === figure.id"
                        :title="f.caption"
                        @click="setFigure(f.id)"
                      >
                        <span class="xh-figs__thumb">
                          <img :src="f.image" alt="" loading="lazy" />
                        </span>
                        <span class="xh-figs__name">{{ f.title }}</span>
                      </button>
                    </div>
                    <span class="field__hint">只列出适合当前专题的图；「多幅图接龙」仅列 3–4 格连环图。</span>
                  </div>

                  <span class="field__hint filter-bar__hint">
                    选图后可先在下方看图说一说，再在「我的写话」里落笔。写话内容自动存草稿，换图或刷新不会丢。
                  </span>
                </div>

                <div class="card card--flat practice-side__note">
                  <div class="card__meta">{{ topic.label }} · {{ gradeInfo.label }}</div>
                  <p class="card__body" style="margin-top: 8px">
                    {{ topic.focus }}。{{ topic.gradeTips[grade] }}
                  </p>
                  <ul class="xh-frame-list">
                    <li v-for="(fr, i) in topic.frames" :key="i">{{ fr }}</li>
                  </ul>
                </div>

                <p class="small muted practice-side__tip">
                  写话区首行自动空两格；写完点「写完了，自查」查看线索提示与范文，星级自己评。打印练习纸为 A4 一页，
                  含题图、支架与 14 mm 田字格写话格，不含范文。
                </p>
              </div>

              <div class="practice-actions-bar">
                <div class="practice-seed">
                  <span class="practice-seed__label">写话</span>
                  <span class="small muted">{{ analysis.sentences }} 句 · {{ analysis.chars }} 字</span>
                  <span v-if="savedNotice" class="small muted practice-cleared">{{ savedNotice }}</span>
                </div>
                <div class="btn-row practice-actions">
                  <button type="button" class="btn btn--solid practice-actions__wide" @click="printPaper">
                    打印练习纸（A4）
                  </button>
                  <button type="button" class="btn btn--quiet practice-actions__wide" @click="saveCurrentRecord">
                    保存记录
                  </button>
                </div>
              </div>
            </aside>

            <div class="practice-main">
              <div class="xh-work no-print">
                <XiehuaFigure :figure="figure" />

                <section class="xh-scaffold card">
                  <div class="xh-scaffold__head">
                    <h3 class="xh-scaffold__title">写话支架</h3>
                    <span class="small muted">{{ topic.focus }}</span>
                  </div>
                  <ol class="xh-steps">
                    <li v-for="(s, i) in topic.steps" :key="i">{{ s }}</li>
                  </ol>
                  <div class="xh-framebox">
                    <span class="xh-framebox__label">句式支架</span>
                    <span v-for="(fr, i) in topic.frames" :key="i" class="xh-frame">{{ fr }}</span>
                  </div>

                  <div class="xh-hint">
                    <div class="xh-hint__head">
                      <h4 class="xh-hint__title">这张图的提示</h4>
                      <button
                        type="button"
                        class="btn btn--quiet xh-hint__toggle"
                        :aria-expanded="showFigureHints"
                        aria-controls="xh-hint-body"
                        @click="showFigureHints = !showFigureHints"
                      >
                        {{ showFigureHints ? '收起提示' : '先自己看图，想不出来再点提示' }}
                      </button>
                    </div>
                    <div v-if="showFigureHints" id="xh-hint-body" class="xh-hint__body">
                      <ol class="xh-hint__prompts">
                        <li v-for="(p, i) in figure.prompts" :key="i">{{ p }}</li>
                      </ol>
                      <div class="xh-hint__clues">
                        <button
                          type="button"
                          class="btn btn--quiet xh-hint__clue-btn"
                          :aria-expanded="showFigureClues"
                          aria-controls="xh-hint-words"
                          @click="showFigureClues = !showFigureClues"
                        >
                          {{ showFigureClues ? '收起线索词' : '实在想不出，再看线索词' }}
                        </button>
                        <p v-if="!showFigureClues" class="small muted xh-hint__tip">
                          先照着问题在图里找一找、说一说，写的时候用自己的话；线索词只在卡住时参考。
                        </p>
                        <dl v-else id="xh-hint-words" class="xh-hint__clue-list">
                          <div v-for="g in figureClueGroups" :key="g.key" class="xh-hint__clue-row">
                            <dt>{{ g.label }}</dt>
                            <dd>
                              <span v-for="w in g.words" :key="w" class="xh-hint__word">{{ w }}</span>
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                </section>

                <section class="xh-writecard">
                  <div class="xh-writecard__head">
                    <h3>我的写话</h3>
                    <span class="small muted">{{ analysis.sentences }} 句 · {{ analysis.chars }} 字</span>
                  </div>
                  <textarea
                    class="textarea xh-input"
                    rows="9"
                    :value="textInput"
                    :maxlength="MAX_LEN"
                    placeholder="看图想一想：什么时候？有谁？在哪里？在做什么？心里会怎么想？先说一说，再写下来……"
                    aria-label="写话内容"
                    @input="onTextInput"
                  ></textarea>
                  <div class="xh-writecard__bar">
                    <span class="small muted">
                      {{ gradeInfo.label }}参考：{{ gradeInfo.sentences }}，{{ gradeInfo.chars }}。
                    </span>
                    <div class="btn-row xh-writecard__btns">
                      <button type="button" class="btn btn--quiet" @click="clearAll">清空</button>
                      <button type="button" class="btn btn--solid" @click="doSelfCheck">
                        {{ selfChecked ? '重新自查' : '写完了，自查' }}
                      </button>
                    </div>
                  </div>
                </section>

                <XiehuaSelfCheck
                  v-if="selfChecked"
                  :analysis="analysis"
                  :topic="topic"
                  :checks="checks"
                  :stars="stars"
                  @update:checks="onChecks"
                  @update:stars="onStars"
                />

                <section v-if="selfChecked" class="xh-sample card">
                  <div class="xh-sample__head">
                    <h3>范文参考</h3>
                    <button type="button" class="btn btn--quiet" @click="showSample = !showSample">
                      {{ showSample ? '收起范文' : '看范文' }}
                    </button>
                  </div>
                  <p v-if="showSample" class="xh-sample__text">{{ figure.sample }}</p>
                  <p v-else class="small muted xh-sample__hint">
                    先自己写完并自查，再对照范文看看别人是怎么写的；练习纸上不印范文。
                  </p>
                </section>
              </div>

              <div class="xh-paper-preview">
                <div class="xh-paper-preview__label no-print">
                  打印预览 · A4 练习纸（1 页，直接打印给孩子手写；不含范文）
                </div>
                <XiehuaPaper :topic="topic" :figure="figure" :grade="grade" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
