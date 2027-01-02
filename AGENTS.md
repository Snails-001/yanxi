# AGENTS.md

本文件为在本项目中工作的 AI 代理（及人类开发者）提供项目上下文与操作约束。
内容基于实测，写于 2026-12-31。前台为**小学 1–6 年级练习题库网站**，后端仍为骨架。

## 项目概览

「习题练习」（品牌名 **砚习**）是一个前后端分离的 Django + Vue 3 项目：

- **后端** Django 6.1.4，只负责 JSON 接口与后台管理，不渲染前台页面
- **前台** Vue 3 + Vite 8 + vue-router 4，小学 1–6 年级练习题库网站（数学 / 语文 / 英语 / 模板库 / 联系）
- **后台** Django admin + django-simpleui 主题，界面为中文

## 目录结构

```
习题练习/
├── manage.py              Django 入口
├── requirements.txt       Python 依赖（已固定版本；含 gunicorn）
├── Dockerfile / docker-compose.yml / .dockerignore / .env.example   生产容器构建（多阶段：Vite 构建 → Django/gunicorn → nginx）
├── deploy/nginx.conf      生产 nginx 站点配置（HTTPS 示例见 deploy/nginx.https.conf.example）
├── DEPLOY.md              生产部署手册（Docker 部署、HTTPS、SMTP、生产短信配置、备份、排错）
├── LICENSE                PolyForm Noncommercial License 1.0.0（禁止商用）
├── db.sqlite3             SQLite 数据库（已迁移）
├── .venv/                 Python 虚拟环境（Python 3.12.10）
├── .gitignore             忽略 .venv、db.sqlite3、前端依赖与构建产物
├── mysite/                项目配置包
│   ├── settings.py        全局配置（密钥/DEBUG/ALLOWED_HOSTS/安全 Cookie/HSTS 走环境变量，默认生产口径）；末尾 `SIMPLEUI_CONFIG` 定义后台侧边栏菜单（一级/二级「在线留言」置顶，其余分组保持默认）
│   ├── middleware.py      ForceSecurityHeadersMiddleware：兜底 X-Frame-Options / nosniff / Referrer-Policy
│   ├── checks.py          项目级部署检查（校验安全中间件，静默 simpleui 导致的 security.W002）
│   ├── urls.py            根路由：/admin/ 与 /api/
│   ├── asgi.py / wsgi.py
├── exercises/             业务应用（示例接口 + 联系页在线留言存储与新增接口）
│   ├── views.py           index 视图，返回 JsonResponse
│   ├── urls.py            app_name = 'exercises'；`contact/messages/` 挂载在 /api/ 下
│   ├── api.py             公开接口 create_contact_message（POST /api/contact/messages/，CSRF + 校验 + 限流 + 入库）
│   ├── models.py          ContactMessage（联系页在线留言：称呼/身份/邮箱/主题/留言内容/提交时间）
│   ├── admin.py           注册 ContactMessageAdmin（列表含身份/主题中文标签、内容预览、提交时间；搜索/筛选/时间层级；菜单入口见 settings.SIMPLEUI_CONFIG）
│   ├── tests.py           16 个后端测试（创建入库/校验/限流/CSRF/405/413 + 后台菜单/真实数据列表/搜索筛选/登录跳转）
│   └── migrations/0001_initial.py（exercises_contactmessage 表）
├── accounts/              账号与云同步应用（用户认证、邮箱/手机号验证、找回密码、错题本与打印记录后端存储）
│   ├── models.py          UserProfile / AuthToken / PhoneCode / WrongBookItem / PrintRecord
│   ├── api.py             认证接口（CSRF/注册/登录/登出/me/改密/资料/邮箱验证/手机号验证码与绑定/邮箱与手机号找回重置密码）与云同步接口（错题本/打印记录）
│   ├── sms.py             短信发送可插拔后端（ConsoleSmsBackend 本地 / LocmemSmsBackend 测试 / HttpSmsBackend 生产网关）
│   ├── urls.py            挂载在 /api/ 下：auth/*、auth/email/*、auth/phone/*、auth/password/forgot|reset、wrongbook/、print-records/
│   ├── admin.py / tests.py（61 个后端测试）
│   └── migrations/0001_initial.py / 0002_userprofile_email_verified_and_more.py / 0003_phonecode_userprofile_phone_and_more.py
└── frontend/              Vue 前端工程（练习题库网站）
    ├── package.json       vue ^3.5.48 / vue-router ^4.6.5 / vite ^8.4.6 / @vitejs/plugin-vue ^6.1.2 / pinyin-pro ^3.29.5（仅生成汉字拼音表时用）
    ├── vite.config.js     端口 5173 + 代理配置
    ├── .npmrc             registry 指向腾讯云镜像
    ├── index.html         入口页，含 <div id="app">
    ├── src/
    │   ├── main.js        挂载路由与全局样式
    │   ├── App.vue        页头 + RouterView + 页脚
    │   ├── router/index.js        6 个根页面 + 登录/注册/我的账号 + 验证邮箱/忘记密码/重置密码 + 404（除首页外按需懒加载；beforeEach 登录守卫）
    │   ├── styles/main.css        全站样式（全局禁用 animation/transition；含认证与账号页样式）
    │   ├── composables/session.js        登录用户 id 与按账号分桶的存储键 scopedKey
    │   ├── composables/useAuth.js        登录态单例、apiFetch（同源 Cookie + 自动 X-CSRFToken）、ensureCsrf、safeRedirect，以及 sendVerifyEmail/verifyEmail/forgotPassword/resetPassword/sendPhoneCode/bindPhone/forgotPasswordByPhone/resetPasswordByPhone
    │   ├── composables/useCloudSync.js   登录后错题本/打印记录与后端同步（拉取合并 + 变更防抖回传）
    │   ├── composables/useWrongBook.js   错题本（localStorage 按账号分桶，登录后云同步）
    │   ├── composables/useQuestionPractice.js   题目练习的作答状态（按题目 id 存在内存，翻页保留）
    │   ├── composables/useHanziGlyphs.js   汉字笔顺字形按需加载（并发队列 ≤6 + 内容变更取消过期请求 + 缓存）
    │   ├── composables/usePinyinAnswers.js   看拼音写词「书写位逐位打字」的作答（模块级 reactive，键 = 词文本#音节序号，作答仅内存，可由打印记录保存快照并恢复）
    │   ├── composables/usePrintRecords.js   全科目打印记录（localStorage 按账号分桶 + 登录后云同步，去重、恢复载荷；打印自动记入）
    │   ├── composables/dragScroll.js   v-drag-scroll 指令，小册子/趣味数学预览栏按住左键直接拖动预览图平移（rAF 节流 + 动态 ResizeObserver）
    │   ├── composables/scrollIsolation.js   侧栏滚动隔离（document wheel 监听，侧栏内滚轮不带动页面滚动；main.js 启动时注册）
    │   ├── components/    SiteHeader / SiteFooter / QuestionCard（作答卡；应用题带 explain 时渲染示意图 + 思路 + 渐进分步）/ PickerBar
    │   │                 PaperSheet（用纸渲染）/ BookletCover（小册子封面）/ BookletSheet（印张拼版）/ ExamSheet（试卷）/ ClockFace（钟面）/ WordExplain（应用题解析：图 + 思路 + 分步，屏幕端分步渐进揭示、打印态 CSS 强制全展开）/ WordFigure（示意图 SVG）
    │   │                 HanziGlyph（笔画轮廓 SVG 字形）/ HanziCell（拼音格 + 田字格 + 字形）/ HanziPage（汉字练习页，A4 / 小册子）/ HanziCover（汉字小册子封面）/ HanziBookletSheet（汉字小册子印张）
    │   │                 BrandMark（打印纸品牌标：砚池图形 + 「砚习」字标，供 PrintFoot 与各纸张页脚使用）
    │   │                 PrintTitle（打印标题：屏幕显示文字，打印改画 SVG 字形路径，脱离系统字体）/ PrintFoot（打印纸页脚中间：品牌标 + 项目地址提示，居中）/ PrintRecordsPanel（全站历史记录面板：按科目筛选、展开答案、恢复预览、重新打印；Esc 或点击遮罩空白处关闭）
    │   │                 XiehuaFigure（看图写话题图 + 图注）/ XiehuaSelfCheck（线索自查 + 6 项清单 + 三维星级，只提示不打分）/ XiehuaPaper（看图写话 A4 练习纸：复用 .hz-sheet 与 HanziCell）
    │   ├── data/          math.js / chinese.js / english.js / templates.js / papers.js / arith.js / arith-layout.js / chain.js / muldiv.js / time-convert.js / clock.js / word-problems.js / word-solutions.js / word-figures.js / word-grade.js / math-practice.js / fun-math.js / fun-math-layout.js / fun-math-generate.js / hanzi-practice.js / pinyin-input.js / hanzi-pinyin.js（自动生成）/ xiehua.js（看图写话专题 / 分析 / 版式）/ xiehua-figures.js（14 组线稿图库与线索词、下水文）/ inline-answer.js / booklet.js / labels.js / site.js / site-meta.js（自动生成）/ serif-glyphs.js（自动生成的打印标题矢量字形表）/ index.js（题库模块级缓存 + id Map）
    │   │                  bank/（自动生成的扩充题库：math/chinese/english-bank.js）
    │   └── views/         HomeView / SubjectView / SubjectPaperView / MathArithView / ChineseHanziView / ChineseXiehuaView / TemplatesView / ContactView / LoginView / RegisterView / AccountView / VerifyEmailView / ForgotPasswordView / ResetPasswordView / NotFoundView
    ├── public/hanzi-data/ 9529 个汉字的笔顺笔画轮廓 JSON（{p 拼音, s 按笔顺的 SVG path 数组}）+ ARPHICPL.TXT 授权文本
    ├── public/xiehua/    14 张看图写话线稿 SVG（10 单幅 + 4 多幅，760 × 560，黑线 + 朱砂点，无渐变 / 脚本 / 外链）
    ├── public/fun-math/   4 张「数字开花」底图（flower-1..4-clean.webp 由全图连通域分类只擦文字笔画，轮廓与层级零改动、零残点；flower-1..4.webp 为去水印原图；flower-4-base.webp 为顶部空心字标题原图版；flower-4.webp 为去水印实心字备份）
    ├── scripts/           题库生成与校验脚本（generate-question-bank.mjs / generate-site-meta.mjs / verify-question-bank.mjs / verify-arith.mjs / verify-math-practice.mjs / verify-hanzi.mjs / verify-xiehua.mjs / verify-print-records.mjs / verify-hardening.mjs / verify-auth.mjs / generate-hanzi-data.mjs / generate-serif-glyphs.py（打印标题矢量字形表，需 fonttools）/ generators/ / data/hanzi-level1.txt 3500 常用字核对基准）
    ├── dist/              npm run build 产物
    └── node_modules/
```

## 前台页面

顶部导航路由固定为六项，顺序不可改：**首页 数学 语文 英语 模板库 联系**（定义在 `frontend/src/data/site.js` 的 `navItems`）；
「联系」之后附加一个「历史记录（N）」按钮（`SiteHeader.vue` 的 `.nav__record`，点击打开全站历史记录面板；内部仍用 `print-records` 键 / 接口命名）；
「打印记录」之后是账号入口（`.nav__user`：未登录显示「登录」→ `/login`，已登录显示昵称或用户名 → `/account`）。

品牌为 **砚习**（`frontend/src/data/site.js`：`name: '砚习'`、`fullName: '砚习 · 小学 1–6 年级练习题库'`、`tagline: '纸上练习，日日研习'`）。
页头 `SiteHeader.vue` 的 `.brand` 是内联 SVG 砚池标志（`.brand__logo`，30px，超椭圆方框 + 墨池 + 朱砂点，`currentColor` + `var(--accent)`）+ 宋体「砚习」（`.brand__mark`）+「小学 1–6 年级」（`.brand__sub`）；
浏览器标题由 `router/index.js` 的 `afterEach` 写为 `{meta.title} · 砚习`（无 meta 时 `砚习 · 小学 1–6 年级练习题库`），`index.html` 静态 `<title>` 同此并声明 `favicon.svg` / `favicon.png` / `apple-touch-icon.png`（在 `frontend/public/`）；
品牌源文件（SVG/透明 PNG 与 `index.html` 提案页）在仓库根目录 `brand/`。
短信签名 `PHONE_SMS_PREFIX`、邮件标题/正文与 `DEFAULT_FROM_EMAIL` 默认值均已统一为「砚习」（生产 `.env` 的 `DJANGO_DEFAULT_FROM_EMAIL` 请自行填正式发件人）；页脚「说明」列文案定义在 `site.js` 的 `footerNotes`（面向使用者的四条要点，不放开发端口信息）。

分段选择器 `PickerBar`（`.picker` + `.picker__item`，用于各页的年级 / 题型 / 难度 / 每页题数 / 卷型 / 范围 /
模板库筛选 / 小册子参数）的选项为 `flex: 1 1 0; min-width: max-content`，**等宽铺满整条**（放不下才换行，
行内仍铺满），不要在容器右侧留出「有边框无按钮」的空白段；专项练习侧栏用更高优先级的
`.practice-side .picker { display: grid; ... }` 覆盖为 2/3 列方块网格，不受影响。

| 路由 | 页面 | 内容 |
|---|---|---|
| `/` | 首页 | 数据条、三科入口、各年级训练重点表、今日一题、使用流程、特点、适用人群、常见问题 |
| `/math` `/chinese` `/english` | 学科页 | 年级切换（1–6）、页签「学什么 / 题目练习 / 试卷与练习」（数学与语文另有「专项练习」，分别跳 `/math/arith` 与 `/chinese/hanzi`）；学什么含能力目标、知识模块与课时、练习建议；题目练习含筛选（题型/难度/关键词/只看错题）与分页（每页 10/20/50 题可选，默认 10），**题目卡可直接在电脑上作答**（选择题点选项、判断题点对/错、填空题/计算题在括号或横线或结果处输入、应用题在下方写算式答句，点「提交答案」自动判分，答错自动入错题本，提交后答案填回原作答位并展开解析）；宽屏（≥1220px）与专项练习同一套侧栏布局：左侧 320px 筛选卡（题型、难度、关键词、每页题数，底部操作条常驻「只看错题 / 重置筛选 / 全部重新作答」与错题本计数、清空提示），右侧题目列表与分页 |
| `/math/paper` `/chinese/paper` `/english/paper` | 试卷页 | 学科页「试卷与练习」页签的独立页面：年级切换、卷型/抽题范围/套号（100 套）、答案预览、打印（试卷+答案 / 只打印试卷 / 只打印参考答案）、卷面预览；**答案直接标在对应题目上**（选择题/填空题填在括号或横线上，计算题填在等号后的作答横线上（不显示问号），判断题填在题干行末括号内（同卷括号右缘对齐），应用题排在题目下方）并附解析，不再有底部「参考答案」列表；**题目后不显示年级标签**（卷头已有年级，跨年级卷也不逐题标）；宽屏同样是左侧 320px 组卷设置卡（卷型、抽题范围、套号、答案开关、卷型说明，底部操作条常驻三个打印按钮）+ 右侧 A4 试卷；顶部导航仍高亮对应学科 |
| `/math/arith` | 数学专项练习 | 页内 `.type-bar` 七题型：加减练习 / 连加连减 / 乘除练习 / 时间换算 / 认识钟表 / 应用题 / 趣味数学（`?type=arith|chain|muldiv|time|clock|word|fun`）。加减/连加连减/乘除可设类型、横式或竖式、数值范围、进位（退位）规则、题量、行列（行数最多 25 行）；时间换算可选基础/进阶难度（复合单位）；认识钟表可选刻度（整时与半时 / 5 分钟间隔 / 任意）；应用题可按一至六年级适配出题（`grade=1..6`，按年级限可出题型与数字上限）或「不限年级」出 18 类，可选单一类型或「混合生成」，固定每题一行、只调每页行数。屏幕按 A4 纸（210×297mm）排版，答案直接显示在题目中（等号后、竖式横线下方或商的位置、时间括号内、钟面下方、应用题「答：」后），应用题显示答案时在每题下方直接展开示意图与解题思路（图在上、思路在下单列，按年级调整讲解深度），打印「练习 + 答案」时解析同样印在每题下方，无限「换一套」与打印；**趣味数学**（`type=fun`，`card=all|flower-1..4`）为 4 张「数字开花」涂色题卡：底图保留原图线稿轮廓与上下层关系，按正方形原始比例等比缩放为 200×200 mm 居中排入 **A4 横向 297×210 mm** 页面；花心得数按 seed 随机生成且同一张卡内互不重复（题目，始终显示），花瓣算式跟随花心自动生成（答案，可「关闭答案 / 显示答案」），字号与位置由 `fun-math-layout.js` 按原图文字连通域真实包围盒逐个实测标定，可无限「换一套」；底图用全图连通域分类仅清除文字笔画，轮廓与元素上下层关系零改动、零残点，不使用任何遮盖矩形；仅清除四角英文字母水印，第 4 张顶部「数字开花」四个字留外轮廓、去黑色填充（空心字）；预览栏 A4 横向显示、可左键拖动平移，打印跟随答案开关、每页一张 A4 横向；顶部导航高亮数学 |
| `/templates` | 模板库 | **24 份可打印书写用纸**（不是试卷）的字帖式工作台：顶部分类下拉 + 搜索、中央 A4/小册子真实尺寸等比预览、右侧用纸信息、主题色/线条/背景三组色卡与打印版式；预览与打印均只输出当前这 1 张（小册子为第 1 张 A4 印张正面）；附版式规格与打印注意事项 |
| `/chinese/hanzi` | 语文专项练习（汉字书写 / 看拼音写词） | 页内 `.type-bar` 六题型：汉字字帖 / 按笔顺描红 / 汉字描红（带笔顺）/ 汉字描红（带拼音）/ 看拼音写字 / 看拼音写词（`?type=zitie|bishun|miaohong-bishun|miaohong-pinyin|pinyin-write|pinyin-word`，默认 `zitie`）。汉字类题型支持自定义练习内容（`content`，输入即预览、按输入顺序保留重复汉字、内容超过一页自动分页、**空行或单独一行 `---` 强制另起一页**、忽略标点字母数字空格，默认 22 字）；带拼音描红与看拼音写字为 14 mm 拼音田字格（上 8 mm 四线三格：顶 / 底实线、中间两条浅色虚线、竖线贯通；拼音按书写规范排——字身占满中格、基线压第三线、单层 ɑ / ɡ，与模板库「拼音田字格本」格线一致）；**看拼音写词**（`pinyin-word`）一个词一组括号（括号里可以有 1 / 2 / 3 / 4 个位，按空格分词决定，组内拼音与拼音之间不隔开）：上方直接印带声调拼音（不用四线格）、每个拼音正下方一个书写位，每个位可单独打字（一位一个字、取最后输入的一个字），打出的字居中显示在该拼音正下方并随纸张打印（作答存内存，侧栏可「清空所填」）；空格分词决定每组几位与组间距（下一组另起一个括号、组间距更大）与整词去重，整词不跨行拆开（超长词按每行最大位数分段、每段各自成组），每行最多 12 位（A4）/ 8 位（小册子）整页印满括号格（空白行按空白括号组填满：A4 4+4+4、小册子 4+3）；输入拼音时音节后数字 1–4 自动标声调、不写数字不标声调，`v` 代 `ü`，也可直接输入汉字自动注音。**所有题型每页都印满整页格子**：自定义内容不够整页时，行式题型余下补空白格（字帖为田字格、看拼音写字 / 带拼音描红为拼音田字格），字块题型（按笔顺 / 带笔顺描红）的笔顺行（按笔顺描红为 13 / 8 格田字格行、带笔顺描红为 13 / 8 格示范田字格行）在行尾补空白格铺满整行，字块下方再按剩余高度补空白田字格行。打印版式 A4 / 32 开小册子（`format=a4|booklet`，`cover=0` 关闭小册子封面），小册子只输出整册第 1 张 A4 横向印张正面（预览与打印同一张）；**无实际内容的补齐页留白、不显示**（骑马钉页数仍补齐到 4 的倍数）；宽屏与数学专项练习同一套侧栏布局（左侧 320px 设置卡：练习内容、打印版式、小册子封面开关、说明卡，底部操作条为打印按钮），右侧按真实尺寸渲染 A4 练习纸或 A4 横向印张；顶部导航高亮语文。页内顶部有「汉字书写 / 看图写话」切换条（`.practice-switch`，链接带回 `grade`） |
| `/chinese/xiehua` | 语文专项练习（看图写话） | 与汉字书写共用的专项页：顶部「汉字书写 / 看图写话」切换条，左侧设置（年级 1–2、8 个训练专题、按专题筛选的选图列表、专题说明与句式、打印 / 保存记录），右侧在线写话工作区 + A4 练习纸预览。**8 个训练专题**：四素句 / 看图找要素 / 观察顺序 / 把句子写具体 / 动作与细节 / 想象补白 / 多幅图接龙 / 格式与修改（`?topic=si-su|zhao-yao-su|shun-xu|kuo-ju|dong-zuo|xiang-xiang|duo-tu|ge-shi`）；**14 组线稿图**（10 单幅 + 4 多幅：救小鸟 / 种花 / 帮奶奶提菜 / 整理房间），专题按图标签筛图（多幅接龙仅 4 幅连环图、动作与细节 12 幅、其余 14 幅），图不适用于专题时自动落该专题第一张；`?grade=1|2` 控制句数与字数参考（一年级 2–3 句 15–50 字，二年级 5–8 句 50–120 字）。在线写话区首行空两格（楷体 `text-indent: 2em`）；写话支架里的「这张图的提示」默认收起，点开给出该图 3 个观察问题，线索词再点一次才按五类（时间 / 地点 / 人物 / 做什么 / 心情）展开，切图 / 切专题 / 切年级 / 清空后复位；写完点「写完了，自查」给出**只提示线索、不打分**的自查卡（五要素 + 句末标点 / 顺序词 / 对话 / 动作词线索，6 项专题自查清单，内容 / 表达 / 书写三维 1–3 星自评，年级参考长度），范文默认折叠。草稿自动存 `localStorage`（`xiehua:draft:<figure>:<topic>:<grade>`，按账号分桶），切图 / 切专题 / 切年级各自保留。**A4 练习纸** 210 × 297 mm、12 mm 边距：页眉 12 mm（`PrintTitle` 标题「看图写话 · 专题」+ 姓名 / 班级 / 日期）+ 题图 70 mm + 图注 5 mm + 支架 20 mm（想一想 3 问 / 用句式 2 条 / 书写提示）+ 写话格 154 mm（14 mm 田字格 × 13 列 × 11 行 = 143 格，首行前两格斜纹标「空两格」）+ 页脚 6.5 mm，正文 249 ≤ 250 mm，整张 269 mm 落在一页 A4 内，**练习纸不印范文**；打印时只输出练习纸（`.xh-work` 隐藏）。「保存记录 / 打印练习纸」写入历史记录（`source: 'xiehua'`，含写话原文、自查勾选与星级快照，「恢复此套」回填）；顶部导航高亮语文，学科页「学什么」的「说话与写话」行有「看图写话专项」直达链接 |
| `/contact` | 联系 | 联系方式表、在线留言（提交到后端 `/api/contact/messages/` 写入 ContactMessage 表，本机另存一份历史列表）、常见问题 |

