# 示例库服务端部署指南

示例库是**纯静态站点**：`index.html` + `pages/*.html` + `docs/*.html` + `assets/` + `data/` + `sources/`。
没有 Node 后端、数据库或 SSR，也不需要服务端渲染。服务端要做的只有一件事：把构建产物当静态文件发出去，并保证 URL 前缀一致。

## 1. 先确定挂载路径

`DEMO_BASE` 在构建时写进产物，决定**所有**绝对路径：脚本 / 样式 / 页面链接 / 源码查看器的 `.txt` 请求 / `data/*.json` 请求。它必须与服务器上的访问前缀一致，否则首页能开但资源全 404。

| 目标地址 | 构建命令 | 对应 Nginx 配置 |
|---|---|---|
| `https://demo.example.com/` | `DEMO_BASE=root npm run build:pages` | `deploy/nginx.conf` |
| `https://example.com/go-diagram/` | `npm run build:pages`（默认） | `deploy/nginx.subpath.conf` |
| `https://example.com/demo/` | `DEMO_BASE=/demo/ npm run build:pages` | 复制 `nginx.subpath.conf`，把两处 `/go-diagram/` 改成 `/demo/` |

> [!NOTE]
> 现有 `.github/workflows/pages.yml` 用默认 `/go-diagram/` 构建并发布到 GitHub Pages；自有服务器根域名部署时记得改成 `DEMO_BASE=root`。
> Windows Git Bash 会把 `/go-diagram/`、`/` 这类参数转换成本地路径，请用 `MSYS_NO_PATHCONV=1 DEMO_BASE=/ ...` 或直接用 `DEMO_BASE=root`（`vite.pages.mjs` 与静态服务器都会对非法值报错提示）。

## 2. 构建产物

```bash
yarn install --frozen-lockfile --non-interactive
DEMO_BASE=root npm run build:pages     # 或 npm run build:pages
```

输出到 `dist-pages/`（约 3.6 MB，已在 `.gitignore` 中）：

```
dist-pages/
├── index.html                 示例库首页
├── pages/*.html               16 个功能演示页
├── docs/index.html            插件文档站
├── docs/playground.html       插件示例
├── docs/v*.md                 各版本 API 文档（纯文本）
├── assets/*                   Vite 打包的 JS / CSS，文件名带 hash
├── data/*.json                演示数据、基准数据、Iconify 图标集
├── sources/<原路径>.txt         「查看源码」读取的原始文件副本
├── demo/source.css            源码查看器样式
└── go-diagram.svg / .png      Logo
```

多入口与 `sources/` 副本由 `vite.pages.mjs` 的 `demo-pages` 插件生成，**部署时直接整体拷贝 `dist-pages/` 的内容**，不要只拷 HTML。

### 一键打包成可部署文件夹（交付 / 上传推荐）

```bash
npm run pack:demo
```

产出两个东西：

```
release/go-diagram-demo/      自包含文件夹，整体作为 Web 根目录即可
release/go-diagram-demo.zip   同内容的压缩包，便于 scp / 上传到服务器
```

脚本 `scripts/pack-demo.mjs` 会：默认用 `DEMO_BASE=root` 构建（避免 `/go-diagram/` 前缀导致根目录静态服务器 404）→ 校验 `index.html` → 写入目录内 `DEPLOY.md`（部署方式、Nginx 最小配置、验收清单）→ 用零依赖的 ZIP store 实现生成压缩包。产物目录已加入 `.gitignore`。

常用参数：

| 参数 | 说明 |
|---|---|
| `--out <dir>` | 输出目录，默认 `release/go-diagram-demo` |
| `--base <root\|go-diagram/>` | 部署基准路径，默认 `root`；Git Bash 下写 `go-diagram/`，不要写 `/go-diagram/` |
| `--no-zip` | 只生成文件夹 |
| `--zip-only` | 不重新构建，只刷新 `DEPLOY.md` 与压缩包 |
| `--no-build` | 复用目录内已有产物，仅补说明与压缩包 |
| `--force` | 允许覆盖已存在的非空输出目录 |

