# 砚习 · 生产部署手册（含 Docker 部署与短信配置）

本手册覆盖：Docker Compose 部署到 Linux 服务器、HTTPS、邮件（SMTP）、**生产短信验证码配置**、数据备份与更新、常见排错。
所有命令在项目根目录（`git clone` 所在目录，下文以 `/opt/yanxi` 为例）执行。

## 0. 架构一览

```
 浏览器
   │  http/https (80/443)
   ▼
┌──────────────────────────┐
│ nginx 容器（对外唯一入口）│
│  /            前端 dist   │
│  /static/     Django 静态 │
│  /api/ /admin → web:8000  │
└──────────┬───────────────┘
           │ 内网
           ▼
┌──────────────────────────┐
│ web 容器：Django + gunicorn│   卷 db_data → /app/data/db.sqlite3
│ 启动自动 migrate          │
└──────────────────────────┘
```

- 前端构建（Vite）与 Django 静态收集（`collectstatic`）都在 `docker build` 时完成，线上只运行 gunicorn 与 nginx。
- 数据库为 SQLite，落在 Docker 命名卷 `db_data`，容器重建不丢数据；数据量/并发上来后建议换 PostgreSQL。
- 仓库文件：`Dockerfile`、`docker-compose.yml`、`.dockerignore`、`.env.example`、`deploy/nginx.conf`、`deploy/nginx.https.conf.example`。

## 1. 服务器准备

要求：Linux 服务器（Ubuntu 22.04/24.04、Debian 12、Alibaba Cloud Linux 3 等），1 核 2G 起步，域名已解析到服务器公网 IP。

```bash
# 安装 Docker（官方脚本，自带 docker compose 插件）
curl -fsSL https://get.docker.com | sh
sudo systemctl enable --now docker
docker --version && docker compose version

# 国内服务器如拉取镜像慢，可配置 /etc/docker/daemon.json 镜像加速后重启 Docker
```

云服务器安全组 / 防火墙只需放行 **22、80、443**，**不要**放行 8000（Django 只能经 nginx 访问）。

## 2. 获取代码

```bash
sudo mkdir -p /opt/yanxi && sudo chown "$USER" /opt/yanxi
git clone https://github.com/Snails-001/yanxi.git /opt/yanxi
cd /opt/yanxi
```

## 3. 写配置文件 `.env`

```bash
cp .env.example .env
python3 -c "import secrets; print(secrets.token_urlsafe(50))"   # 生成 DJANGO_SECRET_KEY
nano .env
```

必填项（其余见 `.env.example` 注释）：

```dotenv
DJANGO_SECRET_KEY=<上一步生成的长随机串>
DJANGO_ALLOWED_HOSTS=example.com,www.example.com
DJANGO_CSRF_TRUSTED_ORIGINS=https://example.com,https://www.example.com
DJANGO_SITE_URL=https://example.com
```

> `.env` 已写入 `.gitignore`，不会被提交。`DJANGO_ALLOWED_HOSTS` 用域名（不要带 `https://`）；`DJANGO_CSRF_TRUSTED_ORIGINS` 必须与浏览器地址栏里的源**完全一致**（协议 + 域名 + 非标准端口）。

> 项目默认按生产口径启动：`DEBUG=False`、强制 HTTPS 跳转、安全 Cookie、HSTS。**正式上线请配好 HTTPS（第 7 步）**；如果只想先在内网/临时用 HTTP 验证，见第 6 步。

### 邮件（SMTP，必须配，否则注册验证邮件、邮箱找回密码、手机号注册时填邮箱都发不出去）

`.env` 中设置（以 QQ 邮箱为例，需在 QQ 邮箱设置里开启 SMTP 并获取**授权码**，不是登录密码）：

```dotenv
DJANGO_EMAIL_HOST=smtp.qq.com
DJANGO_EMAIL_PORT=465
DJANGO_EMAIL_USE_SSL=1
DJANGO_EMAIL_USE_TLS=0
DJANGO_EMAIL_HOST_USER=你的QQ邮箱@qq.com
DJANGO_EMAIL_HOST_PASSWORD=授权码
DJANGO_DEFAULT_FROM_EMAIL=你的QQ邮箱@qq.com
```

