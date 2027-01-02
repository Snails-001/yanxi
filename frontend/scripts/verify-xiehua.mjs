// 校验语文专项练习「看图写话」：8 个训练专题、14 组线稿图库、写话分析（只提示线索不打分）、
// A4 练习纸版式（14 mm 田字格 × 13 列 × 11 行）、直达链接参数校验、历史记录存取与页面接入点。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  XIEHUA_FIGURES,
  xiehuaFigureIds,
  getXiehuaFigure,
} from '../src/data/xiehua-figures.js'
import {
  XIEHUA_GRADES,
  XIEHUA_ELEMENTS,
  xiehuaTopics,
  xiehuaTopicValues,
  getXiehuaTopic,
  figuresForTopic,
  resolveXiehuaFigure,
  normalizeXiehuaQuery,
  countXiehuaChars,
  splitXiehuaSentences,
  analyzeXiehua,
  xiehuaStarDims,
  XIEHUA_CHECK_COUNT,
  normalizeXiehuaChecks,
  normalizeXiehuaStars,
  XIEHUA_SHEET,
  buildXiehuaSheet,
} from '../src/data/xiehua.js'
import { HANZI_CELL } from '../src/data/hanzi-practice.js'
import { templates } from '../src/data/templates.js'
import { serifGlyphs } from '../src/data/serif-glyphs.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')
const errors = []
let checks = 0
const ok = (cond, msg) => {
  checks += 1
  if (!cond) errors.push(msg)
}

// ---------- 1. 训练专题 ----------
ok(xiehuaTopics.length === 8, `训练专题应为 8 个，实际 ${xiehuaTopics.length}`)
ok(new Set(xiehuaTopicValues).size === 8, '专题 id 存在重复')
const expectTopics = ['si-su', 'zhao-yao-su', 'shun-xu', 'kuo-ju', 'dong-zuo', 'xiang-xiang', 'duo-tu', 'ge-shi']
ok(JSON.stringify(xiehuaTopicValues) === JSON.stringify(expectTopics), `专题 id 顺序 / 名称不符：${xiehuaTopicValues.join(',')}`)
for (const t of xiehuaTopics) {
  ok(typeof t.label === 'string' && t.label.length > 0, `专题 ${t.id} 缺 label`)
  ok(typeof t.short === 'string' && t.short.length > 0 && t.short.length <= 8, `专题 ${t.id} 缺简称或过长`)
  ok(typeof t.focus === 'string' && t.focus.includes('+') || t.focus.length > 4, `专题 ${t.id} 缺训练点 focus`)
  ok(Array.isArray(t.steps) && t.steps.length === 3 && t.steps.every((s) => typeof s === 'string' && s.trim()), `专题 ${t.id} 应有 3 条支架步骤`)
  ok(Array.isArray(t.frames) && t.frames.length === 2 && t.frames.every((s) => typeof s === 'string' && s.length >= 4), `专题 ${t.id} 应有 2 条句式支架`)
  ok(Array.isArray(t.checkItems) && t.checkItems.length === XIEHUA_CHECK_COUNT, `专题 ${t.id} 自查清单应 ${XIEHUA_CHECK_COUNT} 项`)
  ok(new Set(t.checkItems).size === t.checkItems.length, `专题 ${t.id} 自查清单有重复项`)
  ok(t.checkItems.every((s) => typeof s === 'string' && s.trim()), `专题 ${t.id} 自查清单存在空项`)
  ok(t.gradeTips && typeof t.gradeTips['1'] === 'string' && t.gradeTips['1'].includes('一年级'), `专题 ${t.id} 缺一年级提示`)
  ok(t.gradeTips && typeof t.gradeTips['2'] === 'string' && t.gradeTips['2'].includes('二年级'), `专题 ${t.id} 缺二年级提示`)
  ok(typeof t.figureOk === 'function', `专题 ${t.id} 缺 figureOk 过滤函数`)
  const list = figuresForTopic(t.id)
  ok(list.length >= 1, `专题 ${t.id} 没有可用图`)
  ok(list.every((f) => t.figureOk(f)), `专题 ${t.id} 过滤出不适用的图`)
}
ok(getXiehuaTopic('不存在').id === 'si-su', '未知专题应回落到四素句')
ok(figuresForTopic('duo-tu').length >= 3, '多幅图接龙至少应有 3 组多幅图')
ok(figuresForTopic('duo-tu').every((f) => f.panels > 1), '多幅图接龙只能列出多幅图')
ok(figuresForTopic('dong-zuo').every((f) => f.tags.includes('action')), '动作与细节只能列出动作明显的图')