例：挂到 `/demo/` 子路径 → `npm run pack:demo -- --base demo/ --out release/demo`，产物放到 Web 根目录的 `demo/` 下，Nginx 用 `deploy/nginx.subpath.conf` 并把 `/go-diagram/` 改成 `/demo/`。

已实测：186 个文件 / 3.17 MB，zip 3.19 MB 且 `unzip -t` 无错误；用 live-server 以该文件夹为根启动，首页、演示页、文档站、JS/CSS/JSON/TXT/MD/SVG、`DEPLOY.md` 全部 200。

## 3. 方式 A：Nginx（推荐）

### 3.1 先决定形态，再构建

`deploy/nginx.conf` 与 `deploy/nginx.subpath.conf` 都是 **server 块片段**，必须被主配置在 `http {}` 内 `include`，**不能**直接 `nginx -c deploy/nginx.conf` 运行（缺少 `events` / `http`）。

| 形态 | 构建 | 产物放置位置 | 配置文件 |
|---|---|---|---|
| 根域名 `http://host/` | `DEMO_BASE=root npm run build:pages` | `<root>/`（如 `/usr/share/nginx/html/`） | `nginx.conf` |
| 子路径 `http://host/go-diagram/` | `npm run build:pages` | `<root>/go-diagram/` | `nginx.subpath.conf` |

把选中配置里的 `root` 改成**产物所在的绝对路径**（Windows 也用正斜杠：`D:/Projects/diagram/v0.1/dist-pages`）；子路径配置的 `root` 指 `<root>` 父目录，不是 `go-diagram/` 本身。

### 3.2 Linux 服务器

```bash
# 1) 安装
sudo apt update && sudo apt install -y nginx          # Debian/Ubuntu
# sudo yum install -y nginx && sudo systemctl enable --now nginx   # RHEL 系

# 2) 上传产物（在本地项目根执行；--delete 清掉旧版 assets，与 immutable 缓存配合安全）
sudo rsync -av --delete dist-pages/ user@server:/usr/share/nginx/html/
# 子路径形态则改成 :/usr/share/nginx/html/go-diagram/

# 3) 安装配置（主配置默认已 include conf.d/*.conf，或 sites-enabled/*）
sudo cp deploy/nginx.conf /etc/nginx/conf.d/go-diagram.conf
sudo sed -i 's#/usr/share/nginx/html#/实际/产物/路径#' /etc/nginx/conf.d/go-diagram.conf
# 若发行版用 sites-enabled：sudo ln -s /etc/nginx/sites-available/go-diagram.conf /etc/nginx/sites-enabled/

# 4) 检查并生效
sudo nginx -t && sudo systemctl reload nginx
# 首次启动：sudo systemctl enable --now nginx
sudo ufw allow 80/tcp 2>/dev/null || true   # 按需放行防火墙 / 安全组
```

访问 `http://<服务器 IP>/index.html`（子路径为 `/go-diagram/index.html`）。

### 3.3 Windows 本机验证

```bash
# 下载 https://nginx.org/download/nginx-1.28.0.zip 并解压到 C:/nginx
DEMO_BASE=root npm run build:pages
# 1) 把 deploy/nginx.conf 复制到 C:/nginx/conf/go-diagram.conf
# 2) 改 root 为 D:/Projects/diagram/v0.1/dist-pages，端口按需改 listen
# 3) 在 C:/nginx/conf/nginx.conf 的 http {} 内加一行：include go-diagram.conf;
cd /c/nginx && ./nginx.exe -t && ./nginx.exe       # 停止用 ./nginx.exe -s stop
```

`deploy/nginx.conf` 不写死 `/var/log/nginx/...`，日志沿用全局配置，所以同一份文件在 Windows 与 Linux 都能直接用。

### 3.4 配置要点与验收

