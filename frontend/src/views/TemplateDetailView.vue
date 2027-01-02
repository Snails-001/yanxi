<script setup>
import { computed, ref, watch, nextTick, onUnmounted } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import PaperSheet from '../components/PaperSheet.vue'
import BookletSheet from '../components/BookletSheet.vue'
import { vDragScroll } from '../composables/dragScroll.js'
import { usePrintRecords } from '../composables/usePrintRecords.js'
import { templates } from '../data/index.js'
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
  PRACTICE_OPTIONS,
  bookletSupported,
  bookletLayout,
  bookletCapacity,
  buildBooklet,
  BOOKLET_PAGE,
  BOOKLET_USABLE,
  IMPOSITION,
} from '../data/booklet.js'

const route = useRoute()
const { addRecord, savedNotice } = usePrintRecords()

const template = computed(() => templates.find((t) => t.id === route.params.id) || null)

// ---- 打印版式 ----
// 支持链接直达：/templates/tianzi-book?format=booklet&pages=20&theme=cinnabar&line=green&bg=cream
// 配色参数 theme / line / bg 为色卡 id（见 data/paperColors.js），非法值自动回退默认色卡
function readPalette(q) {
  const r = resolvePalette({ theme: q.theme, line: q.line, bg: q.bg })
  return { theme: r.theme.id, line: r.line.id, bg: r.bg.id }
}

function readQuery() {
  const q = route.query
  const f = q.format === 'booklet' ? 'booklet' : 'a4'
  const n = Number(q.pages)
  const p = PRACTICE_OPTIONS.includes(n) ? n : 16
  const s = q.sides === 'single' ? 'single' : 'double'
  return { f, p, r: q.rotate === '1', c: q.cover !== '0', s, palette: readPalette(q) }
}

const initial = readQuery()
const format = ref(initial.f) // 'a4' | 'booklet'
const practicePages = ref(initial.p)
const rotateBack = ref(initial.r)
const withCover = ref(initial.c)
// 打印面：double 一次印完正反面（打印机自动双面）；single 只印正面，反面需手动翻面再印
const sides = ref(initial.s)

// 纸张配色：主题色 / 线条颜色 / 背景色三组色卡，各自独立选择
const themeId = ref(initial.palette.theme)
const lineId = ref(initial.palette.line)
const bgId = ref(initial.palette.bg)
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

const canBooklet = computed(() => bookletSupported(template.value))

// 横向用纸不支持小册子：mode 强制回退到 A4，保证渲染与打印都不会用到空版面
const mode = computed(() => (format.value === 'booklet' && canBooklet.value ? 'booklet' : 'a4'))

// 小册子整份打印流都是 A4 横向印张页型：把命名页挂到根元素，
// 避免印张之后的匿名尾部内容落回默认纵向 @page，多印一张纵向空白页。
watch(
  mode,
  (val) => document.documentElement.classList.toggle('print-imposition-doc', val === 'booklet'),
  { immediate: true }
)
onUnmounted(() => document.documentElement.classList.remove('print-imposition-doc'))

// 换一份用纸、或从历史记录跳回同款不同参数时，按新链接的参数重置，避免沿用上一份的选择
watch(
  () => route.fullPath,
  () => {
    const q = readQuery()
    format.value = q.f
    practicePages.value = q.p
    rotateBack.value = q.r
    withCover.value = q.c
    sides.value = q.s
    themeId.value = q.palette.theme
    lineId.value = q.palette.line
    bgId.value = q.palette.bg
  }
)

const bookletLayoutOf = computed(() =>
  template.value && canBooklet.value ? bookletLayout(template.value) : null
)

const capacityText = computed(() =>
  bookletLayoutOf.value ? bookletCapacity(bookletLayoutOf.value) : ''
)

const booklet = computed(() =>
  buildBooklet({ practicePages: practicePages.value, withCover: withCover.value })
)

const practiceOptions = computed(() =>
  PRACTICE_OPTIONS.map((n) => {
    const b = buildBooklet({ practicePages: n, withCover: withCover.value })
    return {
      value: n,
      label: b.pad ? `${n} 页（补 ${b.pad} 页，共 ${b.total} 页）` : `${n} 页（共 ${b.total} 页）`,
    }
  })
)