题库数据在 `frontend/src/data/`，共 6708 题：手写题 108 题（3 科 × 6 年级 × 6 题，编号 01–06，保留在各组最前）＋
自动生成题 6600 题（每年级每科每题型至少 100 题，存于 `src/data/bank/`，由三科入口文件合并）。
每题含 `type`、`difficulty`、`knowledge`、`stem`、`options`（选择题）、`answer`、`analysis`。
扩充题库由 `frontend/scripts/generate-question-bank.mjs` 按 `scripts/generators/` 下的数学参数化模板与语文/英语结构化语料确定性生成，
改题请改生成器后运行 `npm run gen:bank` 与 `npm run verify:bank`，不要直接编辑 `bank/*.js`。
`math-common.mjs` 的 `numDistractors()` 返回**字符串数组**，不可当作 `deltas` 再传给 `makeNumChoice()`（会触发 `"9" + "10" = "910"` 拼接）；
`makeNumChoice`/`qc` 传数值 deltas 数组，低年级可用 `min: 0` 过滤负数干扰项。
注意 `qc` 第 4 参数是**相对正确答案的增量**，不是绝对候选值：如答案 `-t` 要得到 `[t, 0, -t-1, -t+1]` 应传 `[2*t, t, -1, 1]`。

**人教版精校口径（2026-12-31）**：数学按人教版（2024）1–6 年级、语文按统编人教版 1–6 年级、
英语按人教版《新起点》**一年级起点** 1–6 年级。各年级知识点白名单与英语禁用语法（现在完成时、被动语态等）
集中在 `scripts/generators/textbook-map.mjs`；`scripts/verify-question-bank.mjs` 会逐题校验教材对齐、
解析长度 ≥16 字且无占位语、数学计算题复算与浮点长小数。解析过简时由 `generators/analysis-polish.mjs`
按学科与知识点补写解题方法；新增或调整知识点必须同步更新 `textbook-map.mjs`。
「今日一题」按日期取题，同一天不变；错题本与留言记录都存在浏览器本地存储，不上传服务器。

### 试卷与打印纸的分工（易混淆）

- **试卷**在独立试卷页 `/math/paper` `/chinese/paper` `/english/paper`（`views/SubjectPaperView.vue`），
  由 `frontend/src/data/papers.js` 的 `buildPaper()` 按学科实际题型动态生成；
  范围 `grade`（严格本年级，题量不足如实标记，不跨年级凑数）与 `subject`（本学科全年级）。
- 学科页顶部页签为「学什么 / 题目练习 / 试卷与练习」（数学、语文末尾另有「专项练习」跳独立专项页）：前两个是页内页签（`?tab=guide|questions`，默认 `questions`），
  第三个跳到独立试卷页；页签栏在桌面端吸顶于顶部导航下方（`top: 69px`），窄屏 ≤760px 不吸顶。
  改完学科页结构后用无头浏览器量 `document.documentElement.scrollHeight` 核对页面高度没有反弹。
- 卷型 4 种（课时小测 / 课后练习 / 单元测试卷 / 综合复习卷），每题型题数 `preset.perType` 按学段
  `{ low, mid, high }`（1–2 / 3–4 / 5–6 年级）取值：2/2/2、3/4/4、5/6/6、6/7/8 题；建议用时 `preset.duration`
  同样按学段给出。数学 5 种题型、语文与英语各 3 种题型，故一年级数学各卷 10 / 15 / 25 / 30 题，
  语英 6 / 9 / 15 / 18 题。
- **每卷型提供 100 套**（`paperSetCount`，套号 1–100）。抽题由 `pickBySeed()` 用
  `mulberry32(hashStr(seed))` 从题池无放回随机抽取，`seed = 学科|年级(跨年级为 all)|卷型|题型|范围|套号`：
  同套刷新不变、不同套题组不同，套内绝不重复、套间允许少量重题；跨年级卷（`scope=subject`）种子不含年级，
  各年级看到同一组 100 套。学科题池由 `subjectPoolOf()` 做模块级缓存。
- 链接直达：`/math/paper?grade=1&preset=unit-test&scope=grade&set=37&print=paper`（`preset` 卷型、`scope` 范围、
  `set` 套号 1–100、`print` 打印范围 paper/both/answers）。旧写法 `/math?preset=…&scope=…&set=…&print=…`
  或 `?tab=paper` 由 `SubjectView.vue` 的 `migrateLegacyPaperQuery()` 自动重定向到 `/x/paper` 并原样带参。
- 同页筛选按钮（年级/卷型/范围/套号/重置筛选）通过 `router.replace({ query })` 写回 URL，
  因此 `router/index.js` 的 `scrollBehavior` 必须对「同路径仅 query 变化」返回 `false`（保持滚动位置），
  否则点在页面下方的卷型/套号按钮会把用户甩回页面顶部；跨页面导航才 `{ top: 0 }`，前进/后退用 `savedPosition`。
- **模板库只放空白用纸**，数据在 `frontend/src/data/templates.js`，每份带 `layout` 版面参数（单位毫米），
  由 `components/PaperSheet.vue` 按真实尺寸渲染。**不要再把试卷塞回模板库。**
- 试卷渲染组件是 `components/ExamSheet.vue`，卷头标题带套号「（第 N 套）」。**答案不再放底部列表**，而是通过
  `data/inline-answer.js` 拆题干里的作答位（括号 `（　　）`、横线 `_{2,}`、计算题 `？`）后内联填充：
  多空题答案按 `；` → `……` → 空白分词拆给各空（如数学「48；交换」、语文「不但……而且……」、英语「will visit」）；
  选择题多空时按正确选项内容拆（如关联词选择填「不但 / 而且」）；题干无空位时在句末补 `（答案）`。
  **计算题结果处不显示问号**：`splitStem` 仍按 `？` 拆出作答位（`.exam__slot--q`），但 `.exam__slot-blank` 渲染为
  空白的作答横线（`display:inline-block; width:2.2em; border-bottom:1px solid`），显示答案时横线换成答案；
  打印用 `.exam--print-paper .exam__slot--q .exam__slot-blank { display:inline-block !important }` 保留横线宽度。
  **题目后不显示「［X年级］」标签**（`ExamSheet` 不再输出 `q.gradeName`），卷头已标明年级。
  应用题答案与解析放题下 `.exam__ansblock`。显示/隐藏由 `.exam__slot-blank`（空白作答位）与 `.exam__ans`（答案）
  互斥切换，并配合 `.exam__analysis` / `.exam__ansblock` / `.exam__writing`（答题虚线与多余作答横线）：
  屏幕用 `.exam--hide-answers` 控制，打印用 `.exam--print-paper`（答案隐藏、保留空白）、`.exam--print-both`
  与 `.exam--print-answers`（答案与解析印在题上；`answers` 额外隐藏表头信息与答题线）控制，**不要再用 `v-if`
  删 DOM**，否则打印模式拿不到答案。
- 题目练习的 `components/QuestionCard.vue` 复用同一套 `inline-answer.js` 规则：作答位在屏上渲染为输入框
  （选择题与判断题点选，应用题用 textarea，计算题无 `？` 时用题下答案框），`checkQuestion()` 判分；
  答案判定：填空/选择/判断按完全匹配（忽略空白与大小写），计算题无空位时额外接受答案里的数值（如 `x = 5` 写 `5`、
  `44 平方厘米` 写 `44`），应用题用户作答包含答案最后出现的数字即判对。提交或点「显示答案」后答案填回原作答位、
  展开解析；答错自动 `useWrongBook().add()`。作答状态放在 `composables/useQuestionPractice.js`（内存，不落本地存储），
  **「全部重新作答」按钮**在学科页侧栏操作条（`SubjectView.vue` 调 `resetAll(ids)`）：只清本学科题目（传本学科全部题目
  id）的作答状态，**错题本保留**；`resetAll` 用 `Object.assign` 就地清空、保留 `values` 数组长度，避免题目卡持用的
  状态引用失效或输入下标丢失，并返回被清空的已作答题数用于操作条提示。
- 打印分页：`@media print` 下 `.exam__q { break-inside: avoid }`（题干、选项、答题区、内联答案与解析整块不跨页）、
  `.exam__section h3 { break-after: avoid }`（大题标题不留页尾孤行）；
  规则是全局打印样式，对 3 科 × 4 卷型 × 6 年级 × 100 套 × 2 范围（共 14400 组）全部卷子生效
  （题库单题块最长 114 字，远小于 A4 可用页高，不会出现「单题超一页」导致规则失效）。
  改题块结构或打印样式后要导 PDF 核对每页首尾（页首不应出现选项、解析或题干残片）。
- 横向用纸（周计划表、课程表）用 CSS 命名页 `@page paper-landscape`，同时提示用户在打印设置里选「横向」。

### 数学专项练习生成器（`/math/arith`，题型参数 `type`）

- 题型注册表在 `frontend/src/data/math-practice.js`：`practiceTypes` 顺序固定为
  `arith`（加减练习，默认，`type` 可省略）/ `chain`（连加连减）/ `muldiv`（乘除练习）/
  `time`（时间换算）/ `clock`（认识钟表）/ `word`（应用题）/ `fun`（趣味数学，图片型）。每个题型一个 spec（`normalize` / `groups` / `generate` /
  `gridFormat` / `sheetTitle` / `sheetMeta` / `cardBody` / `hint`，可选 `colsFixed` / `dimsLabel` / `isImageType`），页面 `views/MathArithView.vue`
  只按 spec 渲染；**新增题型时写一个生成器模块 + 注册一个 spec 即可，勿在页面里写死题型选项列表**。
  数学学科页与数学试卷页页签栏第四项「专项练习」进入（语文/英语不显示此页签）；页内 `.type-bar`
  七个题型按钮切换。切换题型走 `router.replace`：保留 `count` / `cols` / `rows` / `ans` / `seed`，
  题型专属参数改用该题型默认值（`type=arith` 时不写 `type`，保持旧链接兼容）。
  `fun` 是唯一的图片型题型（`isImageType: true`）：数据与 A4 横向版面参数在 `data/fun-math.js`，底图为
  `public/fun-math/flower-1..4-clean.webp`（2508×2508 原图等比压缩到 2000×2000 WebP，仅清理花心/花瓣文字区）；
  文字坐标与字号在 `data/fun-math-layout.js`，随机花心与跟随生成的花瓣算式在 `data/fun-math-generate.js`；
  视图走独立分支，URL 只写 `type=fun`、可选 `card`、关闭答案时的 `ans=0` 与非默认 `seed`，不掺题量/行列参数。
- 各题型选项（`count` = 10/20/30/40/50/100；`cols` = 2/3/4/5；`rows` = 3/4/5/6/8/10/12/15/20/25，均用
  `<select class="select select--compact">` 下拉框并排在「行列布局」一组；「换一套」写入新 6 位 `seed`，
  不设次数上限；`ans=0` 隐藏屏幕答案）：
  - `arith` 加减（逻辑 `data/arith.js`）：`mode` = add / sub / mix；`format` = horizontal（横式口算）/
    vertical（竖式计算）；`max` = 10/20/50/100/1000/10000（操作数与结果均不超过上限，减法被减数 ≥ 减数、
    结果 ≥ 1）；`rule` = any / carry（加法必须进位、减法必须退位）/ no（不进位、不退位）。
  - `chain` 连加连减（`data/chain.js`）：`mode` = add（连加 a+b+c）/ sub（连减 a-b-c）/ mix（a+b-c 或 a-b+c）；
    `format`、`max`、`rule` 同上（`carry` = 至少一步进位/退位，`no` = 两步都不进位、不退位）；
    每一步的中间结果 `mid` 与最终结果都在 `[1, max]`。**10 以内连加、连减不存在「两步都进位/退位」的题**
    （和满 10 后无余量再加正数、被减数不够连续退位），`chainAllowedRules(mode, max)` 去掉 `carry` 选项，
    `normalize` 与生成器回退为 `any`。
  - `muldiv` 乘除（`data/muldiv.js`）：`mode` = mul（乘法）/ div（除法）/ mix（乘除混合）；`format` =
    horizontal（横式）/ vertical（竖式）；`max` 同上；`rule` = any / carry / no。乘法为**一位数乘数**
    b ∈ 1–9 × 被乘数 a ∈ 1–⌊`max`/b⌋（积 ≤ `max`）；除法为**一位数除数** b ∈ 1–9、被除数 a = b × q
    （整除、商 q ≥ 1、a ≤ `max`）。**乘数、除数允许为 1（2027-01-01 放宽），被乘数、被除数也可取 1**：
    `1×8`、`8×1`、`1×1`、`8÷1`、`8÷8`、`1÷1` 都在题池中，用来扩充题池、减少重复；乘数或除数为 1 时
    不可能进位 / 退位，因此 `rule=carry`（必须进位 / 必须退位）下不含这类题。进位判定 `mulCarries(a,b)`：
    从个位起逐位「数字 × 乘数 + 低位进位」满 10 即进位；退位判定 `divBorrows(a,b)`：除到某一位当前数
    < 除数且后面还有数字即退位。
  - `time` 时间换算（`data/time-convert.js`）：`level` = basic（基础换算：天↔时、时↔分、分↔秒整倍数，
    题池 104 题）/ advanced（进阶换算含复合单位：`1天6时 = ( )时`、`2时15分 = ( )分` 与反向
    `90分 = ( )时( )分`，题池约 2300 题）。题目为 `segments`（`{text}` / `{ans}` 片段）数组。
  - `clock` 认识钟表（`data/clock.js`）：`tick` = hour-half（整时与半时：分针 0/30）/ five（5 分钟间隔）/
    any（任意 1 分钟）；12 时制 hour ∈ 1..12，按种子洗牌取题，题量超过题池（整时半时仅 24 种）时允许重复并在卡片提示。
  - `word` 应用题（`data/word-problems.js`）：`kind` = `mix`（混合生成，默认，每道题从本年级可出的类型中随机抽）或 18 个分类之一：
    排队与间隔类 7 个（`queue` 排队 / `gap` 间隔 / `tree` 植树 / `stairs` 爬楼 / `rope` 剪绳子 / `overlap` 重叠 /
    `inclusion` 容斥）、数量关系类 7 个（`age` 年龄 / `multiple` 倍数 / `sumdiff` 和差 / `half` 一半 / `return` 返回 /
    `money` 给钱 / `groceries` 买菜）、经典模型类 3 个（`profit` 盈亏 / `chicken` 鸡兔同笼 / `cow` 牛吃草）、
    `grouping` 组数。**应用题固定单列（`colsFixed: 1`，`normalize` 强制 `cols: 1`，侧栏隐藏「每行题数」只留「每页行数」）**；
    分组用 `control: 'select'` 渲染为 `<select>`（首项混合生成 + 4 个 `<optgroup>` 分组 7/7/3/1）。
    每题 `{ kind, text, answerText, answerValue, solution, facts, idea, steps }`；**`facts` 是校验脚本独立复算的依据，改题面数字时
    必须同步 `facts` 与 `answerValue`**。同一套内严格不重复（`generateWordProblems` 去重，计数相同则重抽，`verify:practice`
    断言每类 × 每种子 × 10/20/30/50/100 题 `uniqueCount === count`）；各类参数组合空间 500–数万道，`count` 上限 100 时
    始终能凑满不重复的题；`换一套` 不设次数上限。
    **年级适配集中在 `data/word-grade.js`**（`WORD_MIN_GRADE` 每类最低可出年级、`WORD_GRADE_CAPS` 数字上限
    1→50 / 2→100 / 3→200 / 4→500 / 5→1000 / 6→10000、`wordKindsForGrade`、`wordFitsCap`、`wordStageOf`）：
    `grade=0`（不限，默认）出全部 18 类且不限数字；`grade=1..6` 时只出 `WORD_MIN_GRADE[k] ≤ grade` 的题型
    （一年级 9 类：排队/间隔/剪绳子/重叠/一半/返回/给钱/买菜/和差；二年级 +爬楼/倍数/年龄；三年级 +植树/容斥/组数；
    四年级 +盈亏/鸡兔同笼；五年级 +牛吃草；六年级全 18 类），并在生成循环里用 `wordFitsCap` 弃用数字超过上限的题
    （重试直到凑齐，各年级各类 100 题均可凑满不重复）。种子在 `grade>0` 时含年级（`word|grade|kind|seed`），
    `grade=0` 保持旧种子 `word|kind|seed`（旧链接结果不变）。侧栏「适用年级」为 `PickerBar` 7 项，类型下拉用
    `wordKindOptions(grade)` 只列本年级可出的类型；`kind` 在该年级不可出时 `normalize` 回退 `mix`。
    **解题思路数据在 `data/word-solutions.js`**（`wordGuide(problem)` 返回 `{ idea, steps }`，
    `WORD_MODELS` 每类数量关系式、`WORD_KID_TIPS` 低年级口语提示，均 18 条）：`generateWordProblems` 给每题附
    `idea` 与 `steps`（每步 `{ title, expr }`），改生成器分支时须同步该文件；`verify:practice` 断言每题有 `idea`、
    至少 1 步、字段完整且无 `undefined/NaN`。
    **示意图在 `data/word-figures.js`**（`wordFigure(problem)` → `{ svg, caption }`）：18 类各有图（线段图、点列、
    韦恩图、格子图、时间条等），画布统一宽 360，颜色用 `currentColor`（屏幕正文色、打印黑色），样式类 `.wf*`
    在 `main.css`；图上数字全部取自 `facts`（牛吃草生长量、组数各数位选法按定义算出）。`generateWordProblems`
    给每题附 `figure`（未知题型或生成异常返回 `null`，页面 `v-if` 兜底）；改题面参数时须同步该文件，
    `verify:practice` 断言每题有图、`<svg` 结构 + `viewBox="0 0 360 N"`、图注 ≥8 字、无异常值、图上出现题中数字、18 类全覆盖。

    **bank 应用题结构化解析（explain）**：`scripts/generators/bank-word-explain.mjs` 的 `enrichWord(q)` 在
    `generate-question-bank.mjs` 里对每道生成应用题做情境匹配（按知识标签 + 题干关键词 + 题干数字提取），挂
    `explain = { idea, steps: [{title, expr}], figure: { svg, caption } | null }`——题目练习（QuestionCard）显示
    答案后渲染示意图 + 思路 + 渐进分步，与应用题专项（WordExplain）讲解深度对齐。图式与 word-figures 同风格
    （宽 360、`currentColor`、`.wf*` 类、白名单仅 svg/circle/line/path/rect/text，圆柱椭圆用 path 弧），盒子/船阵
    采用动态每行数避免横向溢出 viewBox。未匹配的情境不挂 explain（页面回退纯文本解析）。
    `verify-question-bank` 断言生成应用题 explain 覆盖 ≥98%、示意图 ≥90%、SVG 白名单合法、坐标不溢出 viewBox。
