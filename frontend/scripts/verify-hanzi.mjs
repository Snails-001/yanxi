// 校验语文专项练习「汉字书写 / 看拼音写词」：数据（拼音 / 笔画数 / 笔顺字形）、拼音声调转换、
// 空格分词、五种汉字题型与看拼音写词（一个词一组括号 × 两种版式的流式排行与分页）。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  HANZI_CELL,
  HANZI_LINE,
  HANZI_PINYIN_H,
  HANZI_GUIDE_CELL,
  HANZI_BOOKLET_USABLE,
  HANZI_LABEL_H,
  HANZI_BLOCK_GAP,
  HANZI_DEFAULT_CONTENT,
  PINYIN_WORD_DEFAULT_CONTENT,
  PINYIN_FONT,
  PINYIN_SIZE_RATIO,
  pinyinDisplay,
  hanziTypes,
  hanziFormats,
  parseHanziContent,
  hanziPinyinOf,
  hanziStrokeCount,
  hanziLayout,
  isBlockType,
  isPinyinWordType,
  blockLines,
  blockHeight,
  padStepLine,
  blockFillerRowCount,
  stepLinesOf,
  pinyinWordWidth,
  packPinyinRows,
  blankGroupPlan,
  defaultHanziContent,
  buildHanziDoc,
  bookletPracticePage,
  hanziCardBody,
  hanziCoverMeta,
  HANZI_PINYIN,
  HANZI_STROKE_COUNT,
  parsePinyinContent,
  groupPinyinWords,
  splitPageSegments,
} from '../src/data/hanzi-practice.js'
import { applyToneDigit, addToneMark, stripToneMarks, toneNumberOf } from '../src/data/pinyin-input.js'
import {
  buildBooklet,
  bookletUsableOf,
  bookletPageHasContent,
  bookletSheetHasContent,
} from '../src/data/booklet.js'
import { templates } from '../src/data/templates.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const glyphDir = path.join(root, 'public', 'hanzi-data')
const errors = []
let checks = 0
const ok = (cond, msg) => {
  checks += 1
  if (!cond) errors.push(msg)
}

// ---------- 1. 字形与注音数据 ----------
// 收录范围：hanzi-writer-data 中有笔画数据且有有效拼音的全部汉字（约 9500 字）；
// 另核对 3500 常用字（一级字表）必须全部覆盖。
const levelPath = path.join(__dirname, 'data', 'hanzi-level1.txt')
const levelChars = fs.readFileSync(levelPath, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
ok(levelChars.length === 3500, `一级字表应为 3500 字，实际 ${levelChars.length}`)
ok(new Set(levelChars).size === levelChars.length, '一级字表存在重复字')

const glyphFiles = fs.readdirSync(glyphDir).filter((f) => f.endsWith('.json')).sort()
ok(glyphFiles.length >= 9000, `字形数据应覆盖 9000 字以上，实际 ${glyphFiles.length}`)
ok(fs.existsSync(path.join(glyphDir, 'ARPHICPL.TXT')), '缺少 Arphic 授权文件 ARPHICPL.TXT')

const glyphChars = glyphFiles.map((f) => f.slice(0, -5))
ok(glyphChars.every((ch) => Array.from(ch).length === 1), '字形文件名应全部为单字')
const glyphSet = new Set(glyphChars)
const pinyinKeys = Object.keys(HANZI_PINYIN)
ok(new Set(pinyinKeys).size === pinyinKeys.length, '拼音表存在重复字')
ok(glyphSet.size === pinyinKeys.length, `字形文件与拼音表字数不一致：${glyphChars.length} vs ${pinyinKeys.length}`)
const notInPinyin = glyphChars.filter((ch) => HANZI_PINYIN[ch] === undefined)
ok(notInPinyin.length === 0, `${notInPinyin.length} 个字形缺拼音表条目：${notInPinyin.slice(0, 10).join('')}`)
const notInGlyph = pinyinKeys.filter((ch) => !glyphSet.has(ch))
ok(notInGlyph.length === 0, `${notInGlyph.length} 个拼音表字缺字形文件：${notInGlyph.slice(0, 10).join('')}`)
const levelMissing = levelChars.filter((ch) => !glyphSet.has(ch))
ok(levelMissing.length === 0, `一级字表缺字形 ${levelMissing.length} 字：${levelMissing.slice(0, 20).join('')}`)

const strokeRe = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\-+\s]+$/
let missingPinyin = 0
let missingStroke = 0
for (const ch of glyphChars) {
  const file = path.join(glyphDir, `${ch}.json`)
  let data
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (e) {
    ok(false, `字形 JSON 解析失败：${ch} ${e.message}`)
    continue
  }
  ok(Array.isArray(data.s) && data.s.length > 0, `字形缺少笔画路径：${ch}`)
  ok(typeof data.p === 'string' && data.p.length > 0, `字形缺少拼音字段：${ch}`)
  ok(data.p === HANZI_PINYIN[ch], `字形内拼音与拼音表不一致：${ch} ${data.p} vs ${HANZI_PINYIN[ch]}`)
  for (const d of data.s) ok(typeof d === 'string' && strokeRe.test(d), `笔画路径非法：${ch}`)
  ok(HANZI_STROKE_COUNT[ch] === data.s.length, `笔画数不一致：${ch} 表 ${HANZI_STROKE_COUNT[ch]} vs 数据 ${data.s.length}`)
  const py = HANZI_PINYIN[ch]
  if (!py) missingPinyin += 1
  else ok(/^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/.test(py), `拼音非法：${ch} ${py}`)
  if (!HANZI_STROKE_COUNT[ch]) missingStroke += 1
}
ok(missingPinyin === 0, `${missingPinyin} 字缺拼音`)
ok(missingStroke === 0, `${missingStroke} 字缺笔画数`)
ok(pinyinKeys.length >= 9000, `拼音表应 9000 字以上，实际 ${pinyinKeys.length}`)
ok(HANZI_PINYIN['了'] === 'le', '多音字覆盖失效：了 → le')
ok(HANZI_PINYIN['韦'] === 'wéi', '扩充覆盖失效：韦 → ' + HANZI_PINYIN['韦'])
ok(hanziPinyinOf('天') === 'tiān', `注音示例失效：天 → ${hanziPinyinOf('天')}`)
ok(hanziStrokeCount('天') === 4, `笔画数示例失效：天 → ${hanziStrokeCount('天')}`)
ok(hanziStrokeCount('韦') === 4, `扩充笔画数示例失效：韦 → ${hanziStrokeCount('韦')}`)
ok(hanziPinyinOf('A') === '' && hanziStrokeCount('A') === 0, '非汉字应返回空')
ok(fs.readdirSync(glyphDir).every((f) => f.endsWith('.json') || f === 'ARPHICPL.TXT'), 'hanzi-data 目录存在多余文件')

// ---------- 2. 自定义内容解析 ----------
ok(parseHanziContent('天地人，你我他。').join('') === '天地人你我他', '应去掉标点')
ok(parseHanziContent('天 天abc123地\t人\n天').join('') === '天天地人天', '应保留重复汉字、去字母数字与空白、保序')
ok(parseHanziContent('').length === 0 && parseHanziContent(null).length === 0, '空输入应返回空数组')
ok(parseHanziContent('，。！？ 123 abc').length === 0, '纯非汉字应返回空数组')
ok(parseHanziContent('（天）[地]「人」').join('') === '天地人', '全角括号应忽略')
ok(HANZI_DEFAULT_CONTENT.length >= 10 && parseHanziContent(HANZI_DEFAULT_CONTENT).length > 0, '默认内容异常')
ok(new Set(parseHanziContent(HANZI_DEFAULT_CONTENT)).size === parseHanziContent(HANZI_DEFAULT_CONTENT).length, '默认内容有重复字')

// ---------- 3. 版面参数 ----------
const typeValues = hanziTypes.map((t) => t.value)
const formatValues = hanziFormats.map((f) => f.value)
ok(
  typeValues.join(',') === 'zitie,bishun,miaohong-bishun,miaohong-pinyin,pinyin-write,pinyin-word',
  '题型顺序或取值不符'
)
ok(formatValues.join(',') === 'a4,booklet', '版式取值不符')
ok(hanziTypes[hanziTypes.length - 1].value === 'pinyin-word' && hanziTypes[hanziTypes.length - 1].label === '看拼音写词', '应新增「看拼音写词」题型')
ok(hanziTypes[hanziTypes.length - 1].desc.includes('空格'), '看拼音写词说明应写明按空格分词')
ok(isPinyinWordType('pinyin-word') && !isPinyinWordType('zitie') && !isBlockType('pinyin-word'), '看拼音写词类型判断错误')

// 格子参数同模板库「田字格本 / 拼音田字格本」：田字格 14 mm、拼音四线格 8 mm、小册子用同一套 bookletMargin
const tianziTpl = templates.find((t) => t.id === 'tianzi-book')
const pinyinTpl = templates.find((t) => t.id === 'pinyin-book')
ok(HANZI_CELL === 14 && HANZI_CELL === tianziTpl.layout.cell, `田字格边长应引用模板库田字格本（14 mm），实际 ${HANZI_CELL}`)
ok(
  HANZI_PINYIN_H === 8 && HANZI_PINYIN_H === pinyinTpl.layout.pinyinH && pinyinTpl.layout.hanziH === HANZI_CELL,
  `拼音四线格高度应引用模板库拼音田字格本（8 mm + 14 mm 田字格），实际 ${HANZI_PINYIN_H}`
)
ok(HANZI_GUIDE_CELL === HANZI_CELL, `示范格应与田字格同为 ${HANZI_CELL} mm`)

