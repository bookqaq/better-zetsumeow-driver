# Better ZetsuMeow Driver 用户手册

面向用户的 VitePress 静态站点，构建为纯 HTML / JS / CSS，可部署到 Cloudflare Pages、nginx 或任意静态托管。

VitePress 只是本目录的**构建期依赖**，不进入 SDK、油猴脚本或发布产物，也不影响 `packages/` 的零依赖约定。

## 目录结构

```
apps/manual/
├─ package.json              # @bookqaq/zmeow-manual（private）
├─ docs/
│  ├─ .vitepress/
│  │  ├─ config.mts          # 导航、侧栏、搜索、版本号注入
│  │  └─ theme/              # 默认主题 + 品牌色 / 中文字体 / 打印样式
│  ├─ public/                # 原样复制到产物根目录（favicon、_headers、robots.txt）
│  ├─ index.md               # 首页
│  ├─ install.md             # 安装
│  ├─ panel.md               # 界面说明
│  ├─ backup.md              # 备份配置
│  ├─ restore.md             # 还原配置
│  ├─ wooting.md             # 导入 Wooting 配置
│  ├─ update.md              # 更新
│  ├─ faq.md                 # 常见问题
│  ├─ limits.md              # 已知限制
│  └─ privacy.md             # 数据与隐私 / 免责声明
├─ deploy/nginx.conf.example # nginx 托管示例
└─ README.md
```

## 环境与开发

Node ≥ 22.18、pnpm 11.24；首次安装需下载 VitePress 依赖。

```bash
pnpm install
pnpm -F @bookqaq/zmeow-manual dev      # http://localhost:5173
pnpm -F @bookqaq/zmeow-manual build    # 产物 apps/manual/docs/.vitepress/dist/
pnpm -F @bookqaq/zmeow-manual preview  # http://localhost:4173
```

根目录快捷脚本：`pnpm manual:dev`、`pnpm manual`、`pnpm manual:preview`。

`pnpm install` 通过 `pnpm-workspace.yaml` 的 `allowBuilds` 允许 `esbuild` 安装脚本。看到 `ERR_PNPM_IGNORED_BUILDS` 时执行 `pnpm approve-builds` 选择 `esbuild` 后重装。

产物包括 `index.html`、各页面 HTML、`404.html`、带 hash 的 `assets/`，以及从 `docs/public/` 复制的 `favicon.svg`、`robots.txt`、`_headers`。

## 版本号

页面中的 `<Version />` 与导航栏版本徽章在构建时读取：

- `packages/zmeow-userscript/package.json` 的 `version`；
- `packages/zmeow-sdk/package.json` 的 `version`。

`config.mts` 通过 `vite.define` 注入 `__MANUAL_VERSION__` / `__MANUAL_SDK_VERSION__`；发版后重新构建即可，无需手改文档。

## 部署到 Cloudflare Pages

### 方式一：Git 集成（推荐）

| 设置 | 值 |
| --- | --- |
| Root directory | `/`（仓库根目录） |
| Build command | `pnpm install --frozen-lockfile && pnpm -F @bookqaq/zmeow-manual build` |
| Build output directory | `apps/manual/docs/.vitepress/dist` |
| 环境变量 `NODE_VERSION` | `22.18.0` |
| 环境变量 `PNPM_VERSION`（如需要） | `11.24.0` |

`docs/public/_headers` 会复制到产物根目录，Pages 自动应用缓存与安全头。

### 方式二：直接上传

```bash
pnpm install
pnpm -F @bookqaq/zmeow-manual build
npx wrangler pages deploy apps/manual/docs/.vitepress/dist --project-name zmeow-manual
```

首次使用需 `npx wrangler login`。

### 子路径部署

站点不在域名根路径时设置 base：

```bash
MANUAL_BASE=/manual/ pnpm -F @bookqaq/zmeow-manual build
```

`MANUAL_BASE` 会自动补全首尾 `/`；独立域名或根路径部署不要设置。

## 部署到 nginx

