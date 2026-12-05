# Better ZetsuMeow Driver

Workspace 包 `@bookqaq/better-zmeow-driver`：ZetsuMeow 驱动的 Tampermonkey 用户脚本。把 TypeScript 源码与 workspace SDK 打成**单个零依赖 IIFE**（`better-zmeow-driver.user.js`），在 `document-start` 安装页面 tap，并渲染 Shadow DOM 面板（状态、指纹、连接、JSON 备份/还原、Wooting 导入）。

所有 SDK 调用在 [`src/sdk.ts`](src/sdk.ts)；`src/main.ts` / `src/ui.ts` 只消费其中的结构约定。

## Build

```bash
cd packages/zmeow-userscript
node build.mjs                # debug + release
node build.mjs --mode=debug   # 仅 debug
node build.mjs --mode=release # 仅 release

pnpm -F @bookqaq/better-zmeow-driver build         # both
pnpm -F @bookqaq/better-zmeow-driver build:debug   # debug
pnpm -F @bookqaq/better-zmeow-driver build:release # release
```

构建只用 Node 内置模块和工作区已装的 TypeScript；`@bookqaq/zmeow-sdk` 别名直接指向 `../zmeow-sdk/src/index.ts`，无需额外 install。

产物（`dist/`，不提交）：

| 文件 | 用途 |
| --- | --- |
| `dist/better-zmeow-driver.user.js` | debug 用户脚本（默认） |
| `dist/better-zmeow-driver.meta.js` | debug metadata |
| `dist/better-zmeow-driver.release.user.js` | release 用户脚本 |
| `dist/better-zmeow-driver.release.meta.js` | release metadata |

### Build modes

模式是**编译期**标志（`__ZMEOW_RELEASE__`，见 `src/build-mode.d.ts`）：`build.mjs` 把标志替换为字面量并折叠死分支，每个产物只含自身模式的代码，无运行时切换。

- **debug**（默认）：备份两步（**Backup** → **Download**），还原两步（**Load restore file** → **Restore**）；显示 **Connect keyboard / Connect screen / Disconnect**。
- **release**：**Backup** 读取后立即下载；**Restore** 打开选择 + 确认对话框（选中即校验，确认才写，取消不写）；连接按钮从 markup 与 action dispatch 中编译掉。Wooting 导入、设置页和 i18n 两种模式行为一致。

模拟器用 `?variant=release` 加载 release 产物（见 [`apps/simulator/`](../../apps/simulator/)）。

## Install

1. `node build.mjs`，或 `pnpm -F @bookqaq/better-zmeow-driver release` 生成 `dist/release/`。
2. Tampermonkey → **Create a new script**。
3. 替换模板内容为 `dist/better-zmeow-driver.user.js`（debug）或 `dist/release/better-zmeow-driver.user.js`（release），也可直接拖入文件。
4. 保存。header 匹配：
   - `http://localhost/*`（仅 debug）
   - `http://127.0.0.1/*`（仅 debug）
   - `https://driver.zetsumeow.com/*`（debug + release）
5. 打开驱动页，使用右下角面板。WebHID / Web Serial 权限需要用户手势，按钮必须点击。
6. debug 的备份/还原拆成两步，方便自动化跳过下载/文件选择框；release 合并为一步。两种模式下 **Import Wooting profile** 都是单步应用 Wootility share 响应。还原会回读重映射（丢写重写一次，节奏与官方驱动一致）并重查高级键，未采纳项出现在 `restore warnings`；备份时读不到的层跳过并记 `warnings`。

> **Match-pattern**：Chrome 匹配模式忽略端口，`http://localhost/*` 也匹配 `http://localhost:8099/...`。
> 脚本用 `@sandbox JavaScript` + `unsafeWindow`：GM grant 负责 Wootility 取数，`unsafeWindow` 把宿主页面 realm 交给 tap，使 WebHID / Web Serial patch 落在驱动页可见的原型上。