`DJANGO_DEFAULT_FROM_EMAIL` 建议与 `DJANGO_EMAIL_HOST_USER` 相同（QQ/163 要求发件人一致）。其他服务商：企业邮箱/阿里云邮件推送改对应 host/port 即可（465 用 SSL，587 用 STARTTLS：`USE_SSL=0, USE_TLS=1`）。

### 短信

见下面第 9 节「生产短信配置」。先填 `.env` 的 `DJANGO_SMS_*` 或 `TENCENT_*`，第 9 节有完整步骤。

## 4. 构建并启动

```bash
docker compose up -d --build
```

首次构建要拉取 `node:22-alpine`、`python:3.12-slim`、`nginx:1.27-alpine` 并安装依赖、构建前端、收集静态文件，约 3–8 分钟。
启动顺序：`web` 先 `migrate` 再起 gunicorn，健康检查通过后 `nginx` 才启动（`depends_on: service_healthy`）。

```bash
docker compose ps                      # 两个服务应为 Up，web 显示 (healthy)
docker compose logs --tail=50 web      # 无报错
```

## 5. 初始化管理员

```bash
docker compose exec web python manage.py createsuperuser
```

后台地址：`https://example.com/admin/`（账号为超级管理员，普通用户请从前台 `/register` 注册）。

> 初始数据库是全新的空库（`db.sqlite3` 不入库）。若要把本地开发数据带过去，见第 10 节「迁移本地数据」。

## 6. 验证（HTTP 临时验证，可选）

如果暂时还没有证书/域名，可以先让 nginx 走 80 端口验证：

1. `.env` 追加（并在 `DJANGO_CSRF_TRUSTED_ORIGINS` 里写 `http://` 源）：

   ```dotenv
   DJANGO_SECURE=0
   DJANGO_ALLOWED_HOSTS=服务器IP或域名
   DJANGO_CSRF_TRUSTED_ORIGINS=http://服务器IP或域名
   ```

2. `docker compose up -d`（环境变量变化会重建容器）。
3. 浏览器打开 `http://服务器IP或域名/`，能出首页与登录即成功。
4. 确认正常后进入第 7 步切 HTTPS，**并删掉 `DJANGO_SECURE=0`**。

已验证通过的同口径检查命令：

```bash
curl -sS http://127.0.0.1/api/auth/me/ ; echo            # {"user": null}
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1/                          # 200
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1/static/admin/css/base.css # 200
```

## 7. 启用 HTTPS（正式上线必须）

1. 域名 A 记录指向服务器公网 IP，等待解析生效。
2. 申请证书（二选一）：
   - **Let's Encrypt（免费，自动续期）**：

     ```bash
     sudo apt-get install -y certbot
     docker compose stop nginx          # certbot standalone 需要临时占用 80
     sudo certbot certonly --standalone -d example.com -d www.example.com
     docker compose start nginx
     sudo mkdir -p deploy/certs
     sudo cp -L /etc/letsencrypt/live/example.com/fullchain.pem deploy/certs/fullchain.pem
     sudo cp -L /etc/letsencrypt/live/example.com/privkey.pem  deploy/certs/privkey.pem
     sudo chmod 644 deploy/certs/fullchain.pem && sudo chmod 600 deploy/certs/privkey.pem
     ```

   - **云厂商免费/付费 SSL 证书**：下载 nginx 版，把 `fullchain.pem`、`privkey.pem` 放到 `deploy/certs/`。
3. 生成 HTTPS 站点配置并替换域名：

   ```bash
   cp deploy/nginx.https.conf.example deploy/nginx.https.conf
   sed -i 's/example.com/你的域名/g' deploy/nginx.https.conf
   ```

