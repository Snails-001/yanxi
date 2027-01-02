// 打印记录回归校验：全科目覆盖、去重持久化、答案确定性还原、屏幕/打印约束
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')

let checks = 0
let errors = 0
function check(cond, msg) {
  checks += 1
  if (!cond) {
    errors += 1
    console.error('FAIL:', msg)
  }
}

// 1. 浏览器本地存储模拟（先于动态导入 composable）
const store = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
}

const { usePrintRecords, RECORD_SUBJECTS, formatRecordTime, sanitizeRoute } = await import(
  '../src/composables/usePrintRecords.js'
)
const { funMathPages } = await import('../src/data/fun-math.js')
const { generateFunMathPages } = await import('../src/data/fun-math-generate.js')
const { buildPaper } = await import('../src/data/papers.js')
const { usePinyinAnswers, pinyinAnswerKey } = await import('../src/composables/usePinyinAnswers.js')

const api = usePrintRecords()
const { records, count, open, openPrintRecords, closePrintRecords, addRecord, removeRecord, clearRecords, pendingRestore } = api

check(RECORD_SUBJECTS.map((s) => s.value).join(',') === 'all,math,chinese,english,templates', '科目筛选覆盖全部、数学、语文、英语、模板库')

const sample = (seed, source = 'fun') => ({
  subjectKey: 'math',
  source,
  title: `数学 · 趣味数学 · 种子 ${seed}`,
  summary: '4 张 A4 横向题卡',
  route: { path: '/math/arith', query: { type: 'fun', seed: String(seed) } },
  printScope: '打印题卡（含答案）',
  answerGroups: [{ label: '数字开花（一）', items: [`第 1 朵 · 花心 ${seed % 6 + 4}：3+4=7`] }],
})

clearRecords()
check(count.value === 0, '初始记录为空')
const first = addRecord(sample(101))
check(Boolean(first && first.id && first.answerGroups.length), '新增记录含 id 与答案组')
const again = addRecord(sample(101))
check(again === null && count.value === 1, '同一套重复打印不新增记录')
const second = addRecord(sample(202))
check(count.value === 2 && records.value[0].fingerprint !== records.value[1].fingerprint, '换一套产生新记录')
openPrintRecords()
check(open.value === true, '打开记录面板状态生效')
closePrintRecords()
check(open.value === false, '关闭记录面板状态生效')
check(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(formatRecordTime(first.createdAt)), '时间格式可读')

// 自定义内容快照：看拼音写词逐位打字作答与自定义筛选条件
const py = usePinyinAnswers()
const key = pinyinAnswerKey(['tiān', 'kōng'], 0)
py.setAnswer(key, '天')
const snap = { pinyinAnswers: py.snapshotAnswers() }
check(snap.pinyinAnswers[key] === '天', '打印记录可导出自定义打字作答快照')
const customRec = addRecord({
  subjectKey: 'chinese',
  source: 'hanzi',
  title: '语文专项 · 看拼音写词',
  route: { path: '/chinese/hanzi', query: { type: 'pinyin-word', content: 'tian1kong1' } },
  answerGroups: [{ label: '作答', items: ['tiān kōng → 天 □'] }],
  customData: snap,
})
check(Boolean(customRec && customRec.customData.pinyinAnswers[key] === '天'), '自定义内容随记录持久化')
pendingRestore.value = { id: customRec.id, customData: customRec.customData }
check(pendingRestore.value.customData.pinyinAnswers[key] === '天', '恢复载荷携带自定义内容')
py.clearAnswers()
check(py.getAnswer(key) === '', '清空作答后为空')
py.restoreAnswers(customRec.customData.pinyinAnswers)
check(py.getAnswer(key) === '天', '恢复记录后回填自定义打字作答')
pendingRestore.value = null
removeRecord(customRec.id)
removeRecord(first.id)
check(count.value === 1, '删除单条记录生效')

// 持久化回读：模拟重新加载页面后 localStorage 中仍有记录
const raw = store.get('practice-bank:print-records:v1')
check(Boolean(raw && JSON.parse(raw).length === 1), '记录写入 localStorage 可持久化')

// 上限保护
for (let i = 0; i < 120; i += 1) addRecord(sample(1000 + i))
check(count.value <= 80, '记录条数受上限保护')
clearRecords()
check(count.value === 0, '清空全部记录生效')

// 2. 全科目页面接入核对
const headerSrc = read('src/components/SiteHeader.vue')
for (const token of ['navItems', 'openPrintRecords', 'nav__record', '历史记录（{{ recordCount }}）']) {
  check(headerSrc.includes(token), `SiteHeader 顶部导航包含 ${token}`)
}
check(headerSrc.indexOf('v-for="item in navItems"') < headerSrc.indexOf('class="nav__link nav__record"'),
  '打印记录按钮位于顶部导航「联系」之后')
