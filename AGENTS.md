# AGENTS.md — 开发与维护指南

面向在本仓库工作的开发者 / agent。用户文档见 [README.md](README.md) 与 [apps/manual](apps/manual/README.md)。

## 文档地图

| 文件 | 内容 | 何时读 / 改 |
| --- | --- | --- |
| `README.md` | 用户功能、安装 / 使用 / 更新、开发、免责声明；不放构建细节与 API 教程 | 用户可见流程变化 |
| `docs/SDK.md` | 完整 API 参考（连接、读写、快照、事件、屏幕、传输、错误、备份）；不放协议字节 | 改 API / 连接 / 读写 |
| `docs/PROTOCOL.md` | HID / 串口帧格式、命令表、回包、实测记录；不放 SDK 教程 | 改协议、做真机验证 |
| `docs/TAP.md` | 页面 Tap / 主动连接、hooks、指纹 / 状态机、油猴脚本；不放基础连接教程 | 改 tap / 油猴 |
| `docs/WOOTING-IMPORT.md` | schema / 版本迁移、60HE / 80HE 矩阵、单位口径；不放协议字节 | 改 Wooting 导入 |
| `docs/RELEASE.md` | 发布前检查、版本 / tag、打包、上传、校验、回滚 | 发版 |
| `apps/manual/` | 面向用户的 VitePress 手册；不放协议偏移与测试细节 | 改手册 / 截图 / 部署 |
| `AGENTS.md` | 本文件：结构、命令、约定、生成物、测试、真机验证 | — |

改 API 同步 SDK.md；改协议行为同步 PROTOCOL.md（先改协议记录再改文档）；用户可见流程变化同步 `apps/manual/docs/*.md`（版本号构建时自动读取）。

## 仓库结构

```
zmeow-tools/
├─ assets/zetsumeow-driver/       # 本地参考数据（git 忽略）
├─ packages/zmeow-sdk/            # @bookqaq/zmeow-sdk
│  ├─ src/keyboard.ts screen.ts   # ZetsuKeyboard / ZetsuScreen
│  ├─ src/tap/                    # 页面 HID/Serial 观察/改写 + 主动连接
│  ├─ src/config/                 # JSON 备份/恢复 + layoutOverlapInfo
│  ├─ src/protocol/ codec/        # 帧、命令、回包、编解码（无 DOM）
│  ├─ src/transport/ testing/     # webhid / webserial / mock；FakeHid / FakeSerial
│  ├─ src/generated/              # 本地生成（git 忽略）
│  ├─ scripts/extract-from-bundle.mjs
│  ├─ test/                       # node --test
│  └─ dist/                       # 构建产物（git 忽略）
├─ packages/zmeow-userscript/     # Better ZetsuMeow Driver（IIFE，仅调用 SDK）
│  ├─ src/                        # main.ts / sdk.ts / ui.ts / i18n.ts / page-view.ts
│  ├─ src/wooting/                # Wooting 解析/转换；backup.ts 产出备份格式
│  ├─ build.mjs                   # 零依赖 TS → IIFE
│  ├─ scripts/release.mjs         # 校验 / checksum / notes / npm / GitHub
│  ├─ test/                       # 构建、发布脚本、Wooting 扩展
│  └─ dist/                       # .user.js / .meta.js / release/（git 忽略）
├─ apps/serve.mjs                 # 静态服务器（多线程 + no-cache）
├─ apps/playground/ simulator/    # 纯静态调试台 / 假设备模拟器
├─ apps/manual/                   # 用户手册站点（VitePress，独立部署）
├─ docs/                          # SDK / PROTOCOL / TAP / WOOTING-IMPORT / RELEASE
└─ package.json / pnpm-workspace.yaml
```

`assets/` 只用于对照与生成布局数据：**不要** import，也不要登记为 workspace 包。`assets/zetsumeow-driver/` 与 `src/generated/` 被 git 忽略；本地生成后 build/test 才能运行。

## 命令

