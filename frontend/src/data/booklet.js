// 32 开练习本小册子：单页 122 × 175 mm（常见田格本尺寸）。
//
// 版面推导原则：格距、行高、栏位尺寸与 A4 版式保持一致，只减少每页的行列数量。
// 写字大小不随版式变化，是练习本的基本要求。
//
// 拼版：A4 横向（297 × 210 mm）每张印张并排放 2 页，双面打印后沿中线对折装订。
// 印张页序按骑马钉通例排布：外张正面为「末页 | 封面」，反面为「第 2 页 | 倒数第 2 页」。

export const BOOKLET_PAGE = { w: 122, h: 175 }

// 小册子单页页边距与页脚高度（毫米）。练习页不设页眉，版面全部留给书写。
export const BOOKLET_MARGIN = { x: 9, top: 9, bottom: 8 }
export const BOOKLET_FOOT = 6

// 练习页可用区
export const BOOKLET_USABLE = {
  w: BOOKLET_PAGE.w - BOOKLET_MARGIN.x * 2,
  h: BOOKLET_PAGE.h - BOOKLET_MARGIN.top - BOOKLET_MARGIN.bottom - BOOKLET_FOOT,
}

// 个别用纸可在 template.bookletMargin 指定专属页边距（如大格距字格本）。
export function bookletMarginOf(template) {
  return template?.bookletMargin || BOOKLET_MARGIN
}

export function bookletUsableOf(template) {
  const m = bookletMarginOf(template)
  return {
    w: BOOKLET_PAGE.w - m.x * 2,
    h: BOOKLET_PAGE.h - m.top - m.bottom - BOOKLET_FOOT,
  }
}

// 四线三格：相邻两组四线格之间的间隙（毫米）。
// 同理，上一组第 4 条线与下一组第 1 条线重合会让每组看起来只有 3 条线。
// 间隙取 5 mm：组内 3 段各约 3 mm，组间 5 mm，分组一眼可辨。
export const FOURLINE_GAP = 5

// A4 横向拼版：2 页并排居中，四周留白
export const IMPOSITION = {
  sheet: { w: 297, h: 210 },
  padX: (297 - BOOKLET_PAGE.w * 2) / 2,
  padY: (210 - BOOKLET_PAGE.h) / 2,
}

// 全站模板小册子统一固定 32 页练习页，取消练习页数选择。
// 32 页练习页 + 封面 1 页 = 33 页，补齐到 4 的倍数 = 36 页 = 9 张 A4 印张；无封面时 32 页 = 8 张 A4。
export const PRACTICE_PAGES = 32

// 横向用纸（周计划表、课程表）无法放进纵向 32 开单页，不提供小册子版式
export function bookletSupported(template) {
  return Boolean(template) && template.orientation !== '横向'
}

function scaleWidths(widths, target) {
  const sum = widths.reduce((a, b) => a + b, 0)
  if (!sum) return widths.slice()
  const k = target / sum
  const out = widths.map((w) => Math.round(w * k * 10) / 10)
  const diff = Math.round((target - out.reduce((a, b) => a + b, 0)) * 10) / 10
  out[out.length - 1] = Math.round((out[out.length - 1] + diff) * 10) / 10
  return out
}

// 由 A4 版式推导小册子版式。返回的 layout 结构与 A4 版式相同，可直接交给 PaperSheet 渲染。
export function bookletLayout(template) {
  const L = template.layout
  const usable = bookletUsableOf(template)
  const W = usable.w
  const H = usable.h
  const base = { ...L }

  switch (L.kind) {
    case 'grid': {
      const cols = Math.max(1, Math.floor(W / L.cell))
      const rows = Math.max(1, Math.floor(H / L.cell))
      return { ...base, cols, rows, rowH: L.cell }
    }

    case 'pinyin': {
      // 每格上 pinyinH 四线格 + 下 hanziH 田字格（未指定时同格宽），竖线一整根贯通
      const rowH = L.pinyinH + (L.hanziH ?? L.cell)
      const cols = L.bookletCols ?? Math.max(1, Math.floor(W / L.cell))
      const rows = L.bookletRows ?? Math.max(1, Math.floor(H / rowH))
      return { ...base, cols, rows, rowH }
    }

    case 'ruled':
    case 'fourline':
    case 'wordcopy': {
      // 间隙从 lineH 内部划出（PaperSheet 扣减高度并补 margin），每行占位仍是 lineH
      const rows = Math.max(1, Math.floor(H / L.lineH))
      return { ...base, rows, rowH: L.lineH }
    }

    case 'zici': {
      const rows = Math.max(1, Math.floor(H / L.rowH))
      return { ...base, rows }
    }

    case 'reading': {
      // 摘抄行按比例压缩进小册子页高：每块至少 1 行，总行数收进 (H - 30) / lineH
      const target = Math.max(L.blocks.length, Math.floor((H - 30) / L.lineH))
      const total = L.blocks.reduce((s, b) => s + b.rows, 0)
      let remain = target
      const blocks = L.blocks.map((b, i) => {
        const left = L.blocks.length - i - 1
        const r =
          i === L.blocks.length - 1
            ? Math.max(1, remain)
            : Math.max(1, Math.min(remain - left, Math.round((b.rows / total) * target)))
        remain -= r
        return { ...b, rows: r }
      })
      return { ...base, blocks }
    }

    case 'vertical':
    case 'horizontal':
    case 'oral':
    case 'clock': {
      const bookletCols = Math.floor(L.bookletCols || 0)
      let perRow = bookletCols > 0 ? bookletCols : Math.max(1, Math.floor(W / L.blockW))
      let blockW = L.blockW
      // 模板指定 bookletCols 时按可用区宽均分栏宽（竖式格内 4 条数位栏是 fr 等分，可随栏宽收窄）；
      // 未指定时沿用「压缩不超过 15% 换第二栏」的规则。
      if (bookletCols > 0) {
        blockW = Math.min(L.blockW, Math.floor(W / perRow))
      } else if (perRow < 2 && W / 2 >= L.blockW * 0.85) {
        perRow = 2
        blockW = Math.floor(W / 2)
      }
      const rows = Math.max(1, Math.floor(H / L.blockH))
      return { ...base, perRow, blockW, rows, rowH: L.blockH }
    }

    case 'table': {
      const headH = 8
      const widths = scaleWidths(L.widths, W)
      const rows = Math.max(1, Math.floor((H - headH) / L.rowH))
      return { ...base, widths, rows }
    }

    case 'problem': {
      // 每题实际占位 = 标题行 + 抄题行 + 解题区 + 答句区 + 各段间距。
      // 间距必须与 main.css 的 .p-problem__* 一致，漏算会导致版面溢出。
      const labelH = 5.5
      const gapH = 10
      const fixed = labelH + L.stemLines * L.lineH + L.ansH + gapH
      let rows = Math.max(1, Math.floor(H / (fixed + L.workH)))
      let workH = L.workH
      // 原解题区按 A4 高度设计，放进 32 开常常只够 1 题；压缩解题区到 2 题
      if (rows < 2) {
        rows = 2
        workH = Math.max(18, Math.floor(H / 2) - fixed)
      }
      return { ...base, rows, workH, rowH: fixed + workH }
    }

    default:
      return base
  }
}