check(!read('src/components/SiteFooter.vue').includes('openPrintRecords'), '页脚不再重复放打印记录入口')

const entries = [
  ['src/App.vue', ['PrintRecordsPanel']],
  ['src/components/PrintRecordsPanel.vue', ['usePrintRecords', '恢复此套', '重新打印', 'no-print']],
  ['src/views/MathArithView.vue', ['recordCurrent', 'reseed', 'funGenerated', 'problems']],
  ['src/views/ChineseHanziView.vue', ['recordCurrent', 'printPaper', 'pinyinAnswers']],
  ['src/views/SubjectPaperView.vue', ['recordCurrent', 'printPaper', 'p.sections']],
  ['src/views/SubjectView.vue', ['recordCurrent', 'pagedQuestions', 'stateOf']],
  ['src/views/TemplatesView.vue', ['recordCurrent', 'printPaper']],
]
for (const [file, needles] of entries) {
  const text = read(file)
  for (const n of needles) check(text.includes(n), `${file} 包含 ${n}`)
}
const pageFiles = [
  'src/views/MathArithView.vue',
  'src/views/ChineseHanziView.vue',
  'src/views/SubjectPaperView.vue',
  'src/views/SubjectView.vue',
  'src/views/TemplatesView.vue',
]
for (const file of pageFiles) {
  const text = read(file)
  check(!text.includes('function openRecords'), `${file} 不再重复放打印记录入口按钮`)
}
check(!read('src/views/MathArithView.vue').includes('手动保存记录'), 'MathArithView 左侧栏不提供手动保存记录按钮')
for (const file of ['src/views/SubjectPaperView.vue', 'src/views/SubjectView.vue']) {
  const text = read(file)
  check(text.includes('v-if="subjectKey === \'english\'"'), `${file} 仅英语学科保留手动保存记录按钮`)
  check(text.includes('手动保存记录'), `${file} 英语学科保留手动保存记录按钮`)
}
check(read('src/views/ChineseHanziView.vue').includes('保存模板'), 'ChineseHanziView 专项练习按钮文案为保存模板')
{
  const src = read('src/views/ChineseHanziView.vue')
  const m = /function saveCurrentRecord\(\)\s*\{([\s\S]*?)\n\}/.exec(src)
  check(!!m, 'ChineseHanziView 存在 saveCurrentRecord')
  check(!!m && m[1].includes("recordCurrent('保存模板')"), '保存模板按钮写入历史记录并标记来源：保存模板')
  check(!!m && m[1].indexOf('flushContent') > -1 && m[1].indexOf('flushContent') < m[1].indexOf('recordCurrent'), '保存模板先同步输入内容再存档')
}
check(!read('src/views/ChineseHanziView.vue').includes('手动保存记录'), 'ChineseHanziView 不再提供手动保存记录按钮')
check(read('src/views/TemplatesView.vue').includes('保存模板'), 'TemplatesView 右侧面板提供保存模板按钮')

// 2a. 自定义内容 / 自定义版式页的手动存档与恢复
const hanziSrc = read('src/views/ChineseHanziView.vue')
for (const token of ['currentPinyinSnapshot', 'snapshotAnswers', 'restoreAnswers', 'pendingRestore', 'customData']) {
  check(hanziSrc.includes(token), `ChineseHanziView 支持自定义内容存档与恢复：${token}`)
}
const subjectSrc = read('src/views/SubjectView.vue')
for (const token of ['pendingRestore', 'customData', 'filters', 'onlyWrong']) {
  check(subjectSrc.includes(token), `SubjectView 支持自定义筛选存档与恢复：${token}`)
}
const detailSrc = read('src/views/TemplatesView.vue')
check(detailSrc.includes('练习 ${PRACTICE_PAGES} 页'), '模板页记录摘要包含固定练习页数')
check(!detailSrc.includes('练习页数'), '模板页已取消练习页数选择')
check(!detailSrc.includes('q.pages'), '模板页链接与记录不再带 pages 参数')
check(read('src/data/booklet.js').includes('export const PRACTICE_PAGES = 32'), '小册子练习页数统一固定为 32 页')
check(!read('src/components/BookletSheet.vue').includes('imposition__caption'), '模板库小册子印张不再显示骑马钉页序标注')
check(!read('src/components/BookletCover.vue').includes('共 {{ total }} 页'), '模板库小册子封面不再显示整册页数')
check(read('src/components/PrintRecordsPanel.vue').includes('pendingRestore'), '记录面板传递自定义内容恢复载荷')