4. 编辑 `docker-compose.yml` 的 `nginx` 服务，启用 443 端口与挂载：

   ```yaml
       ports:
         - "80:80"
         - "443:443"
       volumes:
         - ./deploy/nginx.https.conf:/etc/nginx/conf.d/default.conf:ro
         - ./deploy/certs:/etc/nginx/certs:ro
   ```

5. `.env` 改为 HTTPS 口径（并删除 `DJANGO_SECURE=0`）：

   ```dotenv
   DJANGO_ALLOWED_HOSTS=example.com,www.example.com
   DJANGO_CSRF_TRUSTED_ORIGINS=https://example.com,https://www.example.com
   DJANGO_SITE_URL=https://example.com
   ```

   `docker-compose.yml` 已为 `web` 设置 `DJANGO_TRUST_PROXY_PROTO=1` 和 nginx 传入的 `X-Forwarded-Proto`，Django 能正确识别外部 HTTPS。

6. 应用配置并验证：

   ```bash
   docker compose up -d
   curl -sI http://example.com | head -1                 # 301 → https
   curl -sS https://example.com/api/auth/me/ ; echo      # {"user": null}
   ```

7. 续期：Let's Encrypt 证书 90 天到期。可加 cron（每天凌晨检查，续期后同步证书并重启 nginx）：

   ```cron
   0 3 * * * certbot renew --quiet --pre-hook "docker compose -f /opt/yanxi/docker-compose.yml stop nginx" --post-hook "cp -L /etc/letsencrypt/live/example.com/fullchain.pem /opt/yanxi/deploy/certs/fullchain.pem && cp -L /etc/letsencrypt/live/example.com/privkey.pem /opt/yanxi/deploy/certs/privkey.pem && docker compose -f /opt/yanxi/docker-compose.yml start nginx"
   ```

## 8. 日常运维

### 更新发布

```bash
cd /opt/yanxi
git pull
docker compose up -d --build        # 只改 deploy/nginx*.conf 也要重建 nginx 镜像
docker image prune -f
```

数据在 `db_data` 卷里，更新不会动数据；启动时自动执行幂等的 `migrate`。

### 日志

```bash
docker compose logs -f --tail=100 web nginx
```

### 备份（强烈建议加定时任务）

```bash
cd /opt/yanxi
docker compose exec -T web python -c "import sqlite3; s=sqlite3.connect('/app/data/db.sqlite3'); d=sqlite3.connect('/app/data/bk.db'); s.backup(d); d.close()"
docker compose cp web:/app/data/bk.db ./yanxi-$(date +%F).db
docker compose exec -T web rm -f /app/data/bk.db
```

恢复：`docker compose stop web` → 把备份文件写回卷：`docker compose run --rm --no-deps -T web sh -c 'cat > /app/data/db.sqlite3' < yanxi-2027-01-01.db` → `docker compose up -d`。

### 迁移本地开发数据（可选）

本地 `db.sqlite3` 只有开发/演示数据时**不建议**迁移，生产直接 `createsuperuser` 更干净。确需迁移：

```bash
docker compose stop web
docker compose run --rm --no-deps -T web sh -c 'cat > /app/data/db.sqlite3' < /path/to/db.sqlite3
docker compose up -d
```

（`run` 以容器内 `app` 用户写入，文件属主正确；如改用 `docker cp` 需自行 `chown`。）

### 停止 / 清空

```bash
docker compose down          # 停止并删除容器，保留 db_data 卷
docker compose down -v       # 连同数据库卷一起删除（危险，数据不可恢复）
```

## 9. 生产短信配置（手机号注册 / 绑定手机 / 手机号找回密码）

项目有三处用到短信：注册验证码（`purpose=register`）、绑定/更换手机（`bind`）、手机号找回密码（`reset`）。
验证码为 6 位数字、5 分钟有效、一次性；已内置限流：同号 60 秒冷却、同号每小时 5 条、同 IP 10 分钟 30 次、同号错误 5 次锁定。

后端发送逻辑：`accounts/api.py` 调 `accounts/sms.py` 的 `send_sms(phone, content)`，其中：