// 小册子版式的容量说明
export function bookletCapacity(layout) {
  const L = layout
  switch (L.kind) {
    case 'grid':
      return `每行 ${L.cols} 格，每页 ${L.rows} 行，共 ${L.cols * L.rows} 格`
    case 'pinyin':
      return `每行 ${L.cols} 字，每页 ${L.rows} 行，共 ${L.cols * L.rows} 字`
    case 'ruled':
    case 'fourline':
      return `每页 ${L.rows} 行`
    case 'vertical':
      return `每行 ${L.perRow} 组，每页 ${L.rows} 行，共 ${L.perRow * L.rows} 组`
    case 'horizontal':
      return `每行 ${L.perRow} 栏，每页 ${L.rows} 行，共 ${L.perRow * L.rows} 栏`
    case 'oral':
      return `每行 ${L.perRow} 题，每页 ${L.rows} 行，共 ${L.perRow * L.rows} 题`
    case 'table':
      return `每页 ${L.rows} 行`
    case 'problem':
      return `每页 ${L.rows} 题`
    case 'zici':
      return `每页 ${L.rows} 行，共 ${L.rows * L.cells} 个生字`
    case 'wordcopy':
      return `每页 ${L.rows} 行`
    case 'clock':
      return `每页 ${L.perRow * L.rows} 个钟面`
    case 'reading':
      return `每页 ${L.blocks.reduce((s, b) => s + b.rows, 0)} 行摘抄`
    default:
      return ''
  }
}

// 生成小册子：可选封面 1 页 + 练习页 N 页，总页数补齐到 4 的倍数，再按骑马钉排印张。
//
// 印张 k（从 0 起）的页序：
//   正面 左 = 总页数 - 2k      正面 右 = 2k + 1
//   反面 左 = 2k + 2           反面 右 = 总页数 - 2k - 1
// 对折后第 1 页在封面位置，末页在封底位置。
//
// 关闭封面时首张正面右侧直接是第 1 页练习页，页序与补齐规则不变。
export function buildBooklet({ practicePages = PRACTICE_PAGES, withCover = true } = {}) {
  const practice = Math.max(1, Math.floor(Number(practicePages) || 0))
  const cover = withCover ? 1 : 0
  const rawTotal = practice + cover
  const total = Math.ceil(rawTotal / 4) * 4
  const pad = total - rawTotal

  const pages = []
  if (cover) pages.push({ no: 1, type: 'cover', padded: false })
  for (let no = cover + 1; no <= total; no += 1) {
    pages.push({ no, type: 'practice', padded: no > rawTotal })
  }

  const sheetCount = total / 4
  const sheets = []
  for (let k = 0; k < sheetCount; k += 1) {
    sheets.push({
      index: k + 1,
      front: [total - 2 * k, 2 * k + 1],
      back: [2 * k + 2, total - 2 * k - 1],
    })
  }

  return { practice, cover, pad, rawTotal, total, sheetCount, pages, sheets }
}

// 按页号取页描述
export function pageOf(booklet, no) {
  return booklet.pages.find((p) => p.no === Number(no)) || null
}

// 某页是否有实际内容：封面与有练习数据的页为 true，补齐到 4 的倍数产生的空白页为 false。
// 补齐页数仍保留（骑马钉拼版要求总页数为 4 的倍数、页序不能错位），但预览与打印时不显示其内容。
export function bookletPageHasContent(booklet, no) {
  const p = pageOf(booklet, no)
  return Boolean(p) && !p.padded
}

// 某张印张（正面 + 反面共 4 个页位）是否至少有一个有内容的页。
// 整张都无内容时可以从预览 / 打印里略去，避免印出纯空白的「第 3 页 | 第 4 页」那张纸。
export function bookletSheetHasContent(booklet, sheet) {
  const nos = [...(sheet.front || []), ...(sheet.back || [])]
  return nos.some((no) => bookletPageHasContent(booklet, no))
}