// ---------- 2. 年级要求 ----------
ok(XIEHUA_GRADES.length === 2, '年级要求应为一、二年级两档')
ok(XIEHUA_GRADES[0].value === '1' && XIEHUA_GRADES[0].sentences === '2–3 句' && XIEHUA_GRADES[0].chars === '15–50 字', '一年级要求应为 2–3 句 / 15–50 字')
ok(XIEHUA_GRADES[1].value === '2' && XIEHUA_GRADES[1].sentences === '5–8 句' && XIEHUA_GRADES[1].chars === '50–120 字', '二年级要求应为 5–8 句 / 50–120 字')

// ---------- 3. 图库与 SVG 文件 ----------
ok(XIEHUA_FIGURES.length >= 12, `图库首期应 ≥ 12 组，实际 ${XIEHUA_FIGURES.length}`)
ok(XIEHUA_FIGURES.length === 14, `首期图库应为 14 组，实际 ${XIEHUA_FIGURES.length}`)
ok(new Set(xiehuaFigureIds).size === XIEHUA_FIGURES.length, '图库 id 存在重复')
const singleCount = XIEHUA_FIGURES.filter((f) => f.panels === 1).length
ok(singleCount === 10, `单幅图应为 10 组，实际 ${singleCount}`)
ok(XIEHUA_FIGURES.filter((f) => f.panels > 1).length === 4, '多幅图应为 4 组')

