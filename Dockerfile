# 多阶段构建：
#   frontend-build  → 构建 Vue 前端（frontend/dist）
#   django          → 安装后端依赖并用 collectstatic 收集 admin/simpleui 静态文件
#   web             → Django + gunicorn 应用容器（最终以 target: web 构建）
#   nginx           → nginx 容器：前端静态产物 + /static + 反代 /api、/admin（target: nginx）

# ---------- 1) 前端构建 ----------
FROM node:22-alpine AS frontend-build
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2) Django 依赖与静态文件 ----------
FROM python:3.12-slim AS django
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_INDEX_URL=https://mirrors.cloud.tencent.com/pypi/simple
WORKDIR /app
COPY requirements.txt ./
RUN pip install -r requirements.txt \
    && addgroup --system app \
    && adduser --system --ingroup app --home /app app
COPY --chown=app:app manage.py ./
COPY --chown=app:app mysite ./mysite
COPY --chown=app:app accounts ./accounts
COPY --chown=app:app exercises ./exercises
RUN python manage.py collectstatic --noinput \
    && mkdir -p /app/data \
    && chown -R app:app /app/staticfiles /app/data

# ---------- 3) Django 应用（gunicorn），最终默认目标 ----------
FROM django AS web
USER app
ENV DJANGO_DB_PATH=/app/data/db.sqlite3 \
    GUNICORN_WORKERS=2 \
    GUNICORN_THREADS=2
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/auth/me/', timeout=3)" || exit 1
# 启动前自动执行数据库迁移（幂等）；exec 让 gunicorn 成为 PID 1 以正确接收停止信号
CMD ["sh", "-c", "python manage.py migrate --noinput && exec gunicorn mysite.wsgi:application --bind 0.0.0.0:8000 --workers \"${GUNICORN_WORKERS}\" --threads \"${GUNICORN_THREADS}\" --access-logfile - --error-logfile - --timeout 60"]

# ---------- 4) nginx：静态站点 + 反向代理 ----------
FROM nginx:1.27-alpine AS nginx
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /src/frontend/dist /usr/share/nginx/html
COPY --from=django /app/staticfiles /usr/share/nginx/html/static
EXPOSE 80