// 拼音书写规范：单层 ɑ / ɡ（带调 a 用组合调号）、字号随四线格高（x-height 占满中格）
ok(pinyinDisplay('tiān') === 'ti\u0251\u0304n', `带声调的 a 应显示为 ɑ + 组合调号，实际 ${JSON.stringify(pinyinDisplay('tiān'))}`)
ok(pinyinDisplay('guǒ') === '\u0261uǒ', `g 应显示为单层 ɡ，实际 ${JSON.stringify(pinyinDisplay('guǒ'))}`)
ok(pinyinDisplay('zhuāng') === 'zhu\u0251\u0304ng'.replace('g', '\u0261'), 'zhuāng 应转为单层 ɑ / ɡ')
ok(pinyinDisplay('lǜ') === 'lǜ' && pinyinDisplay('nǐ') === 'nǐ', '不含 a / g 的拼音不应被改动')
ok(pinyinDisplay(pinyinDisplay('tiān')) === pinyinDisplay('tiān'), 'pinyinDisplay 应幂等')
ok(pinyinDisplay('') === '' && pinyinDisplay(null) === '', '空输入应返回空串')
ok(!/[ag]/.test(pinyinDisplay('tiān dì rén gāo kāi')), '显示用拼音不应残留双层印刷体 a / g')
ok(PINYIN_SIZE_RATIO === 0.66 && PINYIN_SIZE_RATIO > 0.6 && PINYIN_SIZE_RATIO < 0.72, `拼音字号比例应为四线格高的 0.66，实际 ${PINYIN_SIZE_RATIO}`)
ok(/Segoe UI/.test(PINYIN_FONT) && /Arial/.test(PINYIN_FONT), '拼音字体栈应首选含单层 ɑ / ɡ 的 Segoe UI / Arial')
ok(
  HANZI_BOOKLET_USABLE.w === bookletUsableOf(tianziTpl).w &&
    HANZI_BOOKLET_USABLE.h === bookletUsableOf(tianziTpl).h &&
    HANZI_BOOKLET_USABLE.w === bookletUsableOf(pinyinTpl).w &&
    HANZI_BOOKLET_USABLE.h === bookletUsableOf(pinyinTpl).h,
  `小册子可用区应与模板库田字格本 / 拼音田字格本一致：${HANZI_BOOKLET_USABLE.w}×${HANZI_BOOKLET_USABLE.h}`
)
ok(HANZI_BOOKLET_USABLE.w === 113 && HANZI_BOOKLET_USABLE.h === 155, `小册子可用区应为 113 × 155 mm，实际 ${HANZI_BOOKLET_USABLE.w}×${HANZI_BOOKLET_USABLE.h}`)
// 期望容量：14 mm 田字格（汉字类题型），拼音田字格 = 8 mm 四线格 + 14 mm 田字格
const expect = {
  a4: { contentW: 186, bodyH: 250, cols: 13, guideCols: 13, rows: 17, pyRows: 11 },
  booklet: { contentW: HANZI_BOOKLET_USABLE.w, bodyH: HANZI_BOOKLET_USABLE.h, cols: 8, guideCols: 8, rows: 11, pyRows: 7 },
}
const baseTypeValues = typeValues.filter((t) => t !== 'pinyin-word')
for (const format of formatValues) {
  for (const type of baseTypeValues) {
    const L = hanziLayout(format, type)
    const E = expect[format]
    const tag = `版面 ${format}/${type}`
    ok(L.cols === E.cols, `${tag} 列数 ${L.cols} 应为 ${E.cols}`)
    ok(L.guideCols === E.guideCols, `${tag} 示范格列数 ${L.guideCols} 应为 ${E.guideCols}`)
    const pinyin = type === 'miaohong-pinyin' || type === 'pinyin-write'
    ok(L.pinyin === pinyin, `${tag} 拼音格标记错误`)
    ok(L.rowH === (pinyin ? HANZI_PINYIN_H + HANZI_CELL : HANZI_CELL), `${tag} 行高错误`)
    ok(L.rows === (pinyin ? E.pyRows : E.rows), `${tag} 行数 ${L.rows} 应为 ${pinyin ? E.pyRows : E.rows}`)
    ok(L.gridW <= E.contentW && L.gridW === L.cols * HANZI_CELL, `${tag} 田字格总宽越界`)
    ok(L.guideW <= E.contentW && L.guideW === L.guideCols * HANZI_GUIDE_CELL, `${tag} 示范格总宽越界`)
    // 笔顺示范行与整字描红行同宽同列（14 mm × cols）：不能再出现 10 mm 小格行与田字格行
    // 宽度不等、行内居中导致左右错位的现象
    ok(L.guideCols === L.cols && L.guideW === L.gridW, `${tag} 示范行与描红行应同宽同列`)
    // 字块宽度 = 格子行宽 + 0.3 mm 左边框（行在块内左对齐贴合）
    const expectBlockW = L.gridW + HANZI_LINE
    ok(L.blockW === expectBlockW, `${tag} 字块宽度 ${L.blockW} 应为 ${expectBlockW}`)
    ok(type !== 'miaohong-bishun' || (L.blockW >= L.gridW && L.blockW >= L.guideW), `${tag} 字块应容纳田字格行与示范格行`)
    // 整行宽度（格子 + 左边框）必须留在版心内
    ok(L.blockW <= E.contentW, `${tag} 字块超出正文区（会被 overflow: hidden 裁边）`)
    ok(L.rows * L.rowH <= E.bodyH, `${tag} 行式总高越界`)
    ok(L.cols * HANZI_CELL > E.contentW - HANZI_CELL, `${tag} 列数未用足版心`)
    ok(E.bodyH - L.rows * L.rowH < L.rowH, `${tag} 行数未用足版心`)
  }
}

// 说明卡写明格子尺寸（与模板库一致）
{
  const cardZ = hanziCardBody(buildHanziDoc({ type: 'zitie', content: '天', format: 'a4' }))
  const cardP = hanziCardBody(buildHanziDoc({ type: 'pinyin-write', content: '天', format: 'a4' }))
  ok(cardZ.includes('14 mm 田字格'), `说明卡应写明 14 mm 田字格：${cardZ}`)
  ok(cardP.includes('8 mm 拼音格 + 14 mm 田字格'), `说明卡应写明 8 mm 拼音格 + 14 mm 田字格：${cardP}`)
}

// ---------- 4. 笔顺分行与字块高度 ----------
for (const steps of [1, 2, 3, 5, 8, 10, 11, 12, 15, 16, 20, 25]) {
  for (const per of [8, 10, 15, 18]) {
    const lines = stepLinesOf(steps, per)
    const flat = lines.flat()
    ok(flat.length === steps && flat.every((v, i) => v === i + 1), `笔顺分行顺序错误 steps=${steps} per=${per}`)
    ok(lines.length === Math.ceil(steps / per), `笔顺分行数错误 steps=${steps} per=${per}`)
    ok(lines.every((l) => l.length > 0 && l.length <= per), `笔顺行长度越界 steps=${steps} per=${per}`)
  }
}
ok(isBlockType('bishun') && isBlockType('miaohong-bishun') && !isBlockType('zitie'), '字块题型判断错误')

// 笔顺行补空白格：每行补到整行（per 格），补入 0 不带序号，原有序号不变
for (const per of [8, 10, 15, 18]) {
  for (const steps of [1, 2, 4, 5, 8, 10, 11, 15, 16, 20]) {
    const lines = stepLinesOf(steps, per).map((line) => padStepLine(line, per))
    ok(lines.every((l) => l.length === per), `笔顺行未补满整行 steps=${steps} per=${per}`)
    ok(
      lines.flat().filter((v) => v > 0).join(',') === Array.from({ length: steps }, (_, i) => i + 1).join(','),
      `笔顺行补空后序号错误 steps=${steps} per=${per}`
    )
    lines.forEach((l, li) => {
      const firstZero = l.indexOf(0)
      ok(firstZero === -1 || l.slice(firstZero).every((v) => v === 0), `补空格应在行尾 steps=${steps} per=${per} 行 ${li + 1}`)
    })
  }
}
ok(padStepLine([1, 2, 3], 5).join(',') === '1,2,3,0,0', 'padStepLine 基本补空错误')
ok(padStepLine([], 4).join(',') === '0,0,0,0', 'padStepLine 空行应补满空白格')
ok(padStepLine([1, 2], 0).join(',') === '1,2' && padStepLine([1, 2], 2).join(',') === '1,2', 'padStepLine 边界处理错误')

for (const format of formatValues) {
  for (const type of ['bishun', 'miaohong-bishun']) {
    const L = hanziLayout(format, type)
    const cellH = type === 'bishun' ? HANZI_CELL : HANZI_GUIDE_CELL
    const per = type === 'bishun' ? L.cols : L.guideCols
    for (const steps of [1, 4, 9, 10, 11, 13, 16, 20]) {
      const lines = blockLines(type, steps, L)
      ok(lines === Math.ceil(steps / per), `字块行数 ${format}/${type}/${steps} 得 ${lines}`)
      const expectH =
        HANZI_LABEL_H + lines * cellH + (type === 'miaohong-bishun' ? HANZI_CELL : 0) + HANZI_BLOCK_GAP
      ok(blockHeight(type, steps, L) === expectH, `字块高度 ${format}/${type}/${steps} 得 ${blockHeight(type, steps, L)} 应 ${expectH}`)
      ok(blockHeight(type, steps, L) <= L.bodyH, `单字块 ${format}/${type}/${steps} 超过一页高度`)
    }
  }
}