const ALLOWED_SVG_TAGS = new Set(['svg', 'g', 'path', 'circle', 'rect', 'ellipse'])
for (const fig of XIEHUA_FIGURES) {
  const tag = `图 ${fig.id}`
  ok(typeof fig.title === 'string' && fig.title.length > 0, `${tag} 缺标题`)
  ok(Number.isInteger(fig.panels) && fig.panels >= 1 && fig.panels <= 4, `${tag} panels 应为 1–4`)
  ok(fig.image === `/xiehua/${fig.id}.svg`, `${tag} 图片路径应为 /xiehua/${fig.id}.svg`)
  ok(Array.isArray(fig.ratio) && fig.ratio[0] === 760 && fig.ratio[1] === 560, `${tag} 比例应为 [760, 560]`)
  ok(Array.isArray(fig.grades) && fig.grades.includes(1) && fig.grades.includes(2), `${tag} 应适用一、二年级`)
  ok(Array.isArray(fig.tags) && fig.tags.length >= 2, `${tag} 缺 tags`)
  ok((fig.panels > 1) === fig.tags.includes('multi'), `${tag} 多幅图应带 multi 标签，单幅图不带`)
  ok(typeof fig.caption === 'string' && fig.caption.length >= 6, `${tag} 缺图注`)
  ok(fig.keywords && typeof fig.keywords === 'object', `${tag} 缺 keywords`)
  for (const el of XIEHUA_ELEMENTS) {
    const arr = fig.keywords[el.key]
    ok(Array.isArray(arr) && arr.length >= 3 && arr.every((w) => typeof w === 'string' && w.trim()), `${tag} 线索 ${el.key} 应至少 3 个词`)
  }
  ok(Array.isArray(fig.prompts) && fig.prompts.length === 3 && fig.prompts.every((p) => p.includes('？')), `${tag} 应有 3 个观察问题`)
  ok(typeof fig.sample === 'string' && fig.sample.length >= 40, `${tag} 范文过短或缺失`)
  ok(xiehuaTopics.some((t) => t.figureOk(fig)), `${tag} 没有任何专题可用`)
  ok(getXiehuaFigure(fig.id) === fig, `${tag} getXiehuaFigure 未返回自身`)

  const file = path.join(root, 'public', fig.image.replace(/^\//, ''))
  ok(fs.existsSync(file), `${tag} 缺 SVG 文件：${file}`)
  if (fs.existsSync(file)) {
    const svg = fs.readFileSync(file, 'utf8')
    ok(svg.startsWith('<svg '), `${tag} SVG 应以 <svg 开头`)
    ok(svg.includes('viewBox="0 0 760 560"'), `${tag} SVG 缺少 760 × 560 viewBox`)
    ok(svg.trim().endsWith('</svg>'), `${tag} SVG 未正常闭合`)
    ok(!/<script/i.test(svg), `${tag} SVG 不应含 script`)
    ok(!/\son[a-z]+\s*=/i.test(svg), `${tag} SVG 不应含事件属性`)
    ok(!/javascript:|data:|href=|xlink:/i.test(svg), `${tag} SVG 不应含外部引用`)
    ok(!/gradient|<image|<foreignObject/i.test(svg), `${tag} SVG 不应含渐变或外部位图`)
    const tags = (svg.match(/<\/?([a-zA-Z][\w:-]*)/g) || []).map((s) => s.replace(/^<\/?/, '').toLowerCase())
    ok(tags.every((t) => ALLOWED_SVG_TAGS.has(t)), `${tag} SVG 含未白名单标签：${[...new Set(tags.filter((t) => !ALLOWED_SVG_TAGS.has(t)))].join(',')}`)
    // 多幅图必须在 SVG 内画出对应数量的画框（大圆角外框，宽高与布局脚本一致）
    if (fig.panels > 1) {
      const frames = svg.match(/<rect x="[\d.]+" y="[\d.]+" width="(?:340|232|350)" height="(?:249\.3|170|257)" rx="12"/g) || []
      ok(frames.length === fig.panels, `${tag} 多幅图 SVG 画框数应为 ${fig.panels}，实际 ${frames.length}`)
    }
  }
}

// ---------- 4. 写话分析（只提示线索，不打分） ----------
ok(countXiehuaChars('春天来了！abc 123，') === 4, 'countXiehuaChars 只数汉字')
ok(countXiehuaChars('') === 0 && countXiehuaChars(null) === 0, '空文本汉字数应为 0')
ok(splitXiehuaSentences('今天天气很好。我们出去玩！你呢？').length === 3, '按句末标点切句')
ok(splitXiehuaSentences('第一句\n第二句。').length === 2, '换行也应切句')
ok(splitXiehuaSentences('').length === 0, '空文本句数应为 0')

const kite = getXiehuaFigure('kite')
const empty = analyzeXiehua('', kite, getXiehuaTopic('si-su'), '1')
ok(empty.chars === 0 && empty.sentences === 0 && empty.paragraphs === 0, '空文本统计应全为 0')
ok(empty.missing.length === 5 && empty.missing.includes('time') && empty.missing.includes('feeling'), '空文本应提示五类线索都未写到')
ok(empty.tips.length >= 2, '空文本应给出起步提示')
ok(empty.gradeNote.includes('一年级') && empty.gradeNote.includes('15–50'), '空文本应给年级参考')
ok(empty.hasOrder === false && empty.hasDialogue === false && empty.verbs.length === 0, '空文本不应识别顺序词 / 对话 / 动词')

// 每张图的范文应覆盖全部五类线索、无缺失、句数 ≥ 2
for (const fig of XIEHUA_FIGURES) {
  const topic = xiehuaTopics.find((t) => t.figureOk(fig))
  const a = analyzeXiehua(fig.sample, fig, topic, '2')
  ok(a.chars === countXiehuaChars(fig.sample), `${fig.id} 范文汉字数统计不一致`)
  ok(a.chars >= 40, `${fig.id} 范文过短：${a.chars} 字`)
  ok(a.sentences >= 2, `${fig.id} 范文句数不足：${a.sentences}`)
  ok(a.missing.length === 0, `${fig.id} 范文未覆盖线索：${a.missing.join(',')}`)
  for (const el of XIEHUA_ELEMENTS) {
    ok(Array.isArray(a.hits[el.key]) && a.hits[el.key].length >= 1, `${fig.id} 范文线索 ${el.key} 无命中`)
  }
  ok(a.endPunct === true, `${fig.id} 范文应以句末标点结尾`)
  ok(a.gradeNote.includes('符合二年级'), `${fig.id} 范文应落在二年级参考区间：${a.chars} 字 → ${a.gradeNote}`)
  ok(a.gradeNote.includes('二年级'), `${fig.id} 年级参考应随年级变化`)
}

// 片段：只写了时间
const partial = analyzeXiehua('春天来了。', kite, getXiehuaTopic('si-su'), '1')
ok(partial.chars === 4 && partial.sentences === 1, '片段字数 / 句数错误')
ok(partial.hits.time.includes('春天') && !partial.missing.includes('time'), '应识别到时间线索')
ok(['place', 'who', 'what', 'feeling'].every((k) => partial.missing.includes(k)), '应提示地点 / 人物 / 做什么 / 心情未写到')
ok(partial.tips.some((t) => t.includes('地点')) && partial.tips.some((t) => t.includes('图上有谁')), '缺失线索应给出温和提示')
ok(partial.endPunct === true, '句末带句号应识别为已加标点')

// 无句末标点
const noPunct = analyzeXiehua('春天 小明在公园放风筝 他们很高兴', kite, getXiehuaTopic('si-su'), '1')
ok(noPunct.endPunct === false, '无句末标点应识别为未加标点')
ok(noPunct.tips.some((t) => t.includes('句末') || t.includes('标点')), '无句末标点应提示加标点')
ok(noPunct.missing.length === 0, '无标点但五要素齐全时不应误报缺要素')

// 顺序词
const seq = analyzeXiehua('小明先挖坑，接着把树苗放进去，然后培土，最后浇水。', getXiehuaFigure('plant-tree'), getXiehuaTopic('duo-tu'), '2')
ok(seq.hasOrder === true && ['先', '接着', '然后', '最后'].every((w) => seq.orderWords.includes(w)), '应识别先 / 接着 / 然后 / 最后')
ok(seq.orderWords.includes('先') && seq.hasOrder, '顺序词识别失败')
const singleOrder = analyzeXiehua('他先走了。', kite, getXiehuaTopic('duo-tu'), '1')
ok(singleOrder.hasOrder === false, '只出现一个「先」不应判为顺序清楚')
ok(singleOrder.tips.some((t) => t.includes('先……接着')), '多幅图缺顺序词应给出接龙提示')
const noOrder = analyzeXiehua('春天，小明在公园放风筝，他很开心。', kite, getXiehuaTopic('duo-tu'), '2')
ok(noOrder.hasOrder === false && noOrder.tips.some((t) => t.includes('先……接着')), '多幅图专题写单幅图内容也应提示使用顺序词')

// 对话
const dlg = analyzeXiehua('小明说：“我们一起回家吧！”', getXiehuaFigure('rain'), getXiehuaTopic('xiang-xiang'), '1')
ok(dlg.hasDialogue === true, '应识别引号对话')
const noDlg = analyzeXiehua('下雨了，小明和小红一起回家。', getXiehuaFigure('rain'), getXiehuaTopic('xiang-xiang'), '1')
ok(noDlg.hasDialogue === false && noDlg.tips.some((t) => t.includes('对话')), '想象补白专题缺对话应提示补对话')

// 动作词（动作与细节）
const act = analyzeXiehua('下课了，他跑过去，拉起绳子，举起手。', getXiehuaFigure('rope-skip'), getXiehuaTopic('dong-zuo'), '1')
ok(act.verbs.includes('跑') && act.verbs.includes('拉') && act.verbs.includes('举'), '动作词识别失败')
ok(act.verbCount >= 3 && !act.tips.some((t) => t.includes('动作词')), '动作词 ≥ 3 不应再提示补动作')
const fewAct = analyzeXiehua('他跑。', getXiehuaFigure('rope-skip'), getXiehuaTopic('dong-zuo'), '1')
ok(fewAct.verbCount === 1 && fewAct.tips.some((t) => t.includes('动作词')), '动作词不足 3 个应提示')

// 格式与修改
const badFormat = analyzeXiehua('今天我很开心', kite, getXiehuaTopic('ge-shi'), '1')
ok(badFormat.endPunct === false && badFormat.tips.some((t) => t.includes('句号')), '格式专题无标点应提示加句号')
const goodFormat = analyzeXiehua('今天我很开心。', kite, getXiehuaTopic('ge-shi'), '1')
ok(goodFormat.endPunct === true && !goodFormat.tips.some((t) => t.includes('句号')), '格式专题有标点不应再提示')

// 年级参考切换
const g1 = analyzeXiehua('春天来了，小明在公园放风筝。', kite, getXiehuaTopic('si-su'), '1')
const g2 = analyzeXiehua('春天来了，小明在公园放风筝。', kite, getXiehuaTopic('si-su'), '2')
ok(g1.gradeNote.includes('一年级') && g2.gradeNote.includes('二年级'), '年级参考应随年级变化')
ok(g1.gradeNote !== g2.gradeNote, '不同年级的参考说明不应相同')
const tooLong = analyzeXiehua('春天来了。'.repeat(20), kite, getXiehuaTopic('si-su'), '1')
ok(tooLong.gradeNote.includes('超过') || tooLong.gradeNote.includes('符合'), '超长文本应给出参考说明而不报错')
ok(analyzeXiehua('春'.repeat(600), kite, getXiehuaTopic('si-su'), '1').chars <= 400, '分析应限制在 400 字以内')

// 自查清单 / 星级归一化
const fixedChecks = normalizeXiehuaChecks([true, 1, 0])
ok(fixedChecks.length === 6 && fixedChecks[0] === true && fixedChecks[1] === true && fixedChecks[2] === false && fixedChecks[5] === false, '自查清单应补齐为 6 项布尔值')
ok(normalizeXiehuaChecks(null).length === 6, '空自查清单应补齐 6 项')
const fixedStars = normalizeXiehuaStars({ content: 5, expression: -2, writing: 2.4 })
ok(fixedStars.content === 3 && fixedStars.expression === 0 && fixedStars.writing === 2, '星级应限制在 0–3 星')
ok(xiehuaStarDims.length === 3 && xiehuaStarDims.map((d) => d.key).join(',') === 'content,expression,writing', '星级维度应为内容 / 表达 / 书写')

// ---------- 5. 练习纸版式 ----------
const tianzi = templates.find((t) => t.id === 'tianzi-book')
ok(HANZI_CELL === 14 && HANZI_CELL === tianzi.layout.cell, '写话格应沿用模板库田字格参数 14 mm')
ok(XIEHUA_SHEET.headH === 12 && XIEHUA_SHEET.headGap === 1.5 && XIEHUA_SHEET.footH === 6.5, '页眉 / 页脚高度应与汉字专项一致')
ok(XIEHUA_SHEET.headH + XIEHUA_SHEET.headGap + 250 + XIEHUA_SHEET.footH === 270, 'A4 高度预算应为 270 mm')

const sheet = buildXiehuaSheet({ topicId: 'si-su', figureId: 'kite', grade: '1' })
ok(sheet.cols === 13 && sheet.rows === 11, `写话格应为 13 列 × 11 行，实际 ${sheet.cols} × ${sheet.rows}`)
ok(sheet.cell === 14 && sheet.gridW === 182 && sheet.gridH === 154, '写话格尺寸应为 182 × 154 mm')
ok(sheet.totalH === 269 && sheet.totalH <= 270, `练习纸总高应 ≤ 270 mm，实际 ${sheet.totalH}`)
ok(sheet.width === 210 && sheet.height === 297 && sheet.contentW === 186, '练习纸应为 A4 210 × 297 mm、版心宽 186 mm')
ok(sheet.title === '看图写话 · 四素句', `练习纸标题错误：${sheet.title}`)
ok(sheet.caption === '图 · 放风筝' && sheet.figureTitle === '放风筝', '练习纸图注错误')
ok(sheet.prompts.length === 3 && sheet.frames.length === 2, '练习纸应印 3 个观察问题与 2 个句式')
ok(sheet.gradeLabel === '一年级' && buildXiehuaSheet({ topicId: 'si-su', figureId: 'kite', grade: '2' }).gradeLabel === '二年级', '练习纸年级标签错误')
ok(buildXiehuaSheet({ topicId: 'si-su', figureId: 'kite', grade: '9' }).gradeLabel === '一年级', '非法年级应回落一年级')

for (const t of xiehuaTopics) {
  for (const g of ['1', '2']) {
    const fig = figuresForTopic(t.id)[0]
    const s = buildXiehuaSheet({ topicId: t.id, figureId: fig.id, grade: g })
    ok(s.cols === 13 && s.rows === 11 && s.totalH === 269, `专题 ${t.id} / 年级 ${g} 版式异常：${s.cols}×${s.rows} / ${s.totalH}mm`)
    ok(s.title.includes(t.label) && s.caption.includes(fig.title), `专题 ${t.id} / 年级 ${g} 标题或图注未跟随专题 / 图`)
    ok(s.prompts.join('|') === fig.prompts.join('|') && s.frames.join('|') === t.frames.join('|'), `专题 ${t.id} 支架内容未同步`)
  }
}
ok(buildXiehuaSheet({ topicId: 'duo-tu', figureId: 'kite', grade: '2' }).figureId === 'bird-rescue', '多幅图专题传单幅图应回落到第一张多幅图')

// ---------- 6. 直达链接参数校验 ----------
const q0 = normalizeXiehuaQuery(undefined)
ok(q0.topicId === 'si-su' && q0.figureId === 'kite' && q0.grade === '1', '空参数应回落四素句 / 放风筝 / 一年级')
const q1 = normalizeXiehuaQuery({ topic: 'kuo-ju', figure: 'snowman', grade: '2' })
ok(q1.topicId === 'kuo-ju' && q1.figureId === 'snowman' && q1.grade === '2', '合法直达参数应原样保留')
ok(normalizeXiehuaQuery({ topic: 'nope', figure: 'snowman', grade: '9' }).topicId === 'si-su', '非法专题应回落四素句')
ok(normalizeXiehuaQuery({ topic: 'nope', figure: 'snowman', grade: '9' }).grade === '1', '非法年级应回落一年级')
ok(normalizeXiehuaQuery({ grade: '3' }).grade === '1', '三年级及以上应回落一年级')
const q2 = normalizeXiehuaQuery({ topic: 'duo-tu', figure: 'kite', grade: '2' })
ok(q2.figureId === 'bird-rescue' && q2.figureId !== 'kite', '多幅图专题搭配单幅图应回落到第一张多幅图')
const q3 = normalizeXiehuaQuery({ topic: 'dong-zuo', figure: 'read' })
ok(q3.figureId !== 'read' && getXiehuaFigure(q3.figureId).tags.includes('action'), '动作专题搭配非动作图应回落到动作图')
ok(resolveXiehuaFigure('si-su', '不存在').id === 'kite', '不存在的图应回落到该专题第一张')
ok(resolveXiehuaFigure('duo-tu', 'tidy-room').id === 'tidy-room', '合法的多幅图应保留')

// ---------- 7. 历史记录存取（模拟 localStorage） ----------
const store = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
}
const { usePrintRecords, sanitizeRoute } = await import('../src/composables/usePrintRecords.js')
ok(Boolean(sanitizeRoute({ path: '/chinese/xiehua', query: { topic: 'duo-tu', figure: 'bird-rescue', grade: '2' } })), '看话写话路径应允许恢复')
ok(sanitizeRoute({ path: '/chinese/xiehua-other' }) === null, '近似路径不应通过校验')
ok(sanitizeRoute({ path: 'https://evil.example/chinese/xiehua' }) === null, '外部地址不应通过校验')

const api = usePrintRecords()
api.clearRecords()
const entry = {
  subjectKey: 'chinese',
  source: 'xiehua',
  title: '语文专项 · 看图写话 · 救小鸟',
  summary: '多幅图接龙 · 二年级 · 6 句 96 字',
  route: { path: '/chinese/xiehua', query: { topic: 'duo-tu', figure: 'bird-rescue', grade: '2' } },
  printScope: '打印练习纸（A4）',
  answerGroups: [
    { label: '写话原文', items: ['星期天早上，小明在公园发现一只受伤的小鸟。'] },
    { label: '自查与星级', items: ['四要素线索：时间（已提到）', '星级：内容 ★★★，表达 ★★，书写 ★'] },
  ],
  customData: {
    xiehuaText: '星期天早上，小明在公园发现一只受伤的小鸟。',
    checks: [true, false, true, false, true, false],
    stars: { content: 3, expression: 2, writing: 1 },
    topic: 'duo-tu',
    figure: 'bird-rescue',
    grade: '2',
  },
}
const rec = api.addRecord(entry)
ok(Boolean(rec && rec.id), '看图写话记录应能写入')
ok(rec && rec.source === 'xiehua' && rec.subjectKey === 'chinese', '记录应保留 source / subjectKey')
ok(rec && rec.route.path === '/chinese/xiehua' && rec.route.query.topic === 'duo-tu' && rec.route.query.figure === 'bird-rescue' && rec.route.query.grade === '2', '记录应保留直达参数')
ok(rec && rec.customData && rec.customData.xiehuaText === entry.customData.xiehuaText, '记录应保留写话原文')
ok(rec && JSON.stringify(rec.customData.checks) === JSON.stringify([true, false, true, false, true, false]), '记录应保留 6 项自查勾选（含 false）')
ok(rec && rec.customData.stars.content === 3 && rec.customData.stars.expression === 2 && rec.customData.stars.writing === 1, '记录应保留三维星级')
ok(rec && rec.customData.topic === 'duo-tu' && rec.customData.figure === 'bird-rescue' && rec.customData.grade === '2', '记录应保留专题 / 图 / 年级用于恢复')
ok(api.addRecord(entry) === null && api.count.value === 1, '同一套重复保存不应新增记录')
const entry2 = {
  ...entry,
  customData: { ...entry.customData, xiehuaText: '第二天，小明把小鸟放回了蓝天。' },
  answerGroups: [{ label: '写话原文', items: ['第二天，小明把小鸟放回了蓝天。'] }],
}
const rec2 = api.addRecord(entry2)
ok(Boolean(rec2) && api.count.value === 2, '写话内容变化后再次保存应新增记录')
ok(api.records.value.length === 2 && api.records.value[0].customData.xiehuaText === '第二天，小明把小鸟放回了蓝天。', '最新记录应排在最前')
api.clearRecords()

// ---------- 8. 页面与样式接入点 ----------
const routerSrc = read('src/router/index.js')
ok(routerSrc.includes("path: '/chinese/xiehua'") && routerSrc.includes('ChineseXiehuaView'), '路由应注册 /chinese/xiehua')
ok(/ChineseXiehuaView[\s\S]*?title:\s*'看图写话'/.test(routerSrc), '路由 meta.title 应为看图写话')
const recordsSrc = read('src/composables/usePrintRecords.js')
ok(recordsSrc.includes("'/chinese/xiehua'"), '历史记录白名单应包含 /chinese/xiehua')
const hanziSrc = read('src/views/ChineseHanziView.vue')
ok(hanziSrc.includes('practice-switch') && hanziSrc.includes('/chinese/xiehua') && hanziSrc.includes('看图写话'), '汉字专项页应提供看图写话切换入口')
const subjectSrc = read('src/views/SubjectView.vue')
ok(subjectSrc.includes('/chinese/xiehua') && subjectSrc.includes('说话与写话') && subjectSrc.includes('看图写话专项'), '学科页「说话与写话」应提供看图写话直达链接')
const viewSrc = read('src/views/ChineseXiehuaView.vue')
for (const needle of ['XiehuaFigure', 'XiehuaSelfCheck', 'XiehuaPaper', 'xiehua:draft:', 'xiehuaText', "source: 'xiehua'"]) {
  ok(viewSrc.includes(needle), `看图写话视图缺 ${needle}`)
}
ok(viewSrc.includes("path: '/chinese/xiehua'"), '视图内记录路由应为 /chinese/xiehua')
ok(viewSrc.includes('@update:checks') && viewSrc.includes('@update:stars'), '视图应接住自查清单与星级更新')
ok(
  viewSrc.includes('@update:model-value="setGrade"') &&
    viewSrc.includes('@update:model-value="setTopic"') &&
    viewSrc.includes('@click="setFigure(f.id)"'),
  '视图应支持年级 / 专题 / 选图切换'
)
// 「这张图的提示」：在线写话支架里两级展开（先 3 个观察问题，再线索词），默认收起，切图 / 切专题 / 清空后复位
ok(viewSrc.includes('这张图的提示') && viewSrc.includes('figure.prompts'), '视图应提供「这张图的提示」并展示该图的观察问题')
ok(viewSrc.includes('figureClueGroups') && viewSrc.includes('figure.value.keywords') && viewSrc.includes('XIEHUA_ELEMENTS'), '视图应按五类线索词分组展示 figure.value.keywords')
ok(/const showFigureHints = ref\(false\)/.test(viewSrc) && /const showFigureClues = ref\(false\)/.test(viewSrc), '提示与线索词应默认收起')
ok(/watch\([\s\S]*?resetFigureHints\(\)[\s\S]*?loadDraft\(\)/.test(viewSrc), '切图 / 切专题 / 切年级时应复位提示展开状态')
ok(/function clearAll\(\)[\s\S]*?resetFigureHints\(\)/.test(viewSrc), '清空后应复位提示展开状态')
const paperSrc = read('src/components/XiehuaPaper.vue')
ok(paperSrc.includes('PrintTitle') && paperSrc.includes('PrintFoot') && paperSrc.includes('HanziCell'), '练习纸应复用打印标题、品牌页脚与田字格单元')
ok(paperSrc.includes('mode="blank"') && paperSrc.includes('xh-write__indent'), '练习纸写话格应为空白田字格并标出首行空两格')
ok(!paperSrc.includes('figure.sample') && !paperSrc.includes('sheet.sample'), '练习纸不应印下水文')
ok(paperSrc.includes('第 1 页 / 共 1 页'), '练习纸页脚应标 1 页')
const selfSrc = read('src/components/XiehuaSelfCheck.vue')
ok(selfSrc.includes('不打分') && selfSrc.includes('xiehuaStarDims'), '自查卡应声明不打分并渲染三维星级')
const css = read('src/styles/main.css')
for (const needle of ['.practice-switch', '.xh-figs', '.xh-input', '.xh-check', '.xh-stars__btn', '.xh-sheet', '.xh-write__indent', '.xh-guide-link', '.xh-hint', '.xh-hint__prompts', '.xh-hint__word']) {
  ok(css.includes(needle), `样式缺 ${needle}`)
}
ok(/\.xh-input\s*\{[^}]*text-indent:\s*2em/s.test(css), '写话输入框应首行空两格（text-indent: 2em）')
ok(/@media print\s*\{[\s\S]*\.xh-work\s*\{\s*display:\s*none\s*!important;/.test(css), '打印时隐藏在线写话工作区，仅打印练习纸')
// 打印标题走 PrintTitle 矢量字形路径：练习纸标题用到的每个字都应在 serif-glyphs 表里，否则打印会退回系统字体
for (const t of xiehuaTopics) {
  const title = `看图写话 · ${t.label}`
  const miss = [...new Set(title)].filter((ch) => !(ch in serifGlyphs))
  ok(miss.length === 0, `专题 ${t.id} 练习纸标题有字形表缺字：${miss.join('')}`)
}
ok(read('package.json').includes('verify:xiehua'), 'package.json 应注册 verify:xiehua')

console.log(`看图写话校验：${checks} 项检查，${errors.length} 个错误`)
if (errors.length) {
  for (const e of errors.slice(0, 40)) console.error('FAIL:', e)
  process.exit(1)
}