- 生成：种子经 `hashStr` + `mulberry32` 确定性生成/洗牌（`arith|…`、`chain|mode|max|rule|seed`、
  `muldiv|mode|max|rule|seed`、`time|level|seed`、`clock|tick|seed`、`word|kind|seed`（不限年级）/
  `word|grade|kind|seed`（指定年级））；同套内优先不重复，
  加减/连加连减/乘除/时间/钟表在题池用尽时允许重复并在页面提示重复数量；应用题同套内保证不重复；
  `count` 超过每页题数时自动分多张练习纸（每张带表头与页码）。
- **加减 / 连加连减 / 乘除的题池与换位规则（2027-01-01）**：算式按**原样**区分，**调换两个数的位置各算一道不同的题**
  （加法 `3+5` 与 `5+3`、乘法 `2×8` 与 `8×2`、连加 `2+3+4` 与 `3+2+4`、连减 `9-2-3` 与 `9-3-2` 均分别列出；
  除法是把除数与商调换，如 `12÷3` 与 `12÷4`，被除数不变）。生成器先枚举题池
  （`enumerateArith` / `enumerateChain` 扫描上限 `POOL_SCAN_LIMIT = 20000`，`enumerateMulDiv` 因乘数/除数可含 1
  取 `60000`，超出则返回 `null` 走原来的随机抽样），再用 `cycleGroups`（`arith.js`，与种子绑定的确定性洗牌）
  **分轮取题**：先把池中全部不同算式各出一次，用尽才进入下一轮，因此重复只发生在题池用尽之后，同一道题最多
  重复 `⌈count / poolCount⌉` 次且分散排列；`mix` 模式按运算/算式形态分组交替取出，保证任意题量下两种运算都出现。
  `cycleGroups` 的组可传**分层数组** `[常规题, 含 1 的题]`：每轮先按层序拼出该组序列（常规题全部在前）再组间交替，
  乘除练习据此**优先出两个数都 > 1 的常规题，常规题池用尽才补充 ×1 / ÷1 类题**（20 以内乘法 40 题：26 道常规 +
  14 道含 1，零重复）；多组时每组用带分组序号的种子洗牌（`|g0` / `|g1`），避免乘除混合里 `a×b` 与 `(a×b)÷b`
  按下标成对出现；单组单层种子保持原样（旧链接结果不变）。
  三个生成器返回 `{ problems, uniqueCount, poolCount }`（题池未展开时 `poolCount: null`），页面在重复提示里显示
  「最多只能出 N 道不同题目」（`MathArithView.vue` 的 `poolCount`）。**已知上限（20 以内、不限进位 / 不进位）**：
  乘法 54 道不同算式、除法 54 道（含 `1×8`、`8×1`、`1×1`、`8÷1`、`8÷8`、`1÷1`），20 以内乘除 40 题已可完全不重复；
  10 以内乘除各 26 道；50 以内乘法 139 道、除法 139 道；加减 45 道（加法/减法各 45，10 以内加法 45）、
  10 以内连加 120 道。**「必须进位 / 必须退位」规则下乘数或除数不能为 1**：20 以内乘法 19 道、除法 19 道
  （故该规则下 40 题仍有重复，页面如实提示）。`verify:arith` / `verify:practice` 断言
  `uniqueCount === min(count, poolCount)`、前 `min(count, poolCount)` 道互不相同、最大重复次数 ≤ `⌈count / poolCount⌉`
  以及上述换位样例与题池数。
- 进位/退位判定按十进制逐位（`addCarries` / `subBorrows` / `mulCarries` / `divBorrows`）：加法个位相加 ≥10
  或更高位出现进位为进位；减法某位被减数数字小于减数数字为退位。新增生成模板不得改用 `qc` 那套「增量」语义混淆。
- URL 参数全部可直达并写回：`/math/arith?type=chain&mode=mix&format=vertical&max=100&rule=any&count=30&cols=4&rows=5&ans=1&seed=123456`、
  `/math/arith?type=time&level=advanced&count=30&…`、`/math/arith?type=clock&tick=five&…`、
  `/math/arith?type=word&kind=cow&count=20&rows=10&ans=1&seed=123456`（`kind=mix` 或 18 个分类，应用题 `cols=1`；
  加 `grade=1..6` 按年级适配，省略即「不限年级」）、`/math/arith?type=fun`（全部 4 张数字开花题卡）与
  `/math/arith?type=fun&card=flower-2`（单张题卡）；
  不写 `type` 即加减练习
  （`/math/arith?mode=sub&format=vertical&max=100&rule=carry&count=30&cols=4&rows=5&ans=1&seed=123456`）。
  配置变更走 `router.replace({ query })`，依赖 `scrollBehavior` 同路径返回 `false` 保持滚动位置；`buildQuery`
  只写当前题型用到的参数（含 `kind`）；应用题 `grade` 是「适用年级」选项（0 不写入 URL），其他题型沿用学科页带来的
  `grade` 参数；从数学学科页带年级进入应用题时 `switchType` 用该年级作为默认适用年级。
- 页面布局（方案 C，左右分栏）：`MathArithView.vue` 根节点 `.practice-page`，`.practice-layout` 在 ≥1220px 时
  为 `320px minmax(0,1fr)` 两栏（左侧 `.practice-side` 设置卡 sticky 吸顶 `top: 148px`，右侧 `.practice-main` 放 A4 纸）；
  本页 `.wrap` 放宽到 1240px（320 卡 + 28 间距 + 210mm 纸 ≈ 1142px，加上页边距与滚动条约需 1205px 视口），<1220px 自动回退单列。
  **学科页「题目练习」与试卷页复用同一套类名**：`SubjectView.vue` 根节点 `.subject-page`、`SubjectPaperView.vue` 根节点 `.paper-page`
  （两者的 `.wrap` 同样放宽到 1240px，`@media print` 同样 `max-width: none`），题目练习侧栏放筛选（题型/难度/关键词/每页题数）+ 操作条
  （错题本计数 + 只看错题 / 重置筛选），试卷页侧栏放组卷设置（卷型/抽题范围/套号 `.paper-set`、答案开关 `.paper-toggle`、卷型说明）+
  操作条（三个打印按钮，主按钮 `.practice-actions__wide` 占整行）。要改侧栏皮肤只需改 `.practice-side*`，不要复制一套新类名；
  窄屏（<1220px）侧栏回到主内容上方单列显示。
  设置卡内部固定为「选项区 `.practice-side__scroll` 可滚动 + 底部 `.practice-actions-bar` 操作条常驻」：
  **侧栏滚动与页面滚动隔离**（2027-01-01）：`.practice-side__scroll` 加 `overscroll-behavior: contain`，滚到顶 / 底后不把滚动链传给页面；
  `composables/scrollIsolation.js`（`main.js` 里 `installScrollIsolation()` 挂 document `wheel`，`passive: false`）兜底两种情况——
  侧栏内容未溢出（无可滚余量时 `preventDefault`）、指针在操作条等滚动区外（把滚动量转给 `.practice-side__scroll`）；
  指针在滚动区内且可滚动时不拦截（保留原生惯性），`ctrlKey` 放行浏览器缩放；`.practice-side` 内新增可滚动区域时需同步该选择器。
  题组编号与「换一套 / 显示参考答案 / 打印练习 + 答案 / 只打印练习」四个按钮在操作条里（宽屏两列等宽网格），
  勿把按钮移回可滚动区，否则 900px 高视口下按钮会被滚出视野；选项在宽屏用独立方块（`.picker` 2/3 列等宽网格，
  `:has(.picker__item:nth-child(3))` 决定 2 或 3 列；恰好 4 项的组（语文/英语的题型与难度、试卷页卷型）用 2×2 避免 3+1），
  **不要退回分段式 `border-left` 拼接**（窄栏换行会出现半截边框）。
  `@media print` 里 `.practice-page .wrap`、`.subject-page .wrap`、`.paper-page .wrap { max-width: none }`、`.practice-layout { display: block }`，
  侧栏靠 `.no-print` 隐藏；改布局后需核对打印仍为「每张练习纸一页 + 答案另起一页」且 A4 纵向 594.96×841.92pt。
- 版面：屏幕预览即真实 A4 纸（`.arith-sheet` / `.arith__answers` 宽 210mm、最小高 297mm、内边距 12mm，
  与 `@page` 的 12mm 页边距一致），网格按 `--rows` 固定行轨并把剩余高度均分，末页行高与前面一致
  （应用题显示答案时例外：每题下方带解析，纸面按内容增长，见下条）；
  打印时在 `@media print` 里把宽高与内边距还给页面（否则 297mm 会把每张撑成两页）。
  表头信息栏只有 姓名 / 日期 / 用时，**不要加回「正确：__ / 题量」**。
- 显示参考答案：屏幕开关只影响屏幕——加减/连加连减/乘除横式答案跟在等号后（`.arith-item__ans`，同时隐藏答题横线
  `.arith-item__blank`）；竖式答案在横线下方（`.arith-v__ans`）；**除法竖式**（`.arith-d`）商写在横线上方
  （`.arith-d__ans`，空答案时 `.arith-d__q { min-height }` 占位）；时间换算答案填在括号横线格（`.time-blank` /
  `.time-val`）；钟表答案在钟面下方（`.clock-ans`）；应用题答语在每题下方「答：」后（`.word-ans`，与作答横线
  `.word-blank` 二选一显示：屏幕显示答案时 `.arith--hide-answers .word-ans { display: none }` 隐藏答语，
  显示答案时 `:not(.arith--hide-answers) .word-blank { display: none }` 隐藏横线；打印默认 `.word-ans { display: none !important }`
  保留横线，打印「练习 + 答案」时 `.arith--print-both .word-ans { display: inline !important }` 显示答语并
  `.arith--print-both .word-blank { display: none !important }` 隐藏横线）。时间/钟表答案隐藏与打印时用 `color: transparent` 保留横线与
  占位，**不要 `display:none`**（会丢作答横线）；`ans=0` 时恢复。打印时 `.arith-item__ans, .arith-v__ans,
  .arith-d__ans { display: none !important }` + `.time-val, .clock-ans { color: transparent !important }`；
  是否带答案页由 `.arith--print-paper` 控制（答案另起一页）。不要直接 `v-if` 掉答题横线。
- **`ans` 归一化必须同时识别布尔值与字符串**（`normalizeShared`：`false / 0 / '0' / 'false'` 都算隐藏）：
  `setOption` / `reseed` / `switchType` 会把已归一化的 `cfg.value`（其中 `ans` 是布尔值）展开后再次传给
  `normalize()`，只判断 `String(raw.ans) !== '0'` 会把 `false` 误判成 `true`——表现为隐藏答案后点任何选项
  或「换一套」答案按钮自动打开。`verify:practice` 已加 ans 幂等断言（归一化后的配置再次归一化仍保持 false/true）。
- **应用题解析直接显示在每题下方**（`components/WordExplain.vue` + `WordFigure.vue`）：每题的 `.word-q` 在「答：」行之后
  始终渲染 `.word-inline`（内含 `WordExplain`：示意图 + 图注、思路分析、数量关系、分步解答、综合列式），
  **不再有独立看板组件**（`WordBoard.vue` 已删除，答案页统一为紧凑的参考答案列表）。
  `.word-inline` 统一单列：**图在上、思路在下**（`.word-expl__top` 单列，图最大宽屏幕 460px / 打印 100mm），
  分步与综合列式占整宽。屏幕 `@media screen` 下 `.arith--hide-answers .word-inline { display: none }` 隐藏解析
  （保留在 DOM 中，供打印使用）；显示答案（`cfg.ans=1`，根节点加 `.arith--word-inline`）时
  `.arith--word-inline .arith-grid { grid-template-rows: none; grid-auto-rows: auto }` 让纸面按内容自然增长
  （`min-height` 仍 297mm，题项间虚线分隔），**不要再固定行轨**（否则解析会被压扁重叠）；`ans=0` 时纸张回到按行均分的 A4。
  打印：`.word-inline` 默认 `display: none !important`（「只打印练习」空白卷面），
  `.arith--print-both .word-inline { display: block !important }` 让「打印练习 + 答案」把解析印在每题下方；
  此时 `.arith--type-word.arith--print-both` 下 `.arith-sheet { break-inside: auto }`、`.arith-grid { display: block }`
  （流式分页，题项 `.arith-item` 仍 `break-inside: avoid` 整块不跨页）、`.arith-item--word` 统一 10.5pt 并按题项加虚线分隔。
  答案页 `.arith__answers` 对所有题型统一为「参考答案」列表（`.arith-answer--word` 整行显示答语 + 综合列式）。
  无头回归已核对：屏幕单列图在上、隐藏答案后 297mm、打印「练习+答案」题下含 10 份解析与图且页数多于只打印练习、
  屏幕显示/隐藏答案两种状态打印页数一致、PDF 均 A4 纵向 594.96×841.92pt。
- **讲解深度按年级切换**（`wordStageOf` → `.word-expl--low/mid/high/all`）：`low`（1–2 年级）只显示「先想一想」
  `wordKidTip` + 示意图 + 分步（**不渲染综合列式与数量关系**）；`mid`（3–4 年级）思路分析 `p.idea` + 示意图 + 分步 +
  综合列式 `p.solution`；`high`（5–6 年级）再加「数量关系」`WORD_MODELS`；`all`（不限年级）按 mid 展示。
  练习题干的「答：」后仍按原规则内联显示/隐藏答案。
- 解析内容集中在 `WordExplain.vue`（题目下方 `.word-inline` 屏幕与打印共用），**解析内容只改 `WordExplain` 一处**；
  新增题型时同步 `word-problems.js`、`word-solutions.js`、`word-figures.js`、`word-grade.js` 与本文件。
- 竖式样式：加减/乘法/连加连减共用 `.arith-v`（连加连减加 `.arith-v--chain`：三行数字 `a / op b / op2 c`、
  横线在 row 4、答案在 row 5）；乘法用 `a / × b`；除法长竖式为 `.arith-d`（商 row1、除数左、被除数带
  `border-left + border-top` 折线，数字列 `min-width: calc(var(--v-digits) * var(--v-digit-w))`）。
- 竖式字号随行数分档放大：≤8 行 22px，10 行 20px，12 行 17px，15 行 14px，20 行 11.5px，25 行 9px；
  行距 `--row-gap` 同档收紧（25 行 2px、20 行 3px）。**连加连减竖式多一行数字**，另有按档收紧规则
  （8 行 16.5px、10 行 17px、12 行 14.5px、15 行 11.5px、20 行 9.5px、25 行 7.5px，行高与 row-gap 同步收紧），
  保证 25 行 × 5 列仍是一张 297mm。时间换算按列收紧字号（2 列 17px、3 列 15px、4 列 13px、5 列 10px），
  括号内答案紧凑排布；钟面为 `components/ClockFace.vue`（SVG viewBox 100×100，12 个数字 + 60 刻度 + 时针随分钟
  移动），`.clock-face` 以 flex 填满单元格（`min-height: 0`，高行数自动缩小），行数 20/25 时 `.clock-ans` 缩到 10px。
  应用题 `.arith-item--word` 为单列、`white-space: normal` 自动换行，字号/行高按行数分档：≤10 行 15/14px，
  12 行 12.5px/1.55，15 行 11px/1.45，20 行 10px/1.5，25 行 9px/1.45（题干最长 60 字，最多折 2 行 + 1 行答语；
  12、15 行档单格高度仅约 66px / 54px，**若放大字号会把网格撑高、纸张超过 297mm**，无头浏览器已按 3 个种子 ×
  各档行数校验纸张恒为 297mm 与单元格无溢出）。
- **竖式块列宽规则集中在配置文件 `frontend/src/data/arith-layout.js`**（`arithVerticalLayout`：`opWidthEm` 1.25、
  `columnGapEm` 0.3、`minDigits` 2、`digitUnit` `'ch'`）。页面经 `verticalLayoutVars(max)` 得到 `--v-op-w` /
  `--v-digits` / `--v-digit-w` / `--v-gap` 挂在 `.arith` 上，CSS `.arith-v` 与 `.arith-d` 只读变量，
  块内数值仅为缺省兜底。数字列位数 `verticalDigits(max) = max(minDigits, String(max).length)`：
  10/20/50 以内 → 2 位，100 以内 → 3 位，1000 以内 → 4 位，1 万以内 → 5 位（新增更大范围自动适配），
  同一套题内一位数答案与两位数答案的竖式块等宽，不会因进位多出一位让整块变宽（此前 `auto` 列导致带进位
  答案的竖式块宽 +26%，看起来像被缩放）。**新增题型/页面渲染竖式时从该配置文件取变量**，勿在组件里重写
  `max(2, String(max).length)` 或退回 `auto` 列；改配置后 `npm run verify:arith` 会校验范围→位数映射与变量格式。