- `assets/` 带内容 hash → `Cache-Control: public, max-age=31536000, immutable`；HTML / `data/` / `sources/` 用 `no-cache`，便于随时更新；`gzip` 覆盖 JS/CSS/JSON/SVG。
- `.txt` / `.md` 显式 `default_type text/plain`，否则浏览器可能把文档和源码当附件下载。
- `try_files $uri $uri/ =404`，**不要**配 `= /index.html` 的 SPA fallback：这是多页站点，缺失路径应明确 404。
- HTTPS 建议由外层网关 / CDN 卸载证书，容器内只监听 80；如需直连，把 `listen 80` 换成 `listen 443 ssl` 并补证书指令。

```bash
curl -sI http://127.0.0.1/assets/<hash>.js | grep -i "cache-control\|content-encoding"
for p in / /index.html /pages/layouts.html /docs/index.html /data/iconify.json \
         /sources/src/view/grid.ts.txt /docs/v2.0.md /go-diagram.svg; do
  curl -s -o /dev/null -w "%{http_code} $p\n" "http://127.0.0.1$p"
done
```

两套配置已用 nginx 1.28.0 实测：根域名与 `/go-diagram/` 子路径下 HTML / JS / CSS / JSON / TXT / MD / SVG 全部 200，`/not-exist` 404，`/` 302 到子路径，`assets/` 的 immutable 与 gzip 生效。

## 4. 方式 B：Docker / Compose

构建上下文必须是**仓库根目录**（`deploy/Dockerfile` 里 `COPY . .`，`.dockerignore` 已排除 `node_modules`、`dist*`、`.git` 等）：

```bash
# 根域名
docker compose -f deploy/docker-compose.yml up -d --build
# 或
docker build -f deploy/Dockerfile -t go-diagram-demo .
docker run -d -p 8080:80 --name go-diagram-demo go-diagram-demo

# 子路径
docker build -f deploy/Dockerfile \
  --build-arg DEMO_BASE=/go-diagram/ \
  --build-arg NGINX_CONF=deploy/nginx.subpath.conf \
  -t go-diagram-demo .
```

`docker-compose.yml` 默认把容器 80 映射到宿主 `8080`，访问 `http://<服务器 IP>:8080/`；改子路径时同步修改 `args.DEMO_BASE` 与 `args.NGINX_CONF`。

> 本次交付环境的 Docker daemon 不可用，镜像构建未在本机实测；配置与命令按标准多阶段构建编写，部署前建议先跑一次 `docker compose ... up --build`。

## 5. 方式 C：零依赖 Node 静态服务

服务器只有 Node、不想装 Nginx 时：

```bash
npm run serve:pages -- --root dist-pages --host 0.0.0.0 --port 8080
# 子路径形态：产物按默认 base 构建，服务挂载在 /go-diagram/
MSYS_NO_PATHCONV=1 node scripts/serve-pages.mjs --root dist-pages --base /go-diagram/ --port 8080
```

`scripts/serve-pages.mjs` 只用 Node 内置模块：支持 `--root` / `--host` / `--port` / `--base`（或 `PORT` / `HOST` / `DEMO_BASE` 环境变量）、完整 MIME 与 UTF-8、`assets/` 长缓存、目录索引、HEAD、目录穿越防护，无 SPA fallback。长期运行请交给 systemd 或进程管理器托管，并前置反向代理处理 HTTPS。

最小 systemd 单元（`/etc/systemd/system/go-diagram-demo.service`）：

```ini
[Unit]
Description=go-diagram demo site
After=network.target

[Service]
WorkingDirectory=/opt/go-diagram
ExecStart=/usr/bin/node scripts/serve-pages.mjs --root dist-pages --host 127.0.0.1 --port 8080
Restart=always

[Install]
WantedBy=multi-user.target
```

## 6. CI 自动发布（可选）

在 GitHub Actions 里构建后 rsync 到自有服务器，用 Secrets 存私钥与主机：