const formatOptions = computed(() => [
  {
    value: 'a4',
    label: 'A4 标准练习纸',
    spec: '210 × 297 mm，单页直印',
    note: '每页一张，直接打印，适合夹入活页夹或打孔装订。',
    disabled: false,
  },
  {
    value: 'booklet',
    label: '32 开练习本小册子',
    spec: `${BOOKLET_PAGE.w} × ${BOOKLET_PAGE.h} mm 单页`,
    note: canBooklet.value
      ? '自动补齐 4 的倍数，生成 A4 横向双页拼版，双面打印后对折装订；封面可单独开关。'
      : '这份用纸是横向版式，放不进纵向 32 开单页，不提供小册子拼版。',
    disabled: !canBooklet.value,
  },
])

const related = computed(() => {
  if (!template.value) return []
  return templates
    .filter((t) => t.id !== template.value.id && t.subject === template.value.subject)
    .slice(0, 4)
})

const printTips = computed(() => {
  const paletteExtra = paletteTip.value ? [paletteTip.value] : []
  if (mode.value === 'a4') {
    const tips = [...(template.value?.printTips || [])]
    if (template.value?.orientation === '横向') tips.push('纸张方向选择「横向」')
    return [...tips, ...paletteExtra]
  }
  if (sides.value === 'single') {
    return [
      '纸张方向选「横向」，缩放 100%，关闭浏览器页眉页脚',
      '单面打印：打印机设为「单面」，先印全部正面；把纸翻面放回纸盒，再印全部反面',
      `共 ${booklet.value.sheetCount} 张 A4，正面 ${booklet.value.sheetCount} 面、反面 ${booklet.value.sheetCount} 面，分两批印`,
      '翻面后若背面上下颠倒，勾选「背面旋转 180°」重印反面',
      '印完按顺序叠放，整体沿中线对折，中缝用订书机或针线固定',
      ...paletteExtra,
    ]
  }
  return [
    '纸张方向选「横向」，缩放 100%，关闭浏览器页眉页脚',
    '双面打印选「短边翻转」（沿竖直边翻面），对折后页序才正确；若背面上下颠倒，勾选下方「背面旋转 180°」',
    `共 ${booklet.value.sheetCount} 张 A4，正反面各印 ${booklet.value.sheetCount} 面`,
    '印完按顺序叠放，整体沿中线对折，中缝用订书机或针线固定',
    ...paletteExtra,
  ]
})

const bookletSpecs = computed(() => [
  { label: '单页尺寸', value: `${BOOKLET_PAGE.w} × ${BOOKLET_PAGE.h} mm（32 开）` },
  { label: '单页可用区', value: `${BOOKLET_USABLE.w} × ${BOOKLET_USABLE.h} mm` },
  { label: '每页容量', value: capacityText.value },
  { label: '印张尺寸', value: `A4 横向 ${IMPOSITION.sheet.w} × ${IMPOSITION.sheet.h} mm` },
  { label: '印张页序', value: '正面左末页、右封面；反面左第 2 页、右倒数第 2 页' },
  {
    label: '页数构成',
    value: [
      booklet.value.cover ? '封面 1 页' : '无封面',
      `练习 ${booklet.value.practice} 页`,
      booklet.value.pad ? `补齐 ${booklet.value.pad} 页` : '无需补齐',
      `= 共 ${booklet.value.total} 页`,
    ].join(' + '),
  },
  {
    label: '印张数',
    value:
      sides.value === 'single'
        ? `${booklet.value.sheetCount} 张 A4（单面，分两批印）`
        : `${booklet.value.sheetCount} 张 A4（双面）`,
  },
])

// 打印批次：all 一次印完正反面；front / back 用于单面打印分两批印
const printBatch = ref('all')

// ---- 打印记录：用纸无题目答案，记录版式与规格参数供日后复打 ----
const batchText = { all: '一次印完', front: '第 1 步 · 打印正面', back: '第 2 步 · 打印反面' }