- 打印分页：每张 `.arith-sheet` 一页（`.arith-sheet + .arith-sheet { break-before: page }`，
  `.arith-sheet { break-inside: avoid }`；应用题打印「练习 + 答案」带题下解析时 `.arith-sheet` 改为 `break-inside: auto`
  流式分页），`.arith-item` / `.arith-answer` 不可拆；
  横式 5 列用 `arith-grid--cols-5` 收紧字号与题号，保证 1 万以内长算式（如 `10000-9999 =`）不出格。
  改样式后需导 PDF 核对页数与 A4 纵向 594.96×841.92 pt，并用无头浏览器检查 `.arith-item` 无横向溢出、
  子元素不越出单元格、`scrollHeight`/实际高度不把 `.arith-sheet` 撑高超过 297mm。
- 校验：`npm run verify:arith`（`scripts/verify-arith.mjs`）遍历加减练习 1890 组约 7.9 万题并校验竖式列宽配置；
  `npm run verify:practice`（`scripts/verify-math-practice.mjs`）校验连加连减、乘除、时间换算、钟表、应用题五个生成器
  （约 11 万题 + 一至六年级适配约 1.3 万题：步进复算、范围、进位/退位规则、整除、单位换算等价、刻度集合、应用题按
  `facts` 独立复算答案、同套不重复、年级可出题型与数字上限、思路字段完整、确定性与注册表归一化）及趣味数学
  （A4 横向 297×210 mm、图高 200 mm、4 张 WebP 资源存在且有效、题卡选择/归一化、视图与样式源码断言）。

### 语文专项练习：汉字书写 / 看拼音写词（`/chinese/hanzi`）

- 页面 `views/ChineseHanziView.vue`，数据与版式计算 `data/hanzi-practice.js`，拼音输入与声调转换 `data/pinyin-input.js`，
  字形组件 `HanziGlyph` / `HanziCell` / `HanziPage`（A4 与小册子单页，含括号格与整页格子填充）/ `HanziCover` /
  `HanziBookletSheet`（印张拼版，复用 `.imposition*` 样式与 `booklet.js` 的 `buildBooklet`）。链接可直达：
  `/chinese/hanzi?type=pinyin-word&content=tian1kong1%20da4di4&format=booklet&cover=0`。
- **内容解析**：
  - 汉字类题型：`parseHanziContent()` 只保留 `\p{Script=Han}`（去标点、字母、数字、空白），**按输入顺序保留重复汉字**：
    每个汉字（含重复出现的）各占一行，可多次练同一字；内容量直接决定 `doc.pages.length`，超过一页自动分页。
    早期曾「相同汉字只留第一次出现」，导致粘贴大量重复内容时字符被吞、页数卡在 2 页（用户反馈「内容超过两页时预览栏不会自动增加分页」），已取消去重。
    「缺拼音 / 缺笔顺」提示按唯一字集合 `new Set(chars)` 去重，避免同一个字在提示里列多遍；看拼音写词仍按整词去重，两者不要混。
  - 看拼音写词：`parsePinyinContent()` 按码点扫描（生僻汉字代理对不会被拆开），字母音节后可直接跟数字 `1–4` 标声调
    （`tian1 → tiān`、`lv4 → lǜ`、`liu3 → liǔ`），不带数字或 `0/5` 不标声调（`tian → tian`），`v`/`u:` 视作 `ü`，
    连写无数字时按全量拼音表（9529 字）贪心切分（`tiandi → tian di`），也可直接输入汉字按 `HANZI_PINYIN` 注音；
    **空格（以及标点）分组**：`parsePinyinContent` 同时返回 `groups`（每个非空白片段一组），空格代表一个词结束、下一组另起一组括号；
    `groupPinyinWords(groups)` 每组直接成一个词并整词去重。**没有固定「每词拼音数」参数**（原 `words=2|3|4` 与 `perWord` 已移除，旧链接里的 `words` 自动忽略）。
  - **手动强制分页**（2027-01-01）：`splitPageSegments()` 按「空行（只含空白的行）」或「单独一行 `---`（3 个及以上连字符）/ `——`（2 个及以上破折号）」切段，
    每段各自排版分页：**段间另起一页**，段内超过容量照常自动换页；首尾、连续的分页符与纯空白段不产生空白页。
    所有六种题型都支持（行式题型每段尾页不足整行以空白格补满）；看拼音写词跨段仍整词去重、行号连续；分段后总字数 / 词数上限不变。
    侧栏输入提示已写明「空一行或单独一行 --- 另起一页」。`parseHanziContent()` / `parsePinyinContent()` 保持原语义（不识别分页符，便于单段解析复用）。
  - 文本框为本地状态即时预览 + 320 ms 防抖写回 URL；切换题型 / 版式 / 失焦时立即 `flushContent()` 写回；`pushQuery()` 只写
    与默认值不同的参数（默认内容按题型取值，`a4`、启用封面都不写入 URL）。
    `switchType()` 在当前内容仍为原题型默认样张或与目标题型不兼容时改用目标默认内容，自定义且兼容的内容保留。
    **看拼音写词的练习内容必须是「词」**：`isPinyinWordContent()` 要求拼音书写（可带声调数字 / 字母）或以空格、标点分词，
    `routeContent` 对纯汉字连写串（如「天地人你我他……」）回退到 `PINYIN_WORD_DEFAULT_CONTENT`，因此从汉字题型切到看拼音写词
    不会残留汉字单字串、旧链接里带汉字串的 `content` 也会被纠正；用户手输汉字词（如「天空 大地」）仍按 `HANZI_PINYIN` 自动注音。
- **六种题型**：`zitie` 汉字字帖（每行 13 格：第 1 格黑色范字，其余空白田字格）；`bishun` 按笔顺描红（每字一个字块，
  第 k 格画前 k 笔，淡色描红，格角数字为笔顺序号；笔顺行按 `layout.cols` 13 格（A4）/ 8 格（小册子）用 `padStepLine()`
  在行尾补空白田字格铺满整行）；`miaohong-bishun` 汉字描红（带笔顺）（示范行与描红行同为 14 mm 田字格 × `layout.cols` 13 / 8 格、左右严格对齐：
  示范行逐笔累积，之前笔画浅灰、当前笔黑，行尾补空白格铺满整行；下方整行 14 mm 浅灰整字描红）；`miaohong-pinyin` 汉字描红（带拼音）（8 mm 拼音四线格 + 14 mm 田字格，整字淡色描红；
  拼音田字格格线与模板库「拼音田字格本」一致：顶 / 底 0.3 mm 实线、中间两条 0.2 mm 浅色虚线、列竖线贯穿拼音格与田字格；
  拼音按四线三格书写规范排：字号 = 四线格高 × `PINYIN_SIZE_RATIO`(0.66)，字身（x-height）占满中格、基线压第三线，
  上伸字母与声调进上格、下伸字母进下格；纸面用单层 `ɑ / ɡ`（`pinyinDisplay()`：`a→ɑ`、`g→ɡ`，带调 a 为 `ɑ` + 组合调号），
  过长音节按格宽 `scaleX` 压缩不越格）；
  `pinyin-write` 看拼音写字（同样拼音田字格，格内空白）；`pinyin-word` 看拼音写词（括号格，见下）。新增题型需同时改
  `hanziTypes`、`HanziPage.vue` 渲染分支与校验脚本。
- **看拼音写词括号格**（2027-01-01 定稿，取代「每个拼音一格括号」）：**一个词（空格分组）共用一对括号 —— 括号里可以有
  1 个位、2 个位、3 个位或 4 个位（一个拼音一个位），组内拼音与拼音之间不隔开**（只留 `slotGap`，不画括号）；
  一对括号只画在整组两端（`.pw-word::before/::after` 圆角边框弧线，组外留 `padX` 内边距、不占书写宽度）。
  每个位上方直接印拼音文字（不用四线格），正下方**可单独打字**（一位一个字，取最后输入的字符，输入法组字期间不打断、
  `compositionend` 后落位），字居中显示在该拼音正下方（`.pw-input` `text-align: center`、宽度与拼音同列居中，
  实测中心偏差 < 0.05 px）；打印时输入的字一并印出。作答存在 `composables/usePinyinAnswers.js`
  （模块级 `reactive({})`，键 `pinyinAnswerKey(word, i) = 词文本#音节序号`，A4 多页 / 小册子各页共用，仅内存；
  侧栏显示「已填 N 个字」并给「清空所填」按钮 `.hz-clear-btn`）。
  **空格分词**决定每组几位与组间距：同一组内各拼音紧邻（`slotGap`）、组与组之间留较大间距（`wordGap`），整词换行不拆开，
  单个超长词按 `maxSlotsPerRow` 分段（每段各自成组、带自己的括号）；默认内容 `PINYIN_WORD_DEFAULT_CONTENT` 11 词 32 音节（混合 2 / 3 / 4 音节的词）。
  - A4：位宽 13 mm、位距 1.2 mm、括号内边距 2 mm、组距 4.5 mm，拼音区 8 mm + 书写区 10 mm + 行距 13 mm = 行高 31 mm，
    每页 8 行，每行最多 12 位；空白行按 `blankGroups = [4, 4, 4]` 印 3 组空白括号组（组间 `slotGap`）；拼音字号 10 pt、汉字 15 pt。
  - 32 开：位宽 12.5 mm、位距 1 mm、括号内边距 1.6 mm、组距 3.2 mm，拼音区 7 mm + 书写区 9 mm + 行距 9 mm = 行高 25 mm，
    每页 6 行，每行最多 8 位；空白行按 `blankGroups = [4, 3]` 印 2 组空白括号组（8 位分 4+4 含组距 113.4 mm 超出 113 mm 版心，退为 4+3）；拼音字号 9 pt、汉字 13 pt。
  - **不再有 `wordsPerRow` / `cellW` / `wordGridW` / `pinyinSizes` / `pinyinWordFontSize`**：每行位数随词长流式排；
    `hanziLayout()` 返回 `slotW / slotGap / padX / wordGap / maxSlotsPerRow / blankGroups / pinyinH / bracketH / pinyinSize / charSize`，
    `maxSlotsPerRow = floor((contentW - 2·padX + slotGap) / (slotW + slotGap))`（按「整个括号组放得进版心」算），
    `pinyinWordWidth(syllables, layout) = n·slotW + (n-1)·slotGap + 2·padX` 算组宽，`packPinyinRows(words, layout)` 按组贪心排行
    （相邻组之间一律 `wordGap`，整词换行、超长词分段），`blankGroupPlan(layout)` 把 `maxSlotsPerRow` 均分为若干组（每组 ≤ 4 位、
    组宽之和含组间 `slotGap` ≤ `contentW`；整行分不下时从少一位起试）供空白行印空白括号组。
  - `HanziPage.vue` 渲染：`.pw-row`（内容行 / `.pw-row--blank` 空白行）→ `.pw-word`（一个词一组括号，两端画弧线，组内 `.pw-slot`
    间距 `slotGap`，左右内边距 `padX`）→ `.pw-slot`（位宽 `slotW`，拼音 `.pw-pinyin` + 书写位 `.pw-write` 内嵌 `.pw-input`）；
    `pwRows` 固定输出 `layout.rows` 行，内容行后补空白行，空白行按 `pwBlankGroups`（`layout.blankGroups`）画若干 `.pw-word--blank`
    空白括号组（`.pw-row--blank { justify-content: flex-start; gap: var(--pw-slot-gap) }` 按词排空白括号组，组间距含在
    `blankGroupPlan` 的宽度核算内，既不撑成整行一条括号也不超版心）。
  - `buildHanziDoc({ type:'pinyin-word', content, format, withCover })` 返回 `chars: []` 以及 `words`（空格分词组）/
    `wordCount` / `syllableCount` / `inputSyllableCount` / `duplicates`；`pages[].rows[].words` 是行内的词元（音节数组，
    可能含超长词分段）。不再有 `remainder` / `incompleteLastWord`。
- **版式（毫米固定，改版式只改行列不改写字大小）**：格子大小直接参考模板库「田字格本 / 拼音田字格本」的纸张格子参数——
  `HANZI_CELL = templates['tianzi-book'].layout.cell = 14 mm`（田字格）、`HANZI_PINYIN_H = templates['pinyin-book'].layout.pinyinH = 8 mm`
  （拼音四线格，下方田字格 14 mm）、`HANZI_GUIDE_CELL = HANZI_CELL = 14 mm`，模板库改格子尺寸时自动跟随；
  **拼音四线格的格线与书写格式也要跟模板库 / 小学拼音规范一致**（2027-01-03）：模板库只画空网格，语文专项要在格内印拼音，
  因此格线必须复刻 `PaperSheet` 的 `pinyin` 版式——顶 / 底 0.3 mm 实线、中间两条 0.2 mm 浅色虚线、每格竖线贯穿拼音格与田字格一整根、相邻行共用一条边界线（单线 0.3 mm，不叠成 0.6 mm）；
  拼音字号随四线格高（`--hz-py-h × 0.66`）而非固定 pt，基线压在第三线上（`bottom: calc(33.333% - 0.1em)`），
  字身占满中格、`b d f h k l t` / `i` 的点 / 声调进上格、`g p q y` 进下格；字形用单层 `ɑ / ɡ`（`PINYIN_FONT`：
  `"Segoe UI", Calibri, Arial, "Microsoft YaHei", "Times New Roman", serif`），音节超格宽时按格宽 `scaleX` 压缩。
  只改格子毫米数不改这套排版，印出来会像「四线格没换参数 + 拼音写错格」；看拼音写词 `.pw-pinyin` 与字块题头 `.hz-block__py` 同步用同一字体栈与 `pinyinDisplay()`；
  A4 210 × 297 mm、边距 12 mm、页眉固定 20 mm、
  正文区固定 250 mm（`.hz-sheet .hz-body { height: 250mm }`），列数 `floor(186/14)=13`，行式每页 `floor(250/14)=17` 行、
  拼音行 `floor(250/22)=11` 行；32 开小册子单页 122 × 175 mm、页边距沿用模板库 `bookletMargin { x: 4.5, top: 6.5, bottom: 7.5 }`
  （`HANZI_BOOKLET_MARGIN` / `HANZI_BOOKLET_USABLE`）、可用区 113 × 155 mm，列数 8、行式每页 11 行、拼音行 7 行
  （与模板库田字格本 8 × 11 / 拼音田字格本 8 × 7 小册子格阵一致；封面 `HanziCover` 用同一页边距）。
  **笔顺示范格与田字格同为 14 mm、同为 `layout.cols` 列**（A4 13 / 小册子 8，`HANZI_GUIDE_CELL = HANZI_CELL`、
  `guideCols = cols`、`guideW = gridW`），示范行与整字描红行同宽同列，不再有 10 mm 小格行造成的格子大小不一 / 左右错位。
  字块高度 = 题头 5 mm + 行数 × 14 mm（`miaohong-bishun` 另加整字描红 14 mm）+ 3 mm 间距，
  按累计高度 ≤ 正文区高度贪心分页（单块超页时独占一页）。
  **小册子 `.hz-sheet.hz-booklet-page` 必须覆盖 `min-height: 0`**，否则 A4 的 `min-height: 297mm` 会把小册子单页撑高。
  **打印页不设标题下的说明行**（2027-01-01）：A4 汉字练习纸页眉（`.hz-sheet__head`，固定 12 mm，标题下直接是姓名 / 班级 / 日期栏，纵向居中；下沿黑线再留 1.5 mm 间距才进正文，见下方高度预算）、
  数学专项练习纸（`.arith-sheet__head`）、试卷卷头（`.exam__title` 下直接 `.exam__meta`）与参考答案区（`arith__answers` 无题组编号说明行）均已去掉说明文字。
  **所有打印纸页脚中间显示品牌标 + 地址提示**（2027-01-01，`components/BrandMark.vue`：砚池图形 + 「砚习」字标，颜色 `currentColor` + 朱砂点，
  打印保留颜色）：统一由 `components/PrintFoot.vue`（`.foot-center` = `BrandMark` 在前 + `.foot-note` 文字在后）居中呈现，
  文案取自 `data/site.js` 的 `repoUrl`：「获取更多内容请访问网址：https://github.com/Snails-001/yanxi」。
  页脚三栏 `grid-template-columns: minmax(0, max-content) auto 1fr`：左栏按内容取宽、中栏 `.foot-center` 品牌标居中、右栏 `.foot-end` 贴右（模板用纸右栏留空不显示页码，其他打印纸可放页码或纸张尺寸）。
  小册子页脚改对称 `1fr auto 1fr`（左栏只有模板名 / 字帖名，短；右栏留空），`.paper--booklet .paper__foot` 与 `.booklet-cover__foot` 品牌标 + 网址严格居中；A4 模板左栏是长规格文案，保持 `minmax(0, max-content) auto 1fr` 防折行把纸撑过 297 mm。
  接入处：`PaperSheet` 页脚（仅左规格 / 小册子书名 + 中间品牌标，无页码）、`HanziPage` A4 页脚（固定 6.5 mm，字号 7pt，带「第 x 页 / 共 y 页」）与小册子页脚（无页码）、
  数学专项 `arith-sheet` 页脚（多页时右侧「第 x 页 / 共 y 页」）与 `arith__answers` 页脚、`ExamSheet` 卷末 `.exam__foot`（仅居中品牌标 + 提示）；
  小册子单页版心（默认 104 mm；田字格本 / 拼音田字格本与语文专项小册子 113 mm）：提示折成两行（说明 / 网址）、字号 5.6pt、品牌标 6pt，避免挤压两侧；
  小册子封面 `BookletCover` / `HanziCover` 页脚不再显示「共 N 页 · 练习 N 页」，只留中间品牌标与网址、右侧「32 开 122 × 175 mm」。
  **A4 汉字页高度预算**：页眉 12 + 页眉间距 1.5 + 正文 250 + 页脚 6.5 = 270 mm（可用 273 mm，留 3 mm 防打印舍入溢出；
  271 mm 曾导致第二页页脚掉到第 3 页）；打印时 `.hz-sheet .hz-body { height: 250mm }` 不变，每页行数不受影响。
  页眉下沿的黑色分隔线（`border-bottom: 0.3mm solid #000`）原本贴在正文顶端，与 `.hz-row::before` 首行顶线（灰 0.3 mm）重叠成一条粗黑线；
  现给 `.hz-sheet__head` 加 `margin-bottom: 1.5mm` 并同步把页眉高度 13.5 → 12 mm（标题行高 1.15 → 1.05、栏间距 2.2 → 1.2 mm、信息行行高 1.3 → 1.2），
  总高仍为 270 mm，黑线与首行格子线之间留出 1.5 mm 空白。
  **数学专项练习纸打印高度**：打印态 `.arith-sheet { min-height: 268mm }`（`@page` 12 mm 边距内 273 mm 版心；
  浏览器默认边距 12.7 mm 时可用 271.6 mm，留约 4 mm 余量），
  让 `.arith-grid` 的 `flex: 1` 把题目网格撑满整张 A4，与屏幕预览（297 mm 含 12 mm 内边距）一致；
  `.arith__answers` 仍为 `min-height: 0`（答案页按内容流）。曾把两者一起归零（只占半张 A4）；
  后改为 272 mm 时实体打印机 / 浏览器默认边距的可打印高度比 273 mm 少几毫米，页脚被挤到第二页（多打一页），故取 268 mm 留余量。
  **打印时隐藏浏览器扩展注入的浮层**（2027-01-02 最终定位的真实根因）：
  iTab 新标签页扩展会向 `<html>` 注入 `<itab-launcher>`（fixed 定位、100×16 圆角黑条），陪读蛙扩展向 `<body>` 注入
  `<read-frog>` / `<read-frog-selection>`；打印时这些 fixed 浮层会被原样印在第一页顶部、盖住纸头标题，
  看起来像「标题缺字 / 文字重叠」（屏幕预览正常，所以此前误判为字体问题）。`@media print` 已加：
  `html > :not(head):not(body), body > :not(#app):not(script):not(style):not(link) { display: none !important; }`
  （本站内容全在 #app 内，打印时隐藏页面根下的其它元素）。已用用户 Chrome 配置（含扩展）实测：加规则后 PDF 与干净配置完全一致。
  **打印标题用 SVG 字形路径渲染**（2027-01-02 用户多次反馈「标题还是缺字」时的加固方案，保留）：
  系统衬线字体（Source Han Serif SC Heavy / STSong / SimSun / Noto Serif SC 可变字体）在用户 Edge 打印预览里
  都出现过标题字宽错乱（字符挤成一团、像缺字），而本机 headless 导出 PDF 正常，属环境相关的字体/打印缺陷。
  现改为：`components/PrintTitle.vue` 屏幕仍渲染普通文字，`@media print` 下隐藏文字、改画
  `src/data/serif-glyphs.js` 中预先导出的 Noto Serif SC（wght=600）字形 SVG path——打印标题完全不依赖字体，
  任何环境输出一致；字形表之外的字符自动回退为普通文字，不会漏字。所有打印标题（数学专项标题 / 参考答案、
  试卷卷头与大题标题、汉字字帖标题、小册子封面标题、模板纸标题）都改用 `<PrintTitle :text="…" />`。
  字形表由 `python scripts/generate-serif-glyphs.py`（需 `fonttools`，默认取 `C://Windows//Fonts//NotoSerifSC-VF.ttf`）
  生成，字符集取自各标题来源源码；改过标题文案后重新运行即可（`verify-hardening.mjs` 会校验常用标题字符在表中）。
  看图写话练习纸标题 `看图写话 · <专题>` 由数据层拼接、不在源码里以完整字面量出现，字形表脚本用
  `EXTRA_TITLE_TEXTS` 列出 8 个专题标题补齐字形（`verify-xiehua.mjs` 校验每个标题字都在 `serifGlyphs` 中）。
  `--serif` 现为 `"Noto Serif SC", "Songti SC", "STSong", "SimSun", "Source Han Serif SC", "Noto Serif CJK SC", serif`，
  仅决定屏幕上的衬线字体，不再影响打印标题。
