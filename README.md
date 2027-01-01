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
| 短信 | 可插拔后端（开发控制台 / 生产 HTTP 网关或厂商 SDK 自定义后端） |
| 部署 | Docker 多阶段构建 + docker compose（nginx + gunicorn），详见 [DEPLOY.md](DEPLOY.md) |

## 目录

```
习题练习/
├── manage.py / requirements.txt
├── Dockerfile / docker-compose.yml / .dockerignore / .env.example
├── deploy/           # nginx 配置（HTTP / HTTPS 示例）
├── mysite/           # Django 配置、安全中间件、路由
├── accounts/         # 认证、邮箱/手机号验证、找回密码、错题本与打印记录云同步
├── exercises/        # 业务应用（骨架）
├── frontend/         # Vue 3 前端（页面、组件、题库数据、生成与校验脚本）
├── brand/            # 品牌资产（砚池标志 SVG / PNG 与提案页）
├── DEPLOY.md         # 生产部署手册（Docker、HTTPS、邮件、短信、备份、排错）
├── LICENSE           # PolyForm Noncommercial 1.0.0（禁止商用）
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

## 生产部署（Docker）

完整步骤见 **[DEPLOY.md](DEPLOY.md)**（Linux 服务器、nginx + gunicorn 双容器、HTTPS 证书、SMTP 邮件、**生产短信验证码配置**、数据备份与排错）；环境变量模板见 [.env.example](.env.example)。最短路径：

```bash
git clone https://github.com/Snails-001/yanxi.git /opt/yanxi && cd /opt/yanxi
cp .env.example .env          # 填 DJANGO_SECRET_KEY、域名、SMTP、短信（见 DEPLOY.md 第 3、9 节）
docker compose up -d --build
docker compose exec web python manage.py createsuperuser
```

- `nginx` 容器托管前端构建产物与 `/static/`，并把 `/api/`、`/admin` 反代到内网的 `web`（gunicorn）。
- SQLite 数据落在 Docker 卷 `db_data`（容器内 `/app/data/db.sqlite3`），重建容器不丢数据。
- 后端默认按**生产口径**运行（`DEBUG=False`、安全 Cookie、HSTS、HTTPS 跳转），正式上线请配置 HTTPS（`deploy/nginx.https.conf.example`）。
- 本地默认控制台短信/邮件后端，验证码与验证链接会打印到 `runserver` 控制台并在开发模式页面上显示（`devCode` / `devUrl`）；生产需按 DEPLOY.md 配置 SMTP 与短信平台。

## 说明

- 题库数据位于 `frontend/src/data/`，题目与讲解全部为静态数据，不依赖数据库。
- 账号、错题本、打印记录存库：`accounts/models.py`（`UserProfile`、`AuthToken`、`PhoneCode`、`WrongBookItem`、`PrintRecord`）。
- 汉字笔顺字形数据（`frontend/public/hanzi-data/`）基于 Arphic Public License，授权文本随目录提供。

## 许可证

本项目采用 **[PolyForm Noncommercial License 1.0.0](LICENSE)**（非商业许可，**禁止商用**；不是 MIT/Apache 这类宽松开源许可）：

- **允许**：个人学习、教学、研究、实验、业余项目、慈善/教育/公共机构等任何非商业用途；可修改、可再分发（须保留本许可与 `Required Notice`）。
- **禁止**：任何商业用途（出售、商业产品/服务、以营利为目的的运营与内部使用等）。如需商业授权，请联系仓库作者。

官方文本：https://polyformproject.org/licenses/noncommercial/1.0.0