```yaml
- run: DEMO_BASE=root npm run build:pages
- name: rsync to server
  env:
    RSYNC_KEY: ${{ secrets.DEPLOY_KEY }}
    DEPLOY_HOST: ${{ secrets.DEPLOY_HOST }}
  run: |
    mkdir -p ~/.ssh && echo "$RSYNC_KEY" > ~/.ssh/id_ed25519 && chmod 600 ~/.ssh/id_ed25519
    rsync -avz --delete -e "ssh -o StrictHostKeyChecking=no" \
      dist-pages/ "deploy@$DEPLOY_HOST:/usr/share/nginx/html/"
```

`--delete` 会清掉旧版 `assets/`，与 immutable 长缓存配合是安全的（HTML 每次引用新的 hash 文件名）。

## 7. 验收清单

### 用 live-server 本地验收（常见误区）

默认 `npm run build:pages` 的产物带 `/go-diagram/` 前缀。若直接在 `dist-pages/` 目录里执行 `live-server`（默认端口 8080），`/go-diagram/assets/*.js`、`*.css` 全部 404，首页脚本与样式都不加载，看起来就是「没有内容」。这不是构建失败，而是**挂载路径与构建 base 不匹配**。三种解法：

```bash
# 方案 1（推荐）：重新构建根路径产物，再照常用 live-server
DEMO_BASE=root npm run build:pages
cd dist-pages && live-server --port=8080     # http://127.0.0.1:8080/index.html

# 方案 2：保留默认产物，把 dist-pages 挂到 /go-diagram/
cd <仓库根> && live-server --port=8080 --mount=/go-diagram:./dist-pages
                                          # http://127.0.0.1:8080/go-diagram/index.html

# 方案 3：用项目自带静态服务器，会自动从产物 index.html 推断挂载路径
npm run serve:pages -- --root dist-pages --port 8080
                                          # → http://127.0.0.1:8080/go-diagram/
```

构建结束时 `vite.pages.mjs` 也会打印当前 base 与对应的部署位置，可直接对照。

```bash
# 根域名形态（把 8080 换成实际端口）
for p in / /pages/layouts.html /docs/index.html /docs/playground.html \
         /data/iconify.json /sources/src/view/grid.ts.txt /docs/v2.0.md /go-diagram.svg; do
  curl -s -o /dev/null -w "%{http_code} %{content_type} $p\n" "http://127.0.0.1:8080$p"
done
```

预期全部 `200`，`.json` 为 `application/json`、`.txt` 为 `text/plain`、`.svg` 为 `image/svg+xml`。再在浏览器里抽查：

1. 首页卡片能跳到 `/pages/*.html`，页面脚本与样式加载无 404；
2. 任一演示页点「查看源码」，JavaScript / TypeScript 两类分组能读出代码（依赖 `sources/*.txt`）；
3. 插件文档站与插件示例能打开，左侧折叠菜单、侧栏 Markdown 链接正常；
4. 图标初始化不报「Iconify 本地图标集不可用」（依赖 `data/iconify.json`）；
5. `/not-exist` 返回 404 而不是首页。

需要更严格的端到端校验时，本地可跑 `npm run smoke:docs` 与 `scripts/smoke-pages.mjs`（依赖 Chrome CDP 9222 调试端口）。

## 8. 常见坑