- **字形数据**：`public/hanzi-data/<字>.json` 为 `{p: 拼音, s: [按书写顺序的笔画轮廓 SVG path]}`，来源为
  `hanzi-writer-data@2.0.1`（Make Me a Hanzi，Arphic 授权，`ARPHICPL.TXT` 随目录发布）。**2027-01-01 起为全量覆盖**：
  收录 hanzi-writer-data 中「有笔画数据且有有效拼音」的全部 9529 字（不再只限 3500 常用字——之前输入「韦」等字会提示
  「未收录笔顺，按整字描红」，扩充后消失）；取不到有效拼音的 45 个部首/生僻字形跳过（`scripts/data/hanzi-level1.txt`
  3500 常用字仅作核对基准，保证全部覆盖）。`src/data/hanzi-pinyin.js`（`HANZI_PINYIN` / `HANZI_STROKE_COUNT`，约 200 KB）由
  `scripts/generate-hanzi-data.mjs` 同步生成，页面分页与拼音显示不依赖异步加载。**不要手改 `hanzi-pinyin.js` 或 `public/hanzi-data/`**，
  升级数据源后重跑生成脚本（命令见脚本头部注释：npm registry 直链下载 tarball 解包后 `node scripts/generate-hanzi-data.mjs .tmp-hanzi/package`，`pinyin-pro` 仅生成时用）。
  字形 SVG `viewBox="0 0 1024 1024"`，
  内容为 y 轴向上坐标系，必须套 `transform="translate(0,900) scale(1,-1)"` 才正立。`useHanziGlyphs()` 按需 fetch 并缓存，
  未收录或加载失败时 `HanziGlyph` 回退为楷体字体（`.hz-fallback`），侧栏 `missingNote` 如实提示缺拼音 / 缺笔顺的字；
  `pinyin-write` 与 `pinyin-word` 不需要字形数据（`glyphChars` 为空数组）。
- **小册子**：复用 `booklet.js` 的 `buildBooklet({ practicePages, withCover })` 与 `bookletPracticePage()`；封面开关即
  `withCover`（`cover=0` 时 `cover=0`，第 1 页练习直接位于首张正面右侧，页序与补齐规则不变）；封面文案见 `hanziCoverMeta()`。
  **无实际内容的补齐页不显示**（2027-01-01 定稿，取代「补齐页用空白格子填满」）：`buildBooklet()` 仍把总页数补齐到 4 的倍数
  以维持骑马钉页序，`bookletPageHasContent(booklet, no)`（`padded` 为 false 才有内容）与
  `bookletSheetHasContent(booklet, sheet)`（印张正反面 4 个页位至少一个有内容）判定内容并供校验：
  `HanziBookletSheet` 给补齐页位渲染空的 `.imposition__slot--blank` 占位（尺寸不变、无任何格子）。
  视图只取整册第 1 张印张（`firstSheet = booklet.sheets[0]`，`side="front"`），预览与打印同一张。
  `HanziPage` 的 `filler` prop 已移除，整页空白格填充只作用于有内容的练习页。
  **每一张有内容的练习页都印满整页格子**：行式题型（字帖 / 带拼音描红 / 看拼音写字）`HanziPage` 固定渲染 `layout.rows` 行，
  内容行之后用空白格填满（`gridRows` computed）；字块题型（按笔顺描红 / 带笔顺描红）有两条补格规则：
  ① **笔顺行／示范行本身也要铺满整行**——每行的笔顺格按 `padStepLine(line, per)` 在行尾补 `0`（空白格，无笔画无序号），
  `bishun` 补齐到 `layout.cols`（A4 13 / 小册子 8，14 mm 田字格），`miaohong-bishun` 的示范行同样补齐到 `layout.cols`
  （14 mm 田字格），与下方整字描红行同宽同列、左右严格对齐，右侧不留空白；
  ② 字块下方按 `blockFillerRowCount(layout, blocks) = floor((bodyH - 已用高度) / rowH)` 补空白田字格行
  （`blockFillerRows` computed，`.hz-rows--fill`，剩余不足一行不补）——自定义内容再少页面也不留大片空白。
  数据层 `doc.pages[i].rows` 仍只存有内容的行（分页、计数不受影响），补空在组件渲染时完成。
  **只输出第 1 张**（2027-01-02 定稿，与模板库工作台一致）：预览与打印都只渲染整册第 1 张 A4 横向印张正面
  （`firstSheet = booklet.sheets[0]`、`side="front"`），底部按钮「打印小册子（第 1 张 A4）」（`printPaper()`）；
  不再提供打印面 / 背面方向设置，URL 与打印记录也不带 `sides` / `rotate` 参数（旧链接忽略）。
  `HanziBookletSheet` 不渲染 `.imposition__caption` 整册页序标注，封面不传页数、练习页脚不带整册页码
  （A4 页脚仍显示「第 x 页 / 共 y 页」）；`summaryText` / `actionsSummary` 只提示「仅打印第 1 张 A4 印张」。
  **预览窗口栏**：A4 横向印张 297 mm ≈ 1123 px，而 1240 px 容器下 `.practice-main` 只有 844 px，右侧会被
  `.imposition-scroll` 裁掉、需左右拖动才能看全（也是「汉字描红（带拼音）／看拼音写字右边线条被裁剪」的根因）。
  小册子模式给根节点加 `.hz-page--wide`，`@media screen and (min-width: 1320px)` 下把 `.practice-layout` 用
  **左右对称的负 margin** 扩展（`margin-left / margin-right: max(-340px, calc(24px - (100vw - 1240px) * 0.5))`），
  印张尺寸 / 小册子数据一概不变。只向右扩会受视口右侧留白限制：1600px 视口最多约 196px，右栏仍只有约 1040px，
  放不下 1123px 印张；左右各扩 156px 后右栏 1156px，印张完整可见、无横向滚动（1920px 时 1476px）。
  限定 `@media screen`（打印宽度 1123px < 1320px，本来也不会命中）。
  **必须用 `max` 取「较不负」的扩展量**（受视口两侧留白约束、上限 340px）；用 `min` 会取最大扩展量把
  `.practice-layout` 右边界推出视口，导致**整页出现横向滚动条**（1600px 视口实测溢出 144px）。
  物理约束：320px 设置卡 + 28px 间距 + 1123px 印张 = 1471px，约需 1574px 以上视口才能完整显示印张，
  中等视口由 `.imposition-scroll` 内部滚动兜底（不得外溢成整页滚动条）。
  **不显示整册页序标注**（2027-01-02）：`BookletSheet` / `HanziBookletSheet` 不再渲染 `.imposition__caption`（第 N 张 · 正面 · 左 第 x 页 | 右 第 y 页），
  相关 CSS 同步清理，预览与打印都只显示这一张纸本身。
  **取消滑块、改为鼠标直接拖动预览图**：`.imposition-scroll` 仍保留 `overflow-x: auto`（拖动改的是 `scrollLeft`，
  滚轮横向滚动与触屏原生横滑都依赖它是 scroll container），只把滑块视觉隐藏
  （`scrollbar-width: none` + `::-webkit-scrollbar { display: none }`）。语文专项页与趣味数学
  （`.arith-scroll--fun`）的容器都挂 `v-drag-scroll`（`composables/dragScroll.js`）：按住左键拖动改 `scrollLeft`，`is-draggable` / `is-dragging` 控制
  `grab` / `grabbing` 光标与 `user-select: none`；表单元素、链接、按钮与触屏不接管，拖动后的第一个 click 在捕获阶段吞掉。
  模板库工作台预览不挂 `v-drag-scroll`，改由 `.tplw-sheet__inner { pointer-events: none }` 禁用纸面指针事件。
  **整册页序与页数不显示**（2027-01-02）：小册子只打第 1 张后，界面不再暴露整册页码 / 页数——`HanziBookletSheet` 无
  `.imposition__caption`、`HanziCover` 不显示「共 N 页 · 练习 N 页」、`HanziPage` 小册子页脚不显示「第 N 页 / 共 N 页」；
  视图摘要只提示「仅打印第 1 张 A4 印张」。`booklet.rawTotal`（= 封面 + 练习页）仍是数据层的有内容总页数。
  **描红颜色**：`--hz-trace: #c4c4c4`、`--hz-trace-soft: #e4e4e4` 为浅灰（原为淡红），打印靠 `print-color-adjust: exact` 保留。
- 样式在 `main.css` 的「语文专项练习：汉字书写」段（`.hz-scroll`、`.hz-sheet`、`.hz-rows/.hz-row`、`.hz-unit/.hz-py/.hz-cell`、
  `.hz-glyph`、`.hz-step__no`、`.hz-block*`、`.hz-cover`，以及括号格 `.pw-rows/.pw-row/.pw-row--blank/.pw-word/.pw-word--blank/.pw-slot/.pw-pinyin/.pw-write/.pw-input`），
  打印块内另有 `.hz-sheet` 去边框/内边距/页眉、逐页分页、`.hz-glyph, .hz-fallback { print-color-adjust: exact }`（描红浅色打印必须保留）。
  `.hz-unit--small`（笔顺示范格）与 `.hz-unit` 同为 14 mm，宽度取 `var(--cell, 14mm)`、拼音四线格 `.hz-py` 高度取
  `var(--hz-py-h, 8mm)`（均由 `HanziPage` 按 `HANZI_CELL` / `HANZI_PINYIN_H` 写入 CSS 变量，与模板库格子参数同源）；
  列竖线在 `.hz-unit { border-right: 0.3mm solid var(--hz-line) }` 上（贯穿 22 mm 格高），`.hz-cell` 只留底边；
  四线格中间两条虚线是 `.hz-py > i`（仅 2 个 `<i>`，0.2 mm dashed `--hz-line-soft`，33.33% / 66.66%），底线是 `.hz-py::after`（0.3 mm solid `--hz-line`）；
  顶线由 `.hz-row::before` 提供，`.hz-row + .hz-row::before { display: none }` 让相邻行共用上一行底边（避免双线 0.6 mm）；
  拼音文本 `.hz-py__text` `bottom: calc(33.333% - 0.1em)`、`font-size: calc(var(--hz-py-h, 8mm) * 0.66)`，
  `.hz-py__glyph` 内联 `font-family` 用 `PINYIN_FONT`、超宽时 `scaleX` 压缩（canvas 按同一字体栈实测字宽）；
  `--hz-py-font` 定义在 `.hz-sheet, .hz-booklet-page`；
  `--hz-trace` / `--hz-trace-soft` 为浅灰描红与笔顺前序笔画色。
  括号用整组 `.pw-word::before/::after` 的圆角边框弧线绘制（不用背景图，`top: calc(pinyinH + 1mm); bottom: 1mm` 正好落在书写区），
  位宽 / 位距 / 括号内边距 / 组距 / 拼音区高 / 书写区高 / 行高与字号均由 `HanziPage` 按 `layout`
  写入 CSS 变量（`--pw-slot-w / --pw-slot-gap / --pw-pad / --pw-word-gap / --pw-pinyin / --pw-bracket / --pw-row-h / --pw-py-size / --pw-char-size`）；
  书写位打字用 `.pw-input`（无边框、透明背景、`text-align: center`，宽度 `calc(100% - 1.2mm)` 居中，保证字落在拼音正下方；
  屏幕聚焦淡底 `@media screen { .pw-input:focus }`，打印保持透明）。
- 校验：`npm run verify:hanzi`（`scripts/verify-hanzi.mjs`）校验 9529 字字形 / 拼音 / 笔画数完整性（并核对 3500 常用字全部在内）、声调数字转换
  （含 `iu` 标 `u`、`ui` 标 `i`、`v→ü`、无数字不标调）、空格分词与标点分词、声调 / 汉字注音、看拼音写词整词去重、五种汉字题型 × 两种版式的行列与分页不溢出、
  字块高度与笔顺分行、示范行与描红行同宽同列（guideCols = cols、guideW = gridW、HANZI_GUIDE_CELL = HANZI_CELL = 14）、
  格子参数与模板库同源（HANZI_CELL = templates['tianzi-book'].layout.cell = 14、HANZI_PINYIN_H = templates['pinyin-book'].layout.pinyinH = 8、
  小册子可用区 = 模板库 bookletUsableOf(tianzi-book / pinyin-book) = 113 × 155）、说明卡写明 14 mm 田字格 / 8 mm 拼音格、
  空白括号组含组间距后总宽不超版心、看拼音写词「一个词一组括号」几何（slotW / slotGap / padX / wordGap / maxSlotsPerRow / blankGroups / 字号）、
  `pinyinWordWidth` / `packPinyinRows`（整词换行、超长词分段、行宽不超版心）/ `blankGroupPlan`（每组 1–4 位、位数和 = 每行最大位数、组宽和不超版心）×
  两种版式的流式排行与分页、小册子含封面 / 不含封面页数与印张页序、关闭封面补齐页布局、
  第 8 节「无内容补齐页不显示」（`bookletPageHasContent` / `bookletSheetHasContent` 判定与印张内容校验）、
  第 9 节「显示口径」（`rawTotal = practice + cover`、有内容页数等于 rawTotal、
  源码断言小册子无整册页序标注 / 封面无页数 / 练习页脚无整册页码 / 只输出第 1 张 / 无打印面与背面方向设置 / 预览栏左右对称扩展 /
  滑块隐藏与 `overflow-x: auto` 保留 / 两处预览栏都挂 `v-drag-scroll` / 拖拽改 `scrollLeft` / 触屏与交互元素不劫持）、
  第 10 节「保留重复汉字自动分页」（5 汉字题型 × 2 版式下全部汉字按序排入各页、单页行数不超版面、行数分页数量 = `ceil(字数 / rows)`、
  122 字典型值 A4 8 页 / 小册子 12 页 4 张印张、侧栏提示不再写「不同汉字」）、
  拼音书写规范（`pinyinDisplay()` 单层 ɑ / ɡ 与带调组合、幂等、`PINYIN_SIZE_RATIO = 0.66`、`PINYIN_FONT`、
  四线格仅 2 条中线虚线 + `::after` 实线底线、`.hz-unit` 整根右边线、`.hz-cell` 无右边线、相邻行不叠顶线、
  `.hz-py__text` 基线 / 字号公式、字块题头与看拼音写词同字体栈与 `pinyinDisplay()`）（约 16.99 万断言 = 169854 项）。
  无头回归需核对：A4 PDF 页数与 MediaBox（纵向 594.96×841.92 pt，一页一纸）、小册子 PDF（横向 841.92×594.96 pt，
  语文专项 / 模板库小册子预览与打印均为 1 页、无 `.imposition__caption` 整册页序与封面页数）、
  预览栏完整显示印张（`.imposition-scroll` 无横向滚动）、描红为浅灰、封面开关（补齐页为空白占位 `.imposition__slot--blank`、整张无内容印张不显示）、看拼音写词一个词一组括号
  （`.pw-bracket` 数为 0、组内多位共用一个括号、组内无隔开、无四线格 `.hz-py` 数为 0）、空白行按 `blankGroups` 印满空白括号组
  （A4 4+4+4、小册子 4+3）、逐位打字（输入一个字居中、多字取末字、已填计数与「清空所填」、拼音与输入框中心偏差 < 0.6 px、
  输入框 `text-align: center`）、组内位距 < 组间距、1220 px 双栏不溢出、390 px 页面无横向溢出（A4 / 印张在滚动容器内横向滚动）。

### 语文专项练习：看图写话（`/chinese/xiehua`）

- 页面 `views/ChineseXiehuaView.vue`；图库 `data/xiehua-figures.js`（`XIEHUA_FIGURES` 14 项：id / title / panels / image / keywords 五类线索词 / prompts / sample 下水文 / tags）；专题、分析、版式 `data/xiehua.js`；
  插图 `public/xiehua/<id>.svg`（`kite` `plant-tree` `sweep` `read` `rain` `snowman` `cross-road` `wash-dishes` `rope-skip` `feed-rabbit` 单幅，
  `bird-rescue` `grow-flower` `help-grandma` `tidy-room` 多幅，`viewBox 0 0 760 560`，仅 `svg/g/path/circle/rect/ellipse`、黑线 + 朱砂点，无渐变 / 脚本 / 外链）。
