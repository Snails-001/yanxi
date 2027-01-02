<script setup>
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import PaperSheet from '../components/PaperSheet.vue'
import BookletSheet from '../components/BookletSheet.vue'
import { usePrintRecords } from '../composables/usePrintRecords.js'
import { templates, templateSubjects } from '../data/index.js'
import {
  paperThemes,
  paperLines,
  paperBackgrounds,
  defaultPalette,
  resolvePalette,
  paletteSummary,
  isPlainPalette,
} from '../data/paperColors.js'
import {
  PRACTICE_PAGES,
  bookletSupported,
  bookletLayout,
  bookletCapacity,
  buildBooklet,
} from '../data/booklet.js'

const route = useRoute()
const router = useRouter()
const { addRecord, savedNotice } = usePrintRecords()

// ---- 顶部分类下拉 + 搜索 ----
// 导航顺序：语文 / 数学 / 英语 / 通用（templateSubjects 原始顺序为 通用 在前）
const NAV_ORDER = ['chinese', 'math', 'english', 'all']

const keyword = ref(typeof route.query.q === 'string' ? route.query.q : '')
const openMenu = ref('')
const navRef = ref(null)

function matchesKeyword(t, kw) {
  if (!kw) return true
  return [t.name, t.summary, t.cellSpec, t.capacity, t.scene, t.subjectName, ...t.includes]
    .join(' ')
    .toLowerCase()
    .includes(kw)
}

const subjectGroups = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return NAV_ORDER.map((v) => templateSubjects.find((s) => s.value === v))
    .filter(Boolean)
    .map((s) => ({
      value: s.value,
      label: s.label,
      items: templates.filter((t) => t.subject === s.value && matchesKeyword(t, kw)),
    }))
})

const searchMatches = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return []
  return templates.filter((t) => matchesKeyword(t, kw))
})

function toggleMenu(key) {
  openMenu.value = openMenu.value === key ? '' : key
}
function chooseTemplate(t) {
  selectedId.value = t.id
  openMenu.value = ''
  keyword.value = ''
}
function onSearchInput(e) {
  keyword.value = e.target.value
  openMenu.value = keyword.value.trim() ? 'search' : ''
}

// ---- URL 参数读取：/templates?pick=tianzi-book&theme=cinnabar&line=green&bg=cream ----
function readPalette(q) {
  const r = resolvePalette({ theme: q.theme, line: q.line, bg: q.bg })
  return { theme: r.theme.id, line: r.line.id, bg: r.bg.id }
}
function readQuery() {
  const q = route.query
  const pick = templates.some((t) => t.id === q.pick) ? String(q.pick) : ''
  const subject = templateSubjects.some((s) => s.value === q.subject) ? String(q.subject) : ''
  return {
    pick,
    subject,
    f: q.format === 'booklet' ? 'booklet' : 'a4',
    r: q.rotate === '1',
    c: q.cover !== '0',
    s: q.sides === 'single' ? 'single' : 'double',
    palette: readPalette(q),
  }
}
function firstForSubject(subject) {
  if (!subject) return ''
  return templates.find((t) => t.subject === subject)?.id || ''
}

const initial = readQuery()
const selectedId = ref(initial.pick || firstForSubject(initial.subject) || templates[0]?.id || '')
const format = ref(initial.f) // 'a4' | 'booklet'
const rotateBack = ref(initial.r)
const withCover = ref(initial.c)
// 打印面：double 一次印完正反面；single 只印正面，反面翻面后另印一批
const sides = ref(initial.s)

// 纸张配色：主题色 / 线条颜色 / 背景色三组色卡，各自独立选择
const themeId = ref(initial.palette.theme)
const lineId = ref(initial.palette.line)
const bgId = ref(initial.palette.bg)

const selected = computed(() => templates.find((t) => t.id === selectedId.value) || null)

// 换一份用纸、或从历史记录跳回同款不同参数时，按新链接的参数重置
watch(
  () => route.fullPath,
  () => {
    const q = readQuery()
    selectedId.value = q.pick || firstForSubject(q.subject) || templates[0]?.id || ''
    format.value = q.f
    rotateBack.value = q.r
    withCover.value = q.c
    sides.value = q.s
    themeId.value = q.palette.theme
    lineId.value = q.palette.line
    bgId.value = q.palette.bg
  }
)

