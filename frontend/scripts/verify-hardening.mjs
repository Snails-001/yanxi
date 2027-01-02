// 代码审查修复回归校验：覆盖 P0/P1/P2 安全与性能 10 项修复，防止回退
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const project = path.resolve(frontend, '..')
const read = (p) => fs.readFileSync(path.isAbsolute(p) ? p : path.join(frontend, p), 'utf8')

let checks = 0
let errors = 0
function check(cond, msg) {
  checks += 1
  if (!cond) {
    errors += 1
    console.error('FAIL:', msg)
  }
}

// P0 后端配置安全
const settings = read(path.join(project, 'mysite/settings.py'))
check(!settings.includes('django-insecure-'), '不再硬编码 insecure SECRET_KEY')
check("os.environ.get('DJANGO_SECRET_KEY')", 'SECRET_KEY 从环境变量读取')
check("_env_bool('DJANGO_DEBUG', False)", 'DEBUG 默认关闭')
check("os.environ.get('DJANGO_ALLOWED_HOSTS'", 'ALLOWED_HOSTS 可配置且默认仅本地')
check('SECURE_SSL_REDIRECT =', '配置 SSL 跳转')
check('SESSION_COOKIE_SECURE =', '配置 Session Cookie Secure')
check('CSRF_COOKIE_SECURE =', '配置 CSRF Cookie Secure')
check('SECURE_HSTS_SECONDS =', '配置 HSTS')
check('SECURE_REFERRER_POLICY =', '配置 Referrer-Policy')
check('X_FRAME_OPTIONS =', '配置 X-Frame-Options')
check('mysite.middleware.ForceSecurityHeadersMiddleware', '注册安全响应头兜底中间件')
check(read(path.join(project, 'mysite/middleware.py')).includes("response['X-Frame-Options'] = 'SAMEORIGIN'"),
  'simpleui 移除 XFrameOptionsMiddleware 后仍强制下发 SAMEORIGIN（同源 iframe 可用，第三方仍被拒）')
check(read(path.join(project, 'mysite/checks.py')).includes('mysite.E001'), '部署检查强校验安全中间件')

// P1 安全：.gitignore 与 SVG 转义/白名单
const gitignore = read(path.join(project, '.gitignore'))
for (const line of ['.venv/', 'db.sqlite3', '__pycache__/', 'frontend/node_modules/', 'frontend/dist/']) {
  check(gitignore.includes(line), `.gitignore 忽略 ${line}`)
}
check(read('src/data/word-figures.js').includes("replace(/'/g, '&#39;')"), 'SVG 文本转义补全单引号')
const wordFigure = read('src/components/WordFigure.vue')
check(wordFigure.includes('ALLOWED_TAGS') && wordFigure.includes('safeSvg'), 'SVG v-html 前做标签白名单校验')

// P2 存储与恢复校验
const rec = read('src/composables/usePrintRecords.js')
check(rec.includes('sanitizeRoute') && rec.includes('ALLOWED_PATHS'), '打印记录恢复路径白名单')
check(rec.includes('FORBIDDEN_KEYS') && rec.includes('sanitizeJson'), '自定义快照原型污染防护与长度限制')
check(read('src/components/PrintRecordsPanel.vue').includes('sanitizeRoute(rec.route)'), '恢复前二次校验路径')
const contact = read('src/views/ContactView.vue')
check(contact.includes('MAX_MESSAGES = 30') && contact.includes('LIMITS'), '留言条数与字段长度上限')
check(contact.includes('浏览器本地存储空间不足'), '留言配额异常可见提示')
check(contact.includes("SUBMIT_URL = '/api/contact/messages/'")
  && contact.includes("apiFetch(SUBMIT_URL, { method: 'POST', body: payload })"),
  '在线留言通过 API 写入后端 ContactMessage 表')
check(!contact.includes('不会提交到服务器') && !read('src/data/site.js').includes('不会提交到服务器'),
  '留言文案不再声称只保存在浏览器本地')
const contactApi = read(path.join(project, 'exercises/api.py'))
check(contactApi.includes('ContactMessage.objects.create(') && contactApi.includes('validate_email'),
  '留言接口服务端二次校验并写入 ContactMessage')