- 8 个专题 `xiehuaTopics`（`si-su` 四素句、`zhao-yao-su` 看图找要素、`shun-xu` 观察顺序、`kuo-ju` 把句子写具体、`dong-zuo` 动作与细节、
  `xiang-xiang` 想象补白、`duo-tu` 多幅图接龙、`ge-shi` 格式与修改），简称 `short` 用于 PickerBar 选项（四素句 / 找要素 / 观察顺序 / 写具体 / 动作细节 / 想象补白 / 多幅接龙 / 格式修改）；
  每项含 `focus`、`steps[3]`、`frames[2]`、`checkItems[6]`、`gradeTips{1,2}`、`figureOk(fig)`。
  图库计数：`si-su` 14、`zhao-yao-su` 14、`shun-xu` 14、`kuo-ju` 14、`dong-zuo` 12、`xiang-xiang` 14、`duo-tu` 4、`ge-shi` 14。
- `analyzeXiehua(text, figure, topic, grade)` 为纯函数，**只提示线索、不打分**：返回 `chars / sentences / paragraphs / sentenceList / hits / missing / orderWords / hasOrder / hasDialogue / verbs / verbCount / endPunct / format / tips / gradeNote`。
  五要素线索 `XIEHUA_ELEMENTS`（time / place / who / what / feeling）按该图 `keywords` 命中；
  `hasOrder`：出现「先」时还需另有 `接着/然后/最后/后来`，否则这些顺序词至少 2 个；对话用引号正则；动词用 50 词左右的动作词表；
  `gradeNote` 文案含「符合 / 超过 / 建议 + 年级标签」，一年级 15–50 字、二年级 50–120 字（图库每篇下水文按二年级参考区间校验，五要素全覆盖、≥ 2 句、句末带标点）。
- 直达链接参数 `normalizeXiehuaQuery(query)` → `{topicId, figureId, grade}`：非法 topic 回 `si-su`，grade 只认 `'1'` / `'2'`，图不适用于专题时 `resolveXiehuaFigure` 落该专题第一张；视图 `watch(route.query)` 把地址栏补全成规范参数（`router.replace`）。
- 版式 `buildXiehuaSheet({topicId, figureId, grade})`：`XIEHUA_SHEET = { width: 210, height: 297, pad: 12, contentW: 186, headH: 12, headGap: 1.5, figureH: 70, captionH: 5, scaffoldH: 20, writeH: 154, footH: 6.5 }`，
  得 `cols = 13`、`rows = 11`、`cell = 14`（复用模板库田字格参数 `HANZI_CELL`）、`gridW = 182`、`gridH = 154`、`bodyH = 249`、`totalH = 269`（≤ 270 预算，一页 A4）。
  `components/XiehuaPaper.vue` 复用 `.hz-sheet / .hz-sheet__head / .hz-sheet__foot / .hz-cell / HanziCell(mode="blank") / PrintTitle / PrintFoot`，
  写话格首行前两格加 `.xh-write__indent` 斜纹；页面预览与打印同一组件，打印态 `.xh-work { display: none !important }` 只留练习纸。
  练习纸标题 `看图写话 · <专题 label>` 在 `serif-glyphs.js` 中由 `EXTRA_TITLE_TEXTS` 补齐字形，打印走 `PrintTitle` 矢量路径。
- 写前提示「这张图的提示」（`.xh-hint`，位于 `.xh-scaffold` 内、句式支架下方）：两级展开，`showFigureHints` 默认 false，点开显示 `figure.prompts` 3 问；
  `showFigureClues` 默认 false，再点「实在想不出，再看线索词」按 `XIEHUA_ELEMENTS` 五类分组展示 `figure.value.keywords`（`figureClueGroups`，空类别不显示）；
  `resetFigureHints()` 在切图 / 切专题 / 切年级 watcher 与 `clearAll()` 中复位；只给问题与词，不生成句子；打印态随 `.xh-work` 隐藏。
- 草稿键 `xiehua:draft:<figure>:<topic>:<grade>`（`scopedKey` 按账号分桶），内容 `{text, checks[6], stars{content,expression,writing}}`；
  历史记录 `addRecord({ subjectKey: 'chinese', source: 'xiehua', route: { path: '/chinese/xiehua', query }, customData: { xiehuaText, checks, stars, topic, figure, grade }, answerGroups: ['写话原文', '自查与星级'] })`，
  `usePrintRecords.ALLOWED_PATHS` 已加 `'/chinese/xiehua'`；`pendingRestore` 在当前路由已匹配时直接 `applyRestore`，否则等路由切换后的 watcher 回填。
- 入口：汉字专项页 `ChineseHanziView.vue` 顶部 `.practice-switch`（`汉字书写` / `看图写话`，链接带 `grade`）；语文「学什么」年级 1 的「说话与写话」行 `SubjectView.vue` 的 `.xh-guide-link`（`/chinese/xiehua?grade=1`）。
- 样式在 `main.css`「语文专项练习：看图写话」段（`.practice-switch`、`.xh-figs*`、`.xh-work`、`.xh-figure*`、`.xh-scaffold*`、`.xh-steps`、`.xh-framebox / .xh-frame`、`.xh-hint*`、`.xh-writecard*`、`.xh-input`、`.xh-check*`、`.xh-clues / .xh-clue*`、`.xh-tips`、`.xh-stars*`、`.xh-sample*`、`.xh-paper-preview*`、`.xh-sheet`、`.xh-paper__*`、`.xh-write*`），
  打印块追加 `.xh-work { display: none !important }`、`.xh-paper-preview { margin-top: 0 }`、`print-color-adjust: exact`。
- 校验 `npm run verify:xiehua`（`scripts/verify-xiehua.mjs`，836 项）：8 专题字段与图库筛选、14 张 SVG 白名单与多幅框数、每篇下水文五要素 / 句数 / 标点 / 二年级长度、
  `analyzeXiehua` 各分支（片段 / 无标点 / 顺序词 / 对话 / 动作词 / 多幅图 / 想象补白 / 格式 / 空文本 / 超长截断）、版式高度与格阵、`normalizeXiehuaQuery`、
  `usePrintRecords` 存取与去重（模拟 localStorage）、页面与样式接入点、练习纸标题字在 `serifGlyphs` 中。
  无头回归需核对（2027-01-03 实测 44 项全过）：纸张 210 × 297、页眉 12 / 正文 250 / 页脚 6.5、页脚底 282.25 mm、
  题图 70 + 图注 5 + 支架 20 + 写话格 153.98 ≈ 249 mm、13 × 11 格单格 14 × 14 mm、首行两格斜纹、PDF 1 页 A4（MediaBox 594.96 × 841.92 pt，含多幅图 / 二年级）、
  专题 / 年级 / 选图 URL 同步与 8 专题选图数、切图草稿隔离与切回恢复、自查线索 / 清单 / 星级 / 范文折叠、
  保存记录与「恢复此套」回填、非法参数归一化、汉字专项页切换条互跳与学科页直达链接；打印态标题 glyphs > 0（`PrintTitle` SVG 生效）。
  「这张图的提示」补测 19 项全过（2027-01-03）：默认收起、点开 3 问与图库一致、线索词五类分组与图库一致、切图 / 切专题 / 切年级 / 清空复位、打印态隐藏且 PDF 仍 1 页。

### 打印版式与小册子拼版

模板库工作台提供两种打印版式，逻辑集中在 `frontend/src/data/booklet.js`：

- **A4 标准练习纸**：210 × 297 mm 单页直印，用模板自带的 `layout`。
- **32 开练习本小册子**：单页 122 × 175 mm（常见田格本尺寸），默认页边距 `x=9 / top=9 / bottom=8 mm` 时可用区 104 × 152 mm；
  `pinyin-book` 与 `tianzi-book` 用模板专属 `bookletMargin: { x: 4.5, top: 6.5, bottom: 7.5 }`，可用区 113 × 155 mm，
  以完整放下 112 × 154 mm 的 8 × 7 × 22 mm（拼音田字格）与 8 × 11 × 14 mm（田字格）格阵。
  语文专项练习的汉字书写小册子直接引用同一 `bookletMargin`（`HANZI_BOOKLET_MARGIN`、可用区 113 × 155 mm），
  田字格 / 拼音田字格小册子格阵与模板库完全一致（8 × 11 / 8 × 7）。

版面推导（`bookletLayout()`）：**格距、行高、栏位尺寸与 A4 版式保持一致，只减少每页行列数**——
写字大小不随版式变化，是练习本的基本要求。横式/口算两类栏宽允许压缩不超过 15% 换取第二栏；
竖式计算本（`vertical-calc`）在 `layout` 里声明 `bookletCols: 3`：小册子单页改排 3 列（默认页边距下可用区 104 mm），
`perRow = bookletCols`、`blockW = min(原栏宽, floor(W / perRow))` → 42 → 34 mm，格内 4 条数位栏是 `fr` 等分随栏宽收窄（每栏约 8.4 mm）；
成 34 × 34 mm 方格阵，每页 4 行共 12 组（原 2 列时 8 组），整阵 102 mm 居中。其余不写 `bookletCols` 的栏位模板仍走原「压缩 15% 换第二栏」规则（横式 / 口算 2 栏、钟面 1 栏）。
横向用纸（周计划表、课程表）放不进纵向 32 开单页，如实禁用小册子。

拼版页序（`buildBooklet()`，骑马钉通例）：印张 k 正面 左 = 总页数 − 2k、右 = 2k + 1；
反面 左 = 2k + 2、右 = 总页数 − 2k − 1。对折后第 1 页在封面位、末页在封底位。
总页数补齐到 4 的倍数；`withCover: false` 时不加封面，由练习页单独补齐。

组件：`BookletCover.vue`（封面）、`BookletSheet.vue`（一张印张的一面，含中缝折线，不显示整册页序标注）、
`PaperSheet.vue` 的 `variant="booklet"`（练习页，不设页眉，版面全部留给书写）。

纸张模板页脚仅显示纸名 / 格距与品牌标，**不显示「第几页 / 共几页」**（2027-01-02 用户要求）。

全站模板小册子统一固定 **32 页练习页**（`PRACTICE_PAGES = 32`），取消练习页数选择，URL / 打印记录也不再带 `pages` 参数；
拼版按含封面 36 页 / 9 张 A4、无封面 32 页 / 8 张 A4 推导第 1 张印张的页序，但**预览与打印都只输出第 1 张 A4 横向印张正面（1 页）**，
印张不显示整册页序标注（`.imposition__caption`），封面不显示「共 N 页 · 练习 N 页」，练习页脚不显示页码；
右侧仅保留一个「打印这张纸」按钮，不提供翻页、正反面切换、单双面选择与背面旋转开关；打印记录摘要记「（仅打印第 1 张）」、`printScope` 为「打印这张纸」。
工作台支持链接直达：`/templates?pick=tianzi-book&format=booklet&cover=0`。

**打印相关的硬性约束**（都踩过）：

1. 格线与定位线一律用 `border` 实现，**不能用 `background`**——浏览器打印默认不输出背景图形。
2. 横向命名页 `@page paper-landscape` 边距必须为 0。留 12mm 边距后可用宽只剩 273 mm，
   而横向纸固定宽 297 mm，会溢出到第二页。
3. 横向纸的 `min-height: 210mm` 由组件内联设置，正好等于页高会因舍入溢出到第二页，
   打印时需 `min-height: 0 !important` 覆盖。
4. 屏幕上的 `.imposition-scroll { padding-bottom: 8px }` 会让 210 mm 印张容器高 802 px > 页高 793.7 px，
   多印一张 A4 纵向空白页；`@media print` 里必须把该 `padding-bottom` 归零（2027-01-01 修复，
   修复后单面 1 张 / 双面 2 面 / 描红带拼音 2 张，PDF 页数与预览张数一致）。
5. **小册子印张（`.imposition__sheet`）打印时不能占满 297 × 210 mm**（2027-01-02 修复）：整张与
   A4 横向纸张完全相等，实体打印机不可打印边距 / 打印预览分页舍入只要吃掉零点几毫米就多打一张空白页。
   现在 `@page imposition { size: A4 landscape; margin: 5mm; }`，打印态
   `.imposition__sheet { width: 287mm !important; height: 200mm !important; padding: 12.5mm 21.5mm !important; }`，
   两页 122 × 175 mm 保持原尺寸、纸张四周 5 mm + 印张 padding 的总留白与屏幕一致（版面坐标不变）。
   另外印张用命名页 `imposition`，**根元素也必须锁定同一页型**：小册子模式视图给 `<html>` 加
   `print-imposition-doc`（同趣味数学的 `print-landscape-doc` 做法），`@media print` 下
   `html.print-imposition-doc, html.print-imposition-doc body { page: imposition; }`；否则印张之后的匿名尾部
   内容会落回默认纵向 `@page`，在打印预览末尾多出一张纵向空白页。`@media print` 还取消了
   `.app-shell { min-height: 100vh }`，并隐藏注入 `#app` 根下的非 `.app-shell` 节点。

语文专项练习（`/chinese/hanzi`）与模板库工作台（`/templates`）一样，小册子**只输出整册第 1 张 A4 印张正面（1 页）**：
预览与打印同一张，不提供打印面 / 背面方向设置，也没有分批打印、`printMode` 与 `.imposition-scroll--front/back` 过滤；
旧链接里的 `sides` / `rotate` 参数被忽略。
`.imposition:not(:first-child) { break-before: page; }` 而非 `break-after`，避免最后一个印张之后多出空白页。
改动打印相关 CSS 后，务必用 `msedge --headless --print-to-pdf` 导出 PDF 核对页数与 MediaBox，
不要只看屏幕预览。



## 环境与端口

| 项 | 值 |
|---|---|
| Python | 3.12.10（系统独立安装：`C:\Users\hawcl\AppData\Local\Programs\Python\Python312`） |
| Node / npm | v22.23.4 / 10.9.9 |
| Django | 6.1.4 |
| django-simpleui | 2026.1.13 |
| Vue / Vite | 3.5.48 / 8.4.6 |
| 操作系统 | Windows，shell 为 Git Bash |

**两个服务必须同时运行**，只开一个整站不可用：

| 服务 | 命令 | 端口 | 职责 |
|---|---|---|---|
| Django | `.venv/Scripts/python.exe manage.py runserver 127.0.0.1:8000` | 8000 | `/api/`、`/admin/`、`/static/` |
| Vite | `cd frontend && npm run dev` | 5173 | 前台页面 `/`；把 `/api`、`/admin`、`/static` 代理到 8000 |

访问入口：

- 前台 http://127.0.0.1:5173/
- 后台 http://127.0.0.1:5173/admin/ 或 http://127.0.0.1:8000/admin/（内容一致）
- 接口 http://127.0.0.1:8000/api/

两个端口都只绑定 `127.0.0.1`，局域网不可访问。

## 常用命令

```bash
# Python 依赖安装（务必用 .venv 内的解释器）
.venv/Scripts/python.exe -m pip install <包名>
.venv/Scripts/python.exe -m pip freeze > requirements.txt

# Django（本地开发需显式 DJANGO_DEBUG=1；默认按生产安全口径启动）
DJANGO_DEBUG=1 .venv/Scripts/python.exe manage.py runserver
.venv/Scripts/python.exe manage.py check
.venv/Scripts/python.exe manage.py check --deploy  # 部署安全口径检查，应 0 issues
.venv/Scripts/python.exe manage.py migrate
.venv/Scripts/python.exe manage.py makemigrations
.venv/Scripts/python.exe manage.py createsuperuser
.venv/Scripts/python.exe manage.py changepassword admin
.venv/Scripts/python.exe manage.py shell
.venv/Scripts/python.exe manage.py test accounts   # 认证/邮箱与手机号验证/找回密码/云同步后端测试（61 个用例）

# Docker 生产部署（完整步骤见 DEPLOY.md；SQLite 路径用 DJANGO_DB_PATH 指向卷 /app/data/db.sqlite3）
cp .env.example .env               # 填 DJANGO_SECRET_KEY、域名、SMTP、短信参数
docker compose up -d --build       # web（gunicorn:8000，启动自动 migrate）+ nginx（80/443）
docker compose exec web python manage.py createsuperuser
docker compose logs -f --tail=100 web nginx
# 静态文件：settings.STATIC_ROOT = BASE_DIR / 'staticfiles'（collectstatic 在镜像构建时完成，由 nginx 提供）
# 反向代理 HTTPS：DJANGO_TRUST_PROXY_PROTO=1 时启用 SECURE_PROXY_SSL_HEADER=('HTTP_X_FORWARDED_PROTO','https')

# 数据库重建（新增/修改模型后）
.venv/Scripts/python.exe manage.py makemigrations accounts
.venv/Scripts/python.exe manage.py migrate

# 前端
cd frontend
npm install
npm run dev      # 开发服务器 5173
npm run build    # 产物输出到 frontend/dist
npm run gen:bank    # 重新生成 src/data/bank/ 扩充题库并同步 src/data/site-meta.js（勿手改产物）
npm run gen:meta    # 仅从题库刷新首页轻量元数据 src/data/site-meta.js
npm run verify:bank # 全量校验人教版对齐、答案解析质量、计算题复算、题量与 144 组组卷
npm run verify:arith # 校验加减练习生成器（1890 组配置、约 7.9 万题逐题复算）
npm run verify:practice # 校验数学专项（含趣味数学字形位置、算式全量复算与打印分页）
npm run verify:hanzi # 校验汉字书写 / 看拼音写词专项练习：字形拼音数据、声调解析、括号格版式分页与小册子印张
npm run verify:xiehua # 校验看图写话专项练习：8 专题 / 14 图库 / 线索分析 / 练习纸版式 / 历史记录存取与页面接入点
npm run verify:records # 校验全科目打印记录：手动存档、去重持久化、自定义内容快照恢复、路径白名单与原型污染防护
npm run verify:hardening # 校验全部安全与性能修复（Django 配置、SVG 白名单、本地存储清洗、拆包、防抖与并发队列）
npm run verify:auth # 校验认证/邮箱与手机号注册/绑定/找回密码与云同步：后端接口、短信与邮件配置静态检查 + 前端认证接口与分桶合并动态测试 + 自动运行后端测试套件
```

## 已有的坑与硬性约束

以下每条都是本项目实际踩过并修复的，改动相关代码时务必遵守。

1. **Python 依赖必须装进 `.venv`**
   系统默认的 `python` 指向 WorkBuddy 自带的 3.13.12，随工具升级可能变动，不要用它建环境或装包。
   在 Git Bash 中直接跑 `pip` / `python` 可能被 PATH 里别的同名程序截走，稳妥写法是 `.venv/Scripts/python.exe -m pip ...`。

2. **PyPI 包名是 `django-simpleui`，不是 `django-simple-ui`**
   后者在官方源和镜像上都是 404。安装命令：`pip install django-simpleui`。

3. **`simpleui` 必须在 `INSTALLED_APPS` 中排在 `django.contrib.admin` 之前**
   否则无法覆盖 admin 模板，后台主题不生效。

4. **Vite 代理必须同时包含 `/static`**
   后台页面的 CSS/JS 都在 `/static/admin/simpleui-x/...` 下。若只代理 `/api` 和 `/admin`，
   Vite 会用 SPA 兜底把 `frontend/index.html` 当成 CSS/JS 返回（`200 text/html`），
   脚本解析失败导致**后台整页空白**。这是已发生过的真实故障。

5. **Vite 里挂 Django 模板页面的通用规律**
   代理不只要配页面路径本身，还要覆盖该页面引用的所有静态资源前缀。

6. **官方 PyPI 在本机读取超时**
   `files.pythonhosted.org` 会 `ReadTimeoutError`。已在 `.venv/pip.ini` 写入
   `index-url = https://mirrors.cloud.tencent.com/pypi/simple`，npm 同理用腾讯云镜像（见 `frontend/.npmrc`）。
   新增依赖时不要移除这两个镜像配置。