```python
# accounts/api.py（现状）
PHONE_SMS_PREFIX = '【砚习】'
def _sms_text(purpose, code):
    ...
    return f'{PHONE_SMS_PREFIX}验证码 {code}，用于{action}，5 分钟内有效，请勿泄露给他人。'
```

即后端生成一条完整文案 `【砚习】验证码 123456，用于注册账号，5 分钟内有效，请勿泄露给他人。`，再交给「短信后端」发送。**本地开发**默认 `ConsoleSmsBackend`（只打印到控制台并在页面显示 `devCode`）；**生产**需要真实送达，有两条路：

| 方案 | 你需要做的事 | 适合 |
|---|---|---|
| **A. 自定义厂商后端（推荐）** | 新建一个 `accounts/sms_tencent.py`（约 50 行，下文给全文），在 `requirements.txt` 加一条 SDK 依赖，改 `DJANGO_SMS_BACKEND` | 不想多维护一个网关服务 |
| **B. HTTP 网关** | 自建一个小 HTTP 服务（或云函数）把 `{phone, content}` 转成厂商 API；后端用内置 `HttpSmsBackend` | 已有内部短信网关/想要统一出口 |

### 第 1 步：在短信平台开通并申请「签名 + 模板」

以 **腾讯云短信** 为例（阿里云流程同理，见下文「阿里云对照」）：

1. 注册腾讯云账号并完成实名认证（企业/个人均可），开通「短信」服务。
2. 进入 **短信控制台 → 应用管理**，创建一个应用，记下 **SDK AppID**（形如 `1400xxxxxx`）。
3. **国内短信 → 签名管理 → 申请签名**：签名填写品牌名 `砚习`（或与主体一致的名称）。个人/企业主体按控制台要求提交资质（个人通常限额较低；企业可提高限额）。审核一般 1–3 个工作日。
4. **国内短信 → 正文模板管理 → 申请模板**（验证码类），推荐正文：

   ```
   您的验证码为{1}，5 分钟内有效，请勿泄露给他人。
   ```

   审批通过后记下 **模板 ID**（数字）。腾讯云会自动在正文前拼接【签名】，所以模板正文里**不要**再写【】。
5. **短信 → 访问管理（CAM）/ API 密钥**：在「访问管理 → 访问密钥 → API 密钥管理」创建 `SecretId` / `SecretKey`。建议新建一个子账号并只授 `QcloudSMSFullAccess` 策略，不要用主账号密钥。
6. 可选：在控制台「发送频率限制」确认默认（同一手机号 30 秒 1 条、1 小时 5 条、1 天 10 条），并为「短信发送量」配置告警和余额提醒。

### 第 2 步（推荐）：方案 A —— 自定义腾讯云短信后端

**A-1. 把 SDK 加入 `requirements.txt`**（版本可按需固定，例如 `tencentcloud-sdk-python-sms==3.0.x`）

```bash
cd /opt/yanxi
echo "tencentcloud-sdk-python-sms" >> requirements.txt
```

**A-2. 新建 `accounts/sms_tencent.py`**（与 `accounts/sms.py` 同级），粘贴以下内容：