// ---- 配色 ----
const paperPalette = computed(() => ({ theme: themeId.value, line: lineId.value, bg: bgId.value }))
const resolvedPalette = computed(() => resolvePalette(paperPalette.value))
const plainPalette = computed(() => isPlainPalette(paperPalette.value))
const paletteText = computed(() => paletteSummary(paperPalette.value))

function resetPalette() {
  themeId.value = defaultPalette.theme
  lineId.value = defaultPalette.line
  bgId.value = defaultPalette.bg
}

const paletteTip = computed(() =>
  plainPalette.value
    ? ''
    : `当前配色：${paletteText.value}；打印时已强制保留底色与彩色线条，若结果没有底色请在打印设置中勾选「背景图形」`
)

// ---- 版式与小册子 ----
const canBooklet = computed(() => bookletSupported(selected.value))
// 横向用纸不支持小册子：mode 强制回退到 A4，保证渲染与打印都不会用到空版面
const mode = computed(() => (format.value === 'booklet' && canBooklet.value ? 'booklet' : 'a4'))

// 小册子整份打印流都是 A4 横向印张页型：把命名页挂到根元素，
// 避免印张之后的匿名尾部内容落回默认纵向 @page，多印一张纵向空白页。
watch(
  mode,
  (val) => document.documentElement.classList.toggle('print-imposition-doc', val === 'booklet'),
  { immediate: true }
)

// 横向用纸（奖状）A4 单页打印：给根元素挂上横向命名页，整份打印流都落在 A4 横向页型上，
// 避免命名页切换在横向纸前后各逼出一张空白纵向页
const printLandscape = computed(
  () => mode.value === 'a4' && selected.value?.orientation === '横向'
)
watch(
  printLandscape,
  (val) => document.documentElement.classList.toggle('print-landscape-doc', val),
  { immediate: true }
)

const bookletLayoutOf = computed(() =>
  selected.value && canBooklet.value ? bookletLayout(selected.value) : null
)
const capacityText = computed(() =>
  bookletLayoutOf.value ? bookletCapacity(bookletLayoutOf.value) : ''
)
const booklet = computed(() =>
  buildBooklet({ practicePages: PRACTICE_PAGES, withCover: withCover.value })
)
const practiceLabel = computed(() => {
  const b = booklet.value
  return `${b.cover ? '封面 1 页 + ' : ''}练习 ${b.practice} 页${
    b.pad ? ` + 补齐 ${b.pad} 页` : ''
  } = 共 ${b.total} 页，${b.sheetCount} 张 A4 印张`
})

const printTips = computed(() => {
  const paletteExtra = paletteTip.value ? [paletteTip.value] : []
  if (mode.value === 'a4') {
    const tips = [...(selected.value?.printTips || [])]
    if (selected.value?.orientation === '横向') tips.push('纸张方向选择「横向」')
    return [...tips, ...paletteExtra]
  }
  if (sides.value === 'single') {
    return [
      '纸张方向选「横向」，缩放 100%，关闭浏览器页眉页脚',
      '单面打印：先印全部正面，把纸翻面放回纸盒，再印全部反面',
      `共 ${booklet.value.sheetCount} 张 A4，正面 ${booklet.value.sheetCount} 面、反面 ${booklet.value.sheetCount} 面，分两批印`,
      '翻面后若背面上下颠倒，勾选「背面旋转 180°」重印反面',
      '印完按顺序叠放，整体沿中线对折，中缝用订书机或针线固定',
      ...paletteExtra,
    ]
  }
  return [
    '纸张方向选「横向」，缩放 100%，关闭浏览器页眉页脚',
    '双面打印选「短边翻转」（沿竖直边翻面），对折后页序才正确；若背面上下颠倒，勾选「背面旋转 180°」',
    `共 ${booklet.value.sheetCount} 张 A4，正反面各印 ${booklet.value.sheetCount} 面`,
    '印完按顺序叠放，整体沿中线对折，中缝用订书机或针线固定',
    ...paletteExtra,
  ]
})