// 2b. 口径锁定：打印自动记入历史记录（换一套不自动存档）；仍保留面板内手动保存当前页入口
const funcsOf = (file) => {
  const text = read(file)
  const out = {}
  for (const name of ['reseed', 'printWith', 'printPaper', 'openRecords']) {
    const m = new RegExp(`function ${name}\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}`).exec(text)
    if (m) out[name] = m[1]
  }
  return out
}
const mathFuncs = funcsOf('src/views/MathArithView.vue')
check(!mathFuncs.reseed.includes('recordCurrent'), '换一套不自动存档')
check(mathFuncs.printWith.includes('recordCurrent'), '数学专项打印自动记入历史记录')
for (const file of [
  'src/views/MathArithView.vue',
  'src/views/ChineseHanziView.vue',
  'src/views/SubjectPaperView.vue',
  'src/views/SubjectView.vue',
  'src/views/TemplatesView.vue',
  'src/components/PrintRecordsPanel.vue',
]) {
  const text = read(file)
  check(!text.includes('useCurrentPageSaver') && !text.includes('currentSaver'), `${file} 不再引用已移除的当前页存档注册机制`)
}
check(!read('src/composables/usePrintRecords.js').includes('registerCurrentSaver'), 'usePrintRecords 已移除当前页存档注册机制')
for (const file of ['src/views/ChineseHanziView.vue', 'src/views/SubjectPaperView.vue', 'src/views/TemplatesView.vue']) {
  check(funcsOf(file).printPaper.includes('recordCurrent'), `${file} 打印自动记入历史记录`)
}
// 打印函数必须先存档再调起打印（window.print 之后记录来不及写入的情况避免）
for (const [file, fn] of [
  ['src/views/MathArithView.vue', mathFuncs.printWith],
  ['src/views/ChineseHanziView.vue', funcsOf('src/views/ChineseHanziView.vue').printPaper],
  ['src/views/SubjectPaperView.vue', funcsOf('src/views/SubjectPaperView.vue').printPaper],
  ['src/views/TemplatesView.vue', funcsOf('src/views/TemplatesView.vue').printPaper],
]) {
  check(fn && fn.indexOf('recordCurrent') > -1 && fn.indexOf('recordCurrent') < fn.indexOf('window.print'), `${file} 打印时先记入历史记录再调起打印`)
}
const panelSrc = read('src/components/PrintRecordsPanel.vue')
check(!panelSrc.includes('保存当前页为记录') && !panelSrc.includes('saveCurrent'), '历史记录面板已移除手动保存按钮（打印自动记入）')
check(!panelSrc.includes('>关闭</button>'), '面板头部不再有「关闭」按钮')
check(panelSrc.includes('@click.self="closePanel"'), '点击面板外遮罩空白处关闭历史记录窗口')
check(panelSrc.includes('历史记录') && !panelSrc.includes('打印记录'), '面板文案统一为历史记录')
check(!read('src/components/SiteHeader.vue').includes('打印记录'), '页头按钮文案已改为历史记录')

// 3. 屏幕/打印样式与纪律
const css = read('src/styles/main.css')
for (const token of ['.pr-mask', '.pr-dialog', '.pr-item', '.pr-answers__list', '历史记录']) {
  check(css.includes(token), `main.css 包含 ${token}`)
}
check(!/\.pr-(mask|dialog|item|tabs|answers)[\s\S]{0,400}(animation|transition)\s*:/.test(css), '打印记录样式不含动画或过渡')

// 4. 存档参数确定性复现答案（趣味数学 + 三科试卷）
for (const seed of [7, 43, 999]) {
  const pages = generateFunMathPages(funMathPages, seed)
  const saved = {
    subjectKey: 'math',
    source: 'fun',
    title: `数学 · 趣味数学 · 种子 ${seed}`,
    route: { path: '/math/arith', query: { type: 'fun', seed: String(seed) } },
    answerGroups: pages.map((p, pi) => ({
      label: funMathPages[pi].title,
      items: p.flowers.map((f, fi) => `第 ${fi + 1} 朵 · 花心 ${f.target}：${f.petals.map((x) => x.text).join('、')}`),
    })),
  }
  addRecord(saved)
  const restored = records.value.find((r) => r.route.query.seed === String(seed))
  const rebuilt = generateFunMathPages(funMathPages, Number(restored.route.query.seed))
  const rebuiltGroups = rebuilt.map((p, pi) =>
    p.flowers.map((f, fi) => `第 ${fi + 1} 朵 · 花心 ${f.target}：${f.petals.map((x) => x.text).join('、')}`).join('|')
  )
  const savedGroups = restored.answerGroups.map((g) => g.items.join('|'))
  check(JSON.stringify(savedGroups) === JSON.stringify(rebuiltGroups), `趣味数学种子 ${seed} 恢复后答案逐条一致`)
  for (const g of restored.answerGroups) {
    for (const item of g.items) {
      const body = item.split('：')[1] || ''
      for (const expr of body.split('、')) {
        const m = /^(\d+)([+-])(\d+)=(\d+)$/.exec(expr.trim())
        if (!m) {
          // 前 3 张只写算式 a+b / a-b，结果为花心
          const m2 = /^(\d+)([+-])(\d+)$/.exec(expr.trim())
          const target = Number(item.match(/花心 (\d+)/)[1])
          check(Boolean(m2) && (m2[2] === '+' ? Number(m2[1]) + Number(m2[3]) : Number(m2[1]) - Number(m2[3])) === target,
            `趣味数学算式 "${expr}" 复算等于花心 ${target}`)
          continue
        }
        const val = m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3])
        check(val === Number(m[4]), `趣味数学完整等式 "${expr}" 复算正确`)
      }
    }
  }
}
clearRecords()