```bash
pnpm -F @bookqaq/zmeow-manual build

sudo mkdir -p /var/www/zmeow-manual
sudo rsync -a --delete apps/manual/docs/.vitepress/dist/ /var/www/zmeow-manual/

sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/zmeow-manual.conf
sudo ln -s /etc/nginx/sites-available/zmeow-manual.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

示例配置含 `try_files` / `404.html`、`/assets/` 长缓存、HTML 不强缓存、gzip 和基础安全头。启用 HTTPS 可用 `sudo certbot --nginx -d manual.example.com`。

## 其他静态托管

- GitHub Pages：把 `dist/` 发布到 `gh-pages`；
- Netlify / Vercel：构建命令同上，发布目录指向 `apps/manual/docs/.vitepress/dist`；
- 对象存储 / CDN：上传整个 `dist/`，`index.html` 设为默认首页，404 指向 `404.html`。

## 修改文档

- 页面内容在 `docs/*.md`，支持 VitePress 提示块、代码块、表格等；
- 导航与侧栏在 `docs/.vitepress/config.mts`；
- 品牌色、字体与打印样式在 `docs/.vitepress/theme/custom.css`；
- `docs/public/` 原样进入产物根目录；
- **不要**直接改 `docs/.vitepress/dist/`（构建生成，已被 git 忽略）。

### 截图约定

`docs/public/screenshots/` 的截图是 **2x 像素密度**。Markdown 图片不支持指定尺寸，需用 `<img>` 写明 `width`（图片像素宽度的一半），否则会放大一倍显示：

```md
<img src="/screenshots/panel-collapsed.png" width="362" alt="收起状态的面板" />
```

全页覆盖层（`backup-transfer-overlay.png`）不写 `width`，按内容区宽度自适应。首页 hero 图写在 `index.md` 的 `hero.image`，桌面按 1x（362px）显示，规则在 `theme/custom.css` 的 `.VPHero.has-image .image-src`。

重新截图时：

- 官方驱动页按视口整体缩放（`<html>` 上 `zoom = min(宽/1920, 高/1080)`），面板会跟着缩放。把视口设为 1920×1080（缩放 1）再截，面板宽 362px，2x 图 724px。
- 面板是半透明底 + `backdrop-filter`，直接截会带入底纹和投影。截图时把底色设为不透明白色、去掉 `backdrop-filter` / `box-shadow`，裁切到面板边框盒。
- 真机截图时只有「还原」「Wooting 导入」会写键盘：拍对话框点「取消」，不要确认。`wooting-import-done.png` 例外，在 `apps/simulator/`（`?variant=release`，假键盘）上拍，分享接口用 `assets/wooting-share/` 样本本地应答。

## 写作约定

- 面向用户，避免暴露协议偏移和测试细节；这些留在仓库 `docs/`。
- 使用中文全角标点；界面按钮名用 **加粗**。
- 危险或不可逆操作前用 `::: warning` / `::: danger` 提示先备份。
- 新增页面时同步更新 `config.mts` 侧栏和首页「阅读路径」。
- 保持紧凑：不重复首页/README 已说明的内容，不写营销长文。

## 验证

```bash
pnpm -F @bookqaq/zmeow-manual build
pnpm -F @bookqaq/zmeow-manual preview
```

- 首页、侧栏各页面、404 可访问；
- 本地搜索有结果；
- 深色 / 浅色主题切换正常；
- 移动端侧栏可开关；
- 控制台无资源或 hydration 报错。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| `vitepress: not found` | 在仓库根目录重新 `pnpm install` |
| `ERR_PNPM_IGNORED_BUILDS` | `pnpm approve-builds` 允许 `esbuild`，再 `pnpm install` |
| 页面 / 资源 404 | 检查 `MANUAL_BASE` 与部署路径一致 |
| 搜索无结果 | 确认构建产物完整、`assets/` 已上传 |
| 样式错乱 | 确认 `_headers` 没把 HTML 缓存成旧版本；强制刷新 |