// ---------- 5. 分页 ----------
const longContent = levelChars.slice(0, 120).join('')
const docs = []
for (const format of formatValues) {
  for (const type of baseTypeValues) {
    for (const [label, content] of [
      ['默认', HANZI_DEFAULT_CONTENT],
      ['长文', longContent],
      ['单字', '永'],
      ['空', ''],
      ['含杂项', '天地，人 abc 天地！123 你我他'],
    ]) {
      const tag = `分页 ${format}/${type}/${label}`
      const doc = buildHanziDoc({ type, content, format, withCover: true })
      docs.push({ doc, tag })
      const chars = parseHanziContent(content)
      ok(doc.chars.join('') === chars.join(''), `${tag} 字符集不符`)
      ok(doc.type === type && doc.format === format, `${tag} 类型或版式未回填`)
      ok(doc.practice === doc.pages.length, `${tag} 练习页数不符`)
      ok(Array.isArray(doc.pinyinMissing) && Array.isArray(doc.strokeMissing), `${tag} 缺项数组缺失`)
      ok(doc.pinyinMissing.length === 0 && doc.strokeMissing.length === 0, `${tag} 存在缺拼音/缺笔顺字`)
      if (!chars.length) {
        ok(doc.pages.length === 0, `${tag} 空内容不应有页`)
        ok(doc.booklet === null, `${tag} 空内容不应生成小册子`)
        continue
      }
      const L = doc.layout
      const seen = []
      if (isBlockType(type)) {
        doc.pages.forEach((p, pi) => {
          ok(p.rows === undefined && Array.isArray(p.blocks) && p.blocks.length > 0, `${tag} 第 ${pi + 1} 页应为字块页`)
          const sum = p.blocks.reduce((a, b) => a + b.height, 0)
          const single = p.blocks.length === 1 && p.blocks[0].height > L.bodyH
          ok(sum <= L.bodyH || single, `${tag} 第 ${pi + 1} 页字块总高 ${sum} 超过 ${L.bodyH}`)
          if (p.blocks.length > 1) ok(sum <= L.bodyH, `${tag} 第 ${pi + 1} 页溢出`)
          // 字块下方补空白田字格行：补到放不下下一行为止（剩余高度 < 一行），不溢出正文
          const fill = blockFillerRowCount(L, p.blocks)
          if (!single) {
            ok(sum + fill * L.rowH <= L.bodyH + 1e-9, `${tag} 第 ${pi + 1} 页补空行溢出正文`)
            ok(L.bodyH - (sum + fill * L.rowH) < L.rowH, `${tag} 第 ${pi + 1} 页补空后应有剩余不足一行`)
            ok(blockFillerRowCount(L, p.blocks) === fill, `${tag} 第 ${pi + 1} 页补空行数不稳定`)
          } else {
            ok(fill === 0, `${tag} 第 ${pi + 1} 页超页字块不应补空行`)
          }
          ok(L.cols * HANZI_CELL <= L.contentW, `${tag} 补空行田字格总宽越界`)
          if (type === 'bishun') {
            ok(L.guideCols * HANZI_GUIDE_CELL <= L.contentW, `${tag} 示范行总宽越界`)
          }
          p.blocks.forEach((b) => {
            seen.push(b.ch)
            ok(b.ch === chars[seen.length - 1], `${tag} 第 ${b.no} 字顺序或编号错误`)
            ok(b.no === seen.length, `${tag} 字块序号不连续`)
            ok(b.steps === hanziStrokeCount(b.ch), `${tag} 字块笔画数不符 ${b.ch}`)
            ok(b.lines === blockLines(type, b.steps, L), `${tag} 字块行数不符 ${b.ch}`)
            ok(b.height === blockHeight(type, b.steps, L), `${tag} 字块高度不符 ${b.ch}`)
          })
        })
        // 贪心分页：除末页外不应剩余足够空间放下下一页首块
        for (let i = 0; i < doc.pages.length - 1; i += 1) {
          const used = doc.pages[i].blocks.reduce((a, b) => a + b.height, 0)
          const nextFirst = doc.pages[i + 1].blocks[0].height
          ok(used + nextFirst > L.bodyH, `${tag} 第 ${i + 1} 页提前分页`)
        }
      } else {
        doc.pages.forEach((p, pi) => {
          ok(p.blocks === undefined && Array.isArray(p.rows), `${tag} 第 ${pi + 1} 页应为行页`)
          ok(p.rows.length > 0 && p.rows.length <= L.rows, `${tag} 第 ${pi + 1} 页行数越界 ${p.rows.length}`)
          if (pi < doc.pages.length - 1) ok(p.rows.length === L.rows, `${tag} 第 ${pi + 1} 页未排满`)
          ok(p.rows.length * L.rowH <= L.bodyH, `${tag} 第 ${pi + 1} 页行高溢出`)
          p.rows.forEach((r) => {
            seen.push(r.ch)
            ok(r.ch === chars[seen.length - 1], `${tag} 第 ${r.no} 行字序或编号错误`)
            ok(r.no === seen.length, `${tag} 行序号不连续`)
          })
        })
      }
      ok(seen.join('') === chars.join(''), `${tag} 各页合计不等于全部汉字`)
      ok(doc.pages.length === Math.ceil(chars.length / (isBlockType(type) ? 1 : L.rows)) || isBlockType(type), `${tag} 行式页数公式不符`)

      // 小册子
      if (format === 'booklet') {
        const b = doc.booklet
        ok(b !== null && b.practice === doc.practice, `${tag} 小册子练习页数不符`)
        if (b) {
          ok(b.total % 4 === 0, `${tag} 总页数 ${b.total} 不是 4 的倍数`)
          ok(b.total >= b.rawTotal && b.total - b.rawTotal < 4, `${tag} 补齐页数错误`)
          ok(b.pages.length === b.total, `${tag} 页表长度不符`)
          ok(b.pages[0].type === 'cover', `${tag} 开启封面时第 1 页应为封面`)
          ok(b.pages.filter((p) => p.type === 'practice' && !p.padded).length === doc.practice, `${tag} 练习页数量不符`)
          ok(b.sheets.length === b.total / 4, `${tag} 印张数不符`)
          const order = []
          for (const s of b.sheets) {
            ok(s.front.length === 2 && s.back.length === 2, `${tag} 印张 ${s.index} 页数错误`)
            ok(s.front[0] > s.front[1], `${tag} 印张 ${s.index} 正面左页应大于右页`)
            ok(s.back[0] < s.back[1], `${tag} 印张 ${s.index} 反面左页应小于右页`)
            order.push(...s.front, ...s.back)
          }
          ok(order.length === b.total && new Set(order).size === b.total, `${tag} 印张页序缺页或重页`)
          ok(order.every((n) => n >= 1 && n <= b.total), `${tag} 印张页码越界`)
          ok(b.sheets[0].front[1] === 1, `${tag} 首张正面右页应为第 1 页（封面）`)
          ok(b.sheets[0].front[0] === b.total, `${tag} 首张正面左页应为末页`)
          ok(b.sheets[0].back[0] === 2, `${tag} 首张反面左页应为第 2 页`)
          ok(b.sheets[0].back[1] === b.total - 1, `${tag} 首张反面右页应为倒数第 2 页`)
          for (let no = 1; no <= doc.practice; no += 1) {
            const noInBooklet = no + 1
            const { info, page } = bookletPracticePage(b, doc, noInBooklet)
            ok(info && info.type === 'practice' && info.no === noInBooklet, `${tag} 小册子第 ${noInBooklet} 页描述错误`)
            ok(page === doc.pages[no - 1], `${tag} 小册子第 ${noInBooklet} 页未对应第 ${no} 个练习页`)
          }
          const padPage = b.pages.find((p) => p.padded)
          if (b.pad > 0) {
            ok(padPage && bookletPracticePage(b, doc, padPage.no).page === null, `${tag} 补齐页应无练习数据`)
          }
          ok(bookletPracticePage(b, doc, 1).page === null, `${tag} 封面不应有练习数据`)

          // 关闭封面：页序与补齐规则不变，第 1 页即练习首页
          const doc2 = buildHanziDoc({ type, content, format, withCover: false })
          const b2 = doc2.booklet
          ok(b2 && b2.cover === 0, `${tag} 关闭封面失败`)
          if (b2) {
            ok(b2.practice === doc.practice, `${tag} 关闭封面后练习页数变化`)
            ok(b2.total % 4 === 0, `${tag} 关闭封面后总页数不是 4 的倍数`)
            ok(b2.pages[0].type === 'practice' && b2.pages[0].padded === false, `${tag} 关闭封面后第 1 页应为练习页`)
            ok(b2.sheets[0].front[1] === 1, `${tag} 关闭封面首张正面右页应为第 1 页`)
            ok(b2.total - doc.practice === b2.pad, `${tag} 关闭封面补齐页数错误`)
            ok(bookletPracticePage(b2, doc2, 1).page === doc2.pages[0], `${tag} 关闭封面后小册子第 1 页应为练习首页`)
            ok(b2.pages.filter((p) => p.type === 'practice' && !p.padded).length === doc.practice, `${tag} 关闭封面后练习页数不符`)
          }
        }
      } else {
        ok(doc.booklet === null, `${tag} A4 版式不应生成小册子`)
      }

      // 说明与封面文案
      const card = hanziCardBody(doc)
      ok(card.includes('每行') && card.includes('每页') && card.includes(String(chars.length)), `${tag} 说明卡缺容量信息`)
      const cover = hanziCoverMeta(doc)
      ok(cover.title && cover.spec.includes(`${chars.length} 字`) && cover.excerpt.includes('练习内容'), `${tag} 封面文案异常`)
    }
  }
}

// 典型页数核对（默认 22 字）
{
  const n = parseHanziContent(HANZI_DEFAULT_CONTENT).length
  ok(n === 22, `默认内容应 22 字，实际 ${n}`)
  const d = buildHanziDoc({ type: 'zitie', content: HANZI_DEFAULT_CONTENT, format: 'a4' })
  ok(d.practice === 2, `A4 字帖默认 ${n} 字应 2 页，实际 ${d.practice}`)
  const empty = buildHanziDoc({ type: 'zitie', content: '', format: 'a4' })
  ok(empty.practice === 0 && empty.pages.length === 0 && empty.booklet === null, '空内容应 0 页')
  // 字帖每页最多 17 行 = 17 字，第 2 页余 5 行
  ok(d.pages[0].rows.length === 17 && d.pages[1].rows.length === n - 17, 'A4 字帖分页行数错误')
  // 小册子字帖 22 字：每页 11 行 → 2 页，含封面共 3 页 → 补到 4 页
  const db = buildHanziDoc({ type: 'zitie', content: HANZI_DEFAULT_CONTENT, format: 'booklet', withCover: true })
  ok(db.practice === 2 && db.booklet.total === 4 && db.booklet.pad === 1, `小册子字帖默认内容页数错误：${db.practice}/${db.booklet?.total}/${db.booklet?.pad}`)
  const db0 = buildHanziDoc({ type: 'zitie', content: HANZI_DEFAULT_CONTENT, format: 'booklet', withCover: false })
  ok(db0.booklet.total === 4 && db0.booklet.pad === 2, `关闭封面小册子补齐错误：${db0.booklet?.total}/${db0.booklet?.pad}`)
  // 最多 25 画的字在字块题型中独占一页也不报错
  const tall = buildHanziDoc({
    type: 'miaohong-bishun',
    content: '龘',
    format: 'booklet',
  })
  ok(tall.chars.join('') === '龘', '繁体/生僻字应被保留并走兜底')
  ok(tall.practice === 1, `生僻字应 1 页，实际 ${tall.practice}`)
}