// ---- 当前参数与链接 ----
// 只写与默认值不同的参数，链接更短；也是打印记录里保存的复打参数
const stateQuery = computed(() => {
  const q = {}
  if (selectedId.value) q.pick = selectedId.value
  if (mode.value === 'booklet') {
    q.format = 'booklet'
    if (!withCover.value) q.cover = '0'
    if (sides.value === 'single') q.sides = 'single'
    if (rotateBack.value) q.rotate = '1'
  }
  if (!plainPalette.value) {
    q.theme = themeId.value
    q.line = lineId.value
    q.bg = bgId.value
  }
  return q
})

watch(stateQuery, (q) => {
  router.replace({ path: '/templates', query: q })
})

// ---- 桌面端预览：按 A4 真实毫米渲染，再按预览台内容宽度等比缩放 ----
// 浏览器 CSS 毫米定义：1 mm = 96 / 25.4 px；纵向 210 × 297，横向 297 × 210
const MM_PX = 96 / 25.4
const stageRef = ref(null)
const stageW = ref(760)
let ro = null

const previewLandscape = computed(
  () => mode.value === 'booklet' || selected.value?.orientation === '横向'
)
const nativeW = computed(() => (previewLandscape.value ? 297 : 210) * MM_PX)
const nativeH = computed(() => (previewLandscape.value ? 210 : 297) * MM_PX)
const previewScale = computed(() => Math.min(1, Math.max(160, stageW.value) / nativeW.value))
const sheetBoxStyle = computed(() => ({
  width: `${(nativeW.value * previewScale.value).toFixed(2)}px`,
  height: `${(nativeH.value * previewScale.value).toFixed(2)}px`,
}))
const sheetInnerStyle = computed(() => ({
  transform: `scale(${previewScale.value.toFixed(4)})`,
  transformOrigin: 'top left',
}))

// ---- 点空白处 / Esc 收起下拉菜单 ----
function onDocClick(e) {
  if (openMenu.value && navRef.value && !navRef.value.contains(e.target)) {
    openMenu.value = ''
  }
}
function onKeydown(e) {
  if (e.key === 'Escape') openMenu.value = ''
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeydown)
  const el = stageRef.value
  if (!el) return
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || 0
      if (w > 0) stageW.value = w
    })
    ro.observe(el)
  } else {
    stageW.value = el.clientWidth
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
  if (ro) {
    ro.disconnect()
    ro = null
  }
  document.documentElement.classList.remove('print-imposition-doc')
  document.documentElement.classList.remove('print-landscape-doc')
})

// ---- 打印与打印记录 ----
// 打印批次：all 一次印完正反面；front / back 用于单面打印分两批印
const printBatch = ref('all')
// 单面打印时同一张 A4 的正反两面分两批印；预览无论有无封面都只显示当前一张，可翻页与切正/反面
const previewSide = ref('front')
const previewSheet = ref(1)
const activeSheet = computed(
  () => booklet.value.sheets[Math.min(Math.max(1, previewSheet.value), booklet.value.sheetCount) - 1] || null
)
// 单面预览始终只给一张；双面预览展开全部印张
const previewSheets = computed(() =>
  sides.value === 'single' ? (activeSheet.value ? [activeSheet.value] : []) : booklet.value.sheets
)
watch(
  () => booklet.value.sheetCount,
  () => { previewSheet.value = 1 }
)
const batchText = { all: '一次印完', front: '第 1 步 · 打印正面', back: '第 2 步 · 打印反面' }