```python
"""腾讯云短信后端：实现 send(phone, content)，由 DJANGO_SMS_BACKEND 启用。

环境变量：TENCENTCLOUD_SECRET_ID / TENCENTCLOUD_SECRET_KEY / TENCENT_SMS_SDK_APP_ID /
          TENCENT_SMS_SIGN_NAME / TENCENT_SMS_TEMPLATE_ID / TENCENT_SMS_REGION
模板要求：模板正文包含变量 {1}（验证码 6 位），签名为控制台审核通过的签名（不带【】）。
"""

import os
import re

from tencentcloud.common import credential
from tencentcloud.sms.v20210111 import models, sms_client

from .sms import SmsError

CODE_RE = re.compile(r'(\d{6})')


class TencentSmsBackend:
    """把 _sms_text() 生成的文案转成腾讯云模板短信：从文案中取出 6 位验证码填入 {1}。"""

    def send(self, phone, content):
        match = CODE_RE.search(str(content))
        if not match:
            raise SmsError('短信内容中没有 6 位验证码，无法套用模板')
        code = match.group(1)

        conf = {
            'TENCENTCLOUD_SECRET_ID': os.environ.get('TENCENTCLOUD_SECRET_ID', '').strip(),
            'TENCENTCLOUD_SECRET_KEY': os.environ.get('TENCENTCLOUD_SECRET_KEY', '').strip(),
            'TENCENT_SMS_SDK_APP_ID': os.environ.get('TENCENT_SMS_SDK_APP_ID', '').strip(),
            'TENCENT_SMS_SIGN_NAME': os.environ.get('TENCENT_SMS_SIGN_NAME', '').strip(),
            'TENCENT_SMS_TEMPLATE_ID': os.environ.get('TENCENT_SMS_TEMPLATE_ID', '').strip(),
        }
        missing = [key for key, value in conf.items() if not value]
        if missing:
            raise SmsError('腾讯云短信配置缺失：' + '、'.join(missing))
        region = os.environ.get('TENCENT_SMS_REGION', 'ap-guangzhou').strip() or 'ap-guangzhou'

        client = sms_client.SmsClient(
            credential.Credential(conf['TENCENTCLOUD_SECRET_ID'], conf['TENCENTCLOUD_SECRET_KEY']),
            region,
        )
        request = models.SendSmsRequest()
        request.SmsSdkAppId = conf['TENCENT_SMS_SDK_APP_ID']
        request.SignName = conf['TENCENT_SMS_SIGN_NAME']
        request.TemplateId = conf['TENCENT_SMS_TEMPLATE_ID']
        request.TemplateParamSet = [code]
        request.PhoneNumberSet = [f'+86{phone}']

        response = client.SendSms(request)
        status = response.SendStatusSet[0] if response.SendStatusSet else None
        if status is None or status.Code != 'Ok':
            detail = f'{getattr(status, "Code", "无状态码")} {getattr(status, "Message", "")}'.strip()
            raise SmsError(f'腾讯云短信发送失败：{detail}')
```

**A-3. 在 `.env` 中启用并填写参数：**

```dotenv
DJANGO_SMS_BACKEND=accounts.sms_tencent.TencentSmsBackend
TENCENTCLOUD_SECRET_ID=你的SecretId
TENCENTCLOUD_SECRET_KEY=你的SecretKey
TENCENT_SMS_SDK_APP_ID=1400xxxxxx
TENCENT_SMS_SIGN_NAME=砚习
TENCENT_SMS_TEMPLATE_ID=审核通过的模板ID
TENCENT_SMS_REGION=ap-guangzhou
```

**A-4. 重建并重启 web 容器：**

```bash
docker compose up -d --build web
docker compose logs --tail=50 web
```

> 说明：真实短信正文由腾讯云「签名 + 模板」决定；`PHONE_SMS_PREFIX` 已统一为 `【砚习】`，此处只影响后端日志与正则取码。控制台审核通过的签名同样填写「砚习」（不带【】），模板正文不要再写【】。

### 第 2 步（备选）：方案 B —— HTTP 网关 + 内置 `HttpSmsBackend`

内置 `HttpSmsBackend` 的契约（`accounts/sms.py`）：

- `POST {DJANGO_SMS_HTTP_URL}`，`Content-Type: application/json; charset=utf-8`
- 若设置了 `DJANGO_SMS_HTTP_TOKEN`，请求头带 `Authorization: Bearer <token>`
- 请求体：`{"phone": "13800138000", "content": "【砚习】验证码 123456，用于注册账号，..."}`
- **返回 2xx 视为成功**；非 2xx、超时（`DJANGO_SMS_HTTP_TIMEOUT`，默认 10 秒）、连接失败都会抛错，后端接口返回 **502「验证码发送失败，请稍后重试」** 并删除本次验证码记录，用户可直接重试。
- 网关自己负责：校验 Bearer Token、从 `content` 中用 `(\d{6})` 提取验证码、调厂商模板接口（如腾讯云 `SendSms` / 阿里云 `SendSms`）、成功返回 200。

