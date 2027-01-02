// 模板库用纸配色：主题色 / 线条颜色 / 纸张背景色，三者互相独立。
// 选中的色卡由 PaperSheet（及小册子封面 BookletCover）写到 .paper 根元素的内联 CSS 变量：
//   --paper-theme      主题色：标题、表头文字、读书记录卡标签、奖状边框与标题、小册子封面强调
//   --paper-line       线条颜色：所有格线、横线、表格边框、钟面刻度
//   --paper-line-soft  同色系浅一档：虚线定位线、点状辅助线
//   --paper-bg         纸张背景色：与主题色单独控制，由色卡选择（粉彩纸色）
// 模板库工作台读取 URL 参数 theme / line / bg（色卡 id）直达指定配色。

export const paperThemes = [
  { id: 'ink', name: '墨黑', value: '#1b1a17' },
  { id: 'cinnabar', name: '朱砂红', value: '#c8442c' },
  { id: 'amber', name: '琥珀橙', value: '#c96a1e' },
  { id: 'gold', name: '藤黄', value: '#b5861c' },
  { id: 'pine', name: '松绿', value: '#2e7d5b' },
  { id: 'indigo', name: '靛蓝', value: '#2f5d8a' },
  { id: 'violet', name: '紫棠', value: '#6b4a8a' },
  { id: 'rose', name: '绛粉', value: '#b83a6b' },
]

export const paperLines = [
  { id: 'gray', name: '标准灰', line: '#8f8f8f', soft: '#b9b9b9' },
  { id: 'pencil', name: '铅笔黑', line: '#2b2b2b', soft: '#6b6b6b' },
  { id: 'green', name: '护眼绿', line: '#d4e8dc', soft: '#e9f4ee' },
  { id: 'blue', name: '晴空蓝', line: '#cfe0ee', soft: '#e4eef7' },
  { id: 'sand', name: '暖沙黄', line: '#e2d3b4', soft: '#f0e6d2' },
  { id: 'brown', name: '牛皮棕', line: '#c9b08f', soft: '#e0d0b8' },
  { id: 'pink', name: '樱粉', line: '#f0d4d4', soft: '#f8e8e8' },
]

export const paperBackgrounds = [
  { id: 'white', name: '纯白', value: '#ffffff' },
  { id: 'cream', name: '米黄', value: '#fdf6e3' },
  { id: 'mint', name: '淡绿', value: '#eaf5ec' },
  { id: 'sky', name: '淡蓝', value: '#eaf2fb' },
  { id: 'blush', name: '淡粉', value: '#fbf0f0' },
  { id: 'lavender', name: '淡紫', value: '#f3effa' },
  { id: 'mist', name: '浅灰', value: '#f4f4f2' },
  { id: 'kraft', name: '牛皮', value: '#f1e5cf' },
]

export const defaultPalette = { theme: 'ink', line: 'gray', bg: 'white' }

// 色卡 id 不存在（链接手改、旧记录）时回退到默认色卡，保证渲染永不缺色
function pick(list, id, fallbackId) {
  return list.find((c) => c.id === id) || list.find((c) => c.id === fallbackId) || list[0]
}

export function resolvePalette(input = {}) {
  return {
    theme: pick(paperThemes, input.theme, defaultPalette.theme),
    line: pick(paperLines, input.line, defaultPalette.line),
    bg: pick(paperBackgrounds, input.bg, defaultPalette.bg),
  }
}

// 写到 .paper 根元素的内联样式（Vue :style 对象）
export function paletteVars(input) {
  const { theme, line, bg } = resolvePalette(input)
  return {
    '--paper-theme': theme.value,
    '--paper-line': line.line,
    '--paper-line-soft': line.soft,
    '--paper-bg': bg.value,
  }
}

export function paletteSummary(input) {
  const { theme, line, bg } = resolvePalette(input)
  return `主题色 ${theme.name}、线条 ${line.name}、背景 ${bg.name}`
}

export function isPlainPalette(input) {
  const { theme, line, bg } = resolvePalette(input)
  return (
    theme.id === defaultPalette.theme &&
    line.id === defaultPalette.line &&
    bg.id === defaultPalette.bg
  )
}
