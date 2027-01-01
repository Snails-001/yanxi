<script setup>
import { computed, ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import PickerBar from '../components/PickerBar.vue'
import HanziPage from '../components/HanziPage.vue'
import HanziBookletSheet from '../components/HanziBookletSheet.vue'
import { useHanziGlyphs } from '../composables/useHanziGlyphs.js'
import {
  usePinyinAnswers,
  pinyinAnswerKey,
  snapshotAnswers,
  restoreAnswers,
} from '../composables/usePinyinAnswers.js'
import { vDragScroll } from '../composables/dragScroll.js'
import { usePrintRecords, useCurrentPageSaver } from '../composables/usePrintRecords.js'
import { HANZI_PINYIN } from '../data/hanzi-pinyin.js'
import {
  hanziTypes,
  hanziTypeValues,
  getHanziType,
  hanziFormats,
  hanziFormatValues,
  parseHanziContent,
  parsePinyinContent,
  defaultHanziContent,
  buildHanziDoc,
  hanziCardBody,
} from '../data/hanzi-practice.js'
import { bookletSheetHasContent } from '../data/booklet.js'

const route = useRoute()
const router = useRouter()
const { addRecord, pendingRestore, savedNotice } = usePrintRecords()

// ---- 题型 / 版式 / 内容：全部来自 URL query，链接可直达 ----
const type = computed(() => {
  const t = String(route.query.type ?? '')
  return hanziTypeValues.includes(t) ? t : 'zitie'
})
const spec = computed(() => getHanziType(type.value))
const isPinyinWord = computed(() => type.value === 'pinyin-word')
const format = computed(() => {
  const f = String(route.query.format ?? '')
  return hanziFormatValues.includes(f) ? f : 'a4'
})
const formatLabel = computed(
  () => (hanziFormats.find((f) => f.value === format.value) || hanziFormats[0]).label
)
const withCover = computed(() => String(route.query.cover ?? '1') !== '0')
const sides = computed(() => (route.query.sides === 'single' ? 'single' : 'double'))
const rotateBack = computed(() => String(route.query.rotate ?? '') === '1')

// 小册子整份打印流都是 A4 横向印张页型：把命名页挂到根元素，
// 避免印张之后的匿名尾部内容落回默认纵向 @page，多印一张纵向空白页。
watch(
  () => format.value === 'booklet',
  (val) => document.documentElement.classList.toggle('print-imposition-doc', val),
  { immediate: true }
)
onBeforeUnmount(() => document.documentElement.classList.remove('print-imposition-doc'))

// 看拼音写词的练习内容应当是「词」：拼音书写（可带声调数字 / 声调字母），或以空格、标点分词的汉字；
// 纯汉字连写串（如「天地人你我他……」）属于汉字练习内容，不是词，不该出现在看拼音写词的练习内容里。
function isPinyinWordContent(text) {
  const s = String(text ?? '').trim()
  if (!s || parsePinyinContent(s).syllables.length === 0) return false
  return /[a-zA-Z0-9üÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(s) || /[\s,，、;；.。]/.test(s)
}

const routeContent = computed(() => {
  const raw = route.query.content !== undefined ? String(route.query.content) : defaultHanziContent(type.value)
  return type.value === 'pinyin-word' && !isPinyinWordContent(raw)
    ? defaultHanziContent('pinyin-word')
    : raw
})

// 文本框受控于本地状态，输入限定长度并防抖重排预览与写回 URL；
// 路由变化（前进/后退）与失焦/保存时同步回文本框，避免长文本逐键全量重算卡顿
const MAX_CONTENT_LEN = 400
const contentInput = ref(routeContent.value.slice(0, MAX_CONTENT_LEN))
const previewContent = ref(contentInput.value)
let syncTimer = null
watch(routeContent, (v) => {
  const next = v.slice(0, MAX_CONTENT_LEN)
  if (next !== contentInput.value) contentInput.value = next
  if (next !== previewContent.value) previewContent.value = next
})
onBeforeUnmount(() => {
  if (syncTimer) clearTimeout(syncTimer)
})

function gradeParam() {
  const g = Number(route.query.grade)
  return Number.isInteger(g) && g >= 1 && g <= 6 ? { grade: String(g) } : {}
}

// 写回 URL：只写与默认值不同的参数（默认内容 / A4 / 启用封面不写入），链接更短
function pushQuery(over = {}) {
  const t = over.type ?? type.value
  const f = over.format ?? format.value
  const cover = over.cover ?? withCover.value
  const s = over.sides ?? sides.value
  const rot = over.rotate ?? rotateBack.value
  const c = over.content ?? contentInput.value
  const q = { ...gradeParam() }
  if (t !== 'zitie') q.type = t
  if (c !== defaultHanziContent(t)) q.content = c
  if (f === 'booklet') {
    q.format = 'booklet'
    if (!cover) q.cover = '0'
    if (s === 'single') q.sides = 'single'
    if (rot) q.rotate = '1'
  }
  router.replace({ query: q })
}

function applyContent() {
  if (syncTimer) {
    clearTimeout(syncTimer)
    syncTimer = null
  }
  previewContent.value = contentInput.value
  if (contentInput.value !== routeContent.value) pushQuery({ content: contentInput.value })
}

function onContentInput(e) {
  const val = e.target.value.slice(0, MAX_CONTENT_LEN)
  if (val !== e.target.value) e.target.value = val
  contentInput.value = val
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(applyContent, 180)
}

function flushContent() {
  applyContent()
}

function contentFitsType(t, text) {
  if (t === 'pinyin-word') return isPinyinWordContent(text)
  return parseHanziContent(text).length > 0
}

function switchType(next) {
  if (next === type.value) return
  if (syncTimer) {
    clearTimeout(syncTimer)
    syncTimer = null
  }
  // 当前内容仍是默认样张（或与目标题型不兼容）时，换成目标题型的默认内容；自定义且兼容的内容保留
  const currentDefault = defaultHanziContent(type.value)
  const nextDefault = defaultHanziContent(next)
  const custom = contentInput.value !== currentDefault
  const nextContent = custom && contentFitsType(next, contentInput.value) ? contentInput.value : nextDefault
  contentInput.value = nextContent
  previewContent.value = nextContent
  pushQuery({ type: next, content: nextContent })
}

function setFormat(next) {
  if (next === format.value) return
  pushQuery({ format: next })
}

const coverOptions = [
  { value: '1', label: '启用封面' },
  { value: '0', label: '关闭封面' },
]
const sidesOptions = [
  { value: 'double', label: '双面打印' },
  { value: 'single', label: '单面打印' },
]

// ---- 版面与分页 ----
const doc = computed(() =>
  buildHanziDoc({
    type: type.value,
    content: previewContent.value,
    format: format.value,
    withCover: withCover.value,
  })
)
const pages = computed(() => doc.value.pages)
const booklet = computed(() => doc.value.booklet)
const layout = computed(() => doc.value.layout)

// 单面打印：不做骑马钉重排，按自然页序每 2 页并排拼成一张 A4 横向印张
// （第 1 页 | 第 2 页、第 3 页 | 第 4 页……），一次印完，没有「第 N 张 · 反面」这一批。
// 整张都是补齐页（无实际内容）的印张不显示，例如内容只有 1 页时不再出现「第 3 页 | 第 4 页」的空白纸。
const sequentialSheets = computed(() => {
  const b = booklet.value
  if (!b) return []
  return Array.from({ length: b.total / 2 }, (_, k) => ({
    index: k + 1,
    front: [2 * k + 1, 2 * k + 2],
    back: [],
  }))
    .filter((sheet) => bookletSheetHasContent(b, sheet))
    .map((sheet, i) => ({ ...sheet, index: i + 1 }))
})
// 双面（骑马钉）印张同样略去整张无内容的印张，并重排 caption 序号；
// 印张内的页号（拼版页序）保持不变，骑马钉装订不会错位。
const displaySheets = computed(() => {
  const b = booklet.value
  if (!b) return []
  return b.sheets
    .filter((sheet) => bookletSheetHasContent(b, sheet))
    .map((sheet, i) => ({ ...sheet, index: i + 1 }))
})
const sheetCount = computed(() =>
  sides.value === 'single' ? sequentialSheets.value.length : displaySheets.value.length
)
const docCount = computed(() => (doc.value.type === 'pinyin-word' ? doc.value.wordCount : doc.value.chars.length))
const hasContent = computed(() => docCount.value > 0)

// 看拼音写词括号内打字：统计当前内容中已填字的个数（只数当前内容里的拼音格），并可一键清空
const { answers: pinyinAnswers, clearAnswers } = usePinyinAnswers()
const filledAnswers = computed(() => {
  if (!isPinyinWord.value) return 0
  let n = 0
  for (const w of doc.value.words || []) {
    for (let i = 0; i < w.length; i += 1) {
      if (pinyinAnswers[pinyinAnswerKey(w, i)]) n += 1
    }
  }
  return n
})
function clearPinyinAnswers() {
  clearAnswers()
}

// 笔顺字形按需加载：看拼音写字 / 看拼音写词只有空格与拼音，不需要字形数据
const glyphChars = computed(() =>
  type.value === 'pinyin-write' || type.value === 'pinyin-word' ? [] : doc.value.chars
)
const glyphs = useHanziGlyphs(glyphChars)

const sheetTitle = computed(() => spec.value.label)

const summaryText = computed(() => {
  const d = doc.value
  if (!hasContent.value) return isPinyinWord.value ? '尚未输入拼音' : '尚未输入汉字'
  const base =
    d.type === 'pinyin-word'
      ? `共 ${d.wordCount} 个词（${d.syllableCount} 个拼音）`
      : `共 ${d.chars.length} 字`
  const perRow =
    d.type === 'pinyin-word' ? `每行最多 ${d.layout.maxSlotsPerRow} 位` : `每行 ${d.layout.cols} 格`
  if (d.format === 'a4') {
    return `${base} · ${perRow} / 每页 ${d.layout.rows} 行 · 共 ${d.practice} 页`
  }
  const b = d.booklet
  const coverText = b.cover ? `封面 1 页 + 练习 ${b.practice} 页` : `练习 ${b.practice} 页（无封面）`
  // 补齐页留白不显示，总页数只算有实际内容的页（rawTotal = 封面 + 练习页）
  const padText = b.pad ? `；另有补齐 ${b.pad} 页留白、不显示` : ''
  return `${base} · 32 开小册子：${coverText} = 共 ${b.rawTotal} 页（${sheetCount.value} 张 A4 印张）${padText}`
})

const actionsSummary = computed(() => {
  const d = doc.value
  if (d.format === 'a4') return `A4 · ${d.practice} 页`
  if (!d.booklet) return ''
  const b = d.booklet
  const pad = b.pad ? `、补齐 ${b.pad} 页（留白不显示）` : ''
  const coverText = b.cover ? `含封面 1 页${pad}` : `无封面${pad}`
  return `小册子 · 共 ${b.rawTotal} 页（${coverText}）· ${sheetCount.value} 张 A4`
})

const cardBody = computed(() => {
  const d = doc.value
  if (!hasContent.value) {
    return isPinyinWord.value
      ? '尚未输入拼音。在「练习内容」中输入拼音或粘贴汉字即可成页。'
      : '尚未输入汉字。在「练习内容」中输入或粘贴生字即可成页。'
  }
  return hanziCardBody(d)
})

const missingNote = computed(() => {
  const d = doc.value
  const parts = []
  if (d.pinyinMissing.length && layout.value.pinyin) {
    parts.push(`字库暂未收录拼音：${d.pinyinMissing.join('')}`)
  }
  if (d.strokeMissing.length && type.value !== 'pinyin-write') {
    parts.push(`未收录笔顺（以普通字体显示）：${d.strokeMissing.join('')}`)
  }
  if (d.type === 'pinyin-word') {
    if (d.duplicates) parts.push(`已去掉重复词语 ${d.duplicates} 个`)
  }
  return parts.join('；')
})

const formatHint = computed(() =>
  format.value === 'booklet'
    ? '32 开 122 × 175 mm，按骑马钉补齐 4 的倍数，拼成 A4 横向双页印张；双面打印后沿中线对折装订。空白补齐页不显示，空白印张略去。'
    : 'A4 纵向 210 × 297 mm，直接打印；每页附标题与姓名 / 班级 / 日期栏。'
)

const coverHint = computed(() =>
  withCover.value
    ? '首张正面右侧为封面，印标题、内容摘要与姓名 / 班级 / 学校 / 日期栏。'
    : '不印封面，第 1 页练习直接起于首张正面右侧，页序不变；空白补齐页不显示。'
)

const sidesHint = computed(() =>
  sides.value === 'double'
    ? '自动双面，一次印完正反面；打印设置选「短边翻转」。'
    : '单面打印，按自然页序每两页并排印一张 A4 横向，不重排、不翻面。'
)

// ---- 打印记录：打印时存档练习内容与所填答案，换内容后仍可找回 ----
function recordQuery() {
  const q = { ...gradeParam() }
  if (type.value !== 'zitie') q.type = type.value
  if (contentInput.value !== defaultHanziContent(type.value)) q.content = contentInput.value
  if (format.value === 'booklet') {
    q.format = 'booklet'
    if (!withCover.value) q.cover = '0'
    if (sides.value === 'single') q.sides = 'single'
    if (rotateBack.value) q.rotate = '1'
  }
  return q
}

function currentAnswerGroups() {
  const d = doc.value
  if (isPinyinWord.value) {
    const written = (d.words || []).map((w) => {
      const chars = w.map((syl, i) => pinyinAnswers[pinyinAnswerKey(w, i)] || '□').join('')
      return `${w.join(' ')} → ${chars}`
    })
    return [{ label: '看拼音写词 · 拼音与所填字', items: written }]
  }
  const items = []
  const chars = d.chars || []
  for (let i = 0; i < chars.length; i += 12) {
    items.push(
      chars
        .slice(i, i + 12)
        .map((ch) => `${ch}(${HANZI_PINYIN[ch] || ''})`)
        .join(' ')
    )
  }
  return [{ label: `${spec.value.label} · 练习汉字与拼音`, items }]
}

function currentPinyinSnapshot() {
  if (!isPinyinWord.value) return null
  const snap = snapshotAnswers()
  const out = {}
  for (const w of doc.value.words || []) {
    for (let i = 0; i < w.length; i += 1) {
      const key = pinyinAnswerKey(w, i)
      if (snap[key]) out[key] = snap[key]
    }
  }
  return Object.keys(out).length ? { pinyinAnswers: out } : null
}

function recordCurrent(printScope = '') {
  const d = doc.value
  return addRecord({
    subjectKey: 'chinese',
    source: 'hanzi',
    title: `语文专项 · ${spec.value.label}`,
    summary: isPinyinWord.value
      ? `${d.wordCount} 个词（${d.syllableCount} 个拼音）· ${formatLabel.value} · ${summaryText.value}`
      : `${d.chars.length} 字 · ${formatLabel.value} · ${summaryText.value}`,
    route: { path: '/chinese/hanzi', query: recordQuery() },
    printScope,
    answerGroups: currentAnswerGroups(),
    customData: currentPinyinSnapshot(),
  })
}

// 从打印记录恢复时，回填看拼音写词的逐位打字作答
watch(pendingRestore, (val) => {
  if (!val || !val.customData || !val.customData.pinyinAnswers) return
  restoreAnswers(val.customData.pinyinAnswers)
  pendingRestore.value = null
}, { immediate: true })

useCurrentPageSaver(recordCurrent)

function saveCurrentRecord() {
  flushContent()
  // 「保存模板」同样写入历史记录，并以「保存模板」标记来源，便于在记录列表里分辨
  recordCurrent('保存模板')
}

// ---- 打印 ----
// 打印即自动记入历史记录（同一套重复打印不新增），方便日后找回内容与答案
const printMode = ref('all')
function printScopeText() {
  return format.value === 'booklet'
    ? `打印小册子（${sheetCount.value} 张 A4）`
    : `打印练习纸（${doc.value.practice} 页）`
}
function printPaper(batch = 'all') {
  flushContent()
  printMode.value = batch
  recordCurrent(printScopeText())
  nextTick(() => window.print())
}

// ---- 页签跳转（带回学科页的年级参数，如有） ----
const gradeQuery = computed(() => gradeParam())
const guideLink = computed(() => ({ path: '/chinese', query: { ...gradeQuery.value, tab: 'guide' } }))
const questionsLink = computed(() => ({ path: '/chinese', query: { ...gradeQuery.value, tab: 'questions' } }))
const paperLink = computed(() => ({ path: '/chinese/paper', query: { ...gradeQuery.value } }))
</script>

<template>
  <div class="practice-page hz-page" :class="{ 'hz-page--wide': format === 'booklet' }">
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">CHINESE · 汉字书写</span>
        <h1>语文专项练习</h1>
        <p class="lead">
          汉字书写专项练习：汉字字帖、按笔顺描红、汉字描红（带笔顺 / 带拼音）、看拼音写字与看拼音写词六种题型。汉字类题型支持自定义练习内容并按 12 mm 田字格排版；看拼音写词一个词一组括号（括号里可以有 1 个位、2 个位、3 个位或 4 个位，按空格分词决定，组内拼音与拼音之间不隔开）——上方直接印带声调的拼音（不用四线格），每个拼音正下方一个书写位，可逐位单独打字，打出的字自动对齐在对应拼音正下方；词与词之间留较大间距。输入拼音时音节后的数字 1–4 自动生成声调，不写数字则不标声调。每页都印满整页格子（内容不足时余下用空白格填满），可打印为 A4 练习纸，或自动拼版的 32 开小册子（封面可开关，无实际内容的补齐页不显示）。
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
          <div class="type-bar no-print" role="tablist" aria-label="汉字练习题型">
            <button
              v-for="t in hanziTypes"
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
            <h2>{{ spec.label }}</h2>
            <span class="more muted small">{{ summaryText }}</span>
          </div>

          <div class="practice-layout">
            <aside class="practice-side no-print" aria-label="练习设置">
              <div class="practice-side__scroll">
                <div class="filter-bar">
                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">练习内容</span>
                    <textarea
                      class="textarea hz-content-input"
                      :class="{ 'hz-content-input--pinyin': isPinyinWord }"
                      rows="4"
                      maxlength="400"
                      :value="contentInput"
                      :placeholder="isPinyinWord ? '例如：tian1kong1 da4di4（空格分隔词语，不写数字则不标声调）' : '例如：天地人你我他一二三四五'"
                      aria-label="练习内容"
                      @input="onContentInput"
                      @change="flushContent"
                      @blur="flushContent"
                    ></textarea>
                    <span v-if="isPinyinWord" class="field__hint">
                      已识别 <strong>{{ doc.wordCount }}</strong> 个词（{{ doc.syllableCount }} 个拼音）。音节后 1–4 标声调（tian1 → tiān），不写则不标；v 可代 ü（lv4 → lǜ）；亦可直接输入汉字自动注音。空一行或单独一行 --- 另起一页。
                    </span>
                    <span v-if="isPinyinWord" class="field__hint">
                      每个拼音正下方可逐位打字，打印一并印出。<template v-if="filledAnswers">已填 <strong>{{ filledAnswers }}</strong> 个字，<button type="button" class="hz-clear-btn" @click="clearPinyinAnswers">清空所填</button></template>
                    </span>
                    <span v-else class="field__hint">
                      已识别 <strong>{{ doc.chars.length }}</strong> 个汉字。重复字各占一行，内容超过一页会自动分页；标点、字母、数字与空格自动忽略。空一行或单独一行 --- 另起一页。
                    </span>
                    <span v-if="missingNote" class="field__hint hz-warn">{{ missingNote }}</span>
                  </div>

                  <div class="filter-bar__group filter-bar__group--full">
                    <span class="label">打印版式</span>
                    <PickerBar
                      :model-value="format"
                      :options="hanziFormats"
                      compact
                      label="打印版式"
                      @update:model-value="setFormat"
                    />
                    <span class="field__hint">{{ formatHint }}</span>
                  </div>

                  <template v-if="format === 'booklet'">
                    <div class="filter-bar__group filter-bar__group--full">
                      <span class="label">小册子封面</span>
                      <PickerBar
                        :model-value="withCover ? '1' : '0'"
                        :options="coverOptions"
                        compact
                        label="小册子封面"
                        @update:model-value="(v) => pushQuery({ cover: v === '1' })"
                      />
                      <span class="field__hint">{{ coverHint }}</span>
                    </div>

                    <div class="filter-bar__group filter-bar__group--full">
                      <span class="label">打印面</span>
                      <PickerBar
                        :model-value="sides"
                        :options="sidesOptions"
                        compact
                        label="打印面"
                        @update:model-value="(v) => pushQuery({ sides: v })"
                      />
                      <span class="field__hint">{{ sidesHint }}</span>
                    </div>

                    <div v-if="sides === 'double'" class="filter-bar__group filter-bar__group--full">
                      <span class="label">背面方向</span>
                      <label class="check">
                        <input
                          type="checkbox"
                          :checked="rotateBack"
                          @change="(e) => pushQuery({ rotate: e.target.checked })"
                        />
                        <span>背面旋转 180°</span>
                      </label>
                      <span class="field__hint">
                        先按默认试印一张；若折后背面上下颠倒，再勾选重打。
                      </span>
                    </div>
                  </template>

                  <span class="field__hint filter-bar__hint">
                    选择题型并输入内容即即时排版，切换版式不丢内容。打印缩放 100%，关闭浏览器页眉页脚。
                  </span>
                </div>

                <div class="card card--flat practice-side__note">
                  <div class="card__meta">
                    {{ spec.label }} · {{ isPinyinWord ? `${doc.wordCount} 个词（${doc.syllableCount} 个拼音）` : `${doc.chars.length} 字` }} · {{ formatLabel }}
                  </div>
                  <p class="card__body" style="margin-top: 8px">{{ cardBody }}</p>
                </div>

                <p class="small muted practice-side__tip">
                  <template v-if="isPinyinWord">
                    每行至多 {{ layout.maxSlotsPerRow }} 位、每页 {{ layout.rows }} 行。小册子：A4 横向、双面「短边翻转」，沿中线对折装订。
                  </template>
                  <template v-else>
                    楷体字形，淡色为描红；默认取小学常用字，可改写或粘贴课文生字表。小册子：A4 横向、双面「短边翻转」，沿中线对折装订。
                  </template>
                </p>
              </div>

              <div class="practice-actions-bar">
                <div class="practice-seed">
                  <span class="practice-seed__label">打印页数</span>
                  <span class="small muted">{{ actionsSummary }}</span>
                  <span v-if="savedNotice" class="small muted practice-cleared">{{ savedNotice }}</span>
                </div>
                <div class="btn-row practice-actions">
                  <template v-if="format === 'a4'">
                    <button
                      type="button"
                      class="btn btn--solid practice-actions__wide"
                      :disabled="!hasContent"
                      @click="printPaper('all')"
                    >
                      打印练习纸（{{ doc.practice }} 页）
                    </button>
                  </template>
                  <template v-else-if="booklet">
                    <template v-if="sides === 'double'">
                      <button
                        type="button"
                        class="btn btn--solid practice-actions__wide"
                        @click="printPaper('all')"
                      >
                        打印小册子（{{ sheetCount }} 张 A4）
                      </button>
                    </template>
                    <template v-else>
                      <button type="button" class="btn btn--solid practice-actions__wide" @click="printPaper('all')">
                        打印小册子（{{ sheetCount }} 张 A4）
                      </button>
                    </template>
                  </template>
                  <button
                    type="button"
                    class="btn btn--quiet practice-actions__wide"
                    :disabled="!hasContent"
                    @click="saveCurrentRecord"
                  >
                    保存模板
                  </button>
                </div>
              </div>
            </aside>

            <div class="practice-main">
              <div v-if="!hasContent" class="empty">
                <template v-if="isPinyinWord">
                  还没有可练习的拼音。请在左侧「练习内容」里输入拼音（如 tian1kong1 da4di4，空格分隔词语）或直接粘贴汉字；一个词一组括号，每个拼音正下方的书写位里可单独打字。音节后的数字 1–4 会自动转成声调，不写数字则不标声调。
                </template>
                <template v-else>
                  还没有可练习的汉字。请在左侧「练习内容」里输入或粘贴汉字（标点、字母、数字与空格会被忽略）。
                </template>
              </div>

              <template v-else-if="format === 'a4'">
                <div class="hz-scroll">
                  <HanziPage
                    v-for="(pg, i) in pages"
                    :key="i"
                    variant="a4"
                    :type="type"
                    :layout="layout"
                    :page="pg"
                    :glyphs="glyphs"
                    :page-no="i + 1"
                    :total="pages.length"
                    :title="sheetTitle"
                  />
                </div>
              </template>

              <template v-else>
                <div v-drag-scroll class="imposition-scroll" :class="`imposition-scroll--${printMode}`">
                  <template v-if="sides === 'double'">
                    <template v-for="sheet in displaySheets" :key="sheet.index">
                      <HanziBookletSheet
                        :doc="doc"
                        :booklet="booklet"
                        :sheet="sheet"
                        side="front"
                        :glyphs="glyphs"
                      />
                      <HanziBookletSheet
                        :doc="doc"
                        :booklet="booklet"
                        :sheet="sheet"
                        side="back"
                        :glyphs="glyphs"
                        :rotate="rotateBack"
                      />
                    </template>
                  </template>
                  <template v-else>
                    <HanziBookletSheet
                      v-for="sheet in sequentialSheets"
                      :key="`seq${sheet.index}`"
                      :doc="doc"
                      :booklet="booklet"
                      :sheet="sheet"
                      side="front"
                      sequential
                      :glyphs="glyphs"
                    />
                  </template>
                </div>
              </template>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