`.env` 配置：

```dotenv
DJANGO_SMS_BACKEND=accounts.sms.HttpSmsBackend
DJANGO_SMS_HTTP_URL=https://sms-gateway.example.com/send
DJANGO_SMS_HTTP_TOKEN=网关与后端约定的长随机串（两边一致）
DJANGO_SMS_HTTP_TIMEOUT=10
```

网关最小实现（Python 标准库 + 腾讯云 SDK，放独立服务器/云函数即可）：

```python
# sms_gateway.py —— 运行在能访问腾讯云的内网/服务器；建议前面再套 HTTPS 或只开内网
import json, os, re
from http.server import BaseHTTPRequestHandler, HTTPServer

from tencentcloud.common import credential
from tencentcloud.sms.v20210111 import models, sms_client

TOKEN = os.environ.get('GATEWAY_TOKEN', '').strip()
SDK_APP_ID = os.environ['TENCENT_SMS_SDK_APP_ID']
SIGN_NAME = os.environ['TENCENT_SMS_SIGN_NAME']
TEMPLATE_ID = os.environ['TENCENT_SMS_TEMPLATE_ID']
CRED = credential.Credential(os.environ['TENCENTCLOUD_SECRET_ID'], os.environ['TENCENTCLOUD_SECRET_KEY'])
CLIENT = sms_client.SmsClient(CRED, os.environ.get('TENCENT_SMS_REGION', 'ap-guangzhou'))


class Handler(BaseHTTPRequestHandler):
    def _reply(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != '/send':
            return self._reply(404, {'ok': False, 'error': 'not found'})
        if TOKEN and self.headers.get('Authorization', '') != f'Bearer {TOKEN}':
            return self._reply(401, {'ok': False, 'error': 'unauthorized'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            payload = json.loads(self.rfile.read(length) or b'{}')
            phone = str(payload.get('phone', '')).strip()
            match = re.search(r'(\d{6})', str(payload.get('content', '')))
            if not re.fullmatch(r'1[3-9]\d{9}', phone) or not match:
                return self._reply(400, {'ok': False, 'error': 'bad phone or content'})
            req = models.SendSmsRequest()
            req.SmsSdkAppId = SDK_APP_ID
            req.SignName = SIGN_NAME
            req.TemplateId = TEMPLATE_ID
            req.TemplateParamSet = [match.group(1)]
            req.PhoneNumberSet = [f'+86{phone}']
            resp = CLIENT.SendSms(req)
            status = resp.SendStatusSet[0] if resp.SendStatusSet else None
            if status is None or status.Code != 'Ok':
                return self._reply(502, {'ok': False, 'error': getattr(status, 'Message', 'send failed')})
            return self._reply(200, {'ok': True})
        except Exception as exc:  # noqa: BLE001 —— 网关统一返回 5xx，由后端提示用户重试
            return self._reply(500, {'ok': False, 'error': str(exc)[:200]})


if __name__ == '__main__':
    HTTPServer(('0.0.0.0', int(os.environ.get('PORT', '8787'))), Handler).serve_forever()
```

### 第 3 步：发布并验证短信

```bash
docker compose up -d --build        # 更新了代码/依赖就要重建
docker compose logs -f web          # 另开一个终端看日志
```

在浏览器打开 `https://example.com/register?mode=phone`，填入自己的手机号，点「获取验证码」：

- 正常：按钮进入 60 秒倒计时，10–30 秒内手机收到 `【砚习】您的验证码为 123456，5 分钟内有效，请勿泄露给他人。`（以你审核通过的模板为准）；生产环境接口**不会**返回 `devCode`。
- 若接口返回 502「验证码发送失败，请稍后重试」，看 `docker compose logs web` 里 `发送短信验证码失败` 的异常信息（见下表）。
- 收到后填入 6 位验证码完成注册，再用同一手机号走一次「忘记密码 → 手机号找回」，确认重置流程也能收到短信。