check(read(path.join(project, 'exercises/urls.py')).includes("path('contact/messages/', api.create_contact_message"),
  '/api/contact/messages/ 路由已注册')
check(settings.includes("'system_keep': False")
  && settings.includes("'name': '在线留言'")
  && settings.includes("'/admin/exercises/contactmessage/'"),
  'simpleui 后台一级/二级「在线留言」菜单指向留言列表')
const wrong = read('src/composables/useWrongBook.js')
check(wrong.includes('typeof x === \'string\'') && wrong.includes('MAX_ITEMS'), '错题本元素类型与数量校验')

// P1 性能：首屏拆包、汉字输入防抖与字形队列
const router = read('src/router/index.js')
check(!router.includes('import SubjectView from'), '学科视图改为路由懒加载')
check((router.match(/\(\) => import\(/g) || []).length >= 8, '全部主要视图按需加载')
const vite = read('vite.config.js')
check(vite.includes('manualChunks') && vite.includes('bank-questions'), '题库分离为独立 chunk')
const home = read('src/views/HomeView.vue')
check(home.includes("await import('../data/index.js')"), '首页题库挂载后异步加载')
check(read('src/data/site-meta.js').includes('siteMeta'), '首页轻量元数据已生成')
check(read('src/data/labels.js').includes('difficultyLabel'), '轻量标签从题库解耦')
check(!read('src/components/QuestionCard.vue').includes("from '../data/index.js'"),
  '题目卡不静态引入整套题库')
const hanziView = read('src/views/ChineseHanziView.vue')
check(hanziView.includes('MAX_CONTENT_LEN = 400') && hanziView.includes('previewContent'),
  '自定义内容输入限长并防抖重排')
check(hanziView.includes('maxlength="400"'), '文本框限制最大输入长度')
const hanziData = read('src/data/hanzi-practice.js')
check(hanziData.includes('MAX_DOC_INPUT') && hanziData.includes('MAX_DOC_CHARS'), '数据层限制单次排版输入规模')
const glyphs = read('src/composables/useHanziGlyphs.js')
check(glyphs.includes('MAX_CONCURRENT = 6') && glyphs.includes('AbortController'),
  '字形加载并发队列与过期请求取消')

// P2 性能：记录裁剪、题库缓存、拖拽节流
check(rec.includes('itemBytes = JSON.stringify(item).length'), '记录裁剪按单条字节累加')
const index = read('src/data/index.js')
check(index.includes('cachedAll') && index.includes('byId = new Map'), '题库模块级缓存与 id 索引')
const drag = read('src/composables/dragScroll.js')
check(drag.includes('requestAnimationFrame') && drag.includes('syncTargets'),
  '拖拽检测 rAF 节流且动态维护 ResizeObserver')

// 打印一致性：衬线栈必须首选 Noto Serif SC（可变字体，含真实 600 字重）。
// 之前首选「思源宋体」（用户级只装 Heavy 单字重）或退到只有 400 单字重的 STSong / SimSun，
// 浏览器打印预览对合成加粗的中文衬线字会写出错误的字形步进（标题缺字 / 重叠）。
const serifVar = (read('src/styles/main.css').match(/--serif:\s*([^;]+);/) || [])[1] || ''
const idxNotoSerif = serifVar.indexOf('Noto Serif SC')
const idxSystemSong = Math.min(
  ...['Songti SC', 'STSong', 'SimSun'].map((f) => serifVar.indexOf(f)).filter((i) => i >= 0)
)
const idxSourceHan = serifVar.indexOf('Source Han Serif SC')
check(serifVar.trimStart().startsWith('"Noto Serif SC"'),
  '衬线字体栈首选 Noto Serif SC（真实 600 字重，避免打印合成加粗导致标题缺字）')
check(idxSystemSong >= 0 && (idxSourceHan < 0 || idxSystemSong < idxSourceHan),
  '系统宋体仍排在 Source Han Serif SC 之前作为回退')
check(idxNotoSerif >= 0 && idxNotoSerif < idxSystemSong,
  'Noto Serif SC 排在系统宋体之前')

// 打印一致性：数学专项练习纸在打印时撑满版心但不能顶到 273 mm。
// 实体打印机 / 浏览器默认边距会让实际可打印高度少几毫米，272 mm 曾把页脚挤到第二页（多打一页）；
// 268 mm 留 4–5 mm 余量，题目网格仍铺满整页、页脚留在本页。
const mainCss = read('src/styles/main.css')
check(mainCss.includes('.arith-sheet { min-height: 268mm; break-inside: avoid; page-break-inside: avoid; }'),
  '数学专项练习纸打印态撑满 A4 版心（268 mm，留 4–5 mm 余量），页脚不会溢到第二页')
check(!/\.arith-sheet,\s*\.arith__answers\s*\{[^}]*min-height:\s*0;/.test(mainCss),
  '数学专项打印态不再把练习纸 min-height 归零')

// 打印标题改成 SVG 字形路径：屏幕仍显示文字，打印时画 Noto Serif SC 600 的字形轮廓，
// 打印标题彻底不依赖本机字体（规避某些 Windows 环境下打印预览的衬线标题缺字 / 字宽错乱）。
const printTitleSrc = read('src/components/PrintTitle.vue')
const glyphData = read('src/data/serif-glyphs.js')
// 打印时隐藏浏览器扩展注入的浮层：iTab 新标签页把 <itab-launcher>（fixed 定位的黑条）挂在 <html> 下，
// 陪读蛙把 <read-frog> 挂在 <body> 下，打印时会被印在第一页顶部盖住标题，看起来像标题缺字 / 文字重叠。
check(mainCss.includes('html > :not(head):not(body),'), '打印样式在 html 级隐藏扩展注入的浮层节点')
check(mainCss.includes('body > :not(#app):not(script):not(style):not(link) { display: none !important; }'),
  '打印样式在 body 级隐藏扩展注入的浮层节点（仅保留 #app）')
check(mainCss.includes('.ptitle__svg { display: none; }'), '打印标题 SVG 默认隐藏（屏幕仍显示普通文字）')
check(mainCss.includes('.ptitle--path .ptitle__text { display: none; }') && mainCss.includes('.ptitle--path .ptitle__svg'),
  '打印时隐藏标题文字并改画 SVG 字形路径')
check(printTitleSrc.includes("from '../data/serif-glyphs.js'") && printTitleSrc.includes('supported'),
  'PrintTitle 引用字形表，缺字时回退普通文字')
check(glyphData.includes('export const serifGlyphMetrics = { upem: 1000, ascent: 880, descent: 120 }'),
  '字形表包含 em 盒度量（upem 1000 / ascent 880 / descent 120）')
for (const ch of ['2', '0', '以', '内', '连', '加', '减', '混', '合', '参', '考', '答', '案', '汉', '字', '帖', '田', '格', '本', '·', '（', '）']) {
  check(glyphData.includes(`${JSON.stringify(ch)}: [`), `字形表包含标题字符「${ch}」`)
}
for (const [file, snippet] of [
  ['src/views/MathArithView.vue', '<PrintTitle :text="sheetTitle" />'],
  ['src/views/MathArithView.vue', '<PrintTitle text="参考答案" />'],
  ['src/components/ExamSheet.vue', '<PrintTitle :text="examTitle" />'],
  ['src/components/ExamSheet.vue', '<PrintTitle :text="sec.title" />'],
  ['src/components/HanziPage.vue', '<PrintTitle :text="title" />'],
  ['src/components/BookletCover.vue', '<PrintTitle :text="template.name" />'],
  ['src/components/HanziCover.vue', '<PrintTitle :text="title" />'],
  ['src/components/PaperSheet.vue', '<PrintTitle :text="template.name" />'],
]) {
  check(read(file).includes(snippet), `${file} 打印标题改用 PrintTitle（${snippet}）`)
}

// 小册子打印：297 × 210 mm 印张与 A4 横向纸张完全相等，实体打印机不可打印边距 / 浏览器分页舍入
// 只要吃掉零点几毫米就溢出成一张空白页；页型留 5 mm 安全边，打印态把印张收进 287 × 200 mm 可用区
// （两页 122 × 175 mm 原尺寸，padding 12.5 / 21.5 mm 后与纸张的总留白和屏幕一致，版面坐标不变）。
check(/@page imposition\s*\{[^}]*size:\s*A4 landscape;[^}]*margin:\s*5mm;/.test(mainCss),
  '@page imposition 为 A4 横向并留 5 mm 安全边')