```bash
pnpm install
pnpm typecheck                     # tsc -p tsconfig.json（src + test）
pnpm test                          # node --test "test/**/*.test.ts"
pnpm -F @bookqaq/zmeow-sdk build   # tsc -p tsconfig.build.json → dist/
pnpm -F @bookqaq/better-zmeow-driver build    # dist/better-zmeow-driver*.user.js
pnpm -F @bookqaq/better-zmeow-driver release  # dist/release/；加 -- --publish 发 npm + GitHub
pnpm check                         # typecheck + test + build（提交前必跑）
pnpm serve                         # http://localhost:8099/apps/playground/
pnpm manual / pnpm manual:dev      # 构建 / 预览用户手册（5173）
```

单独跑测试：

```bash
cd packages/zmeow-sdk && node --test "test/keyboard/client.test.ts"
node --test --test-name-pattern "remap" "test/**/*.test.ts"
```

## 技术栈与代码约定

- Node **≥ 22.18**、pnpm 11、TypeScript 5.9；**零运行时依赖**，不要引入 npm 包。
- `apps/manual` 例外：VitePress 仅构建期依赖，独立于 `packages/`；不要接入 SDK、油猴包或发布产物。
- 相对导入带 `.ts`；`verbatimModuleSyntax` 下类型导入写 `import type`。
- `erasableSyntaxOnly`：不能用 `enum` / `namespace` / 构造函数参数属性；命令字用 `const` + `as const`（见 `protocol/commands.ts`）。
- `strict` + `noImplicitOverride`；实现 / 覆写显式标注。
- `src/protocol`、`src/codec` 不得引用 DOM。
- 构建产物不提交；Playground 直接加载 `dist/index.js`，改 SDK 后重新 build。
- 测试用 `node:test` + `node:assert/strict`；SDK 测试在 `packages/zmeow-sdk/test/`，tap 在 `test/tap/`，配置在 `test/config/`；油猴测试在 `packages/zmeow-userscript/test/`（Wooting 在 `test/wooting/`，不触网）。
- `src/sdk.ts` 与 `src/wooting/` import SDK；`main.ts` / `ui.ts` 不允许直接 patch `navigator.hid` / `navigator.serial`。

## 文档与注释预算

目标：让 agent 读最少的字拿到全部事实。

- **只写事实与操作**：不写营销、历史、心路历程、重复总结；能用表格/列表就不用长段落。
- **单一来源**：同一事实只在一处详述，其他地方链接 + 一句结论；不复制整段。
- **示例要值钱**：签名已说明的调用不再配示例；只留无法推导的示例。
- **章节号稳定**：`docs/*.md` 的编号标题被引用，重排必须全局搜索链接。
- **注释解释 why**：协议怪癖、魔法偏移、时序/重试原因、浏览器/沙箱 workaround、跨 realm 限制才写；不复述代码。公开 API 一行 JSDoc，字段名自解释的不写；保持英文。
- 新增文档前先问能否并入现有文档；不能才新建，并更新本表。

## 生成物管线

`src/generated/` 由脚本生成，**不要手改**：

```bash
node packages/zmeow-sdk/scripts/extract-from-bundle.mjs           # 重新生成
node packages/zmeow-sdk/scripts/extract-from-bundle.mjs --check   # 校验是否最新（CI）
```

- 脚本用「括号配平切片 + `node:vm` 只求值一个字面量」，不执行源文件；输出确定性（时间戳来自源文件 mtime）。
- `manifest.json` 记录源数据 SHA-256；源数据更新后必须重跑。
- 生成内容：`product-zetsu63.ts`（产品与 65/79 布局）、`key-catalog.ts`（186 目标键）、`light-modes.ts`。

## Playground 开发