命令行自测发码（需要拿 CSRF Cookie）：

```bash
BASE=https://example.com
curl -s -c /tmp/c.txt "$BASE/api/auth/csrf/" >/dev/null
TOKEN=$(awk '$6=="csrftoken"{print $7}' /tmp/c.txt)
curl -s -b /tmp/c.txt -H "X-CSRFToken: $TOKEN" -H "Origin: $BASE" -H "Content-Type: application/json" \
  -d '{"phone":"13800138000","purpose":"register"}' "$BASE/api/auth/phone/send-code/"
# 期望：{"ok": true, "phone": "13800138000", "expiresIn": 300, "cooldown": 60}
```

### 第 4 步：常见短信错误与排查

| 现象 / 厂商错误码（示例） | 原因 | 处理 |
|---|---|---|
| 后端日志 `腾讯云短信配置缺失：...` | `.env` 缺项 | 补全 `TENCENT_*` / `TENCENTCLOUD_*` 并 `docker compose up -d` 重建 |
| `AuthFailure.SignatureFailure` / `AuthFailure.SecretIdNotFound` | SecretId/SecretKey 错误或子账号无短信权限 | 重新生成密钥并授予 `QcloudSMSFullAccess` |
| `FailedOperation.SignatureIncorrectOrUnapproved` | 签名未审核/与填写不一致 | 等审核通过；签名不带【】；注意大小写 |
| `FailedOperation.TemplateIncorrectOrUnapproved` | 模板未审核/ID 填错 | 用已审核的模板 ID；模板变量必须是 `{1}` |
| `FailedOperation.InsufficientBalanceInSmsPackage` / `isv.AMOUNT_NOT_ENOUGH` | 套餐包/余额不足 | 充值或购买套餐包 |
| `LimitExceeded.PhoneNumberThirtySecondLimit` / `LimitExceeded.PhoneNumberOneHourLimit` | 触发厂商频控（如 30 秒 1 条、1 小时 5 条） | 与项目内置冷却基本一致；等待后重试，控制台可调阈值 |
| `InvalidParameterValue.PhoneNumberIsInvalid` 等手机号错误 | 号码格式/黑名单 | 确认 11 位大陆手机号；控制台检查黑名单 |
| 自己返回 429「验证码发送过于频繁，请 60 秒后再试」 | 项目内置 60 秒冷却 | 等倒计时结束 |
| 自己返回 429「该手机号获取验证码次数过多」 | 项目内置同号每小时 5 条 | 换时段重试；这是预期保护 |
| 502「验证码发送失败，请稍后重试」 | 网关/厂商请求失败 | 按 `docker compose logs web` 中异常定位；本次验证码已回滚，可立即重试 |
| 收不到且日志无异常 | 手机拦截、运营商延迟、模板/签名不匹配 | 查短信控制台「发送记录」；换手机号/运营商验证 |

> 阿里云对照：控制台申请签名（如「砚习」）与验证码模板（正文 `您的验证码为${code}，5分钟内有效，请勿泄露给他人。`），用 RAM 子账号 AccessKey 调 `Dysmsapi/SendSms`（参数 `SignName`、`TemplateCode`、`TemplateParam={"code":"123456"}`、`PhoneNumbers`）。方案 A 只需把 `TencentSmsBackend` 里的发送段替换成阿里云 SDK 调用即可，其余不变；错误码如 `isv.SMS_SIGNATURE_ILLEGAL`（签名）、`isv.SMS_TEMPLATE_ILLEGAL`（模板）、`isv.BUSINESS_LIMIT_CONTROL`（频控）、`isv.AMOUNT_NOT_ENOUGH`（余额）。以控制台/文档为准。

## 10. 常见部署问题

