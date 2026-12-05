# Better ZetsuMeow Driver 发布步骤

用户脚本 **Better ZetsuMeow Driver**（`packages/zmeow-userscript`，包名 `@bookqaq/better-zmeow-driver`）的发布清单。SDK（`@bookqaq/zmeow-sdk`）不随本流程发 npm。

发布目标：npm（`.user.js` / `.meta.js`，供 Tampermonkey 自动更新与 CDN）+ GitHub Releases（同组资产、checksum、说明）。自动更新走 jsDelivr。

## 1. 发布物

| 文件 | 用途 | npm | GitHub |
| --- | --- | --- | --- |
| `better-zmeow-driver.user.js` | release 用户脚本 | 是 | 是 |
| `better-zmeow-driver.meta.js` | 更新检查 metadata | 是 | 是 |
| `SHA256SUMS.txt` | 两个脚本的 SHA-256 | 是 | 是 |
| `RELEASE-NOTES.md` | 发布说明 | 是 | 是 |
| `README.md` / `LICENSE` | npm 包说明与 MIT 许可证 | 是 | 仓库内 |
| `dist/better-zmeow-driver.user.js` | debug 构建 | 否 | 否 |
| `dist/better-zmeow-driver.meta.js` | debug metadata | 否 | 否 |
| `dist/better-zmeow-driver.release.user.js` | release 源文件 | 否 | 否 |
| `dist/better-zmeow-driver.release.meta.js` | release metadata 源文件 | 否 | 否 |

发布脚本把 release 源文件复制成不带 `.release` 的最终名再打包；debug 产物只用于开发、测试和模拟器。

## 2. 版本与标签

- 唯一版本源：`packages/zmeow-userscript/package.json` 的 `version`；`build.mjs` 写入 `@version`，npm 包同版本。
- SemVer `MAJOR.MINOR.PATCH`（允许 `-prerelease`）。
- GitHub tag：`userscript-vX.Y.Z`，如 `userscript-v0.2.0`。
- npm 包名固定 `@bookqaq/better-zmeow-driver`。
- 已发布版本不复用；npm 同版本不能重发，GitHub release 也不覆盖。

## 3. 发布前检查

从 `main` 干净工作区开始：

```bash
git switch main
git pull --ff-only
pnpm install
```

### 3.1 更新版本

改 `packages/zmeow-userscript/package.json` 的 `version`；同时调整了 SDK 就同步 `packages/zmeow-sdk/package.json`（SDK 不在本流程发 npm）。

### 3.2 检查 metadata 匹配范围

生产 origin 统一在 `packages/zmeow-userscript/build.mjs` 的 `buildHeader()` 维护。debug 含 `http://localhost/*`、`http://127.0.0.1/*`、`https://driver.zetsumeow.com/*`；release 只含生产 origin，本地 `@match` 不得出现在发布产物。

### 3.3 跑完整检查

```bash
pnpm check
```

发布脚本也会再跑一次；发版前手动跑便于定位。

### 3.4 清理旧构建并检查产物

```bash
rm -rf packages/zmeow-userscript/dist
pnpm -F @bookqaq/better-zmeow-driver build
ls -lh packages/zmeow-userscript/dist
sed -n '1,24p' packages/zmeow-userscript/dist/better-zmeow-driver.release.meta.js
```

确认：只生成 `better-zmeow-driver*.user.js` / `.meta.js`（无旧 `zmeow-driver-tap.*`）；`@name` 精确为 `Better ZetsuMeow Driver`；`@version` 等于 `package.json`；`@author` 为 `bookqaq`；`@license` 为 `MIT`；release `@match` 只含生产 origin；无 `PRODUCTION ORIGIN PLACEHOLDER`。

### 3.5 键盘模拟器验证

```bash
pnpm serve
```

打开 debug `http://127.0.0.1:8099/apps/simulator/`、release `...?variant=release`。确认 `window.__ZMEOW_SIMULATOR__.ready === true`、`panelPresent === true`、`errors` 为空；release 变体隐藏 Connect keyboard / Connect screen / Disconnect，保留还原弹窗。

涉及协议、SDK 写入或 Wooting 导入时，按 `AGENTS.md` 的「真机验证」补测，并把结论写入 `docs/PROTOCOL.md`。

### 3.6 提交版本改动

```bash
git add packages/zmeow-userscript/package.json README.md AGENTS.md docs packages/zmeow-userscript
git commit -m "chore(userscript): prepare vX.Y.Z release"
```