### Production origin

release metadata 只匹配 `https://driver.zetsumeow.com/*`；`http://localhost/*` 与 `http://127.0.0.1/*` 只在 debug 构建中。新增部署 origin 要在 `buildHeader()`（`build.mjs`）添加 `// @match`，重新构建并跑 release 校验。不要发布占位符或注释掉的 origin。

release 打包器在没有非本地 `https://` match、或仍含旧占位符文本时会失败。

## Release

完整清单见 [`docs/RELEASE.md`](../../docs/RELEASE.md)（版本、tag、打包、上传、校验、回滚）。

```bash
pnpm -F @bookqaq/better-zmeow-driver release
# -> dist/release/better-zmeow-driver.user.js
#    dist/release/better-zmeow-driver.meta.js
#    dist/release/SHA256SUMS.txt
#    dist/release/RELEASE-NOTES.md

pnpm -F @bookqaq/better-zmeow-driver release -- --publish
```

打包器跑 `pnpm check`、校验 metadata 与模式痕迹、注入 `@downloadURL` / `@updateURL`、写 checksum 与 release notes；`--publish` 发布 npm 包并创建 GitHub Release。自动更新默认走 jsDelivr npm CDN。

## Test

```bash
cd packages/zmeow-userscript
node --test "test/**/*.test.mjs" "test/**/*.test.ts"
pnpm -F @bookqaq/better-zmeow-driver typecheck
```

构建测试会把代码编到临时目录，检查 metadata、`node --check`、无裸 `import`/`export`，以及缺失/循环 import 的可读报错。

## Keyboard simulator

[`apps/simulator/`](../../apps/simulator/) 用假 `HIDDevice` / `SerialPort` 原型和假 `window.data` 加载构建产物，验证 tap 计数、页面自身 handler、面板及主动连接，无需硬件。

```bash
pnpm serve
# http://127.0.0.1:8099/apps/simulator/
```

结果 JSON 与 `file://` 安全上下文警告见 [`apps/simulator/README.md`](../../apps/simulator/README.md)。

## Design notes

- **不新增依赖**：Node 内置模块 + 工作区 TypeScript；SDK 按路径从源码打包。
- **不压缩**：产物保持可调试；移除 source-map 注释与 `//# sourceMappingURL`。
- **CommonJS registry**：每个模块用 `ts.transpileModule(..., { module: CommonJS, target: ES2022 })` 转译，包进单个 IIFE 的微型 registry；SDK 命名空间挂在 `window.ZmeowSDK` 便于控制台调试。
- **防重复安装**：异步安装开始前抢占 `window.__ZMEOW_TAP__`；第二次注入记警告并退出。
- **帧日志**：帧事件只加计数；面板最多每 250ms 重绘，控制台每 100 帧打一次摘要，不逐帧打印。
- **指纹刷新**：`ZetsuTap.install()` 在 `start()` 时取指纹，但 `document-start` 时页面的 `modulepreload` 可能还没解析。若 SDK 提供可选 `refreshFingerprint()`，app 在 `load` 后调一次并重绘；否则该行保持 `not checked`。
- **SDK 隔离**：见 [`src/sdk.ts`](src/sdk.ts)。SDK tap 接口变化时只应改此文件；适配层把 `TapStatus.fingerprint` 归一化（当前是结构化 `TapFingerprint`，未来可能是字符串）供显示。

## Limitations

- bundle 含整个 SDK 入口（无 tree shaking）：未压缩约 470 KiB。
- 主动连接优先复用页面已捕获的 HID 句柄 / 串口，否则弹设备选择框。
- release 只匹配 `driver.zetsumeow.com`；`localhost` / `127.0.0.1` 仅 debug。新增部署 origin 要先改 `buildHeader()`。
- 自动更新走 jsDelivr：`https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver`；`ZMEOW_UPDATE_BASE_URL` / `--update-base-url` 只用于自建静态目录。