7. **simpleui 启动时会自动从 `MIDDLEWARE` 移除 `XFrameOptionsMiddleware`**
   这是它 `apps.py` 的 `ready()` 行为，为让后台可被 iframe 嵌套，不是配置错误。
   但意味着后台页面允许被 iframe 嵌入，有安全要求时需注意。

8. **simpleui 顶栏显示 username 而非 first_name**
   模板用的是 `{{ user }}`。超级管理员 `admin` 的昵称「为所欲为」存在 `first_name`，顶栏不显示，只在用户列表等处可见。
   Django 默认 User 没有「昵称」字段，项目也未定义自定义 User 或 Profile。

9. **前台根路径不再由 Django 提供**
   `mysite/urls.py` 中 `exercises` 挂在 `api/` 前缀下，`GET http://127.0.0.1:8000/` 返回 404 属正常。
   前台页面由 5173 的 Vite 供应。

10. **专项练习打印时 `.practice-page .tab-panel` 的 32 px 顶部间距必须归零**
   屏幕上 `.practice-page .tab-panel { padding-top: 32px }` 优先级高于 `@media print` 里的 `.section { padding: 0 }`，
    若不覆盖，首张 A4 纸或第一张印张会被推离页顶约 8.5 mm，整张溢出到下一页并留下空白页（A4 3 页变 4 页、
    小册子单面 1 页变 2 页）。`@media print` 已加 `.practice-page .tab-panel { padding-top: 0; padding-bottom: 0; }`。
11. **汉字小册子单页不能被 A4 的 `min-height: 297mm` 撑高**
    `.hz-sheet` 与 `.hz-sheet.hz-booklet-page` 同时存在时，需后者 `min-height: 0`；否则小册子单页高 297 mm，
    印张里的 122 × 175 mm 页面会溢出成 1123 px 并挤坏拼版。
12. **`HanziGlyph` 的 SVG path 坐标系 y 轴向上**
    必须套 `<g transform="translate(0,900) scale(1,-1)">`，否则字形上下颠倒；描红浅色打印需 `print-color-adjust: exact`。
13. **看拼音写词是一个词一组括号（括号里 1–4 个位，组内拼音之间不隔开），不用四线格；每位正下方可单独打字**
    空格分词：每个空格结束一组、下一组另起一个括号；一个括号里可以有 1 个位、2 个位、3 个位或 4 个位（一个拼音一个位）；
    **括号只画在整组两端**（`.pw-word::before/::after`），组内相邻位之间只留 `slotGap`、不画括号；组宽 =`n·slotW + (n-1)·slotGap + 2·padX`，
    `maxSlotsPerRow` 按「整组放得进版心」计算（A4 12 / 小册子 8）；没有 `perWord` / `words` / `wordsPerRow` / `cellW` 字段；
    整词换行不拆开，超长词按 `maxSlotsPerRow` 分段（每段各自成组、带自己的括号）。
    书写位打字：`<input class="pw-input">` 一位一个字（输入多字取最后一个），输入法组字期间（`isComposing`）不打断、
    `compositionend` 后再落位；字居中显示在该拼音正下方；作答存 `usePinyinAnswers`（内存），侧栏显示已填数并可「清空所填」。
    每页要印满整页括号格（内容不够时余下整行按 `blankGroups` 印空白括号组：A4 4+4+4 位、小册子 4+3 位，
    `blankGroupPlan()` 保证每组 ≤ 4 位且组宽之和（含组间 `slotGap`）≤ 版心，整行 8 位分不下时就少一位）；所有题型内容不够整页时都要用空白格填满
    （行式题型补空白行、字块题型的笔顺行按每行格数补空白格铺满整行并在字块下方按剩余高度补空白田字格行），
    小册子无内容的补齐页留白不显示（`.imposition__slot--blank`），整张无内容的印张直接略去；
    仅「有内容的练习页」内容不足整页时才用空白格填满。
    拼音标调数字只认 1–4，无数字或 0/5 不加声调；`iu` 标 `u`、`ui` 标 `i`、`v`/`u:` 视为 `ü`。
14. **`.hz-row` 的顶线必须用伪元素叠画、不能写 `border-top`；字块宽度 = 格子行宽 + 0.3 mm 左边框**
    `.hz-row` 若用 `border-top: 0.3mm`，每行实际高 = 格子高 + 0.3 mm（A4 一页 17 行多出 5.1 mm），
    而数据层 `rowH`（14 / 22 mm）不含边线，补空行按 `floor((bodyH - 已用高度) / rowH)` 算得刚好贴底时，
    渲染高度会超出 `.hz-body` 的 `overflow: hidden`，最后一两行的底边线被裁掉（字块题型在 1/4/7/10 字等组合会复现）。
    现改为 `.hz-row::before` 绝对定位画顶线（`z-index: 1`，不占高度），行高严格等于整毫米；`HANZI_LINE = 0.3` 仅用于宽度核算。
    字块宽度用 `layout.blockW = gridW + HANZI_LINE`（A4 182.3 / 小册子 112.3）：每行自带 0.3 mm 左边框，块宽含线后
    行在块内左对齐贴合，行与行之间不会出现 auto 居中的亚像素抖动（曾在同宽行上测得 0.4 px 起点差）。
    曾经 `miaohong-bishun` 的示范行是 10 列 10 mm 小格（100 mm）、描红行是 8 列 12 mm 田字格（96 mm），
    两者格宽差 2 mm、行内居中后左端差 2 mm，用户看到「格子大小不一、排版错位」；现已把示范格统一为与田字格同宽同列（14 mm），
    块宽不再需要取 `max(gridW, guideW)`。
15. **小册子预览只向右扩栏不够；caption 会跟着横向滑块移动；总页数要用 `rawTotal`**
    A4 横向印张 1123 px，1600 px 视口只向右扩最多约 196 px（右栏 1040 px），右侧最右一页的边线仍被
    `.imposition-scroll` 裁掉，用户反馈「描红带拼音 / 看拼音写字右边线条被裁剪未修复」。改为左右对称负 margin
    （`@media screen and (min-width: 1320px)`）后右栏 1156 px，印张完整可见、无滚动条。
    `.imposition__caption` 原为 static 且宽度占满滚动容器，横滚时随印张一起移出视野；改为
    `position: sticky; left: 0; width: fit-content` 后固定不动（模板库小册子共用此类）。
    补齐页留白不显示后，页脚 / 封面 / 侧栏摘要若仍用 `booklet.total`（含补齐页），「只有 1 张 A4」会显示共 4 页；
    统一改用 `rawTotal`（= 封面 + 练习页）（2027-01-02 起小册子只打第 1 张，整册页数已不显示，rawTotal 仅留数据层校验）。打印还需把 `.imposition-scroll` 的 `padding-bottom: 8px` 归零，
    否则印张容器高 802 px > 页高 793.7 px，多印一张 A4 纵向空白页。
16. **隐藏滚动条滑块 ≠ 取消滚动容器；CDP 合成鼠标事件必须带 `button:'left'` 才会派发 `pointerup`**
    用户要求「预览图可直接用鼠标点击左右拖动、取消滑块拖动」，正解是 CSS 只隐藏滑块视觉、`overflow-x: auto` 保留，
    再用 `v-drag-scroll` 把 `pointerdown/move/up` 映射为 `scrollLeft`；若改成 `overflow: hidden`，
    caption 的 sticky 与触屏横滑会一并失效，打印样式里的 `overflow: visible` 也会互相打架。
    无头 CDP 验证时 `Input.dispatchMouseEvent` 的 `mouseReleased` 必须传 `button: 'left', buttons: 0`；
    传 `button: 'none'` 只派发 `mouseup`、不派发 `pointerup`，会误判为「`is-dragging` 未清除」。
17. **汉字练习内容不能去重，否则「内容超过两页」也不会增加分页**
    `parseHanziContent()` 早期用 `seen` Set 做「相同汉字只留第一次出现」，用户粘贴「天地人…日月水火足」重复多遍（122 字）
    后实际只剩 22 个不同汉字，A4 每页 17 行恰好 2 页，预览栏怎么输入都不再增加纸。数据层 `buildHanziDoc` 本身
    （`for (let i = 0; i < chars.length; i += perPage)`）与 `buildBooklet`（`total = ceil(rawTotal/4)*4`）都没有页数上限，
    无头实测 100 字 → A4 6 页 / 小册子双面 3 张印张均正常，故根因只在于去重。现改为按输入顺序保留全部汉字，
    侧栏提示改为「已识别 N 个汉字（重复汉字各占一行…）」，缺字提示用 `new Set(chars)` 去重以免同一字列多遍。
    注意看拼音写词的 `groupPinyinWords()` 仍是**整词去重**，属于另一条口径，不要一起改。
18. **趣味数学题卡必须等比缩放居中、A4 横向一页一张**
    四张「数字开花」原图是 2508×2508 正方形，等比压缩为 2000×2000 WebP；A4 横向页面 297×210 mm，
    图片只设 `height: 200mm; width: auto`（渲染 200×200 mm、上下留 5 mm、左右居中留白），
    **不可用 `width: 100%; height: 100%` 拉伸变形，也不可裁剪**。打印用 `@page paper-landscape`（margin 0），
    `.arith--type-fun .arith-sheet--fun` 覆盖通用 A4 纵向打印规则，且必须 `min-height: 0 !important` 防止溢出成空白页；
    题卡内联 `height: 210mm` 会与页高完全相等，浏览器实际打印 DPI / 页眉页脚换算的舍入会多打一张空白页：
    `@media print` 必须用 `height: 209mm !important` 留 1 mm 余量（覆盖内联高度）、末张 `break-after: avoid`，
    并给根元素 `.arith-page--fun { page: paper-landscape; }`。若实体打印机预览仍多出一张**纵向空白页**，
    根因是题卡之后的匿名尾部内容落回默认纵向 `@page`：`MathArithView.vue` 在 `isFun` 时给 `<html>`
    切换 `print-landscape-doc`，`@media print` 里 `html.print-landscape-doc, html.print-landscape-doc body { page: paper-landscape; }`
    把整份文档默认页型也锁为横向（2027-01-01 二次修复）。
    宽屏给根节点加 `.arith-page--wide` 复用 `.hz-page--wide` 的左右对称负 margin，中等视口由 `.arith-scroll--fun` 拖动兜底。
    **最新口径（花心随机 / 花瓣跟随 / 字号位置参考原图 / 底图零误擦零残点）**：
    底图 `flower-1..4-clean.webp` 由去水印原图（第 4 张以 `flower-4-base.webp` 空心标题版为基底）
    经**全图 8-连通域分类**生成：灰度 < 175 为暗像素，仅当连通域满足
    `20 <= area <= 9000`、`density >= 0.22`、`w <= 115 && h <= 150` 且中心距对应文字锚点
    `<= 95 px`（第 4 张 `<= 150 px`）时判为文字笔画并填白；对所有清除像素的 2 px 邻域仅清理
    **不接触任何轮廓连通域**的浅灰抗锯齿边。由此「轮廓、藤蔓、叶片、云朵等全部保持原图像素」，
    非文字像素改动数 = 0、文字区残留暗像素 = 0；视图**不再使用任何遮盖矩形**（无 `.fun-math__pad`）。
    视图在同坐标系 `.fun-math__overlay`（`viewBox="0 0 2000 2000"`）中**只叠加文字，不画白底圆、
    不重绘轮廓、不使用 `.fun-math__mask` / `.fun-math__outline`**；
    `fun-math-layout.js` 的 `x/y/size` 由原图文字连通域真实包围盒逐个实测标定（第 1 张 c152/p72、第 2 张 c128/p72、
    第 3 张 c152/p76、第 4 张 c148/p56），`fun-math-generate.js` 用 `mulberry32(seed)` 确定性生成花心得数（从 4..9 无放回抽取，同卡互不重复；同套几张卡的花心组合尽量错开）
    4–9 与结果恒等于花心的 10 以内加减算式（第 4 张印完整等式且操作数 <= 9 避免两位数溢出波浪花瓣），
    同花不重复，支持「关闭答案 / 显示答案」与无限「换一套」。
    禁止的做法：① 按坐标画白底圆覆盖原算式并重绘黑线圆轮廓（错位、双圈、破坏遮挡层级）；
    ② 按圆内缩 / 固定矩形大面积擦除（切掉花心圆与花瓣交界弧）；③ 用彩色原图黑色掩膜擦线稿（几何不对齐，轮廓出虚线缺口）；
    ④ 保护带内只恢复 8 邻域 <= 4 的细线（把轮廓切碎）；⑤ 用白垫遮盖残笔（切轮廓且开关两态都有白块）。
    允许的两类原图级处理：清除四角英文字母水印（纯白背景区域独立暗像素包围盒）；第 4 张顶部「数字开花」
    四字按字形连通域做距离 <= 8 px 的轮廓保留、内部填白（「留外轮廓、去黑色填充」的空心字，横幅轮廓连通域不动）。
    `flower-4.webp` 保留去水印实心字版以便回退。
19. **打印自动记入「历史记录」；用户可见名称统一为「历史记录」；总入口在顶部导航「联系」之后**
    数据层 `usePrintRecords.js`（localStorage 键 `practice-bank:print-records:v1`，上限 80 条 / 2.5 MB），
    面板 `PrintRecordsPanel.vue` 挂在 `App.vue`，由顶部导航 `.nav__record`（`SiteHeader.vue`，位于「联系」之后）打开；
    各页左侧设置栏只放「手动保存记录」按钮——但**数学相关页面（`/math`、`/math/paper`、
    `/math/arith`）与语文页面（`/chinese` 题目练习、`/chinese/paper` 试卷与练习）左侧栏不显示该按钮**
    （用户要求取消数学、语文的左侧栏手动保存记录按钮）；语文专项练习 `/chinese/hanzi` 左侧按钮文案为
    「保存模板」，点击即 `recordCurrent('保存模板')` 记入历史记录（记录 `printScope` 显示「保存模板」）；
    英语学科/试卷页保留「手动保存记录」，模板库工作台提供「保存模板」。
    历史记录面板**没有手动保存按钮与「关闭」按钮**（2027-01-02 用户要求移除，「保存当前页为记录」按钮和
    `useCurrentPageSaver`/`registerCurrentSaver` 当前页存档注册机制随之整体删除）；面板关闭方式为
    Esc 或点击遮罩空白处（`.pr-mask` 上 `@click.self="closePanel"`）。
    **打印即自动记入历史记录**（2027-01-01 用户反馈「打印后打印记录里没有记录」后改口径）：各页打印函数
    （`MathArithView.printWith`、`ChineseHanziView.printPaper`、`SubjectPaperView.printPaper`、`TemplatesView.printPaper`）
    在 `window.print()` 之前先 `recordCurrent(scope)`；「换一套」与打开面板仍不自动存档；
    面板内「重新打印」直接按记录 `route` 还原并打印，不新增记录。侧栏提示 `savedNotice` 为「已记入历史记录」/「当前页已在历史记录中」。
    用户可见文案统一叫「历史记录」（页头按钮、面板标题与提示、账号页、登录/注册页、FAQ、页脚说明）；
    `practice-bank:print-records:v1` 键名、`/api/print-records/` 接口、组件 / 函数名保持不变。
    记录按 `source + subjectKey + route.query + answerGroups` 指纹去重（仅与最新一条比较），重复保存只更新时间；
    每条含 `answerGroups`（可展开核对答案）、`route`（确定性还原预览）、`customData`（自定义内容快照）。
    自定义内容快照通过 `pendingRestore` 交给目标页回填：看拼音写词逐位打字作答
    （`usePinyinAnswers.js` 的 `snapshotAnswers` / `restoreAnswers`）与题目练习筛选条件（SubjectView）；
    watch 必须带 `{ immediate: true }`，否则跨页导航时载荷已就绪、watch 不触发。
    面板「恢复此套」「重新打印」按该条自己的 `route` 跳转并在渲染完成后调起 `window.print()`；
    面板根节点挂 `.no-print`，打印输出不受影响。

20. **安全与性能修复口径（2027-01-01 代码审查后全量落地）**
    - Django `mysite/settings.py` 默认生产安全口径：密钥取 `DJANGO_SECRET_KEY`（缺省随机生成，不硬编码 insecure key）、
      `DEBUG=False`、`DJANGO_ALLOWED_HOSTS` 默认仅 `127.0.0.1,localhost`、安全 Cookie/HSTS/SSL 跳转可配；
      本地开发必须显式 `DJANGO_DEBUG=1`；生产部署必须提供 `DJANGO_SECRET_KEY` 与 `DJANGO_ALLOWED_HOSTS`。
      **django-simpleui 在 `AppConfig.ready()` 中无条件移除 `XFrameOptionsMiddleware`**，故用
      `mysite.middleware.ForceSecurityHeadersMiddleware` 兜底下发 `X-Frame-Options: DENY` 等响应头，
      并由 `mysite/checks.py` 注册强校验、静默 third-party 引起的 `security.W002`；`check --deploy` 应 0 issues。
    - 全站唯一 `v-html` 注入点 `WordFigure.vue` 必须对 `figure.svg` 做标签白名单（svg/circle/line/path/rect/text）
      与危险属性检查；`word-figures.js` 的 `esc()` 必须转义 `& < > " '` 五个字符。
    - localStorage 数据均为不可信输入：打印记录恢复前必须经 `sanitizeRoute()` 路径白名单与 query 清洗，
      `customData` 经 `sanitizeJson()` 拒绝 `__proto__/constructor/prototype` 并限深限长；
      留言限 30 条且称呼 40 / 邮箱 120 / 内容 2000 字，写入失败必须给出可见提示；
      错题本仅接受长度 ≤80 的字符串 id。
    - 首屏拆包：`router/index.js` 除首页外全部懒加载，`vite.config.js` 的 `manualChunks` 把题库分离为
      `bank-questions` 异步 chunk；首页用 3 KB `site-meta.js` 即时渲染、挂载后异步导入 `data/index.js` 取今日一题；
      `QuestionCard.vue` 只引入 `data/labels.js`，**禁止静态导入 `data/index.js`**（否则题库会被重新拉回首页入口）。
    - 汉字专项输入上限 400 字符、180 ms 防抖预览，`buildHanziDoc()` 另限 1200 字符 / 240 字 / 120 词；
      `useHanziGlyphs.js` 并发队列 ≤6 并在内容变化时 `AbortController` 取消过期请求；
      `usePrintRecords.js` 按单条字节数累加裁剪（O(N)）；`data/index.js` 模块级缓存与 id Map；
      `dragScroll.js` 对 resize/ResizeObserver 做 rAF 节流并动态维护观察目标。
    - 回归命令：`npm run verify:hardening`、`npm run verify:records` 与 `.venv/Scripts/python.exe manage.py check --deploy`。

## 凭据

超级管理员（仅供本地开发，**严禁带到线上**）：

- 用户名 `admin`
- 密码 `admin`（与账号同名，强度极低，`createsuperuser` 交互式创建时会被校验拦下，是按指定值直接写入的）
- 邮箱 `280469861@qq.com`
- 昵称「为所欲为」（存于 `first_name`）

密码以 `pbkdf2_sha256$150000` 哈希存储。部署前必须改密。

## 编码约定