| 现象 | 原因与处理 |
|---|---|
| 访问域名一直跳 `https://` 打不开 | 还没配 HTTPS。先按第 7 步配证书，或临时在 `.env` 设 `DJANGO_SECURE=0` 跑 HTTP 验证 |
| 登录 / 提交表单返回 403 `CSRF` | `DJANGO_CSRF_TRUSTED_ORIGINS` 与浏览器中的源不一致（协议/域名/端口）；改 `.env` 后 `docker compose up -d` |
| `/admin/` 没有样式或 404 | nginx 镜像里静态文件来自构建阶段；确认按 `docker compose up -d --build`（含 nginx）重建；检查 `curl -I https://域名/static/admin/css/base.css` 应 200 |
| 访问任意前端路由 404 | 用的是旧配置；`deploy/nginx.conf` 的 `try_files ... /index.html` 必须生效（重建 nginx） |
| `web` 一直 `unhealthy` / nginx 起不来 | 多半是 `ALLOWED_HOSTS` 或 `.env` 值有误，看 `docker compose logs web` |
| 页面 502 Bad Gateway | `web` 容器没起来或崩溃，看 `docker compose logs web`；确认 `DJANGO_SECRET_KEY` 已填（未填会随机生成，重启后登录态失效但不至于 502） |
| 改 `.env` 不生效 | `env_file` 只在容器创建时注入：必须 `docker compose up -d`（会重建），不是 `restart` |
| 邮件发不出 / 用户收不到验证邮件 | `.env` SMTP 未配或授权码错；QQ 邮箱 465 + SSL 必须 `USE_SSL=1, USE_TLS=0`；`DEFAULT_FROM_EMAIL` 与登录邮箱一致；查看 `docker compose logs web` 的邮件异常 |
| SQLite `database is locked` | 并发写高。把 `GUNICORN_WORKERS` 降为 1–2，或迁移 PostgreSQL（改 `mysite/settings.py` 的 `DATABASES`） |
| Docker 拉镜像/装依赖很慢 | 配置 Docker 镜像加速；npm 已使用腾讯云镜像（`frontend/.npmrc`），pip 可加 `-i https://mirrors.cloud.tencent.com/pypi/simple` |
| `docker compose up` 报 `.env not found` | 先 `cp .env.example .env` |

## 11. 上线安全检查清单

- [ ] `.env` 中的 `DJANGO_SECRET_KEY` 为 50 位以上随机串，且 `.env` 未被提交
- [ ] `DJANGO_ALLOWED_HOSTS`、`DJANGO_CSRF_TRUSTED_ORIGINS` 只包含正式域名
- [ ] 正式环境已启用 HTTPS 且**没有**设置 `DJANGO_SECURE=0`
- [ ] 安全组只放行 22/80/443，未映射 8000
- [ ] 后台超级管理员密码足够强，演示账号已删除/改密
- [ ] SMTP 与短信在真实环境测通（注册、登录、发验证码、找回密码）
- [ ] 已配置 `db_data` 定时备份并验证过一次恢复
- [ ] 短信签名/模板使用正式主体（签名「砚习」）；`PHONE_SMS_PREFIX` 已为 `【砚习】`；`DEFAULT_FROM_EMAIL` 与邮件标题品牌文字尚未替换为「砚习」，如需统一请在 `mysite/settings.py` / `accounts/api.py` 修改

## 附录：不用 Docker 的裸机部署要点

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
DJANGO_SECRET_KEY=... DJANGO_ALLOWED_HOSTS=... .venv/bin/python manage.py migrate
DJANGO_SECRET_KEY=... DJANGO_ALLOWED_HOSTS=... .venv/bin/python manage.py collectstatic --noinput
cd frontend && npm ci && npm run build && cd ..
# 进程守护（systemd / supervisor）：
DJANGO_SECRET_KEY=... DJANGO_ALLOWED_HOSTS=... DJANGO_TRUST_PROXY_PROTO=1 \
  .venv/bin/gunicorn mysite.wsgi:application --bind 127.0.0.1:8000 --workers 2 --threads 2
```

nginx 站点：`root` 指向 `frontend/dist`，`/static/` 指向项目 `staticfiles/`，`/api/` 与 `/admin` 反代 `http://127.0.0.1:8000`，其余 `try_files $uri $uri/ /index.html`；其余环境变量与 Docker 方案完全一致。