- 无框架、无 CDN、无构建；`app.js` 是唯一含 SDK 调用的文件，SDK 签名变化只改这里。
- 静态服务器用 `pnpm serve`（`apps/serve.mjs`，多线程 + `no-cache`，serve 仓库根）。不要用 `python3 -m http.server`：单线程，ES module 并行加载会随机 `ERR_CONNECTION_RESET`。
- 页面动态 import `dist/index.js`；产物缺失时提示并禁用连接。改 `dist/` 后刷新页面。
- 分区锚点：`#sec-connect`、`#sec-layout`、`#sec-light`、`#sec-key`、`#sec-test`、`#sec-screen`、`#sec-log`；按钮用 `data-requires`（`connected` / `selection` / `two-selection` / `sdk` …）。
- 写配置按钮统一走 `runAction(button, label, fn)`（写入前自动结束按键测试）；纯读取和测试按钮传 `{ write: false }`。

## 测试策略

### 单元测试

- 协议层用 `buildFrame` 构造回包断言解码；多帧按 90ms 空闲合并，测试里 `transport.emit()` 连发。
- 客户端测试注入 `MockTransport`，在 `transport.send` 上按 `frame[2]` 回包（见 `test/keyboard/client.test.ts` 的 `attachRemapDevice`）。
- 屏幕测试注入 `FakeSerial` / `FakeSerialPort`，不触达真实 `navigator.serial`。
- 改 `setKeyRemap` / `resetKeyRemap` / `restoreRemapSnapshot` 时保留 `verify` 用例（丢帧重试、持续丢帧抛 `TransportError`）。

### Tap / 油猴脚本验证

- `pnpm -F @bookqaq/zmeow-sdk test` 覆盖 HID/Serial tap 与主动连接（复用句柄、不关闭页面端、Serial facade）。
- `pnpm -F @bookqaq/better-zmeow-driver build && pnpm -F @bookqaq/better-zmeow-driver test` 校验 IIFE、metadata、`node --check` 与发布脚本；发布测试用本地 mock API / 假 npm，不触外网。
- `apps/simulator/` 用假 `HIDDevice` / `SerialPort` 在 Chromium 跑完整页面流程。
- Tap 运行在授权沙箱（`@grant GM_xmlhttpRequest/GM.xmlHttpRequest/unsafeWindow` + `@sandbox JavaScript` + `@connect api.wooting.io`）：patch 经 `unsafeWindow` 锚定页面 realm（`ZetsuTap.environment` 注入页面 realm 的 `HIDDevice`/`SerialPort`/`navigator`/`window`），Wooting 取数走 GM 桥接。沙箱的 `globalThis.HIDDevice` 是另一 realm，直接 patch 无效；跨 realm 字节判断用 `ArrayBuffer.isView`，不要 `instanceof`。

### 真机验证

1. `pnpm -F @bookqaq/zmeow-sdk build && pnpm serve`，用 Playwright/Chrome 打开 `http://localhost:8099/apps/playground/`。
2. 已授权时在页面上下文 `await navigator.hid.getDevices()`，用 `ZetsuKeyboard.fromDevice(rankHidInterfaces(devices, ZETSU63_PRODUCT)[0].device)` 建实例，避免弹框（自动化可用 init script 覆盖 `requestDevice`）。
3. **同一时间只保留一个打开的 HID 句柄**：第二个句柄会让第一个的写入可能被固件忽略、读回旧值。结束 `disconnect()` 或刷新释放。
4. 写入 `await` 到下次读取之间留 ≥250ms；必要时 `verify: true`；断言读回值而不是只看日志。
5. 结论（命令、长度、偏移、时序、现象）追加到 PROTOCOL.md 实测记录，注明固件版本与布局。

## 协议与真机要点

改 `keyboard.ts` / `protocol/*` 前先读 [docs/PROTOCOL.md](docs/PROTOCOL.md)：