// ---------- 6. 看拼音写词：声调数字转换与输入解析 ----------
{
  const toneCases = [
    ['tian', '1', 'tiān'],
    ['di', '4', 'dì'],
    ['lv', '4', 'lǜ'],
    ['lv', '3', 'lǚ'],
    ['nv', '3', 'nǚ'],
    ['liu', '3', 'liǔ'],
    ['gui', '4', 'guì'],
    ['xue', '2', 'xué'],
    ['zhuang', '1', 'zhuāng'],
    ['hao', '3', 'hǎo'],
    ['zhou', '1', 'zhōu'],
    ['xiong', '2', 'xióng'],
    ['jiu', '3', 'jiǔ'],
    ['qiu', '2', 'qiú'],
    ['hui', '4', 'huì'],
    ['yi', '1', 'yī'],
    ['wu', '3', 'wǔ'],
    ['yu', '2', 'yú'],
    ['tian', '', 'tian'],
    ['tian', '0', 'tian'],
    ['tian', '5', 'tian'],
    ['tian', '6', 'tian'],
  ]
  for (const [letters, digit, expectText] of toneCases) {
    ok(applyToneDigit(letters, digit) === expectText, `标调错误：${letters}${digit} 得 ${applyToneDigit(letters, digit)} 应 ${expectText}`)
  }
  ok(applyToneDigit('Tian', '1') === 'tiān', '大写字母应转小写后标调')
  ok(applyToneDigit('lu:', '4') === 'lǜ', 'u: 应视作 ü 并标调')
  ok(applyToneDigit('lü', '4') === 'lǜ', '已带 ü 的拼音应标调')
  ok(addToneMark('liu', 3) === 'liǔ' && addToneMark('gui', 4) === 'guì', 'iu 标 u、ui 标 i')
  ok(addToneMark('tian', 0) === 'tian' && addToneMark('tian', 5) === 'tian', '非 1–4 声不加声调')
  ok(stripToneMarks('tiān kōng lǜ') === 'tian kong lü', '去声调错误')
  ok(toneNumberOf('tiān') === 1 && toneNumberOf('lǜ') === 4 && toneNumberOf('tian') === 0, '声调数字识别错误')

  const p1 = parsePinyinContent('tian1 kong1 da4 di4')
  ok(p1.syllables.map((s) => s.text).join(' ') === 'tiān kōng dà dì', '带数字拼音应自动标调')
  ok(p1.syllables.map((s) => s.tone).join(',') === '1,1,4,4', '声调数字记录错误')
  ok(p1.syllables.map((s) => s.base).join(' ') === 'tian kong da di', '音节 base 错误')
  ok(p1.unrecognized.length === 0, '合法拼音不应有未识别字符')

  const p2 = parsePinyinContent('tian kong da di')
  ok(p2.syllables.map((s) => s.text).join(' ') === 'tian kong da di', '不带数字不应加声调')
  ok(p2.syllables.every((s) => s.tone === 0), '不带数字声调应为 0')

  ok(parsePinyinContent('tian1kong1').syllables.map((s) => s.text).join(' ') === 'tiān kōng', '数字可分隔连写音节')
  ok(parsePinyinContent('tiandi').syllables.map((s) => s.text).join(' ') === 'tian di', '无数字连写应切分音节')
  ok(parsePinyinContent('xuexi').syllables.map((s) => s.text).join(' ') === 'xue xi', '无数字连写应切分音节（xuexi）')
  ok(parsePinyinContent('tiān dì').syllables.map((s) => s.text).join(' ') === 'tiān dì', '已带声调拼音应保留')
  ok(parsePinyinContent('tiān，dì！').syllables.map((s) => s.text).join(' ') === 'tiān dì', '标点应忽略')
  ok(parsePinyinContent('天地').syllables.map((s) => s.text).join(' ') === 'tiān dì', '汉字应自动注音')
  ok(parsePinyinContent('tian1 地').syllables.map((s) => s.text).join(' ') === 'tiān dì', '拼音与汉字可混输')
  ok(parsePinyinContent('lv4 nv3').syllables.map((s) => s.text).join(' ') === 'lǜ nǚ', 'v 应视作 ü 并标调')
  ok(parsePinyinContent('ma5').syllables.map((s) => s.text).join(' ') === 'ma', '轻声 5 不加声调')
  const p3 = parsePinyinContent('天𠀀')
  ok(p3.syllables.map((s) => s.text).join(' ') === 'tiān' && p3.unrecognized.join('') === '𠀀', '未收录汉字应记入 unrecognized')

  // ---- 空格分词：空格（及标点）代表一个词结束，下一组另起一格括号 ----
  const pg1 = parsePinyinContent('tian1kong1 da4di4')
  ok(pg1.syllables.map((s) => s.text).join(' ') === 'tiān kōng dà dì', '连写拼音应自动切出两个音节')
  ok(pg1.groups.length === 2 && pg1.groups.map((g) => g.length).join(',') === '2,2', '空格应分成 2 组，每组 2 个拼音')
  const pg2 = parsePinyinContent('tian1 kong1 da4 di4')
  ok(pg2.groups.length === 4 && pg2.groups.every((g) => g.length === 1), '拼音之间打空格应每音节各占一组')
  const pg3 = parsePinyinContent('tian1kong1da4di4')
  ok(pg3.groups.length === 1 && pg3.groups[0].length === 4, '无空格应全部归为一组')
  const pg4 = parsePinyinContent('xiao3xue2sheng1 tu2shu1guan3 yi1xin1yi1yi4')
  ok(pg4.groups.map((g) => g.length).join(',') === '3,3,4', '空格分词应按 3 / 3 / 4 个拼音分组')
  const pg5 = parsePinyinContent('tiān，dì！')
  ok(pg5.groups.length === 2, '标点也应结束当前词')
  const pg6 = parsePinyinContent('  天 地  ' + '\n' + '你我\t他 ')
  ok(
    pg6.groups.length === 4 &&
      pg6.groups.map((g) => g.length).join(',') === '1,1,2,1' &&
      pg6.groups.map((g) => g[0].text).join(' ') === 'tiān dì nǐ tā',
    '空白符分词与汉字注音错误'
  )
  ok(parsePinyinContent('tian1 地').groups.length === 2, '拼音与汉字混输时按空格分组')
  ok(parsePinyinContent('').groups.length === 0, '空输入应无分组')
  ok(parsePinyinContent('，。！ 123').groups.length === 0, '纯标点数字应无分组')

  // ---- 分组 → 词表（每组一格括号，整词去重） ----
  const g2 = groupPinyinWords(parsePinyinContent('tian1kong1 da4di4 hua1cao3 shu4mu4').groups)
  ok(g2.words.length === 4 && g2.words.every((w) => w.length === 2) && g2.duplicates === 0, '2 个拼音一组分词错误')
  ok(g2.words[0].join(' ') === 'tiān kōng' && g2.words[3].join(' ') === 'shù mù', '分词内容或顺序错误')
  const g3 = groupPinyinWords(parsePinyinContent('xiao3xue2sheng1 xiang4ri4kui2 da4zi4ran2').groups)
  ok(g3.words.length === 3 && g3.words.every((w) => w.length === 3), '3 个拼音一组分词错误')
  const g4 = groupPinyinWords(parsePinyinContent('yi1xin1yi1yi4 hua1hong2liu3lv4').groups)
  ok(g4.words.length === 2 && g4.words.every((w) => w.length === 4), '4 个拼音一组分词错误')
  const gmix = groupPinyinWords(parsePinyinContent('tian1kong1 xiao3xue2sheng1 yi1xin1yi1yi4').groups)
  ok(gmix.words.map((w) => w.length).join(',') === '2,3,4', '同一内容可混排 2 / 3 / 4 个拼音的词')
  const gd = groupPinyinWords(parsePinyinContent('tian1di4 da4di4 tian1di4').groups)
  ok(gd.words.length === 2 && gd.duplicates === 1, '整词去重错误')
  ok(groupPinyinWords([]).words.length === 0 && groupPinyinWords(null).words.length === 0, '空分组应返回空词表')
  ok(groupPinyinWords(['tiān kōng', 'dà dì']).words.length === 2, '字符串数组分组应兼容')
  ok(parsePinyinContent('tiān dì').groups.length === 2, '已带声调拼音也按空格分词')

  // 默认内容：一组一格，混合 2 / 3 / 4 个拼音的词
  {
    const d = buildHanziDoc({ type: 'pinyin-word', content: PINYIN_WORD_DEFAULT_CONTENT, format: 'a4' })
    ok(d.duplicates === 0 && d.wordCount === 11, `默认拼音内容应 11 个词且无重复，实际 ${d.wordCount}/${d.duplicates}`)
    ok(d.syllableCount === 32 && d.inputSyllableCount === 32, `默认拼音内容应 32 个拼音，实际 ${d.syllableCount}`)
    ok(
      d.words.slice(0, 4).map((w) => w.join(' ')).join(' / ') === 'tiān kōng / dà dì / huā cǎo / shù mù',
      `默认内容前 4 词错误：${JSON.stringify(d.words.slice(0, 4))}`
    )
    ok(
      d.words.slice(4, 8).map((w) => w.length).join(',') === '3,3,3,3' &&
        d.words[4].join(' ') === 'xiǎo xué shēng' &&
        d.words[7].join(' ') === 'dà zì rán',
      `默认内容 3 个拼音的词错误：${JSON.stringify(d.words.slice(4, 8))}`
    )
    ok(
      d.words.slice(8).map((w) => w.length).join(',') === '4,4,4' &&
        d.words[8].join(' ') === 'yī xīn yī yì' &&
        d.words[9][3] === 'lǜ' &&
        d.words[10].join(' ') === 'jīng tiān dòng dì',
      `默认内容 4 个拼音的词错误：${JSON.stringify(d.words.slice(8))}`
    )
    ok(d.wordCount === 11 && d.layout.rows === 8 && d.layout.maxSlotsPerRow === 12, '默认内容应 11 词、每行最多 12 位、每页 8 行')
    ok(d.practice === 1 && d.pages[0].rows.length === 4, `默认内容 A4 应排 4 行 1 页，实际 ${d.pages[0]?.rows?.length} 行 ${d.practice} 页`)
    ok(
      d.pages[0].rows.map((r) => r.words.length).join(',') === '4,3,3,1',
      `默认内容 A4 每行词数应为 4,3,3,1，实际 ${d.pages[0].rows.map((r) => r.words.length).join(',')}`
    )
    ok(
      d.pages[0].rows[0].words.map((w) => w.length).join(',') === '2,2,2,2',
      '默认内容第 1 行应按词依次排 2,2,2,2 个音节（整词不拆）'
    )
    ok(
      d.pages[0].rows[1].words.map((w) => w.length).join(',') === '3,3,3',
      '默认内容第 2 行应按词依次排 3,3,3 个音节（整词不拆）'
    )
    ok(d.remainder === undefined && d.incompleteLastWord === undefined, '不再有末词不足概念')
  }
  ok(defaultHanziContent('pinyin-word') === PINYIN_WORD_DEFAULT_CONTENT, '看拼音写词默认内容函数错误')
  ok(defaultHanziContent('zitie') === HANZI_DEFAULT_CONTENT, '汉字题型默认内容错误')

  // 看拼音写词版式：一个词一组括号（括号内 1–4 个位），位宽 / 间距 / 括号内边距 / 字号按版式取值
  {
    const la = hanziLayout('a4', 'pinyin-word')
    const lb = hanziLayout('booklet', 'pinyin-word')
    ok(
      la.slotW === 13 && la.slotGap === 1.2 && la.padX === 2 && la.wordGap === 4.5 && la.pinyinSize === 10 && la.charSize === 15 && la.maxSlotsPerRow === 12,
      'A4 括号格几何或字号错误'
    )
    ok(
      lb.slotW === 12.5 && lb.slotGap === 1 && lb.padX === 1.6 && lb.wordGap === 3.2 && lb.pinyinSize === 9 && lb.charSize === 13 && lb.maxSlotsPerRow === 8,
      '小册子括号格几何或字号错误'
    )
    // 一个括号包住整组：组宽 = n·位宽 + (n-1)·位距 + 2·括号内边距
    ok(pinyinWordWidth(['tiān'], la) === 17 && pinyinWordWidth(['tiān', 'kōng'], la) === 31.2, 'A4 组宽计算错误（位宽 + 位距 + 两端括号内边距）')
    ok(Math.abs(pinyinWordWidth(['a', 'b', 'c'], lb) - (3 * 12.5 + 2 * 1 + 2 * 1.6)) < 1e-9, '小册子组宽计算错误')
    ok(pinyinWordWidth([], la) === 0 && pinyinWordWidth(null, la) === 0, '空词组宽度应为 0')
  }

  // buildHanziDoc 输入样例：空格分词决定括号个数
  const dw = buildHanziDoc({ type: 'pinyin-word', content: 'tian1kong1 da4di4', format: 'a4' })
  ok(dw.wordCount === 2 && dw.words[0].join(' ') === 'tiān kōng' && dw.words[1].join(' ') === 'dà dì', '连写两词应各占一组括号')
  const dn = buildHanziDoc({ type: 'pinyin-word', content: 'tian di', format: 'a4' })
  ok(dn.wordCount === 2 && dn.words.every((w) => w.length === 1), '空格分隔的单音节应各占一组括号')
  const d1 = buildHanziDoc({ type: 'pinyin-word', content: 'tian1kong1', format: 'a4' })
  ok(d1.wordCount === 1 && d1.words[0].join(' ') === 'tiān kōng', '无空格的两个拼音应在同一组括号内')
  const dy = buildHanziDoc({ type: 'pinyin-word', content: 'Tian1 Kong1', format: 'a4' })
  ok(dy.wordCount === 2 && dy.words.map((w) => w.join(' ')).join(' / ') === 'tiān / kōng', '带数字输入应标调并转小写')
  const dc = buildHanziDoc({ type: 'pinyin-word', content: 'tiandi xuexi', format: 'a4' })
  ok(
    dc.wordCount === 2 && dc.words[0].join(' ') === 'tian di' && dc.words[1].join(' ') === 'xue xi',
    '连续无数字输入应切分成两个无声调音节'
  )
  const dh = buildHanziDoc({ type: 'pinyin-word', content: '天地 你我', format: 'a4' })
  ok(dh.wordCount === 2 && dh.words[0].join(' ') === 'tiān dì' && dh.words[1].join(' ') === 'nǐ wǒ', '汉字输入按空格分组成词')
  const ddup = buildHanziDoc({ type: 'pinyin-word', content: 'tian1di4 da4di4 tian1di4', format: 'a4' })
  ok(ddup.wordCount === 2 && ddup.duplicates === 1, '重复词语应去重')
  const dlong = buildHanziDoc({ type: 'pinyin-word', content: 'yi1xin1yi1yi4hua1hong2liu3lv4', format: 'a4' })
  ok(dlong.wordCount === 1 && dlong.words[0].length === 8, '超长词组应原样保留在一组括号内')

  // 关闭封面：补齐页用格子填满（数据层面确认补齐页存在、布局每页有整页格子）
  const dB = buildHanziDoc({
    type: 'pinyin-word',
    content: PINYIN_WORD_DEFAULT_CONTENT,
    format: 'booklet',
    withCover: false,
  })
  ok(dB.practice === 1 && dB.booklet.total === 4 && dB.booklet.pad === 3 && dB.booklet.cover === 0, '关闭封面小册子页数错误')
  ok(
    dB.booklet.pages.every((p) => p.type === 'practice' && (p.no === 1 ? !p.padded : p.padded)),
    '关闭封面后补齐页描述错误'
  )
  ok(dB.layout.rows === 6 && dB.layout.maxSlotsPerRow === 8 && dB.layout.slotW === 12.5, '关闭封面后补齐页应按括号格布局填满')
}

