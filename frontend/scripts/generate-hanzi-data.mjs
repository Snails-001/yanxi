// 生成汉字书写练习用的数据：
//   1) public/hanzi-data/<汉字>.json —— 该字的拼音与笔顺笔画轮廓（SVG path，按书写顺序），页面按需加载；
//   2) src/data/hanzi-pinyin.js     —— 收录范围内全部汉字的拼音表，随包同步加载；
//   3) public/hanzi-data/ARPHICPL.TXT —— 笔顺轮廓数据来源（Make Me a Hanzi / hanzi-writer-data）的授权文本。
//
// 收录范围：hanzi-writer-data 中「有笔画数据且能取到有效拼音」的全部汉字（约 9500 字，含 3500 常用字），
// 不再只限一级字表 —— 之前用户输入「韦」等字会提示「未收录笔顺」，扩充后不再出现。
// 拼音取不到（pinyin-pro 原样返回汉字）或笔画缺失的字跳过，页面仍回退为「未收录笔顺，按整字描红」。
//
// 用法（只需在升级数据源时重跑）：
//   npm pack hanzi-writer-data@2.0.1 && tar -xzf hanzi-writer-data-2.0.1.tgz
//   node scripts/generate-hanzi-data.mjs .tmp-hanzi/package
// 参数：数据源目录（即解包出来的 hanzi-writer-data 目录，里面是 <汉字>.json）。
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pinyin } from 'pinyin-pro'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const srcDir = process.argv[2] ? resolve(process.cwd(), process.argv[2]) : join(root, '.tmp-hanzi', 'package')
if (!existsSync(srcDir)) {
  console.error(`找不到笔顺数据目录：${srcDir}`)
  process.exit(1)
}

// 少量多音字按小学常用读音覆盖（单字默认取最常用读音，个别语气词/助词需固定）
const PINYIN_OVERRIDES = {
  了: 'le',
}

const hanRe = /\p{Script=Han}/u
// 有效拼音：纯拼音字母（含 ü / 声调字母），pinyin-pro 对无读音的字会原样返回该汉字
const pinyinRe = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/

const outDir = join(root, 'public', 'hanzi-data')
mkdirSync(outDir, { recursive: true })

const pinyinMap = {}
const strokeCount = {}
let written = 0
const skippedNoStroke = []
const skippedNoPinyin = []
const files = readdirSync(srcDir).filter((f) => f.endsWith('.json'))
for (const file of files) {
  const ch = file.slice(0, -5)
  if (Array.from(ch).length !== 1 || !hanRe.test(ch)) continue
  const raw = join(srcDir, file)
  let data
  try {
    data = JSON.parse(readFileSync(raw, 'utf8'))
  } catch {
    skippedNoStroke.push(ch)
    continue
  }
  if (!Array.isArray(data.strokes) || !data.strokes.length) {
    skippedNoStroke.push(ch)
    continue
  }
  const py = PINYIN_OVERRIDES[ch] || pinyin(ch, { toneType: 'symbol' })
  if (!pinyinRe.test(py)) {
    skippedNoPinyin.push(ch)
    continue
  }
  pinyinMap[ch] = py
  strokeCount[ch] = data.strokes.length
  // 只保留页面用得到的字段：拼音与按笔顺排列的笔画轮廓
  writeFileSync(join(outDir, `${ch}.json`), JSON.stringify({ p: py, s: data.strokes }), 'utf8')
  written += 1
}

const licenseSrc = join(srcDir, 'ARPHICPL.TXT')
if (existsSync(licenseSrc)) copyFileSync(licenseSrc, join(outDir, 'ARPHICPL.TXT'))

// 拼音表与笔画数表：脚本生成，勿手改（升级数据源后重跑本脚本）
const pinyinModule = `// 本文件由 scripts/generate-hanzi-data.mjs 自动生成，请勿手改。
// 收录 hanzi-writer-data 中有笔画数据且有有效拼音的全部汉字（${Object.keys(pinyinMap).length} 字）：
//   HANZI_PINYIN        汉字 → 带声调拼音（页面即时显示拼音，无需等待笔顺数据请求）
//   HANZI_STROKE_COUNT  汉字 → 笔画数（分页时确定「按笔顺」题型的字块高度，同步可用）
export const HANZI_PINYIN = ${JSON.stringify(pinyinMap)}

export const HANZI_STROKE_COUNT = ${JSON.stringify(strokeCount)}
`
writeFileSync(join(root, 'src', 'data', 'hanzi-pinyin.js'), pinyinModule, 'utf8')

console.log(`汉字笔顺数据：写入 ${written} 字 → public/hanzi-data/`)
if (skippedNoStroke.length) console.log(`缺笔画数据跳过 ${skippedNoStroke.length} 字：${skippedNoStroke.slice(0, 20).join('')}${skippedNoStroke.length > 20 ? '…' : ''}`)
if (skippedNoPinyin.length) console.log(`取不到有效拼音跳过 ${skippedNoPinyin.length} 字：${skippedNoPinyin.slice(0, 40).join('')}${skippedNoPinyin.length > 40 ? '…' : ''}`)
console.log(`拼音表：src/data/hanzi-pinyin.js（${Object.keys(pinyinMap).length} 字）`)