- Python 遵循 PEP 8；Django 视图优先返回 `JsonResponse`，不返回 HTML
- 前端 Vue 3 使用 `<script setup>` 组合式 API
- **全站禁止使用动画与过渡**：`styles/main.css` 已对 `*` 全局声明 `animation: none; transition: none;`，新增样式不要再写 `transition`、`animation`、`@keyframes` 或 `scroll-behavior: smooth`
- 视觉风格为印刷品质感：纸白底、墨色字、发丝线分隔、单一朱砂强调色（`--accent`），避免阴影、渐变与圆角
- 注释与文档使用简体中文
- 新增 Python 依赖后同步更新 `requirements.txt`
- 根目录已有 `.gitignore`，已忽略 `.venv/`、`frontend/node_modules/`、`frontend/dist/`、`db.sqlite3`、`__pycache__/`、`.env` 与临时目录

## 联系页在线留言（exercises）

`exercises` 应用挂载在 `/api/` 下（`mysite/urls.py` include），提供公开的在线留言新增接口，数据写入 SQLite 表 `exercises_contactmessage`（模型 `ContactMessage`）。

| 路由 | 方法 | 说明 |
|---|---|---|
| `/api/contact/messages/` | POST | 新增一条在线留言（无需登录，受 Django CSRF 保护）：请求 JSON `{name, identity, email, topic, content}`；`name` 1–40 字、`email` ≤120 且格式合法、`content` 10–2000 字、`identity` ∈ parent/teacher/student/other、`topic` ∈ content/template/cooperation/bug/other，字段均去首尾空白并做类型校验；成功 201 返回 `{ok: true, message: {id, name, identity, identityLabel, email, topic, topicLabel, content, createdAt}}`；校验失败 400 `{error, errors: {字段: 提示}}`；非 POST 405（`Allow: POST`）；请求体 >32 KB 413；同 IP 10 次/10 分钟滑窗限流 429 |

- 前端：`ContactView.vue` 提交时调用 `apiFetch('/api/contact/messages/', { method: 'POST', body: payload })`（自动携带 `X-CSRFToken`），服务端保存成功后才显示成功提示并把返回记录写入本机「我的留言」（最多 30 条，可删除）；写本机失败不影响已提交的留言；提交中按钮禁用，失败展示服务端 `error` 并回填字段错误。
- 后台：`mysite/settings.py` 的 `SIMPLEUI_CONFIG`（`system_keep=False` 全量自定义，避免 exercises 再以默认「Exercises」分组重复出现）定义侧边栏菜单：一级「在线留言」→ 二级「在线留言」→ `/admin/exercises/contactmessage/`，其后保留「账号与云同步」「认证和授权」分组。`ContactMessageAdmin` 列表直接查询数据库真实记录：`id / 称呼 / 身份（中文标签）/ 邮箱 / 主题（中文标签）/ 留言内容预览（40 字）/ 提交时间`，按提交时间倒序、每页 50 条、`date_hierarchy=created_at`，支持搜索（称呼/邮箱/内容）与按身份、主题筛选，详情页只读提交时间。
- 测试：`manage.py test exercises`（16 个用例：创建入库与返回字段、去空白、全字段校验、缺失字段、全部选项、非法与超长请求体、405、限流、CSRF 强制、后台注册 + 菜单配置两级均名「在线留言」、侧边栏菜单 JSON 含在线留言且保留其他分组、列表展示数据库真实记录并按时间倒序、搜索与筛选、未登录 302 跳登录）。

## 用户认证与云同步（accounts）

后端应用 `accounts` 挂在 `/api/` 下，认证基于 Django Session + CSRF（不引入 DRF / JWT，无额外依赖）。注册需填写邮箱（大小写不敏感唯一），注册与修改邮箱后自动发送验证邮件；忘记密码通过注册邮箱发送一次性重置链接。

| 路由 | 方法 | 说明 |
|---|---|---|
| `/api/auth/csrf/` | GET | `@ensure_csrf_cookie` 下发 `csrftoken` Cookie 并返回 token |
| `/api/auth/register/` | POST | 注册（用户名 3–20 位中文/字母/数字/下划线、密码走 `validate_password`、确认密码必配、昵称/年级 1–6 可选），成功后自动登录；**邮箱模式**：`{username, email, password, password2}`，邮箱必填且唯一并自动发验证邮件；**手机号模式**：传 `phone` 即进入，必填 `phone`（`^1[3-9]\d{9}$`，未注册）与 `code`（6 位短信验证码），`username` 缺省用手机号、`email` 选填（填了则校验唯一并发验证邮件）；成功置 `phoneVerified=true` 并核销验证码，返回 `{user, emailSent}`（201） |
| `/api/auth/login/` | POST | 登录（`authenticate` + `login`）：账号可为用户名 / 邮箱（不区分大小写）/ 手机号（自动规范化 `+86`、空格、连字符），失败统一返回「用户名或密码错误」；IP 30 次/5 分钟 + 账号哈希 10 次/5 分钟限流 |
| `/api/auth/logout/` | POST | 登出 |
| `/api/auth/me/` | GET | 当前登录用户（含 `emailVerified`、`phone`、`phoneVerified`），未登录返回 `{user: null}` |
| `/api/auth/password/` | POST | 修改密码（校验旧密码、`validate_password`、`update_session_auth_hash` 保持当前会话） |
| `/api/auth/password/forgot/` | POST | 申请找回密码，无论是否注册都返回同一句提示（防枚举）：**邮箱模式** `{email}` 发重置邮件（30 分钟、一次性），每邮箱 5 次/15 分钟、IP 15 次/15 分钟限流；**手机号模式**（传 `phone` 不传 `email`）命中已注册手机号时发 6 位短信验证码（5 分钟、一次性），60 秒冷却 + 每小时 5 条、IP 15 次/15 分钟限流 |
| `/api/auth/password/reset/` | POST | 重置密码：**令牌模式** `{token, password, password2}` 校验令牌未过期/未使用/用途为 reset；**手机号模式** `{phone, code, password, password2}` 先做密码强度校验（失败不消耗验证码），再校验未过期/未用/用途为 reset / 未超 5 次错误的验证码，未注册手机号也返回同一句「验证码错误」防枚举；成功后旧密码与其他会话失效、验证码/令牌核销，邮箱/手机号模式均顺带置对应验证状态 |
| `/api/auth/email/send-verification/` | POST | 登录后给当前邮箱发验证邮件（24 小时、一次性，重发会使旧链接失效）；已登录 5 次/10 分钟、IP 40 次/10 分钟限流；发信失败 502 |
| `/api/auth/email/verify/` | POST | 核销邮箱验证令牌（`{token}`，无需登录）：校验未过期/未使用/用途为 verify/令牌邮箱与当前邮箱一致；IP 40 次/15 分钟限流 |
| `/api/auth/phone/send-code/` | POST | 发送 6 位短信验证码 `{phone, purpose}`（`register` 注册 / `bind` 绑定或更换需登录 / `reset` 找回密码）；IP 30 次/10 分钟、同手机号同用途 60 秒冷却、同手机号每小时 5 条限流；发送失败 502 并回滚验证码；返回 `{ok, phone, expiresIn, cooldown}` |
| `/api/auth/phone/bind/` | POST | 绑定或更换手机号（需登录）`{phone, code}`（`purpose=bind`）：校验手机号合法且未被其他账号占用、验证码正确；成功后更新 `phone`/`phoneVerified=true`，旧号码自动释放，返回 `{ok, phone, user}` |
| `/api/auth/profile/` | POST | 更新昵称 / 邮箱 / 年级；已绑定手机号账号邮箱可留空（清空邮箱不再发信，返回 `emailSent=false`），未绑定手机号账号邮箱必填且唯一；修改邮箱会重置验证状态、作废旧验证令牌并自动向新邮箱发验证邮件，返回 `{user, emailSent}` |
| `/api/wrongbook/` | GET / PUT | 错题本：GET 返回 `{ids, count}`；PUT 传 `{ids: [...]}` 全量替换（去重、≤5000 条、单 id ≤80 字符） |
| `/api/print-records/` | GET / PUT | 打印记录：GET 返回 `{records, count}`；PUT 传 `{records: [...]}` 全量替换（≤80 条、总 ≤2.5 MB，服务端清洗字段/路由白名单/原型污染键） |

- 模型：`UserProfile`（OneToOne User：nickname / grade / `phone`（条件唯一 `uniq_profile_phone`）/ `phone_verified` / `phone_verified_at` / `email_verified` / `email_verified_at` / created_at）、`AuthToken`（user / purpose=`verify|reset` / `token_hash` 唯一 / email / expires_at / used_at，库中只存 SHA-256 哈希、明文仅出现在邮件链接，同用户同用途只保留最新一枚）、`PhoneCode`（phone / purpose=`register|bind|reset` / `code_hash` / `salt` / attempts / expires_at / used_at / created_at，库中只存 `sha256(salt:phone:purpose:code)`、验证用 `hmac.compare_digest`，6 位数字 5 分钟有效、一次性、错 5 次锁定，同手机号同用途只保留最新一枚）、`WrongBookItem`（user + question_id 唯一）、`PrintRecord`（user + fingerprint_hash 唯一，`payload` 存与前端一致的记录对象，`created_ms` 排序）；后台已注册五个 ModelAdmin（`PhoneCodeAdmin` 不显示 `code_hash`/`salt`）。
- 邮件（Django 6.1 `MAILERS`）：`DEBUG=True` 默认控制台后端（邮件全文打印到 runserver 控制台），生产默认 SMTP；环境变量 `DJANGO_EMAIL_BACKEND`、`DJANGO_EMAIL_HOST` / `PORT`（默认 587）/ `HOST_USER` / `HOST_PASSWORD` / `USE_TLS`（默认 1）/ `USE_SSL` / `TIMEOUT`、`DJANGO_DEFAULT_FROM_EMAIL`（默认 `砚习 <no-reply@localhost>`）、`DJANGO_SITE_URL`（邮件里的前端站点地址；留空时 DEBUG 用 `http://127.0.0.1:5173`，生产用请求 Host 的 `https://`）。**仅当 `DEBUG=True` 且邮件后端是 console 时**，发验证/找回密码接口响应会附带 `devUrl` 方便本地自测；locmem/生产 SMTP 不返回。
- 短信（`accounts/sms.py` 可插拔后端，`settings.SMS_BACKEND`）：`DEBUG=True` 默认 `accounts.sms.ConsoleSmsBackend`（打印 `[SMS] to=... content=...` 到 runserver 控制台），生产默认 `accounts.sms.HttpSmsBackend`（POST JSON `{phone, content}` 到 `SMS_HTTP_URL`，可选 `Authorization: Bearer <SMS_HTTP_TOKEN>`，超时 `SMS_HTTP_TIMEOUT` 默认 10 秒）；测试用 `accounts.sms.LocmemSmsBackend`（写 `accounts.sms.outbox`）。环境变量 `DJANGO_SMS_BACKEND`、`DJANGO_SMS_HTTP_URL`、`DJANGO_SMS_HTTP_TOKEN`、`DJANGO_SMS_HTTP_TIMEOUT`。**仅当 `DEBUG=True` 且短信后端是 console 时**，`phone/send-code` 与手机号 `password/forgot` 响应附带 `devCode` 方便本地自测；locmem/生产不返回。
- 安全：登录（IP 30 次/5 分钟 + 账号哈希 10 次/5 分钟）、注册（IP 20 次/10 分钟）、改密（10 次/10 分钟）、找回/重置/验证、短信发送（IP 30 次/10 分钟 + 手机号同用途 60 秒冷却 + 每小时 5 条）、绑定手机（按用户 10 次/10 分钟）滑窗限流，超限 429；请求体上限 3 MB（`DATA_UPLOAD_MAX_MEMORY_SIZE = 4 MB`）；未登录访问 `wrongbook/`、`print-records/`、`password/`、`profile/`、`email/send-verification/`、`phone/bind/` 返回 401（`phone/send-code/` 仅 `purpose=bind` 需登录）；CSRF + 跨源 Origin 校验开启，`CSRF_TRUSTED_ORIGINS` 默认含 Vite 开发源 `http://127.0.0.1:5173,http://localhost:5173`（可用 `DJANGO_CSRF_TRUSTED_ORIGINS` 覆盖）；注册/找回密码对邮箱做了大小写不敏感唯一与枚举防护、手机号找回对未注册号码返回同一句提示且不发码；令牌过期时间 24 小时（验证）/ 30 分钟（重置），短信验证码 5 分钟。
- 前端：`session.js`（`activeUserId`、`scopedKey` 按账号分桶）、`useAuth.js`（`apiFetch` 自动读 `csrftoken` Cookie 写 `X-CSRFToken`，缺失时先 GET `/api/auth/csrf/`；`ensureAuthReady` 恢复登录态；`safeRedirect` 拒绝外链/协议相对/反斜杠/登录页循环；`emailVerified`/`phone`/`phoneVerified` 归一化；`sendVerifyEmail` / `verifyEmail` / `forgotPassword` / `resetPassword` / `sendPhoneCode(phone, purpose)` / `bindPhone(phone, code)` / `forgotPasswordByPhone(phone)` / `resetPasswordByPhone(phone, code, password, password2)`，注册与改资料返回 `{user, emailSent}`）、`useCloudSync.js`（`initCloudSync` + `syncAll`）；视图 `/login`（占位「用户名 / 邮箱 / 手机号」，含「忘记密码？」与 `?username=&reset=1` 预填/提示）、`/register`（「邮箱注册 / 手机号注册」标签切换，`?mode=phone` 默认手机号；手机号模式含验证码输入 + 「获取验证码」60 秒冷却 + `devCode` 提示，成功后跳 `/account?phone=verified`；邮箱模式邮箱必填，成功后跳 `/account?verify=sent`）、`/account`（邮箱状态徽标「已验证 / 未验证」、手机号行与徽标、「绑定手机号」卡片可绑定/更换、发送验证邮件按钮 + 60 秒冷却、开发模式 `devUrl` 链接、改邮箱自动发信提示）、`/verify-email`、`/forgot-password`（「邮箱找回 / 手机号找回」标签切换，各自统一提示 + 60 秒冷却，手机号模式先发码再显示验证码 + 新密码 + 「重置密码」）、`/reset-password`（成功后跳登录并预填用户名与重置提示）；路由守卫 `requiresAuth` / `guestOnly`。
- 同步策略：未登录写 `localStorage` 基础键（游客桶）；登录后切到 `<base>:u<id>` 账号桶并退出游客桶；游客 → 登录时把游客桶错题与打印记录并入账号桶；登录/刷新后 `syncAll` 先拉云端（错题本取并集、打印记录按 fingerprint 去重保留较新）再整体 PUT；登录后每次增删改防抖 600 ms 全量 PUT；退出后回到游客桶（不把账号数据写进游客桶）。
- 验证：`manage.py test accounts`（61 个用例：CSRF 强制、跨源 Origin、注册/登录/登出/改密/资料校验、邮箱必填与唯一、验证邮件发送/令牌一次性/过期/用途不匹配/改邮箱失效、发信失败降级与 502、找回密码统一提示与枚举防护、重置密码强度/令牌复用/旧会话失效/限流、手机号注册/验证码重发失效与错 5 次锁定/过期与跨用途拒绝/发送限流与失败回滚/手机号与邮箱与用户名登录/手机号账号清空邮箱、绑定与更换手机号及序号冲突与旧号释放/需登录/错误用途拒绝、手机号找回统一提示与仅已注册发码/重置流程/未注册与过期与跨用途拒绝/弱密码不消耗验证码、错题本与打印记录保存/替换/清洗/上限/多用户隔离）；`npm run verify:auth`（317 checks，含前后端静态检查、短信与邮件配置检查、前端认证接口与分桶合并动态测试，并自动运行后端测试套件）；已用真实服务 API 端到端（29 checks：手机号注册→绑定/更换→手机号找回→重置→新密码登录）与无头 Edge（30 checks：注册页手机号模式→账号页手机号徽标与绑定卡片→邮箱/手机号找回密码切换→登录页预填）验证 `devCode`/`devUrl` 全流程。

## 尚未完成

- `exercises/models.py` 仍为空；账号与云同步模型在 `accounts/models.py`（UserProfile / AuthToken / PhoneCode / WrongBookItem / PrintRecord）；题库数据全部在前端 `src/data/`，尚未接入数据库
- 用户认证已接入（Session + CSRF + 邮箱/手机号双通道注册 + 邮箱验证 + 邮箱/手机号找回密码 + 手机号绑定/更换），暂未提供第三方登录、账号注销与邮箱/手机号变更二次确认；生产环境发信需配置 SMTP 环境变量，发短信需配置 `DJANGO_SMS_BACKEND=accounts.sms.HttpSmsBackend` 与 `DJANGO_SMS_HTTP_URL`（可选 `DJANGO_SMS_HTTP_TOKEN`），`accounts/tests.py` 有 61 个后端测试，前端有 `npm run verify:auth`，其余回归靠各 `verify:*` 脚本（`exercises/tests.py` 仍为空）
- 前台题库为静态数据（6708 题，每年级每科每题型 ≥100 题，各卷型在本年级范围内均可凑足题量）；
  已按人教版（数学 2024 / 统编语文 / 新起点英语一起点）完成知识点对齐与答案解析补强，但**尚未逐题经一线教师审校**；
  `npm run build` 仍会提示 `bank-questions` chunk >500 kB（题库约 1.85 MB、gzip 约 213 kB），但它是进入学科/试卷/专项时才按需加载的异步 chunk，首屏入口仅约 41 kB + vendor 93 kB
- 小册子拼版只做了屏幕预览与 PDF 导出验证，**未在实体打印机上验证**；已改为只输出第 1 张 A4 印张正面，
  不再有双面翻转方向问题，首次打印仍建议先打一张试样
- 专项练习有独立校验脚本 `npm run verify:arith` / `verify:practice` / `verify:hanzi` / `verify:xiehua`，题库靠 `verify:bank`，认证与云同步靠 `manage.py test accounts` 与 `verify:auth`（手机号短信本地走 console 后端，生产走 `SMS_HTTP_URL` 网关）
- 汉字笔顺字形数据来自 `hanzi-writer-data@2.0.1`（Make Me a Hanzi，Arphic 授权，`public/hanzi-data/ARPHICPL.TXT`），
  正式对外发布前需遵守该授权（保留授权文本，不得单独售卖字形数据）；多音字仅对「了 → le」做了覆盖，其余取单字最常用读音
- 无 CI；部署配置已加入 `Dockerfile` / `docker-compose.yml` / `.dockerignore` / `deploy/nginx.conf`（含 `nginx.https.conf.example`）与 `.env.example`，步骤见 `DEPLOY.md`。本机（Windows 开发机）未安装 Docker，Docker 文件与镜像构建**尚未在 Docker 环境实测**，改动后请在服务器上 `docker compose up -d --build` 验证
- 生产短信：本地默认 console 后端；生产默认 `accounts.sms.HttpSmsBackend`（`DJANGO_SMS_HTTP_URL` / `DJANGO_SMS_HTTP_TOKEN`），或按 DEPLOY.md 方案 A 新建 `accounts/sms_tencent.py` 并设 `DJANGO_SMS_BACKEND=accounts.sms_tencent.TencentSmsBackend`；短信签名 `PHONE_SMS_PREFIX` 已统一为「【砚习】」（需在厂商侧申请签名「砚习」与对应模板）
- 许可证为 `LICENSE`（PolyForm Noncommercial License 1.0.0，禁止商用）；GitHub 仓库 https://github.com/Snails-001/yanxi 为公开仓库
- 若需单一端口部署，可将 `frontend/dist` 接入 Django 的 `STATICFILES_DIRS` 并让 Django 兜底返回 `index.html`（会失去热更新）