// ---------- 7. 看拼音写词：括号格布局与分页（一个词一组括号 × 空格分词 × 两种版式） ----------
// 一个词（空格分组）共用一对括号：括号里可以有 1–4 个位（一个拼音一个位），组内拼音之间不隔开（只留 slotGap）；
// 组两端各留 padX 给括号弧线；上方直接印拼音（不用四线格），每个位正下方可单独打字；
// 整词不跨行拆开（超长词按每行最大位数分段，各段各自成组）；空白行按 blankGroups 印满空白括号组。
const PW_EXPECT = {
  a4: {
    slotW: 13,
    slotGap: 1.2,
    padX: 2,
    wordGap: 4.5,
    maxSlotsPerRow: 12,
    rows: 8,
    rowH: 31,
    pinyinH: 8,
    bracketH: 10,
    rowGap: 13,
    pinyinSize: 10,
    charSize: 15,
    blankGroups: [4, 4, 4],
  },
  booklet: {
    slotW: 12.5,
    slotGap: 1,
    padX: 1.6,
    wordGap: 3.2,
    maxSlotsPerRow: 8,
    rows: 6,
    rowH: 25,
    pinyinH: 7,
    bracketH: 9,
    rowGap: 9,
    pinyinSize: 9,
    charSize: 13,
    blankGroups: [4, 3],
  },
}
for (const format of formatValues) {
  const tag = `括号格布局 ${format}`
  const L = hanziLayout(format, 'pinyin-word')
  const E = PW_EXPECT[format]
  ok(L.kind === 'pinyin-word' && L.perWord === undefined && L.wordsPerRow === undefined && L.cellW === undefined, `${tag} 类型字段错误（旧版按词分格字段应已移除）`)
  ok(L.slotW === E.slotW && L.slotGap === E.slotGap && L.padX === E.padX && L.wordGap === E.wordGap, `${tag} 位宽 / 位距 / 括号内边距 / 组距错误`)
  ok(L.maxSlotsPerRow === E.maxSlotsPerRow && L.cols === E.maxSlotsPerRow, `${tag} 每行最大位数错误`)
  ok(L.pinyinH === E.pinyinH && L.bracketH === E.bracketH && L.unitH === E.pinyinH + E.bracketH, `${tag} 拼音区 / 书写区高错误`)
  ok(L.rowH === E.rowH && L.rowH === E.pinyinH + L.bracketH + E.rowGap, `${tag} 行高错误`)
  ok(L.rows === E.rows, `${tag} 每页行数 ${L.rows} 应为 ${E.rows}`)
  ok(L.rows * L.rowH <= L.bodyH && (L.rows + 1) * L.rowH > L.bodyH, `${tag} 行数未按版心排满或溢出`)
  ok(L.pinyinSize === E.pinyinSize && L.charSize === E.charSize, `${tag} 拼音 / 汉字字号错误`)
  ok(L.pinyin === true, `${tag} 应标记为拼音题型`)
  ok(L.hzPyLines === undefined, `${tag} 不应生成四线格属性`)
  // 每行最大位数：按「位宽 + 位距 + 两端括号内边距」排得下，再多一位就超出版心
  const fullW = L.maxSlotsPerRow * L.slotW + (L.maxSlotsPerRow - 1) * L.slotGap + 2 * L.padX
  const nextW = (L.maxSlotsPerRow + 1) * L.slotW + L.maxSlotsPerRow * L.slotGap + 2 * L.padX
  ok(fullW <= L.contentW + 1e-9, `${tag} 每行 ${L.maxSlotsPerRow} 位组宽 ${fullW} 超过版心 ${L.contentW}`)
  ok(nextW > L.contentW, `${tag} 每行还可多放一位（${nextW} ≤ ${L.contentW}）`)
  ok(L.wordGap > L.slotGap, `${tag} 组间距应大于组内位距`)
  // 空白行 / 补齐页的空白括号组：每组 1–4 位（对应「一个括号 1–4 个位」），位数之和不超过每行最大位数
  // （A4 12 位 = 4+4+4；小册子每行 8 位时 4+4 含组距 113.4 mm 超过 113 mm 版心，退为 4+3），组宽之和不超过版心
  const bg = L.blankGroups
  const bgSlots = bg.reduce((a, c) => a + c, 0)
  ok(Array.isArray(bg) && JSON.stringify(bg) === JSON.stringify(E.blankGroups), `${tag} 空白括号组分配错误：${JSON.stringify(bg)}`)
  ok(bg.every((c) => c >= 1 && c <= 4), `${tag} 空白括号组应每组 1–4 位`)
  ok(bgSlots > 0 && bgSlots <= L.maxSlotsPerRow, `${tag} 空白括号组位数之和 ${bgSlots} 应不超过每行最大位数 ${L.maxSlotsPerRow}`)
  if (format === 'a4') ok(bgSlots === L.maxSlotsPerRow, `${tag} A4 空白括号组位数之和应等于每行最大位数`)
  const bgW = bg.reduce((a, c) => a + c * L.slotW + (c - 1) * L.slotGap + 2 * L.padX, 0)
  ok(bgW <= L.contentW + 1e-9, `${tag} 空白括号组总宽 ${bgW} 超过版心 ${L.contentW}`)
  // 空白行组间距用 slotGap（.pw-row--blank 的 gap），总宽必须留在版心内、不撑满整行
  ok(bgW + (bg.length - 1) * L.slotGap <= L.contentW + 1e-9, `${tag} 空白括号组含组间距后超过版心`)
  ok(JSON.stringify(blankGroupPlan(L)) === JSON.stringify(bg), `${tag} blankGroupPlan 与 layout.blankGroups 不一致`)
  ok(blankGroupPlan({}).length === 0, `${tag} 空布局的空白括号组应为空`)
}

// packPinyinRows：整词换行、超长词分段、行宽不超版心
{
  const la = hanziLayout('a4', 'pinyin-word')
  const lb = hanziLayout('booklet', 'pinyin-word')
  const rows = packPinyinRows(
    [
      ['tiān', 'kōng'],
      ['dà', 'dì'],
      ['huā', 'cǎo'],
      ['shù', 'mù'],
      ['xiǎo', 'xué', 'shēng'],
      ['yī', 'xīn', 'yī', 'yì'],
    ],
    la
  )
  ok(rows.length === 2 && rows[0].words.map((w) => w.length).join(',') === '2,2,2,2', 'A4 整词换行错误')
  ok(rows[1].words.map((w) => w.length).join(',') === '3,4', 'A4 第 2 行应排 3 位词与 4 位词')
  ok(rows[0].no === 1 && rows[1].no === 2, '行号错误')
  ok(packPinyinRows([], la).length === 0 && packPinyinRows(null, la).length === 0, '空词表不应有行')
  const longWord = [Array.from({ length: 9 }, (_, i) => `s${i + 1}`)]
  const bl = packPinyinRows(longWord, lb)
  ok(bl.length === 2 && bl[0].words[0].length === 8 && bl[1].words[0].length === 1, '小册子超长词应按每行 8 格分段')
  const al = packPinyinRows(longWord, la)
  ok(al.length === 1 && al[0].words[0].length === 9, 'A4 9 音节词应排在同一行')
  // 行宽：词间 wordGap（同行相邻词元）、词内 slotGap，均不超版心
  for (const [L, rr] of [
    [la, rows],
    [lb, packPinyinRows([...rows.map((r) => r.words)].flat(), lb)],
  ]) {
    for (const r of rr) {
      const widths = r.words.map((w) => pinyinWordWidth(w, L))
      const total = widths.reduce((a, b) => a + b, 0) + Math.max(0, widths.length - 1) * L.wordGap
      ok(total <= L.contentW + 1e-9, `行宽 ${total} 超过版心 ${L.contentW}`)
    }
  }
}