function recordCurrent(batch = printBatch.value) {
  const t = template.value
  if (!t) return null
  const isBooklet = mode.value === 'booklet'
  const plain = plainPalette.value
  const query = {
    format: mode.value,
    pages: String(practicePages.value),
    cover: withCover.value ? '1' : '0',
    sides: sides.value,
    rotate: rotateBack.value ? '1' : '0',
  }
  // 默认配色不写参数，保持旧记录（无配色参数）仍能命中去重；非默认配色随记录保存，复打时还原
  if (!plain) {
    query.theme = themeId.value
    query.line = lineId.value
    query.bg = bgId.value
  }
  return addRecord({
    subjectKey: t.subject === 'all' ? 'templates' : t.subject,
    source: 'template',
    title: `模板库 · ${t.name}`,
    summary: `${t.subjectName} · A4 ${t.orientation} · ${
      isBooklet
        ? `32 开小册子：练习 ${practicePages.value} 页、${withCover.value ? '含封面' : '无封面'}、${
            sides.value === 'single' ? '单面' : '双面'
          }${rotateBack.value ? '、背面旋转 180°' : ''}（${booklet.value.sheetCount} 张 A4）`
        : '标准练习纸'
    }${plain ? '' : ` · 配色：${paletteText.value}`}`,
    route: {
      path: `/templates/${t.id}`,
      query,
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

// 打印即自动记入历史记录（同一版式重复打印不新增），方便日后找到并复打这张纸
function printPaper(batch = 'all') {
  printBatch.value = batch
  recordCurrent(batch)
  nextTick(() => {
    window.print()
  })
}
</script>

<template>
  <div>
    <section class="page-head no-print">
      <div class="wrap">
        <span class="eyebrow">
          <RouterLink to="/templates">模板库</RouterLink> / {{ template ? template.name : '未找到' }}
        </span>
        <h1>{{ template ? template.name : '模板不存在' }}</h1>
        <p v-if="template" class="lead">{{ template.summary }}</p>

        <div v-if="template" class="btn-row" style="margin-top: 24px">
          <!-- A4 单页或双面小册子：一次印完 -->
          <button
            v-if="mode !== 'booklet' || sides === 'double'"
            type="button"
            class="btn btn--solid"
            @click="printPaper('all')"
          >
            {{ mode === 'booklet' ? `打印小册子（${booklet.sheetCount} 张）` : '打印这张纸' }}
          </button>
          <!-- 单面打印：分两批，先正面后反面 -->
          <template v-else>
            <button type="button" class="btn btn--solid" @click="printPaper('front')">
              第 1 步 · 打印正面（{{ booklet.sheetCount }} 面）
            </button>
            <button type="button" class="btn" @click="printPaper('back')">
              第 2 步 · 打印反面（{{ booklet.sheetCount }} 面）
            </button>
          </template>
          <button type="button" class="btn btn--quiet" @click="recordCurrent">
            手动保存记录
          </button>
          <RouterLink to="/templates" class="btn">返回模板库</RouterLink>
        </div>
        <p v-if="savedNotice" class="small muted practice-cleared" style="margin-top: 10px">
          {{ savedNotice }}
        </p>
      </div>
    </section>

    <div v-if="!template" class="wrap" style="padding: 48px 24px">
      <div class="empty">没有找到这份用纸，可能链接有误。</div>
    </div>

    <template v-else>
      <!-- 打印版式选择 -->
      <section class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>打印版式</h2>
            <span class="more muted small">两种版式二选一</span>
          </div>

          <div class="format-bar">
            <label
              v-for="opt in formatOptions"
              :key="opt.value"
              class="format"
              :class="{
                'format--on': mode === opt.value,
                'format--off': opt.disabled,
              }"
            >
              <input
                v-model="format"
                type="radio"
                name="print-format"
                :value="opt.value"
                :disabled="opt.disabled"
              />
              <span class="format__label">{{ opt.label }}</span>
              <span class="format__spec">{{ opt.spec }}</span>
              <span class="format__note">{{ opt.note }}</span>
            </label>
          </div>

          <!-- 小册子参数 -->
          <div v-if="mode === 'booklet'" class="booklet-setup">
            <div class="filter-bar">
              <div class="filter-bar__group">
                <span class="label">封面</span>
                <div class="picker">
                  <button
                    type="button"
                    class="picker__item"
                    :class="{ 'is-active': withCover }"
                    @click="withCover = true"
                  >
                    启用封面
                  </button>
                  <button
                    type="button"
                    class="picker__item"
                    :class="{ 'is-active': !withCover }"
                    @click="withCover = false"
                  >
                    关闭封面
                  </button>
                </div>
                <span class="field__hint">
                  {{
                    withCover
                      ? '首张正面右侧为封面，印有姓名、班级、学校、日期栏与使用建议。'
                      : '不印封面，全部页面均为练习页；第 1 页直接位于首张正面右侧。'
                  }}
                </span>
              </div>

              <div class="filter-bar__group">
                <span class="label">练习页数</span>
                <div class="picker">
                  <button
                    v-for="n in PRACTICE_OPTIONS"
                    :key="n"
                    type="button"
                    class="picker__item"
                    :class="{ 'is-active': practicePages === n }"
                    @click="practicePages = n"
                  >
                    {{ n }} 页
                  </button>
                </div>
                <span class="field__hint">{{
                  practiceOptions.find((o) => o.value === practicePages)?.label
                }}</span>
              </div>

              <div class="filter-bar__group">
                <span class="label">打印面</span>
                <div class="picker">
                  <button
                    type="button"
                    class="picker__item"
                    :class="{ 'is-active': sides === 'double' }"
                    @click="sides = 'double'"
                  >
                    双面打印
                  </button>
                  <button
                    type="button"
                    class="picker__item"
                    :class="{ 'is-active': sides === 'single' }"
                    @click="sides = 'single'"
                  >
                    单面打印
                  </button>
                </div>
                <span class="field__hint">
                  {{
                    sides === 'double'
                      ? '打印机自动双面，一次印完正反面。打印设置里选「短边翻转」。'
                      : '打印机不支持双面时用：先印全部正面，把纸翻面放回纸盒，再印全部反面。'
                  }}
                </span>
              </div>

              <div class="filter-bar__group">
                <span class="label">背面方向</span>
                <label class="check">
                  <input v-model="rotateBack" type="checkbox" />
                  <span>背面旋转 180°</span>
                </label>
                <span class="field__hint">
                  先按默认设置打一张试样：若对折后背面内容上下颠倒，再勾选此项重打。
                </span>
              </div>
            </div>

            <div class="table-wrap" style="margin-top: 20px">
              <table>
                <tbody>
                  <tr v-for="row in bookletSpecs" :key="row.label">
                    <th style="width: 140px">{{ row.label }}</th>
                    <td>{{ row.value }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <!-- 纸张配色 -->
      <section class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>纸张配色</h2>
            <span class="more muted small">主题色、线条颜色、背景色互相独立</span>
          </div>

          <div class="palette-panel">
            <div class="palette-row">
              <span class="palette-row__label">主题色</span>
              <div class="swatches" role="group" aria-label="主题色">
                <button
                  v-for="c in paperThemes"
                  :key="c.id"
                  type="button"
                  class="swatch"
                  :class="{ 'is-active': themeId === c.id }"
                  :aria-pressed="themeId === c.id"
                  @click="themeId = c.id"
                >
                  <span class="swatch__chip" :style="{ background: c.value }"></span>
                  <span>{{ c.name }}</span>
                </button>
              </div>
              <span class="field__hint">
                用于标题、表头文字、读书记录卡与应用题标签、奖状与小册子封面的强调元素。
              </span>
            </div>

            <div class="palette-row">
              <span class="palette-row__label">线条颜色</span>
              <div class="swatches" role="group" aria-label="线条颜色">
                <button
                  v-for="c in paperLines"
                  :key="c.id"
                  type="button"
                  class="swatch"
                  :class="{ 'is-active': lineId === c.id }"
                  :aria-pressed="lineId === c.id"
                  @click="lineId = c.id"
                >
                  <span
                    class="swatch__chip swatch__chip--line"
                    :style="{
                      background: `repeating-linear-gradient(to bottom, #ffffff 0 3px, ${c.line} 3px 4px)`,
                    }"
                  ></span>
                  <span>{{ c.name }}</span>
                </button>
              </div>
              <span class="field__hint">
                用于所有格线、横线、表格边框与钟面刻度；虚线定位线自动使用同色系浅一档。
              </span>
            </div>

            <div class="palette-row">
              <span class="palette-row__label">背景色</span>
              <div class="swatches" role="group" aria-label="纸张背景色">
                <button
                  v-for="c in paperBackgrounds"
                  :key="c.id"
                  type="button"
                  class="swatch"
                  :class="{ 'is-active': bgId === c.id }"
                  :aria-pressed="bgId === c.id"
                  @click="bgId = c.id"
                >
                  <span
                    class="swatch__chip swatch__chip--square"
                    :style="{ background: c.value }"
                  ></span>
                  <span>{{ c.name }}</span>
                </button>
              </div>
              <span class="field__hint">
                与主题色单独选择，提供粉彩纸色；打印时保留底色，选浅色纸色还能少用墨。
              </span>
            </div>

            <div class="palette-foot">
              <button
                type="button"
                class="btn btn--quiet"
                :disabled="plainPalette"
                @click="resetPalette"
              >
                恢复默认配色
              </button>
              <span class="field__hint">
                当前：{{ resolvedPalette.theme.name }} / {{ resolvedPalette.line.name }} /
                {{ resolvedPalette.bg.name }}。配色会随历史记录保存，下次可从历史记录直接复打成同款。
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- 纸张规格 -->
      <section class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>纸张规格</h2>
            <span class="more muted small">打印前请确认</span>
          </div>
          <div class="table-wrap">
            <table>
              <tbody>
                <tr>
                  <th>学科</th>
                  <td>{{ template.subjectName }}</td>
                  <th>适用年级</th>
                  <td>{{ template.grades }} 年级</td>
                </tr>
                <tr>
                  <th>用途</th>
                  <td>{{ template.scene }}</td>
                  <th>纸张方向</th>
                  <td>A4 {{ template.orientation }}</td>
                </tr>
                <tr>
                  <th>格距规格</th>
                  <td colspan="3">{{ template.cellSpec }}</td>
                </tr>
                <tr>
                  <th>容量</th>
                  <td colspan="3">{{ template.capacity }}</td>
                </tr>
                <tr>
                  <th>包含</th>
                  <td colspan="3">{{ template.includes.join('、') }}</td>
                </tr>
                <tr>
                  <th>使用建议</th>
                  <td colspan="3">{{ template.notes }}</td>
                </tr>
                <tr>
                  <th>打印设置</th>
                  <td colspan="3">{{ printTips.join('；') }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- 预览 -->
      <section class="section">
        <div class="wrap">
          <div class="section-head no-print">
            <h2>{{ mode === 'booklet' ? '拼版预览' : '纸张预览' }}</h2>
            <span class="more muted small">
              {{
                mode === 'booklet'
                  ? `按 A4 横向真实尺寸渲染，共 ${booklet.sheetCount} 张印张`
                  : '按 A4 真实尺寸渲染，下方即为打印效果'
              }}
            </span>
          </div>

          <!-- A4 单页 -->
          <div v-if="mode === 'a4'" class="paper-scroll">
            <PaperSheet :template="template" :page="1" :palette="paperPalette" />
          </div>

          <!-- 小册子印张 -->
          <div
            v-else
            v-drag-scroll
            class="imposition-scroll"
            :class="`imposition-scroll--${printBatch}`"
          >
            <BookletSheet
              v-for="sheet in booklet.sheets"
              :key="`${sheet.index}-front`"
              :template="template"
              :layout="bookletLayoutOf"
              :booklet="booklet"
              :sheet="sheet"
              side="front"
              :capacity="capacityText"
              :palette="paperPalette"
            />
            <BookletSheet
              v-for="sheet in booklet.sheets"
              :key="`${sheet.index}-back`"
              :template="template"
              :layout="bookletLayoutOf"
              :booklet="booklet"
              :sheet="sheet"
              side="back"
              :capacity="capacityText"
              :rotate="rotateBack"
              :palette="paperPalette"
            />
          </div>

          <div class="notice no-print" style="margin-top: 24px">
            <p style="margin-bottom: 6px"><strong>打印要点</strong></p>
            <ul class="plain-list">
              <li v-for="tip in printTips" :key="tip">{{ tip }}</li>
            </ul>
          </div>
        </div>
      </section>

      <section v-if="related.length" class="section no-print">
        <div class="wrap">
          <div class="section-head">
            <h2>同类用纸</h2>
            <RouterLink to="/templates" class="more">查看全部</RouterLink>
          </div>
          <div class="grid grid-2">
            <RouterLink
              v-for="t in related"
              :key="t.id"
              :to="`/templates/${t.id}`"
              class="card card--link"
            >
              <div class="card__meta">{{ t.subjectName }} · {{ t.grades }} 年级</div>
              <h3 class="card__title">{{ t.name }}</h3>
              <p class="card__body">{{ t.capacity }}</p>
            </RouterLink>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