check(/\.imposition__sheet\s*\{[^}]*width:\s*287mm !important;[^}]*height:\s*200mm !important;[^}]*padding:\s*12\.5mm 21\.5mm !important;/s.test(mainCss),
  '打印态印张收进 287 × 200 mm 可用区，两页 122 × 175 mm 仍居中')
// 印张用命名页 imposition；根元素若留在默认纵向 @page，印张之后的匿名尾部内容会落回默认纵向页，
// 在打印预览末尾多出一张纵向空白页。小册子模式把命名页挂到根元素（同趣味数学的 paper-landscape 做法）。
check(mainCss.includes('html.print-imposition-doc') && mainCss.includes('html.print-imposition-doc body { page: imposition; }'),
  '小册子打印时根元素锁定 imposition 命名页（防止末尾多一张纵向空白页）')
check(read('src/views/ChineseHanziView.vue').includes("classList.toggle('print-imposition-doc'"),
  '汉字书写小册子切换 print-imposition-doc 根类')
check(read('src/views/TemplateDetailView.vue').includes("classList.toggle('print-imposition-doc'"),
  '模板库小册子切换 print-imposition-doc 根类')
check(mainCss.includes('.app-shell { min-height: 0; }'),
  '打印态取消 .app-shell 的 100vh 最小高度（避免超出页高的舍入余量）')