const pwBases = ['tian', 'di', 'ren', 'kou', 'shou', 'zu', 'ri', 'yue', 'shui', 'huo']
const longPw = Array.from({ length: 60 }, (_, i) => {
  const a = pwBases[i % 10]
  const b = pwBases[Math.floor(i / 10) % 10]
  return `${a}${(i % 4) + 1}${b}${((i + 1) % 4) + 1}`
}).join(' ')

const pwSamples = [
  ['默认', PINYIN_WORD_DEFAULT_CONTENT],
  ['长文', longPw],
  ['单字', '天'],
  ['空', ''],
  ['无调连写', 'tiankong dadi'],
  ['单音节多词', 'tian kong da di'],
  ['汉字', '天地 人 你我他'],
  ['重复词', 'tian1di4 da4di4 tian1di4'],
  ['混合', 'Tian1kong1, di4！lv4 nv3 tian1kong1'],
  ['连续无数字', 'tiandi xuexi'],
  ['超长词', 'yi1xin1yi1yi4hua1hong2liu3lv4'],
  ['仅空格', '   \n\t  '],
]

for (const format of formatValues) {
  for (const [label, content] of pwSamples) {
    const tag = `看拼音写词 ${format}/${label}`
    const doc = buildHanziDoc({ type: 'pinyin-word', content, format, withCover: true })
    const parsed = parsePinyinContent(content)
    const L = doc.layout
    ok(doc.type === 'pinyin-word' && doc.format === format, `${tag} 类型 / 版式未回填`)
    ok(Array.isArray(doc.chars) && doc.chars.length === 0, `${tag} chars 应为空`)
    ok(Array.isArray(doc.words) && doc.wordCount === doc.words.length, `${tag} 词数不符`)
    ok(doc.syllableCount === doc.words.reduce((n, w) => n + w.length, 0), `${tag} 音节计数不符`)
    ok(doc.inputSyllableCount === parsed.syllables.length, `${tag} 输入音节数不符`)
    ok(doc.pinyinMissing.join('') === parsed.unrecognized.join(''), `${tag} 未收录汉字记录不符`)
    ok(doc.strokeMissing.length === 0, `${tag} 不应有缺笔顺`)
    ok(doc.practice === doc.pages.length, `${tag} 练习页数不符`)
    ok(doc.remainder === undefined && doc.incompleteLastWord === undefined, `${tag} 不应再有末词不足字段`)

    // 期望词表：空格分组（标点也结束一组）、整词去重保序
    const expWords = []
    const seenKeys = new Set()
    for (const g of parsed.groups) {
      const chunk = g.map((s) => s.text)
      const key = chunk.join(' ')
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      expWords.push(chunk)
    }
    ok(JSON.stringify(doc.words) === JSON.stringify(expWords), `${tag} 词表与空格分组不符`)
    ok(doc.wordCount + doc.duplicates === parsed.groups.length, `${tag} 词数 + 去重数应等于空格分组数`)
    ok(doc.syllableCount === expWords.reduce((n, w) => n + w.length, 0), `${tag} 有效音节数不符`)

    if (!doc.words.length) {
      ok(doc.pages.length === 0 && doc.booklet === null && doc.practice === 0, `${tag} 空内容不应有页`)
      continue
    }
    doc.words.forEach((w, wi) => {
      ok(Array.isArray(w) && w.length >= 1, `${tag} 第 ${wi + 1} 词音节数越界`)
      ok(w.every((s) => typeof s === 'string' && s.length > 0 && !s.includes(' ')), `${tag} 第 ${wi + 1} 词应存单个音节`)
    })

    const allRows = doc.pages.flatMap((p) => p.rows)
    const rowSyls = allRows.flatMap((r) => r.words.flat())
    ok(rowSyls.join(' ') === doc.words.flat().join(' '), `${tag} 分页后音节顺序或内容不符`)
    ok(allRows.length === packPinyinRows(doc.words, L).length, `${tag} 总行数与排行结果不符`)
    ok(doc.practice === Math.ceil(allRows.length / L.rows), `${tag} 页数与行数不符`)
    ok(L.rows * L.rowH <= L.bodyH, `${tag} 行高溢出`)
    let rowNo = 0
    doc.pages.forEach((p, pi) => {
      ok(Array.isArray(p.rows) && p.rows.length > 0 && p.rows.length <= L.rows, `${tag} 第 ${pi + 1} 页行数越界`)
      if (pi < doc.pages.length - 1) ok(p.rows.length === L.rows, `${tag} 第 ${pi + 1} 页未排满`)
      ok(p.blocks === undefined, `${tag} 第 ${pi + 1} 页不应有字块`)
      p.rows.forEach((r) => {
        rowNo += 1
        ok(r.no === rowNo, `${tag} 行号不连续`)
        ok(Array.isArray(r.words) && r.words.length >= 1, `${tag} 第 ${rowNo} 行无内容`)
        let total = 0
        let sylCount = 0
        r.words.forEach((w, wi) => {
          ok(
            Array.isArray(w) && w.length >= 1 && w.length <= L.maxSlotsPerRow,
            `${tag} 第 ${rowNo} 行第 ${wi + 1} 词音节数越界`
          )
          sylCount += w.length
          total += pinyinWordWidth(w, L) + (wi > 0 ? L.wordGap : 0)
        })
        ok(total <= L.contentW + 1e-9, `${tag} 第 ${rowNo} 行宽 ${total} 超过版心 ${L.contentW}`)
        ok(sylCount <= L.maxSlotsPerRow, `${tag} 第 ${rowNo} 行格数 ${sylCount} 超过每行最大格数 ${L.maxSlotsPerRow}`)
      })
      ok(p.rows.length * L.rowH <= L.bodyH, `${tag} 第 ${pi + 1} 页行高溢出`)
    })
    // 贪心换行：除末行外，下一行首词元若留在本行会超出版心（整词换行不拆词）
    for (let ri = 0; ri < allRows.length - 1; ri += 1) {
      const cur = allRows[ri]
      const nextW = allRows[ri + 1].words[0]
      const used = cur.words.reduce((a, w, wi) => a + pinyinWordWidth(w, L) + (wi > 0 ? L.wordGap : 0), 0)
      ok(
        used + L.wordGap + pinyinWordWidth(nextW, L) > L.contentW + 1e-9,
        `${tag} 第 ${ri + 1} 行可提前换行但未放满`
      )
    }

      if (format === 'booklet') {
        const b = doc.booklet
        ok(b !== null && b.practice === doc.practice, `${tag} 小册子练习页数不符`)
        if (b) {
          ok(b.total % 4 === 0 && b.pages.length === b.total, `${tag} 总页数不是 4 的倍数`)
          ok(b.cover === 1 && b.pages[0].type === 'cover', `${tag} 开启封面时第 1 页应为封面`)
          ok(b.pad === b.total - (doc.practice + 1), `${tag} 补齐页数错误`)
          ok(b.pages.filter((p) => p.type === 'practice' && !p.padded).length === doc.practice, `${tag} 练习页数量不符`)
          ok(b.sheets.length === b.total / 4, `${tag} 印张数不符`)
          const order = []
          for (const s of b.sheets) {
            ok(s.front.length === 2 && s.back.length === 2, `${tag} 印张 ${s.index} 页数错误`)
            ok(s.front[0] > s.front[1] && s.back[0] < s.back[1], `${tag} 印张 ${s.index} 页序错误`)
            order.push(...s.front, ...s.back)
          }
          ok(order.length === b.total && new Set(order).size === b.total, `${tag} 印张页序缺页或重页`)
          ok(order.every((n) => n >= 1 && n <= b.total), `${tag} 印张页码越界`)
          ok(b.sheets[0].front[1] === 1 && b.sheets[0].front[0] === b.total, `${tag} 首张正面页序错误`)
          for (let no = 1; no <= doc.practice; no += 1) {
            const noInBooklet = no + 1
            const r = bookletPracticePage(b, doc, noInBooklet)
            ok(r.info && r.info.type === 'practice' && r.page === doc.pages[no - 1], `${tag} 小册子第 ${noInBooklet} 页未对应练习页`)
          }
          const pads = b.pages.filter((p) => p.padded)
          ok(pads.length === b.pad && pads.every((p) => bookletPracticePage(b, doc, p.no).page === null), `${tag} 补齐页数据错误`)
          // 补齐页由组件按 layout 填满空白括号组：行数 / 每行最大位数 / 位宽 / 括号内边距 / 空白组分配 / 字号均需有值
          ok(
            L.rows > 0 && L.maxSlotsPerRow > 0 && L.slotW > 0 && L.padX > 0 && L.pinyinSize > 0 && L.charSize > 0 &&
              Array.isArray(L.blankGroups) && L.blankGroups.length > 0 && L.blankGroups.every((c) => c >= 1 && c <= 4),
            `${tag} 补齐页缺少格子布局`
          )

          const doc2 = buildHanziDoc({ type: 'pinyin-word', content, format, withCover: false })
          const b2 = doc2.booklet
          ok(b2 && b2.cover === 0, `${tag} 关闭封面失败`)
          if (b2) {
            ok(b2.practice === doc.practice && b2.total % 4 === 0, `${tag} 关闭封面后页数错误`)
            ok(b2.pages[0].type === 'practice' && b2.pages[0].padded === false, `${tag} 关闭封面后第 1 页应为练习页`)
            ok(b2.sheets[0].front[1] === 1, `${tag} 关闭封面首张正面右页应为第 1 页`)
            ok(b2.total - doc.practice === b2.pad, `${tag} 关闭封面补齐页数错误`)
            ok(bookletPracticePage(b2, doc2, 1).page === doc2.pages[0], `${tag} 关闭封面后第 1 页内容不符`)
            ok(
              b2.pages.filter((p) => p.type === 'practice' && !p.padded).length === doc.practice,
              `${tag} 关闭封面后练习页数不符`
            )
            // 关闭封面产生的补齐页全部用格子填充（layout 可排满整页）
            ok(b2.pages.filter((p) => p.padded).length === b2.pad, `${tag} 关闭封面补齐页缺失`)
          }
        }
      } else {
        ok(doc.booklet === null, `${tag} A4 版式不应生成小册子`)
      }

      const card = hanziCardBody(doc)
      ok(card.includes('每行') && card.includes('每页') && card.includes(String(doc.wordCount)), `${tag} 说明卡缺容量信息`)
      ok(card.includes('空格') && card.includes('空白'), `${tag} 说明卡应写明空格分词与空白格填充`)
      ok(card.includes('一个词一组括号') && card.includes('1–4 个位') && card.includes('打字'), `${tag} 说明卡应写明一个词一组括号（1–4 个位）与逐位打字`)
      const cover = hanziCoverMeta(doc)
      ok(
        cover.title === '看拼音写词' &&
          cover.spec.includes(`${doc.wordCount} 个词`) &&
          !cover.spec.includes('每词') &&
          cover.excerpt.includes('练习内容') &&
          cover.note.includes('空格') &&
          cover.note.includes('打字'),
        `${tag} 封面文案异常`
      )
  }
}