for (const subjectKey of ['math', 'chinese', 'english']) {
  const cfg = { subjectKey, grade: 3, presetId: 'unit-test', scope: 'grade', set: 17 }
  const p = buildPaper(cfg)
  const groups = p.sections.filter((s) => s.questions.length).map((s) => ({
    label: s.title,
    items: s.questions.map((q) => `${q.no}. ${q.answer}`),
  }))
  addRecord({
    subjectKey,
    source: 'paper',
    title: `${subjectKey}试卷`,
    route: { path: `/${subjectKey}/paper`, query: { ...cfg, grade: '3', set: '17' } },
    answerGroups: groups,
  })
  const rec = records.value[0]
  const rebuilt = buildPaper({
    subjectKey,
    grade: Number(rec.route.query.grade),
    presetId: rec.route.query.presetId,
    scope: rec.route.query.scope,
    set: Number(rec.route.query.set),
  })
  const rebuiltGroups = rebuilt.sections.filter((s) => s.questions.length).map((s) =>
    s.questions.map((q) => `${q.no}. ${q.answer}`).join('|')
  )
  check(JSON.stringify(groups.map((g) => g.items.join('|'))) === JSON.stringify(rebuiltGroups),
    `${subjectKey} 试卷按存档套号恢复后答案逐条一致`)
  clearRecords()
}

// 7. P2 本地存储恢复安全：路径白名单、query 清洗、原型污染防护
check(sanitizeRoute({ path: 'https://evil.example' }) === null, '拒绝外部协议路径')
check(sanitizeRoute({ path: '//evil.example' }) === null, '拒绝协议相对路径')
check(sanitizeRoute({ path: '/unknown' }) === null, '拒绝未知站内路径')
check(sanitizeRoute({ path: '/templates/../admin' }) === null, '拒绝模板路径穿越')
check(sanitizeRoute({ path: '/templates/tianzi-book' }) === null, '拒绝已移除的模板详情路径')
check(sanitizeRoute({ path: '/templates', query: { pick: 'tianzi-book' } }) !== null, '允许模板库工作台路径与 pick 参数')
const dirty = sanitizeRoute({
  path: '/math/arith',
  query: { seed: '7', __proto__: 'bad', ['x!']: 'bad', big: 'a'.repeat(300) },
})
check(Boolean(dirty && dirty.path === '/math/arith' && dirty.query.seed === '7'
  && !Object.hasOwn(dirty.query, '__proto__') && !Object.hasOwn(dirty.query, 'x!')
  && !Object.hasOwn(dirty.query, 'big')),
'清洗 query 危险键与超长值')
check(addRecord({ title: '恶意路径', route: { path: 'https://evil.example' }, answerGroups: [] }) === null,
  '非法路径记录无法写入')
clearRecords()
const hostile = JSON.parse('{"__proto__":{"polluted":true},"pinyinAnswers":{"mā ma#0":"妈"}}')
const safeRec = addRecord({
  title: '自定义快照',
  route: { path: '/chinese/hanzi', query: { type: 'pinyin-word' } },
  answerGroups: [],
  customData: hostile,
})
check(Boolean(safeRec && safeRec.customData && safeRec.customData.pinyinAnswers['mā ma#0'] === '妈'
  && !Object.prototype.polluted), '自定义快照保留正常作答且过滤原型污染键')
check(read('src/components/PrintRecordsPanel.vue').includes('sanitizeRoute(rec.route)'),
  '恢复预览前再次校验路径白名单')
clearRecords()

console.log(`print-records checks: ${checks}, errors: ${errors}`)
if (errors > 0) process.exit(1)