function recordCurrent(batch = printBatch.value) {
  const t = selected.value
  if (!t) return null
  const isBooklet = mode.value === 'booklet'
  const plain = plainPalette.value
  return addRecord({
    subjectKey: t.subject === 'all' ? 'templates' : t.subject,
    source: 'template',
    title: `模板库 · ${t.name}`,
    summary: `${t.subjectName} · A4 ${t.orientation} · ${
      isBooklet
        ? `32 开小册子：练习 ${PRACTICE_PAGES} 页、${withCover.value ? '含封面' : '无封面'}、${
            sides.value === 'single' ? '单面' : '双面'
          }${rotateBack.value ? '、背面旋转 180°' : ''}（${booklet.value.sheetCount} 张 A4）`
        : '标准练习纸'
    }${plain ? '' : ` · 配色：${paletteText.value}`}`,
    route: {
      path: '/templates',
      query: { ...stateQuery.value },
    },
    printScope: isBooklet ? batchText[batch] || '' : '打印这张纸',
    answerGroups: [
      {
        label: '用纸规格（书写用纸，无题目答案）',
        items: [
          `格距规格：${t.cellSpec}`,
          `容量：${t.capacity}`,
          `包含：${t.includes.join('、')}`,
          ...(plain ? [] : [`配色：${paletteText.value}`]),
          `打印要点：${printTips.value.join('；')}`,
        ],
      },
    ],
  })
}

// 打印即自动记入历史记录（同一版式重复打印不新增），方便日后找回并复打这张纸
function printPaper(batch = 'all') {
  printBatch.value = batch
  recordCurrent(batch)
  nextTick(() => {
    window.print()
  })
}

// ---- 说明区文案 ----
const usageSteps = [
  { title: '选用纸', body: '在顶部展开学科菜单点选用纸，中间即时按 A4 真实尺寸预览；也可在搜索框按名称或规格检索。' },
  { title: '调配色与版式', body: '右侧面板选主题色、线条颜色、纸张背景色，或切成 32 开小册子并调页数、封面与打印面。' },
  { title: '打印', body: '点「打印」，浏览器输出 A4，缩放 100%，关闭页眉页脚；需要回查时点「保存模板」记入历史记录。' },
  { title: '装订', body: '左侧留边 16 mm，可打孔装订或夹入活页夹；小册子印完对折后用订书机或针线固定中缝。' },
]

const paperSpecs = [
  { label: '纸张规格', value: 'A4（210 × 297 mm），按真实尺寸排版，缩放 100% 打印' },
  { label: '页边距', value: '四边各 16 mm，页眉 14 mm，页脚 8 mm' },
  {
    label: '线条与配色',
    value: '实线 0.3 mm，虚线 0.2 mm；主题色、线条颜色与纸张背景色在右侧面板从色卡自选',
  },
  { label: '横向模板', value: '周计划表、课程表与奖状为横向，打印时需在打印设置中改为「横向」' },
  { label: '装订建议', value: '左侧留边 16 mm，可直接打孔装订或用活页夹' },
]

const tips = [
  '缩放务必设为 100%，否则格距会变形，写的字大小就不一致了。',
  '关闭浏览器自带的页眉页脚，它们会占用纸张上边缘。',
  '默认线条是浅灰色，激光与喷墨打印机都能看清；也可以在右侧换成护眼绿、铅笔黑等其他色卡。',
  '田字格、米字格这类定位线是虚线，打印后不影响书写，也可以在设置里改用铅笔描。',
  '需要长期使用的手写纸，建议用 80 g 以上的纸，钢笔与中性笔不洇。',
]
</script>