// ---------- 8. 无实际内容的补齐页不显示：页 / 印张内容判定与印张过滤 ----------
// 骑马钉仍要求总页数为 4 的倍数，补齐页数保留在数据里；但补齐页留白不渲染，
// 整张印张都无内容时（如单面打印的「第 3 页 | 第 4 页」）不显示、不打印。
{
  const sequentialOf = (b) =>
    Array.from({ length: b.total / 2 }, (_, k) => ({ front: [2 * k + 1, 2 * k + 2], back: [] }))

  // 默认「看拼音写词」带封面：1 页练习 + 1 页封面，补齐第 3、4 页
  const d = buildHanziDoc({ type: 'pinyin-word', content: PINYIN_WORD_DEFAULT_CONTENT, format: 'booklet' })
  const b = d.booklet
  ok(d.practice === 1 && b.total === 4 && b.pad === 2, '补齐页判定样例页数错误')
  ok(bookletPageHasContent(b, 1) && bookletPageHasContent(b, 2), '第 1 页封面 / 第 2 页练习应有内容')
  ok(!bookletPageHasContent(b, 3) && !bookletPageHasContent(b, 4), '第 3、4 页为补齐页，应判定无内容')
  ok(!bookletPageHasContent(b, 5) && !bookletPageHasContent(b, 0), '越界页号应判定无内容')
  const seq = sequentialOf(b)
  ok(seq.length === 2 && bookletSheetHasContent(b, seq[0]) && !bookletSheetHasContent(b, seq[1]), '单面第 2 张（第 3 | 第 4 页）应整张无内容')
  const seqShown = seq.filter((s) => bookletSheetHasContent(b, s))
  ok(seqShown.length === 1 && seqShown[0].front.join(',') === '1,2', '单面应只显示第 1 张（第 1 | 第 2 页）')
  ok(b.sheets.length === 1 && bookletSheetHasContent(b, b.sheets[0]), '双面唯一印张含封面与练习页，应保留')

  // 关闭封面且只有 1 页内容：双面反面 [2,3] 整面补齐，正面 [4,1] 含第 1 页
  const d0 = buildHanziDoc({ type: 'pinyin-word', content: PINYIN_WORD_DEFAULT_CONTENT, format: 'booklet', withCover: false })
  const b0 = d0.booklet
  ok(b0.total === 4 && b0.pad === 3, '关闭封面补齐 3 页')
  ok(!bookletSheetHasContent(b0, { front: b0.sheets[0].back, back: [] }), '双面反面两个页位都是补齐页')
  ok(bookletSheetHasContent(b0, b0.sheets[0]), '双面印张整体仍含第 1 页，不能整张略去')

  // 遍历各题型 / 版式 / 封面开关：过滤后的每张印张必须至少含一个有内容的页位
  for (const type of hanziTypes.map((t) => t.value)) {
    for (const cover of [true, false]) {
      const doc = buildHanziDoc({ type, content: defaultHanziContent(type), format: 'booklet', withCover: cover })
      const bb = doc.booklet
      if (!bb) continue
      const tag = `无内容印张过滤 ${type} cover=${cover}`
      const pads = bb.pages.filter((p) => p.padded)
      ok(pads.every((p) => !bookletPageHasContent(bb, p.no)), `${tag} 补齐页不应判为有内容`)
      ok(
        bb.pages.filter((p) => !p.padded).every((p) => bookletPageHasContent(bb, p.no)),
        `${tag} 封面 / 练习页应判为有内容`
      )
      const shownDouble = bb.sheets.filter((s) => bookletSheetHasContent(bb, s))
      const shownSingle = sequentialOf(bb).filter((s) => bookletSheetHasContent(bb, s))
      ok(shownDouble.length >= 1 && shownDouble.length <= bb.sheets.length, `${tag} 双面印张过滤数量异常`)
      ok(shownSingle.length >= 1 && shownSingle.length <= bb.total / 2, `${tag} 单面印张过滤数量异常`)
      for (const s of [...shownDouble, ...shownSingle]) {
        ok(
          [...s.front, ...s.back].some((no) => bookletPageHasContent(bb, no)),
          `${tag} 显示了整张无内容的印张`
        )
      }
      // 单面自然页序：显示的印张页号必须连续成对（1|2、3|4……），只是略去尾部纯空白张
      ok(
        shownSingle.every((s, i) => s.front[0] === 2 * i + 1 && s.front[1] === 2 * i + 2),
        `${tag} 单面显示印张的页序不连续`
      )
      ok(
        shownSingle[shownSingle.length - 1].front.some((no) => bookletPageHasContent(bb, no)),
        `${tag} 最后一张单面印张应含内容`
      )
    }
  }
  const bx = buildBooklet({ practicePages: 2, withCover: false })
  ok(bx.total === 4 && bx.pad === 2 && !bookletSheetHasContent(bx, { front: [3, 4], back: [] }), 'buildBooklet 补齐页判定错误')
}

