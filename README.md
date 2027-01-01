# 砚习 · 小学 1–6 年级练习题库

> 纸上练习，日日研习。

一个前后端分离的小学练习题库网站：数学 / 语文 / 英语三科的题目练习、可打印试卷、专项练习（口算竖式、认识钟表、应用题、汉字笔顺、拼音写词、趣味数学「数字开花」），并带账号体系、错题本与打印记录云同步。

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 3 + Vite 8 + vue-router 4（`frontend/`） |
| 后端 | Django 6.1（JSON API，不渲染前台页面）+ django-simpleui 后台 |
| 数据库 | SQLite（默认，`db.sqlite3` 不入库，可迁移到其他数据库） |
| 认证 | Django Session + CSRF，支持用户名 / 邮箱 / 手机号登录 |
| 邮件 | Django 6.1 `MAILERS`（开发控制台，生产 SMTP） |
| 短信 | 可插拔后端（开发控制台，生产 HTTP 网关） |

## 目录

```
习题练习/
├── manage.py / requirements.txt
├── mysite/           # Django 配置、安全中间件、路由
├── accounts/         # 认证、邮箱/手机号验证、找回密码、错题本与打印记录云同步
├── exercises/        # 业务应用（骨架）
├── frontend/         # Vue 3 前端（页面、组件、题库数据、生成与校验脚本）
├── brand/            # 品牌资产（砚池标志 SVG / PNG 与提案页）
└── AGENTS.md         # 开发约定与详细模块说明（维护者必读）
```

## 本地运行

要求：Python 3.12+、Node.js 20+（Windows / macOS / Linux 均可）。

```bash
# 1. 后端
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt   # macOS/Linux 用 .venv/bin/python
.venv/Scripts/python.exe manage.py migrate
.venv/Scripts/python.exe manage.py createsuperuser            # 可选，用于 /admin/
DJANGO_DEBUG=1 .venv/Scripts/python.exe manage.py runserver 127.0.0.1:8000

# 2. 前端（另开一个终端）
cd frontend
npm install
npm run dev          # http://127.0.0.1:5173，/api 自动代理到 8000
```

> `DEBUG` 默认关闭（生产口径），本地开发必须显式带 `DJANGO_DEBUG=1`。

## 校验与测试

```bash
# 后端测试（账号、邮箱/手机号验证、找回密码、云同步）
manage.py test accounts

# 前端校验（题库、专项练习、打印记录、安全加固、认证与云同步）
cd frontend
npm run verify:bank
npm run verify:arith
npm run verify:practice
npm run verify:hanzi
npm run verify:records
npm run verify:hardening
npm run verify:auth

# 构建
npm run build
```

## 生产环境关键配置

后端配置全部走环境变量，默认按**生产口径**（`DEBUG=False`、安全 Cookie、HSTS、SSL 跳转）。上线前至少设置：

| 变量 | 说明 |
|---|---|
| `DJANGO_SECRET_KEY` | 随机长密钥（必填） |
| `DJANGO_ALLOWED_HOSTS` | 逗号分隔域名，例如 `example.com,www.example.com` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | 正式前端源，例如 `https://example.com` |
| `DJANGO_SITE_URL` | 邮件中的站点地址 |

邮件（SMTP）：`DJANGO_EMAIL_BACKEND`、`DJANGO_EMAIL_HOST`、`DJANGO_EMAIL_PORT`、`DJANGO_EMAIL_HOST_USER`、`DJANGO_EMAIL_HOST_PASSWORD`、`DJANGO_EMAIL_USE_TLS`、`DJANGO_DEFAULT_FROM_EMAIL`。

短信（验证码）：`DJANGO_SMS_BACKEND=accounts.sms.HttpSmsBackend`、`DJANGO_SMS_HTTP_URL`，可选 `DJANGO_SMS_HTTP_TOKEN`、`DJANGO_SMS_HTTP_TIMEOUT`。本地默认控制台后端，验证码会打印到 `runserver` 控制台并在开发模式页面上以 `devCode` 显示。

> 生产环境还需通过 `collectstatic` 由 Web 服务器托管前端构建产物（`frontend/dist/`），并将 `/api` 反向代理到 Django 应用服务器。更多细节见 `AGENTS.md`。

## 说明

- 题库数据位于 `frontend/src/data/`，题目与讲解全部为静态数据，不依赖数据库。
- 账号、错题本、打印记录存库：`accounts/models.py`（`UserProfile`、`AuthToken`、`PhoneCode`、`WrongBookItem`、`PrintRecord`）。
- 汉字笔顺字形数据（`frontend/public/hanzi-data/`）基于 Arphic Public License，授权文本随目录提供。