- **不要调用 `HIDDevice.forget()`**：会丢失系统授权，下次必须重新选择。
- 复合设备有 3 个已授权接口（`0x000C/0x01`、`0xFF00/0x01`、`0x0001/0x02`），只有 `0xFF00/0x01` 接受 64 字节输出报告；接口排序与回退不要删。
- 固件常把回包长度写短：`cmd 2`（L=2，值在 `[6]`）、`cmd 19`（L=8，`colorful` 在 `[12]`）、`cmd 48`（L=3，行程在 `[6..7]`）。解码用绝对偏移，不能按 `[1]` 截断。
- 多帧回包必须合并（重映射 4 帧、特性 3 帧、键色 6 帧、行程 12 帧），按空闲 90ms 收齐，首帧最长等 1.5s。
- 写入可能**静默丢弃**（`sendReport` 成功但值未变）：关键写入用 `verify: true`（回读 + 一次重写）。
- 按键测试（`cmd 2/2`、`cmd 2/3`）必须用 `cmd 2/4 + 0xFF` 收尾，否则设备停在 `cmd 48` 流、不产生普通键入；`disconnect()` 会补发。
- 重映射快照是拍摄时刻的拷贝；「本次修改前」不是「出厂默认」，恢复出厂用 `resetKeyRemap`。
- 布局只在连接时读一次；F 区热插拔后调用 `refreshLayout()`。
- `cmd 2/18`（Mac 模式）在已测固件无回包，`getMacMode()` 会超时；这是既定行为，不需兼容分支。
- 屏幕是独立串口（115200 8N1，`cmd 112` 准备 + `cmd 113` 传 RGB565），HID 侧没有屏幕通道；`openScreen()` 必须在用户手势内。
- `cmd 41` / `cmd 47` 的官方写入节奏见 PROTOCOL §9.10；SDK 不照搬官方的读竞态。

## Wooting 数据与网络边界

- SDK 不含 Wooting 代码、不发网络请求。运行时唯一触网入口是 `src/wooting/share.ts` 的 `fetchWootingShare`（分享码导入），请求固定带 `origin: https://wootility.io`；不要新增其他请求，也不要改这条头的语义。
- 分享样本在 `assets/wooting-share/`，测试直接读取（不触网，fetch 用 stub）；parser 兼容旧 curl dump。`wootility_profile_demo_akc.json` 是 Wootility 2.14.1 schema 的合成 fixture（SOCD/MT/TGL/RS/DKS/layer 1/per-key RT/custom actuation），不要删除。

## 用户手册

- 站点配置 `apps/manual/docs/.vitepress/config.mts`；版本号构建时读取两个 `package.json`。
- 截图是 2x，Markdown 用 `<img width>` 写一半宽度；重新截图前读 `apps/manual/README.md`。
- 面向用户，不写协议偏移/测试细节；按钮名加粗；危险操作前 `::: warning` / `::: danger`。

## 发布

- 见 [docs/RELEASE.md](docs/RELEASE.md)。版本在 `packages/zmeow-userscript/package.json`（生成 `@version`），GitHub tag `userscript-vX.Y.Z`，npm 包 `@bookqaq/better-zmeow-driver`。
- `release` 要求干净工作区并跑 `pnpm check`；不带参数只生成本地产物与校验文件。`--publish` 发 npm + GitHub API 创建 release / 上传资产（不执行 git commit/push），`--dry-run` 只打印计划。
- npm 2FA 需要交互终端：`--publish` 用继承 stdio 运行 npm 并等待认证，默认最长 30 分钟（`ZMEOW_PUBLISH_TIMEOUT_MS` 可调），不要通过管道/CI 跑。
- 自动更新走 jsDelivr npm CDN；仅自建静态目录时用 `ZMEOW_UPDATE_BASE_URL` / `--update-base-url`。
- `@bookqaq/zmeow-sdk` 仅作为 workspace 包，未配置 npm 发布；`files` 只含 `dist` 与 `README.md`。SDK 版本在 `packages/zmeow-sdk/package.json`。

## 提交前检查

1. `pnpm check` 通过；`pnpm -F @bookqaq/zmeow-sdk build` 后 Playground 能加载。
2. 改协议 / 写入：已真机验证并更新 PROTOCOL.md。
3. 改 API / 用户流程：同步最相关文档（不重复整段）。
4. 改生成物源数据：重跑脚本并检查 `--check`。
5. 新增注释：问过「不写会不会看不懂」，否则删掉。