check(mainCss.includes('#app > :not(.app-shell) { display: none !important; }'),
  '打印态隐藏注入 #app 根下的非应用节点（防止尾部内容多出空白页）')

// 应用题解析渐进揭示（先想后看）：屏幕端分步折叠、逐步展开；打印态 CSS 强制全展开
check(read('src/components/QuestionCard.vue').includes("import WordFigure from './WordFigure.vue'"),
  'QuestionCard 引入 WordFigure 渲染 bank 应用题示意图')
check(/const explain = computed\(\(\) => \(isWord\.value && q\.value\.explain \? q\.value\.explain : null\)\)/.test(read('src/components/QuestionCard.vue')),
  'QuestionCard 从题目对象取结构化解析 explain')
check(read('src/components/QuestionCard.vue').includes('下一步（还剩 {{ stepsLeft }} 步）'),
  'QuestionCard 分步渐进提供「下一步」按钮')
check(read('src/components/QuestionCard.vue').includes('一次全部展开'),
  'QuestionCard 提供「一次全部展开」快捷按钮')
check(/:class="\{ 'is-collapsed': i >= stepShown \}"/.test(read('src/components/WordExplain.vue')),
  'WordExplain 分步按 is-collapsed 折叠（先想后看）')
check(/:class="\{ 'is-collapsed': !allShown \}"/.test(read('src/components/WordExplain.vue')),
  'WordExplain 综合列式在全展开后才显示')
check(/\.word-card__step\.is-collapsed \{ display: none; \}/.test(mainCss),
  '屏幕态折叠步骤用 display: none（不占位）')
check(/@media print \{\s*\.word-card__step\.is-collapsed \{ display: grid !important; \}/.test(mainCss),
  '打印态强制展开全部步骤（纸面解析完整）')
check(mainCss.split('.word-expl__stepbtns').length >= 2 && mainCss.includes('.word-expl__stepbtns { display: none !important; }'),
  '打印态隐藏渐进按钮（纸面无交互控件）')
check(/@media screen and \(min-width: 768px\) \{\s*\.word-expl__top \{ grid-template-columns: minmax\(0, 1\.05fr\) minmax\(0, 1fr\); gap: 14px; \}/.test(mainCss),
  '屏幕宽屏解析区图与思路两列并排（窄屏/打印单列）')

console.log(`hardening checks: ${checks}, errors: ${errors}`)
if (errors > 0) process.exit(1)