<template>
  <div class="tpl-page">
    <div class="tplw">
      <!-- 顶部分类导航：学科下拉菜单 + 搜索 -->
      <nav ref="navRef" class="tplw-nav no-print" aria-label="用纸分类与搜索">
        <div class="tplw-nav__inner">
          <span class="tplw-nav__brand">模板库</span>
          <div
            v-for="g in subjectGroups"
            :key="g.value"
            class="tplw-nav__group"
            :class="{
              'is-open': openMenu === g.value,
              'is-active': selected && selected.subject === g.value,
            }"
          >
            <button
              type="button"
              class="tplw-nav__btn"
              :aria-expanded="openMenu === g.value"
              aria-haspopup="menu"
              @click="toggleMenu(g.value)"
            >
              {{ g.label }}
              <span class="tplw-nav__caret" aria-hidden="true">▾</span>
            </button>
            <div
              v-if="openMenu === g.value"
              class="tplw-menu"
              role="menu"
              :aria-label="`${g.label}用纸`"
            >
              <button
                v-for="t in g.items"
                :key="t.id"
                type="button"
                role="menuitem"
                class="tplw-menu__item"
                :class="{ 'is-active': t.id === selectedId }"
                @click="chooseTemplate(t)"
              >
                <span class="tplw-menu__title">{{ t.name }}</span>
                <span class="tplw-menu__desc">{{ t.scene }} · {{ t.capacity }}</span>
              </button>
              <p v-if="!g.items.length" class="tplw-menu__empty">没有匹配的用纸</p>
            </div>
          </div>

          <div class="tplw-nav__search">
            <input
              class="tplw-search"
              type="search"
              :value="keyword"
              placeholder="搜索用纸名称、规格"
              aria-label="搜索用纸"
              autocomplete="off"
              @input="onSearchInput"
              @focus="keyword.trim() && (openMenu = 'search')"
            />
            <div
              v-if="openMenu === 'search'"
              class="tplw-menu tplw-menu--search"
              role="menu"
              aria-label="搜索结果"
            >
              <button
                v-for="t in searchMatches"
                :key="t.id"
                type="button"
                role="menuitem"
                class="tplw-menu__item"
                :class="{ 'is-active': t.id === selectedId }"
                @click="chooseTemplate(t)"
              >
                <span class="tplw-menu__title">{{ t.name }}</span>
                <span class="tplw-menu__desc">
                  {{ t.subjectName }} · {{ t.scene }} · {{ t.capacity }}
                </span>
              </button>
              <p v-if="!searchMatches.length" class="tplw-menu__empty">没有匹配的用纸</p>
            </div>
          </div>
        </div>
      </nav>

      <div class="tplw-body">
        <!-- 中间预览台 -->
        <main ref="stageRef" class="tplw-stage no-print" aria-label="用纸预览">
          <!-- 单面打印：预览始终只显示一张 A4 印张，可翻页与切换正/反面 -->
          <div
            v-if="selected && mode === 'booklet' && sides === 'single'"
            class="tplw-preview-side"
            role="group"
            aria-label="预览印张"
          >
            <button
              type="button"
              class="tplw-preview-nav"
              :disabled="previewSheet <= 1"
              @click="previewSheet = Math.max(1, previewSheet - 1)"
            >
              ‹ 上一张
            </button>
            <span class="tplw-preview-page">第 {{ previewSheet }} / {{ booklet.sheetCount }} 张</span>
            <button
              type="button"
              class="tplw-preview-nav"
              :disabled="previewSheet >= booklet.sheetCount"
              @click="previewSheet = Math.min(booklet.sheetCount, previewSheet + 1)"
            >
              下一张 ›
            </button>
            <span class="tplw-preview-sep"></span>
            <button
              type="button"
              :class="{ 'is-active': previewSide === 'front' }"
              :aria-pressed="previewSide === 'front'"
              @click="previewSide = 'front'"
            >
              正面 · 第 1 批打印
            </button>
            <button
              type="button"
              :class="{ 'is-active': previewSide === 'back' }"
              :aria-pressed="previewSide === 'back'"
              @click="previewSide = 'back'"
            >
              反面 · 第 2 批打印
            </button>
          </div>
          <div v-if="selected" class="tplw-canvas">
            <!-- A4 单页 -->
            <template v-if="mode === 'a4'">
              <div class="tplw-sheet" :style="sheetBoxStyle">
                <div class="tplw-sheet__inner" :style="sheetInnerStyle">
                  <PaperSheet :template="selected" :page="1" :palette="paperPalette" />
                </div>
              </div>
            </template>

            <!-- 小册子印张：单面只显示当前一张，双面展开全部正反面 -->
            <template v-else>
              <template v-for="sheet in previewSheets" :key="`s${sheet.index}`">
                <div
                  v-if="sides === 'double' || previewSide === 'front'"
                  class="tplw-sheet"
                  :style="sheetBoxStyle"
                >
                  <div class="tplw-sheet__inner" :style="sheetInnerStyle">
                    <BookletSheet
                      :template="selected"
                      :layout="bookletLayoutOf"
                      :booklet="booklet"
                      :sheet="sheet"
                      side="front"
                      :capacity="capacityText"
                      :palette="paperPalette"
                    />
                  </div>
                </div>
                <div
                  v-if="sides === 'double' || previewSide === 'back'"
                  class="tplw-sheet"
                  :style="sheetBoxStyle"
                >
                  <div class="tplw-sheet__inner" :style="sheetInnerStyle">
                    <BookletSheet
                      :template="selected"
                      :layout="bookletLayoutOf"
                      :booklet="booklet"
                      :sheet="sheet"
                      side="back"
                      :capacity="capacityText"
                      :rotate="rotateBack"
                      :palette="paperPalette"
                    />
                  </div>
                </div>
              </template>
            </template>

            <p class="tplw-stage__hint">
              {{
                mode === 'booklet'
                  ? sides === 'single'
                    ? `按 A4 横向印张真实尺寸预览，共 ${booklet.sheetCount} 张纸（当前第 ${previewSheet} 张 · ${previewSide === 'front' ? '正面' : '反面'}）；实际打印缩放 100%`
                    : `按 A4 横向印张真实尺寸预览，共 ${booklet.sheetCount} 张；实际打印缩放 100%`
                  : `按 A4 真实尺寸 210 × 297 mm 预览，实际打印缩放 100%`
              }}
            </p>
          </div>

          <div v-else class="empty" style="width: 100%">没有可预览的用纸。</div>
        </main>

        <!-- 右侧设置面板 -->
        <aside class="tplw-side no-print" aria-label="用纸信息与打印设置">
          <template v-if="selected">
            <div class="tplw-actions">
              <!-- 一次印完（A4 或双面小册子） -->
              <template v-if="mode !== 'booklet' || sides === 'double'">
                <button type="button" class="tplw-btn tplw-btn--primary" @click="printPaper('all')">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 7V3.5h8V7" />
                    <path d="M6 14.5H4.5A1.5 1.5 0 0 1 3 13V8.5A1.5 1.5 0 0 1 4.5 7h11A1.5 1.5 0 0 1 17 8.5V13a1.5 1.5 0 0 1-1.5 1.5H14" />
                    <rect x="6" y="11" width="8" height="5.5" />
                  </svg>
                  {{ mode === 'booklet' ? `打印（${booklet.sheetCount} 张）` : '打印这张纸' }}
                </button>
              </template>
              <!-- 单面小册子：分两批，先正面后反面 -->
              <template v-else>
                <button
                  type="button"
                  class="tplw-btn tplw-btn--primary"
                  @click="printPaper('front')"
                >
                  打印正面
                </button>
                <button type="button" class="tplw-btn" @click="printPaper('back')">打印反面</button>
              </template>
              <button type="button" class="tplw-btn" @click="recordCurrent('保存模板')">
                保存模板
              </button>
            </div>
            <p v-if="savedNotice" class="tplw-saved small muted">{{ savedNotice }}</p>

            <div class="tplw-side__scroll">
              <!-- 用纸信息 -->
              <section class="tplw-card">
                <h2 class="tplw-card__title">{{ selected.name }}</h2>
                <p class="tplw-card__meta">
                  {{ selected.subjectName }} · {{ selected.grades }} 年级 · A4
                  {{ selected.orientation }} · {{ selected.scene }}
                </p>
                <p class="tplw-card__summary">{{ selected.summary }}</p>
                <dl class="tplw-dl">
                  <div>
                    <dt>格距</dt>
                    <dd>{{ selected.cellSpec }}</dd>
                  </div>
                  <div>
                    <dt>容量</dt>
                    <dd>{{ selected.capacity }}</dd>
                  </div>
                  <div>
                    <dt>包含</dt>
                    <dd>{{ selected.includes.join('、') }}</dd>
                  </div>
                </dl>
              </section>

              <!-- 纸张配色 -->
              <section class="tplw-card">
                <div class="tplw-card__head">
                  <h3>纸张配色</h3>
                  <button
                    type="button"
                    class="tplw-link"
                    :disabled="plainPalette"
                    @click="resetPalette"
                  >
                    恢复默认
                  </button>
                </div>
                <div class="tplw-color">
                  <div class="tplw-color__row">
                    <div class="tplw-color__head">
                      <span>主题色</span>
                      <em>{{ resolvedPalette.theme.name }}</em>
                    </div>
                    <div class="tplw-chips" role="group" aria-label="主题色">
                      <button
                        v-for="c in paperThemes"
                        :key="c.id"
                        type="button"
                        class="tplw-chip"
                        :class="{ 'is-active': themeId === c.id }"
                        :title="c.name"
                        :aria-label="c.name"
                        :aria-pressed="themeId === c.id"
                        @click="themeId = c.id"
                      >
                        <span class="tplw-chip__dot" :style="{ background: c.value }"></span>
                      </button>
                    </div>
                  </div>

                  <div class="tplw-color__row">
                    <div class="tplw-color__head">
                      <span>线条颜色</span>
                      <em>{{ resolvedPalette.line.name }}</em>
                    </div>
                    <div class="tplw-chips" role="group" aria-label="线条颜色">
                      <button
                        v-for="c in paperLines"
                        :key="c.id"
                        type="button"
                        class="tplw-chip"
                        :class="{ 'is-active': lineId === c.id }"
                        :title="c.name"
                        :aria-label="c.name"
                        :aria-pressed="lineId === c.id"
                        @click="lineId = c.id"
                      >
                        <span
                          class="tplw-chip__dot tplw-chip__dot--line"
                          :style="{
                            background: `repeating-linear-gradient(to bottom, #ffffff 0 3px, ${c.line} 3px 5px)`,
                          }"
                        ></span>
                      </button>
                    </div>
                  </div>

                  <div class="tplw-color__row">
                    <div class="tplw-color__head">
                      <span>纸张背景</span>
                      <em>{{ resolvedPalette.bg.name }}</em>
                    </div>
                    <div class="tplw-chips" role="group" aria-label="纸张背景色">
                      <button
                        v-for="c in paperBackgrounds"
                        :key="c.id"
                        type="button"
                        class="tplw-chip"
                        :class="{ 'is-active': bgId === c.id }"
                        :title="c.name"
                        :aria-label="c.name"
                        :aria-pressed="bgId === c.id"
                        @click="bgId = c.id"
                      >
                        <span
                          class="tplw-chip__dot tplw-chip__dot--square"
                          :style="{ background: c.value }"
                        ></span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <!-- 打印版式 -->
              <section class="tplw-card">
                <h3>打印版式</h3>
                <div class="tplw-seg" role="group" aria-label="打印版式">
                  <button
                    type="button"
                    :class="{ 'is-active': mode === 'a4' }"
                    :aria-pressed="mode === 'a4'"
                    @click="format = 'a4'"
                  >
                    A4 练习纸
                  </button>
                  <button
                    type="button"
                    :class="{ 'is-active': mode === 'booklet' }"
                    :disabled="!canBooklet"
                    :aria-pressed="mode === 'booklet'"
                    @click="format = 'booklet'"
                  >
                    32 开小册子
                  </button>
                </div>
                <p class="tplw-hint">
                  {{
                    mode === 'booklet'
                      ? `单页 122 × 175 mm，拼成 A4 横向印张，双面打印后对折装订。${practiceLabel}`
                      : canBooklet
                        ? '210 × 297 mm，单页直印；需要装订成册时可切换为 32 开小册子拼版。'
                        : 'A4 横向版式，单页直印；横向用纸不提供小册子版式。'
                  }}
                </p>

                <template v-if="mode === 'booklet'">
                  <div class="tplw-field">
                    <span class="tplw-field__label">封面</span>
                    <div class="tplw-seg" role="group" aria-label="封面">
                      <button
                        type="button"
                        :class="{ 'is-active': withCover }"
                        :aria-pressed="withCover"
                        @click="withCover = true"
                      >
                        含封面
                      </button>
                      <button
                        type="button"
                        :class="{ 'is-active': !withCover }"
                        :aria-pressed="!withCover"
                        @click="withCover = false"
                      >
                        无封面
                      </button>
                    </div>
                  </div>

                  <div class="tplw-field">
                    <span class="tplw-field__label">打印面</span>
                    <div class="tplw-seg" role="group" aria-label="打印面">
                      <button
                        type="button"
                        :class="{ 'is-active': sides === 'double' }"
                        :aria-pressed="sides === 'double'"
                        @click="sides = 'double'"
                      >
                        双面打印
                      </button>
                      <button
                        type="button"
                        :class="{ 'is-active': sides === 'single' }"
                        :aria-pressed="sides === 'single'"
                        @click="sides = 'single'"
                      >
                        单面打印
                      </button>
                    </div>
                  </div>

                  <div class="tplw-field">
                    <label class="check">
                      <input v-model="rotateBack" type="checkbox" />
                      <span>背面旋转 180°</span>
                    </label>
                    <p class="tplw-hint">
                      先按默认设置打一张试样；若对折后背面内容上下颠倒，再勾选此项重打。
                    </p>
                  </div>
                </template>
              </section>

              <!-- 打印要点 -->
              <section class="tplw-card">
                <h3>打印要点</h3>
                <ul class="tplw-tips">
                  <li v-for="tip in printTips" :key="tip">{{ tip }}</li>
                </ul>
              </section>
            </div>
          </template>
          <div v-else class="empty" style="margin: 14px">没有可设置的用纸。</div>
        </aside>
      </div>

      <!-- 打印输出：屏幕上隐藏，打印时按真实毫米尺寸输出（A4 单张或小册子印张） -->
      <div
        v-if="selected"
        class="tplw-print imposition-scroll"
        :class="`imposition-scroll--${printBatch}`"
      >
        <template v-if="mode === 'a4'">
          <PaperSheet :template="selected" :page="1" :palette="paperPalette" />
        </template>
        <template v-else>
          <BookletSheet
            v-for="sheet in booklet.sheets"
            :key="`p${sheet.index}-front`"
            :template="selected"
            :layout="bookletLayoutOf"
            :booklet="booklet"
            :sheet="sheet"
            side="front"
            :capacity="capacityText"
            :palette="paperPalette"
          />
          <BookletSheet
            v-for="sheet in booklet.sheets"
            :key="`p${sheet.index}-back`"
            :template="selected"
            :layout="bookletLayoutOf"
            :booklet="booklet"
            :sheet="sheet"
            side="back"
            :capacity="capacityText"
            :rotate="rotateBack"
            :palette="paperPalette"
          />
        </template>
      </div>
    </div>

    <!-- 说明区：位于工作台下方，随页面滚动露出 -->
    <div class="tpl-sections">
      <section class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>怎么用</h2>
            <span class="more muted small">四步，一张纸就到手</span>
          </div>
          <ol class="steps">
            <li v-for="step in usageSteps" :key="step.title">
              <div>
                <h4>{{ step.title }}</h4>
                <p>{{ step.body }}</p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>版式规格</h2>
            <span class="more muted small">所有用纸统一遵循</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>项目</th>
                  <th>规格</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in paperSpecs" :key="item.label">
                  <th>{{ item.label }}</th>
                  <td>{{ item.value }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>打印注意事项</h2>
            <span class="more muted small">照做能避免大部分问题</span>
          </div>
          <div class="grid grid-2">
            <div v-for="(item, idx) in tips" :key="item" class="card card--flat">
              <div class="card__meta">注意 {{ idx + 1 }}</div>
              <p class="card__body">{{ item }}</p>
            </div>
          </div>
          <p class="small muted" style="margin-top: 18px">
            需要成套的练习卷而不是空白用纸？试卷与练习在
            <RouterLink to="/math/paper">数学</RouterLink>、<RouterLink to="/chinese/paper">语文</RouterLink>、<RouterLink to="/english/paper">英语</RouterLink>
            的试卷页，可按年级、卷型与套号生成并打印。
          </p>
        </div>
      </section>
    </div>
  </div>
</template>
