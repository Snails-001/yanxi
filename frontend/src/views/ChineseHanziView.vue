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
import { usePrintRecords } from '../composables/usePrintRecords.js'
import { HANZI_PINYIN } from '../data/hanzi-pinyin.js'
import {
  HANZI_CELL,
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
  const c = over.content ?? contentInput.value
  const q = { ...gradeParam() }
  if (t !== 'zitie') q.type = t
  if (c !== defaultHanziContent(t)) q.content = c
  if (f === 'booklet') {
    q.format = 'booklet'
    if (!cover) q.cover = '0'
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

// 小册子只输出整册第 1 张 A4 横向印张（正面），预览与打印同一张；不再整册输出
const firstSheet = computed(() => booklet.value?.sheets?.[0] ?? null)
const sheetCount = computed(() => (firstSheet.value ? 1 : 0))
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
  return `${base} · 32 开小册子：${coverText}，仅打印第 1 张 A4 印张`
})

const actionsSummary = computed(() => {
  const d = doc.value
  if (d.format === 'a4') return `A4 · ${d.practice} 页`
  if (!d.booklet) return ''
  const b = d.booklet
  return `小册子 · 仅第 1 张 A4 印张（${b.cover ? '含封面' : '无封面'}）`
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
    ? '32 开 122 × 175 mm，A4 横向印张；只输出整册第 1 张（正面），不再整册打印。'
    : 'A4 纵向 210 × 297 mm，直接打印；每页附标题与姓名 / 班级 / 日期栏。'
)

const coverHint = computed(() =>
  withCover.value
    ? '第 1 张正面右侧为封面，印标题、内容摘要与姓名 / 班级 / 学校 / 日期栏。'
    : '不印封面，第 1 页练习直接起于第 1 张正面右侧。'
)

// ---- 打印记录：打印时存档练习内容与所填答案，换内容后仍可找回 ----
function recordQuery() {
  const q = { ...gradeParam() }
  if (type.value !== 'zitie') q.type = type.value
  if (contentInput.value !== defaultHanziContent(type.value)) q.content = contentInput.value
  if (format.value === 'booklet') {
    q.format = 'booklet'
    if (!withCover.value) q.cover = '0'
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

function saveCurrentRecord() {
  flushContent()
  // 「保存模板」同样写入历史记录，并以「保存模板」标记来源，便于在记录列表里分辨
  recordCurrent('保存模板')
}

// ---- 打印 ----
// 打印即自动记入历史记录（同一套重复打印不新增），方便日后找回内容与答案
function printScopeText() {
  return format.value === 'booklet'
    ? '打印小册子（第 1 张 A4）'
    : `打印练习纸（${doc.value.practice} 页）`
}
function printPaper() {
  flushContent()
  recordCurrent(printScopeText())
  nextTick(() => window.print())
}

// ---- 页签跳转（带回学科页的年级参数，如有） ----
const gradeQuery = computed(() => gradeParam())
const guideLink = computed(() => ({ path: '/chinese', query: { ...gradeQuery.value, tab: 'guide' } }))
const questionsLink = computed(() => ({ path: '/chinese', query: { ...gradeQuery.value, tab: 'questions' } }))
const paperLink = computed(() => ({ path: '/chinese/paper', query: { ...gradeQuery.value } }))
// 同级专项切换：看图写话只支持一、二年级，其余年级不带 grade 参数（落到默认一年级）
const xiehuaLink = computed(() => {
  const g = Number(route.query.grade)
  return {
    path: '/chinese/xiehua',
    query: g === 1 || g === 2 ? { grade: String(g) } : {},
  }
})
</script>

<template>
  <div class="practice-page hz-page" :class="{ 'hz-page--wide': format === 'booklet' }">
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">CHINESE · 汉字书写</span>
        <h1>语文专项练习</h1>
        <p class="lead">
          汉字书写专项练习：汉字字帖、按笔顺描红、汉字描红（带笔顺 / 带拼音）、看拼音写字与看拼音写词六种题型，支持自定义练习内容，按模板库田字格参数（{{ HANZI_CELL }} mm 田字格）排版。可打印为 A4 练习纸，或自动拼版的 32 开小册子；各题型的书写规则与示例见设置卡内说明。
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
            <span class="practice-switch__item is-active" aria-current="page">汉字书写</span>
            <RouterLink :to="xiehuaLink" class="practice-switch__item">看图写话</RouterLink>
          </div>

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
                    每行至多 {{ layout.maxSlotsPerRow }} 位、每页 {{ layout.rows }} 行。小册子只打印第 1 张 A4 横向印张（正面）。
                  </template>
                  <template v-else>
                    楷体字形，淡色为描红；默认取小学常用字，可改写或粘贴课文生字表。小册子只打印第 1 张 A4 横向印张（正面）。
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
                    <button
                      type="button"
                      class="btn btn--solid practice-actions__wide"
                      @click="printPaper()"
                    >
                      打印小册子（第 1 张 A4）
                    </button>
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
                <div v-drag-scroll class="imposition-scroll">
                  <HanziBookletSheet
                    v-if="firstSheet"
                    :doc="doc"
                    :booklet="booklet"
                    :sheet="firstSheet"
                    side="front"
                    :glyphs="glyphs"
                  />
                </div>
              </template>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