| 现象 | 原因 / 处理 |
|---|---|
| 在 `dist-pages` 里起 live-server，`/index.html` 空白 | 默认产物带 `/go-diagram/` 前缀，资源全 404；用 `DEMO_BASE=root` 重建或 `--mount=/go-diagram:./dist-pages`，见第 7 节 |
| 首页能开但 JS/CSS 全 404 | 构建 `DEMO_BASE` 与 Nginx `location`/目录不一致，重新用对应 base 构建 |
| `nginx -c deploy/nginx.conf` 报 "server directive is not allowed here" | 这是 server 块片段，要放进 `conf.d/` 由主配置 `http{}` include，见 3.1 |
| nginx 启动报 `open() "/var/log/nginx/... failed"` 或 pid 目录错误 | 自定义日志/pid 路径不存在；本项目配置已不写死日志路径，Windows 下以 `-p` 指向 nginx 安装目录 |
| nginx 起来了但访问返回 403 / 404 | `root` 指错（子路径配置要指 `<root>` 父目录）或产物没整体拷贝；用 `nginx -t` 与 `curl -I` 逐项排查 |
| 链接变成 `//pages/...` 或相对路径 | 旧版 `vite.pages.mjs` 的链接重写缺陷，已修复；升级后重新构建 |
| Git Bash 下 base 变成 `D:/Program Files/...` | MSYS 路径转换，用 `DEMO_BASE=root` 或 `MSYS_NO_PATHCONV=1` |
| `.md` / `.txt` 被下载而不是显示 | Nginx 未设置 `default_type text/plain` |
| 改了演示数据但页面还是旧的 | `data/` 与 HTML 应 `no-cache`；同时清 CDN 缓存 |
| 在线图标加载失败 | 「按名称在线加载」会请求 `https://api.iconify.design`，服务器需能出网且浏览器允许跨域；默认图标集走本地 `data/iconify.json`，不依赖外网 |

## 9. 接业务数据（可选扩展）

示例库的「远程加载 / 保存 / 恢复默认」使用 `localStorage` 与 `data/*.json` 静态文件，不需要业务后端。若要接真实数据：把 `Diagram.loadFromURL()` 指向同域 API（如 `/api/diagrams/1`），在 Nginx 加一条 `location /api/ { proxy_pass ...; }` 即可；同域部署天然无 CORS 问题，跨域时记得给 API 加 `Access-Control-Allow-Origin`。

## 10. 百度统计（可选）：代码与 ID 加在哪

**不用改任何 HTML 文件**，统计代码由构建期插件统一注入到所有页面。

| 项目 | 位置 |
|---|---|
| 填站点 ID | 项目根 `.env.local` 的 `BAIDU_TONGJI_ID=<32 位十六进制串>`（模板见 `.env.example`）；也可用命令行 / CI 环境变量，优先级更高 |
| 注入逻辑 | `scripts/baidu-tongji.mjs`（Vite 插件，生成百度官方异步加载代码） |
| 注册位置 | `vite.pages.mjs` 的 `plugins: [baiduTongjiPlugin(tongjiId), ...]`，ID 由 `loadEnv()` + `process.env` 读取 |
| 产物里的位置 | 每个 HTML 入口的 `</head>` 前，共 19 个：首页、16 个演示页、文档站、插件示例 |

```bash
cp .env.example .env.local        # 编辑填入 BAIDU_TONGJI_ID
npm run build:pages               # 或 BAIDU_TONGJI_ID=xxx npm run build:pages
# 交付包同理：BAIDU_TONGJI_ID=xxx npm run pack:demo
grep -c hm.baidu.com dist-pages/index.html     # 应为 1；构建日志会打印「已启用百度统计」
```

各部署通道怎么传 ID：

- **Nginx / 任意静态服务器**：不用改配置，代码已写进 HTML，重新上传产物即可。
- **Docker**：`docker build --build-arg BAIDU_TONGJI_ID=xxx ...`；compose 用 `args.BAIDU_TONGJI_ID`（读 `deploy/.env` 或 shell 环境变量）。
- **GitHub Pages**：仓库 Settings → Secrets 添加 `BAIDU_TONGJI_ID`，`.github/workflows/pages.yml` 已在构建步骤读取。

注意：

- 未配置或格式不是 32 位十六进制串时**完全不注入**第三方脚本（本地开发、默认交付包保持干净），格式校验也避免把任意内容拼进 HTML。
- 注入发生在构建期：已经生成的 `dist-pages/`、`release/go-diagram-demo/` 需要重新构建 / 打包才会带上统计代码。
- 统计脚本会请求 `https://hm.baidu.com`，访问者需能出网；部署后到百度统计后台做「代码安装检查」确认生效。