// ---------- 9. 显示口径：总页数只算有内容的页、caption 固定、预览栏扩展与鼠标拖动平移 ----------
// 补齐页留白不显示后，页脚 / 封面 / 侧栏摘要里的「共 N 页」必须是 rawTotal（封面 + 练习页），
// 不能再用含补齐页的 total，否则「只有 1 张 A4」时会显示共 4 页。
{
  for (const type of hanziTypes.map((t) => t.value)) {
    for (const cover of [true, false]) {
      const doc = buildHanziDoc({ type, content: defaultHanziContent(type), format: 'booklet', withCover: cover })
      const b = doc.booklet
      const tag = `显示总页数 ${type} cover=${cover}`
      ok(b.rawTotal === doc.practice + b.cover, `${tag} rawTotal 应等于封面 + 练习页`)
      ok(b.total - b.rawTotal === b.pad && b.rawTotal <= b.total, `${tag} 补齐页数不一致`)
      ok(b.pages.filter((p) => !p.padded).length === b.rawTotal, `${tag} 有内容页数不等于 rawTotal`)
    }
  }
  const view = fs.readFileSync(path.join(root, 'src/views/ChineseHanziView.vue'), 'utf8')
  const sheet = fs.readFileSync(path.join(root, 'src/components/HanziBookletSheet.vue'), 'utf8')
  const cover = fs.readFileSync(path.join(root, 'src/components/HanziCover.vue'), 'utf8')
  const page = fs.readFileSync(path.join(root, 'src/components/HanziPage.vue'), 'utf8')
  const css = fs.readFileSync(path.join(root, 'src/styles/main.css'), 'utf8')
  // 小册子只打印第 1 张：去掉整册页序标注、封面页数与练习页整册页码
  ok(!sheet.includes('imposition__caption') && !sheet.includes('imposition__order'), '小册子印张不再显示整册页序标注')
  ok(!cover.includes('共 {{ total }} 页') && !sheet.includes(':total=') && !sheet.includes(':practice='), '小册子封面不再显示整册页数')
  ok((page.match(/第 \{\{ pageNo \}\} 页 \/ 共 \{\{ total \}\} 页/g) || []).length === 1 && !sheet.includes(':page-no='), '仅 A4 页脚保留页码，小册子页脚不显示整册页码')
  ok(view.includes('firstSheet') && !view.includes('sequentialSheets') && !view.includes('sidesOptions')
    && !view.includes('背面旋转') && !/sides\s*===/.test(view), '语文专项小册子只输出第 1 张，移除打印面与背面方向设置')
  ok(!css.includes('imposition__caption') && !css.includes('imposition-scroll--front'), '整册页序标注与分批打印样式已清理')
  ok(/margin-left:\s*max\(-340px/.test(css) && /margin-right:\s*max\(-340px/.test(css), '小册子预览栏应左右对称扩展以容纳整张印张')

  // 预览图鼠标拖动平移：语文专项预览栏挂 v-drag-scroll；模板库工作台改为等比缩放预览，纸面禁用指针事件
  const tpl = fs.readFileSync(path.join(root, 'src/views/TemplatesView.vue'), 'utf8')
  const drag = fs.readFileSync(path.join(root, 'src/composables/dragScroll.js'), 'utf8')
  ok(/\.imposition-scroll[^{]*\{[^}]*overflow-x:\s*auto/s.test(css), '预览栏必须保留 overflow-x: auto（拖动改 scrollLeft）')
  ok(/\.imposition-scroll[^{]*\{[^}]*scrollbar-width:\s*none/s.test(css), '预览栏应隐藏横向滚动条滑块')
  ok(/\.imposition-scroll::-webkit-scrollbar[^{]*\{[^}]*display:\s*none/s.test(css), 'WebKit 横向滚动条滑块也应隐藏')
  ok(/v-drag-scroll/.test(view) && !/v-drag-scroll/.test(tpl)
    && /\.tplw-sheet__inner\s*\{[^}]*pointer-events:\s*none/s.test(css),
  '语文专项预览栏挂拖拽指令，模板库工作台改为等比缩放预览且纸面禁用指针事件')
  ok(/scrollLeft\s*=\s*startScroll\s*-\s*dx/.test(drag), '拖拽应改 scrollLeft 平移预览图')
  ok(/e\.pointerType === 'touch'/.test(drag), '触屏应保留浏览器原生横滑')
  ok(/closest\(INTERACTIVE\)/.test(drag), '表单元素 / 链接 / 按钮不应被拖拽劫持')

  // 拼音四线格与书写格式：格线同模板库拼音田字格本（顶 / 底 0.3 mm 实线、中间两条浅色虚线、整列竖线贯通），
  // 拼音按四线三格规范排（字号随四线格高、基线压第三线、单层 ɑ / ɡ、长音节横向压进格内）
  const cellSrc = fs.readFileSync(path.join(root, 'src/components/HanziCell.vue'), 'utf8')
  ok(/<div v-if="showPinyin" class="hz-py">\s*<i><\/i><i><\/i>/.test(cellSrc), '拼音四线格只画中间两条虚线（顶线用行边界、底线用 ::after 实线）')
  ok(cellSrc.includes('pinyinDisplay') && cellSrc.includes('PINYIN_FONT') && /scaleX/.test(cellSrc), 'HanziCell 应单层 ɑ / ɡ 显示并按格宽压缩过长音节')
  ok(/\.hz-py > i\s*\{[^}]*dashed var\(--hz-line-soft\)/s.test(css), '四线格中间两条应为浅色虚线')
  ok(/\.hz-py::after\s*\{[^}]*border-top:\s*0\.3mm solid var\(--hz-line\)/s.test(css), '四线格底线应为 0.3 mm 实线（兼作田字格上分界）')
  ok(/\.hz-unit\s*\{[^}]*border-right:\s*0\.3mm solid var\(--hz-line\)/s.test(css), '列竖线应贯穿拼音四线格与田字格（.hz-unit 整根右边线）')
  ok(!/\.hz-cell\s*\{[^}]*border-right/s.test(css), '田字格不再自画右边线（避免与 .hz-unit 竖线叠成双线）')
  ok(/\.hz-row \+ \.hz-row::before\s*\{\s*display:\s*none;\s*\}/.test(css), '相邻行共用一条上边线，不叠画成 0.6 mm 双线')
  ok(/\.hz-py__text\s*\{[^}]*bottom:\s*calc\(33\.333% - 0\.1em\)/s.test(css), '拼音基线应压在第三线（bottom 扣掉行盒底到基线的 0.1em）')
  ok(/\.hz-py__text\s*\{[^}]*font-size:\s*calc\(var\(--hz-py-h, 8mm\) \* 0\.66\)/s.test(css), '拼音字号应随四线格高度（x-height 占满中格）')
  ok(/\.hz-block__py\s*\{[^}]*var\(--hz-py-font\)/.test(css) && /\.pw-pinyin\s*\{[^}]*var\(--hz-py-font\)/s.test(css), '字块题头与看拼音写词的拼音也应使用拼音字体栈')
  ok(/pinyinDisplay\(syl\)/.test(page) && /pinyinDisplay\(pinyinOf\(b\.ch\)\)/.test(page), '字块题头与看拼音写词拼音应走单层 ɑ / ɡ 显示')
}

// ---------- 10. 保留重复汉字：内容量决定页数，超过一页自动分页 ----------
// 用户粘贴大量重复汉字时不能被去重吞掉，否则「内容超过两页」仍只有 2 页、预览栏不会增加分页。
{
  const repeated = HANZI_DEFAULT_CONTENT + '日月水火足'.repeat(20)
  const chars = parseHanziContent(repeated)
  ok(chars.length === HANZI_DEFAULT_CONTENT.length + 100, `重复汉字应全部保留，实际 ${chars.length}`)
  ok(new Set(chars).size < chars.length, '测试用例本身应含重复汉字')

  for (const type of hanziTypes.map((t) => t.value).filter((t) => !isPinyinWordType(t))) {
    for (const format of hanziFormats.map((f) => f.value)) {
      const L = hanziLayout(format, type)
      const doc = buildHanziDoc({ type, content: repeated, format, withCover: true })
      const tag = `重复内容自动分页 ${type}/${format}`
      ok(doc.chars.length === chars.length, `${tag} 汉字数被截断`)
      if (!isBlockType(type)) {
        const flat = doc.pages.flatMap((p) => (p.rows || []).map((r) => r.ch)).join('')
        ok(flat === chars.join(''), `${tag} 分页后汉字顺序/数量不一致`)
        ok(doc.pages.every((p) => p.rows.length <= L.rows), `${tag} 单页行数超出版面`)
        ok(doc.practice === Math.ceil(chars.length / L.rows), `${tag} 行数分页数量不符`)
      } else {
        const flat = doc.pages.flatMap((p) => (p.blocks || []).map((b) => b.ch)).join('')
        ok(flat === chars.join(''), `${tag} 字块分页后汉字顺序/数量不一致`)
      }
      ok(doc.practice > 2, `${tag} 122 字应超过 2 页`)
      if (doc.booklet) {
        ok(doc.booklet.practice === doc.practice, `${tag} 小册子练习页数不符`)
        ok(doc.booklet.rawTotal === doc.practice + 1, `${tag} 小册子有内容总页数不符`)
        ok(doc.booklet.sheets.length === doc.booklet.total / 4, `${tag} 小册子印张数不符`)
      }
    }
  }
  // 典型值：A4 字帖 122 字 / 17 行 = 8 页；小册子字帖 122 字 / 11 行 = 12 页（含封面 13 页、补到 16 页 = 4 张印张）
  const a4 = buildHanziDoc({ type: 'zitie', content: repeated, format: 'a4' })
  const bk = buildHanziDoc({ type: 'zitie', content: repeated, format: 'booklet', withCover: true })
  ok(a4.practice === 8, `A4 字帖 122 字应 8 页，实际 ${a4.practice}`)
  ok(
    bk.practice === 12 && bk.booklet.total === 16 && bk.booklet.sheets.length === 4,
    `小册子字帖 122 字页数/印张数错误：${bk.practice}/${bk.booklet.total}/${bk.booklet.sheets.length}`
  )
  const viewSrc = fs.readFileSync(path.join(root, 'src/views/ChineseHanziView.vue'), 'utf8')
  ok(!viewSrc.includes('个不同汉字') && viewSrc.includes('内容超过一页会自动分页'), '侧栏提示应说明保留重复汉字并自动分页')
}

// ---------- 11. 手动强制分页：空行 / 单独一行 --- 另起一页 ----------
{
  ok(splitPageSegments('天地人\n\n你我他').length === 2, '空行应切分为两段')
  ok(splitPageSegments('天地人\n---\n你我他').length === 2, '单独一行 --- 应切分为两段')
  ok(splitPageSegments('a\n——\nb').length === 2, '单独一行 —— 应切分为两段')
  ok(splitPageSegments('\n---\n天地\n---\n---\n你我\n---\n').length === 2, '首尾与连续分页符不应产生空段')
  ok(splitPageSegments('天地人').length === 1, '无分页符应为 1 段')
  ok(splitPageSegments('   \n\n').length === 0, '纯空白内容不应有分段')
  ok(splitPageSegments('tian1kong1\nda4di4').length === 1, '单个换行不是分页符')

  // 看拼音写词：11 个词分成 1 + 10 时，小册子应排 2 页（第 1 页 1 行、第 2 页 5 行），词数与拼音数不变
  const pwHead = 'tian1kong1 da4di4 hua1cao3'
  const pwRest = PINYIN_WORD_DEFAULT_CONTENT.replace(pwHead, '').trim()
  for (const fmt of ['booklet', 'a4']) {
    const base = buildHanziDoc({ type: 'pinyin-word', content: PINYIN_WORD_DEFAULT_CONTENT, format: fmt })
    const brk = buildHanziDoc({ type: 'pinyin-word', content: `${pwHead}\n---\n${pwRest}`, format: fmt })
    const blank = buildHanziDoc({ type: 'pinyin-word', content: `${pwHead}\n\n${pwRest}`, format: fmt })
    ok(base.practice === 1, `看拼音写词无分页符应 1 页（${fmt}），实际 ${base.practice}`)
    ok(brk.practice === 2 && blank.practice === 2, `看拼音写词分页后应 2 页（${fmt}）：${brk.practice}/${blank.practice}`)
    ok(brk.wordCount === base.wordCount && brk.syllableCount === base.syllableCount, `分页不应改变词数/拼音数（${fmt}）`)
    ok(brk.pages[0].rows.length === 1, `分页后第 1 页应只有 1 行（${fmt}），实际 ${brk.pages[0].rows.length}`)
    ok(brk.pages[1].rows.length === base.pages[0].rows.length - 1, `分页后第 2 页行数不符（${fmt}）`)
    const all = brk.pages.flatMap((p) => p.rows)
    ok(all.map((r) => r.no).join(',') === all.map((_, i) => i + 1).join(','), `分页后行号应连续（${fmt}）`)
    ok(brk.booklet ? brk.booklet.practice === 2 : true, `分页后小册子练习页数应为 2（${fmt}）`)
  }
  const pwDup = buildHanziDoc({ type: 'pinyin-word', content: 'tian1kong1\n---\ntian1kong1 da4di4', format: 'a4' })
  ok(pwDup.wordCount === 2 && pwDup.duplicates === 1, '跨页重复词仍应去重')

  // 汉字行式：每段各自从新页起排，分页后的余行补空白（页面 rows 少于 layout.rows 时渲染层自动补格）
  for (const type of ['zitie', 'miaohong-pinyin', 'pinyin-write']) {
    for (const fmt of ['a4', 'booklet']) {
      const doc = buildHanziDoc({ type, content: '天地人\n\n你我他', format: fmt })
      ok(doc.practice === 2, `汉字行式分页应 2 页（${type}/${fmt}），实际 ${doc.practice}`)
      ok(doc.pages[0].rows.length === 3 && doc.pages[1].rows.length === 3, `汉字行式分页每页 3 行（${type}/${fmt}）`)
      const flat = doc.pages.flatMap((p) => p.rows.map((r) => r.ch)).join('')
      ok(flat === '天地人你我他', `汉字行式分页后字形顺序错误（${type}/${fmt}）：${flat}`)
      ok(doc.pages.flatMap((p) => p.rows.map((r) => r.no)).join(',') === '1,2,3,4,5,6', `汉字行式分页编号错误（${type}/${fmt}）`)
    }
  }
  // 字块式：按分页符另起一页，字块序号连续
  for (const type of ['bishun', 'miaohong-bishun']) {
    const doc = buildHanziDoc({ type, content: '天地人\n---\n你我他', format: 'a4' })
    ok(doc.practice === 2, `字块式分页应 2 页（${type}），实际 ${doc.practice}`)
    ok(doc.pages[0].blocks.length === 3 && doc.pages[1].blocks.length === 3, `字块式分页每页 3 字（${type}）`)
    ok(doc.pages[1].blocks.map((b) => b.no).join(',') === '4,5,6', `字块式分页序号应连续（${type}）`)
  }
  const viewSrc2 = fs.readFileSync(path.join(root, 'src/views/ChineseHanziView.vue'), 'utf8')
  ok(viewSrc2.includes('空一行或单独一行 --- 另起一页'), '输入提示应说明手动分页写法')
  ok(viewSrc2.includes('空一行或单独一行 --- 另起一页。') && (viewSrc2.match(/空一行或单独一行 --- 另起一页/g) || []).length === 2, '两种题型的输入提示都应说明手动分页')
}

console.log(`checks: ${checks}, errors: ${errors.length}`)
if (errors.length) {
  console.error(errors.slice(0, 40).join('\n'))
  process.exit(1)
}
console.log('verify-hanzi: OK')