`git status --porcelain` 无输出后再打包；当前 `HEAD` 必须已推到 GitHub 默认分支（GitHub API 用 HEAD SHA 建 tag）。

## 4. 本地打包（不发布）

```bash
node packages/zmeow-userscript/scripts/release.mjs
# 或
pnpm -F @bookqaq/better-zmeow-driver release
```

默认：校验包名/版本 → 要求干净工作区 → 根目录 `pnpm check` → 构建 release 到 `dist/release/` → 复制为最终名并删除 `.release.*` → 注入 `@downloadURL` / `@updateURL`（默认 npm mirror）→ 校验 metadata、release 痕迹、header 一致性、`node --check` → 写 `SHA256SUMS.txt` / `RELEASE-NOTES.md`。不发布 npm、不调 GitHub API。

仅本地调试：

```bash
node packages/zmeow-userscript/scripts/release.mjs --skip-check --allow-dirty
node packages/zmeow-userscript/scripts/release.mjs --outdir /tmp/zmd-release
```

真实发布不要用 `--skip-check` / `--allow-dirty`。

## 5. 在线发布（npm + GitHub）

### 5.1 凭据

```bash
export ZMEOW_NPM_TOKEN="npm_xxx"          # 或 NPM_TOKEN；也可事先 npm login
export ZMEOW_GITHUB_TOKEN="ghp_xxx"       # 或 GITHUB_TOKEN
```

- npm token 需对 `@bookqaq/better-zmeow-driver` 有发布权限。
- GitHub token 需 `repo` 权限（Actions 中为 `GITHUB_TOKEN`）。
- 默认仓库 `bookqaq/better-zetsumeow-driver`（<https://github.com/bookqaq/better-zetsumeow-driver>）；可用 `ZMEOW_GITHUB_OWNER` / `ZMEOW_GITHUB_REPO` 或 `--github-owner` / `--github-repo` 覆盖；Actions 自动读 `GITHUB_REPOSITORY`。
- npm 默认 `https://registry.npmjs.org/`；可用 `ZMEOW_NPM_REGISTRY` / `--npm-registry` 覆盖。
- GitHub Enterprise 可用 `ZMEOW_GITHUB_API_URL` / `ZMEOW_GITHUB_UPLOAD_URL`。

### 5.2 先 dry-run

```bash
node packages/zmeow-userscript/scripts/release.mjs --publish --dry-run
```

完成构建与校验，只打印 npm 包版本、GitHub release、资产列表和自动更新地址，不访问网络。

### 5.3 正式发布

```bash
node packages/zmeow-userscript/scripts/release.mjs --publish
```

顺序：构建 release → 生成临时 npm 包目录（两个脚本、checksum、说明、README、LICENSE）并 `npm publish --access public --tag latest` → GitHub API 创建 `userscript-vX.Y.Z` release（tag 指向当前 HEAD）并上传四个资产 → 打印地址。npm 包不含源码或 workspace 依赖。

### 5.4 npm 2FA（网页认证）

开启两步验证后 `npm publish` 需要一次网页认证，脚本会等待：

1. 终端打印认证地址并提示 `Press ENTER to open in the browser...`，按回车；
2. 浏览器完成 2FA（不能绕过或伪造 OTP）；
3. npm 轮询成功后自动重试发布，脚本等 npm 退出再继续 GitHub release。

`npm publish` 以 `stdio: 'inherit'` 运行（`otplease()` 要求 stdin/stdout 都是 TTY），因此：

- 必须在真实终端运行 `--publish`，不要管道或重定向（如 `| tee`）；
- CI 无交互终端，只能用无需交互的发布凭据；
- 默认最长等 30 分钟，`ZMEOW_PUBLISH_TIMEOUT_MS`（毫秒）可调：

```bash
ZMEOW_PUBLISH_TIMEOUT_MS=3600000 node packages/zmeow-userscript/scripts/release.mjs --publish
```

npm 成功但 GitHub 失败时，修好凭据/仓库后重试：

```bash
node packages/zmeow-userscript/scripts/release.mjs --publish --skip-npm
```

只发一侧：

```bash
node packages/zmeow-userscript/scripts/release.mjs --publish --skip-github
node packages/zmeow-userscript/scripts/release.mjs --publish --skip-npm
```

`--skip-npm` 仅应在当前版本已成功发到 npm 后使用，否则 `@downloadURL` / `@updateURL` 会指向不存在的版本。

## 6. 自动更新

release metadata 默认包含：

```js
// @downloadURL  https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.user.js
// @updateURL    https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.meta.js
```

Tampermonkey 定期读 `@updateURL`，比较 `@version` 后提示并从 `@downloadURL` 下载。npm 包根目录直接放两个脚本，jsDelivr 的 `/npm/@bookqaq/better-zmeow-driver/<file>` 可用（不固定版本时解析到 latest）。

更新地址写在已安装脚本里；换地址后旧安装仍访问旧地址，需要重新安装或发布包含新地址的版本。默认地址由 `DEFAULT_UPDATE_BASE_URL` 维护，只有自建静态目录才用 `ZMEOW_UPDATE_BASE_URL` / `--update-base-url` 覆盖。

jsDelivr 对未固定版本有缓存，发布后 `@updateURL` 可能短时间仍是旧内容；需立即生效时从 GitHub Release 手动安装。

## 7. 发布后验证

```bash
npm view @bookqaq/better-zmeow-driver version

curl -fsSL "https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.meta.js" \
  | sed -n '1,12p'

curl -fsSL "https://github.com/bookqaq/better-zetsumeow-driver/releases/download/userscript-vX.Y.Z/better-zmeow-driver.meta.js" \
  | sed -n '1,12p'
```

在干净 Chromium（或临时 Tampermonkey 配置）里：

1. 从 GitHub Release 安装，或在 Tampermonkey 中装 npm mirror 的 `@downloadURL`。
2. 面板名称 `Better ZetsuMeow Driver`、版本 `X.Y.Z`。
3. 打开驱动页，右下角面板出现且标题正确。
4. release 行为：Backup 一步下载 JSON；Restore 弹选择 + 确认，取消不写；连接按钮不可见；还原/导入成功后「立即刷新」才刷新，取消/关闭/Esc 不刷新。
5. 设置页、语言切换/持久化、Wooting 分享码入口仍在；Wooting 无层选择下拉框（固定 layer 0/1），无「从文件导入」。
6. 安装上一版本后「检查更新」，确认能升级。
7. 有条件时在 `https://driver.zetsumeow.com/*` 做最小连接/读取；涉及写入或协议变更按真机流程记录。
8. 把安装 URL、版本、校验结果、验证人记入发布说明或内部记录。

## 8. 回滚

- 坏版本：npm `deprecate` 或按政策撤回，发 patch；不要把 latest 指回旧版本。
- GitHub：编辑/删除坏 release 或标 pre-release，然后发修复版；不复用已发布 tag。
- 自动更新跟随 npm `latest`；发修复版后用户下次检查即可恢复。mirror 未同步时可先用 GitHub Release 手动安装。
- 确认无人使用且团队同意后才删远端 tag/版本；默认用补丁版本修复。

## 9. 常见问题

| 现象 | 处理 |
| --- | --- |
| npm 401/403 | 检查 `ZMEOW_NPM_TOKEN` / `NPM_TOKEN` 的 scope 发布权限 |
| npm 版本已存在 | 改 `package.json` 版本，不能复用已发布版本 |
| npm 要求 OTP / 2FA | 真实终端跑 `--publish` 并完成网页认证；无 TTY 会直接失败 |
| GitHub 401/403 | 检查 token 与 `ZMEOW_GITHUB_OWNER` / `ZMEOW_GITHUB_REPO` |
| GitHub release 已存在 | 失败重试先删不完整 release（tag 可留），再 `--publish --skip-npm`；否则提升版本 |
| CDN 更新 404 | 确认 npm 已发布且版本同步；等 jsDelivr 缓存过期，期间用 GitHub Release |
| 自动更新不触发 | 确认 `@updateURL` 可访问、`@version` 已增加、Tampermonkey 允许更新 |
| release 仍匹配 localhost | 检查 `buildHeader()` 的 release 分支；发布脚本会拒绝该产物 |
| 校验命令不存在 | macOS 用 `shasum -a 256 -c`，Linux 用 `sha256sum -c` |

## 10. 可选的 CI 自动化

GitHub Actions 可用 `GITHUB_TOKEN` + npm automation token：

> 网页 2FA 需要交互终端，CI 无法完成；CI 需用账号允许的自动化发布凭据，或改在本地终端 `--publish` 并完成网页认证。

```yaml
permissions:
  contents: write

# ...
- run: pnpm install --frozen-lockfile
- run: pnpm check
- run: node packages/zmeow-userscript/scripts/release.mjs --publish
  env:
    ZMEOW_NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
    ZMEOW_GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

CI 中不需要手动 `git tag` 或创建 release；脚本通过 GitHub API 创建 tag/release。
