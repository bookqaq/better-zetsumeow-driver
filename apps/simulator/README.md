# Better ZetsuMeow Driver keyboard simulator

静态 Chromium 键盘模拟器，加载 `packages/zmeow-userscript/dist/better-zmeow-driver.user.js`，在真实浏览器页面里验证未修改的脚本：

1. 渲染 **Better ZetsuMeow Driver** Shadow DOM 面板；
2. 模拟官方驱动的 **WebHID** 流程（`requestDevice` → `open` → `window.data.select_product_list` → `cmd 1` / `cmd 2/19` 请求与回包）；
3. 模拟 **Web Serial** 流程（`requestPort` → `open` → `cmd 112` 写入 + ACK）；
4. 暴露并调用主动连接入口（`connectKeyboard`、`connectScreen`、`disconnect`、`stop`），使用假句柄，不碰真机；
5. 模拟**有状态的 Zetsu63 固件**：假设备应答配置读写命令（重映射 `cmd 35`、灯效 `cmd 19`、键色 `cmd 20`、行程 `cmd 41`、特性 `cmd 47`、杂项 `cmd 2`），面板的 **Backup JSON / Restore JSON** 可端到端运行。

全部零依赖：`fake-page.js` 是普通脚本，用户脚本用 `<script src>` 加载。

## Files

| 文件 | 用途 |
| --- | --- |
| `index.html` | 先加载 `./fake-page.js`，再加载 userscript；在 `<pre id="results">` 显示结果 JSON |
| `fake-page.js` | 假 `HIDDevice` / `SerialPort` 原型、假 `navigator.hid` / `serial`、假 `window.data`、脚本化 HID/Serial 流程、结果发布 |
| `simulator-result.png` | Playwright 截图（备份/下载半程后的结果、面板与日志） |
| `README.md` | 本文件 |

模拟器把同一对象写到 `window.__ZMEOW_SIMULATOR__` 和可见的 `<pre>`。核心形状：

```js
{
  hidOut, hidIn, serialOut, serialIn,
  pageInputOk, pageSerialOk, panelPresent,
  errors: [],
  ready: true,
  // 证据字段：flow, activeEntryPoints, active, panel, tap,
  // fakeKeyboard: { remapWrites, colorWrites, travelWrites }, sdkNotes, ...
}
```

## Build, serve, open

```bash
pnpm -F @bookqaq/better-zmeow-driver build   # 写 dist/better-zmeow-driver.user.js
pnpm serve                                   # 仓库根静态服务器，端口 8099
# 用 Chromium 打开 http://127.0.0.1:8099/apps/simulator/（不要用 file://）
```

加 `?variant=release` 加载 release 产物（`dist/better-zmeow-driver.release.user.js`）；release 隐藏连接按钮、提供还原对话框，期望面板与 debug 不同。

端口被占用时 `PORT=8100 pnpm serve`，打开 `http://127.0.0.1:8100/apps/simulator/`。服务器 serve 整个仓库根，因此能同时访问 `apps/simulator/fake-page.js` 与构建产物。

> **`file://` 警告**：WebHID / Web Serial 需要安全上下文。直接打开磁盘上的 `index.html` 会令 `navigator.hid` / `navigator.serial` 为 undefined（`isSecureContext === false`），模拟器无法安装或运行。始终用 `http://127.0.0.1:8099` 或 `http://localhost:8099`。

## Verify

打开 URL，等待 `ready`，在 DevTools 检查：

```js
window.__ZMEOW_SIMULATOR__.ready === true
window.__ZMEOW_SIMULATOR__
```

### Config backup/restore drill

假键盘保持可写状态，两步流程会真实执行：

```js
// 1. Backup + Download（hook blob URL）
URL.createObjectURL = ((original) => (blob) =>
  (window.__capturedBlobs ??= []).push(blob) && original(blob))(URL.createObjectURL.bind(URL));
shadow.querySelector('button[data-action="backup"]').click();
shadow.querySelector('button[data-action="download"]').click();
const backup = JSON.parse(await window.__capturedBlobs.at(-1).text());

// 2. 修改备份（Digit1→Digit2、改一个键色、改行程、改灯光休眠），走 Load 输入但不写设备：
const input = shadow.querySelector('[data-field="restore-file"]');
const dt = new DataTransfer();
dt.items.add(new File([json], 'backup.json', { type: 'application/json' }));
input.files = dt.files;
input.dispatchEvent(new Event('change', { bubbles: true }));

// 3. Restore 写入：
shadow.querySelector('button[data-action="restore"]').click();

// 4. 再 Backup + Download 对比：修改值应回来（1.2345mm 量化到 1.23mm）。
// 期望日志 "restore: remap 1, colours 7, travel 65"，
// fakeKeyboard { remapWrites: 1, colorWrites: 1, travelWrites: 17 }。
```

面板只在状态实际变化时记 `status: <state>`（bridge 每帧重发状态，main.ts 去重），完整 drill 不会重复刷 `status: active`。

正常工作构建的期望（脚本化流程结束后；配置 drill 另测）：

```json
{
  "ready": true,
  "hidOut": 5,
  "hidIn": 5,
  "serialOut": 1,
  "serialIn": 1,
  "pageInputOk": true,
  "pageSerialOk": true,
  "panelPresent": true,
  "errors": [],
  "flow": {
    "hid": { "out": 2, "in": 2, "pageInfo": true, "pageFMode": true },
    "serial": { "out": 1, "in": 1, "pageAckOk": true }
  },
  "tap": { "state": "active", "firmware": "1.1.1", "reasons": [] },
  "activeEntryPoints": { "allPresent": true },
  "active": {
    "keyboard": { "connected": true, "firmware": "1.1.1" },
    "screen": { "open": true },
    "disconnect": true
  },
  "panel": { "state": "active", "phase": "ready" }
}
```

计数说明：

- `hidOut` / `hidIn` 是 tap 实时总数：初始驱动流程恰好 `2/2`（`cmd 1`、`cmd 2/19`），`tap.connectKeyboard()` 再加 3 对，最终 `5/5`；`flow.hid` 记录初始 `2/2`。
- `serialOut` / `serialIn` 保持 `1/1`（一次 `cmd 112`、一次 ACK）。
- 面板 `frames` 统计 tap 帧**事件**（双向），主动键盘流程后显示 `12 (hid 10 / serial 2)`；模拟器对象保留分方向计数。
- `panelPresent` 要求 `#zmeow-tap-root`、open shadow root、`.panel`，以及 keyboard/screen/disconnect/backup/restore 按钮和 Wooting 输入框。
- `pageInputOk`：页面自身的 `device.oninputreport` 在 tap 包裹 accessor 后仍收到 `cmd 1` 与 `cmd 2/19` 回包。
- `pageSerialOk`：页面读循环通过 tap 包裹的 `readable` 仍收到精确的 `cmd 112` ACK。
- `errors` 必须为空；未捕获异常（含 `unhandledrejection`）会以字符串追加。

无头检查（与手动验证步骤相同）：

```bash
# Terminal 1
pnpm serve

# Terminal 2 — 任意 Playwright runner：
# browser_navigate http://127.0.0.1:8099/apps/simulator/
# browser_evaluate () => window.__ZMEOW_SIMULATOR__
```

## How the fake page works

`fake-page.js` 在用户脚本之前运行，所以 tap 把假实现当作「原始实现」捕获：

- `HIDDevice.prototype.sendReport/open/close` 替换为假实现，`oninputreport` 替换为假 accessor。`addEventListener/removeEventListener` 装成**自有**原型方法，因为假设备不是真 `EventTarget`（不是 SDK 要求自有描述符）。
- `SerialPort.prototype.readable/writable` getter 与 `open/close` 替换为内存 `ReadableStream` / `WritableStream`。
- `navigator.hid` / `navigator.serial` 用 `Object.defineProperty` 挂在 navigator 实例上（Chromium 实测可行）。
- `window.data` 匹配官方结构：`keys_product_list` 含 Zetsu63 记录（`id 10011`、`vid 14470`、`pid 16385`、`usage 1`、`usagePage "65280,255"`、`head_num "0xab"`）；`select_product_list` 初始为空，open 后放入 HID 设备；`serial_port` 初始 `null`，open 后放入串口。
- 假设备用 `Object.create(HIDDevice.prototype)` / `Object.create(SerialPort.prototype)` 加自有 `vendorId`、`productId`、`opened`、`collections` / `getInfo`，绕过 WebIDL brand check，又仍走 patch 过的原型方法。
- 回包用 `queueMicrotask` 调度（与 SDK 单测一致），dispatcher 应答 SDK 使用的所有配置命令，不只脚本化流程那两个。
- 请求字节用 SDK 校验式 `(length + command + lastPayloadByte) & 0xff`：`cmd 1` 是 `ab 02 01 02 ff ff` + 补零，`cmd 2/19` 是 `ab 02 02 04 13 00` + 补零。（旧笔记里的 `ab 02 01 03 ff ff` 校验字节有误；固件/SDK 计算为 `02`。）

### Fake keyboard state simulation

`fake-page.js` 也模拟固件可写表，使备份/还原 drill 有意义：

- 基础表 `FAKE_KEYS` 是从 `packages/zmeow-sdk/src/generated/product-zetsu63.ts` 提取的 compact65 `[hardCode, hidCode, hidCodeFn1]`；每键 2mm 行程 / 0.2mm 死区，部分键预置颜色。
- 读回按真实帧形状（PROTOCOL §4/§9.3）：`cmd 35` 每帧 17 组（65 键 → 4 帧）、`cmd 47` 每帧 29 对（3 帧）、`cmd 20` 每帧 11 条、`cmd 41` 每帧 4 键 × 14 字节；`cmd 2` 声明 `L=2` 值在帧字节 6，`cmd 19` 声明 `L=8` 而 `colorful` 在字节 12。
- 写入静默接受（无 ACK），与 SDK「发后读回校验」一致：`cmd 35` 更新层表，`cmd 20` / `cmd 41` 更新颜色/行程行，`cmd 2/7` / `cmd 2/13` 设置 Win 锁 / 灯光休眠，`cmd 2/5` 重置为种子状态。
- 不模拟高级键族（36/37/38/39/40/43/45）：一律 `none`，SDK 不会查询；携带高级键的备份还原会打 console warning 而不是回包。
- `fakeKeyboard` 统计接受的写帧（`remapWrites` / `colorWrites` / `travelWrites`）。
- 串口读写走 patch 后 getter，tap 统计双向且页面仍收到 ACK。
- 脚本化流程在假句柄就绪后才调 `tap.connectKeyboard()` / `connectScreen()` / `disconnect()`，不触发权限框或真机。

## Chromium descriptor note (SDK already fixed)

模拟器把该信息写入 `sdkNotes`，仅作上下文：

> Chromium 的 `HIDDevice.prototype` **不**自有 `addEventListener` / `removeEventListener`，它们继承自 `EventTarget.prototype`。

旧版 SDK 要求自有描述符，会在真实 Chromium 页面抛 `UnsupportedError: HIDDevice.prototype is missing required methods`。当前 SDK 只要求 `sendReport/open/close`（及可选 `oninputreport`），`HidTap.observe(device)` 按设备安装包装后的监听器。真实页面 smoke test 现在报告 `hid.attached=true` 与 `serial.attached=true`。

`fake-page.js` 仍定义假的自有原型监听器，因为假设备是 `Object.create(HIDDevice.prototype)` 而非真 `EventTarget`：继承方法会 brand check 失败，且 tap 需要位置注册原生 `inputreport`。这是假实现的性质，不是 SDK 的 workaround。

## Result screenshot

`simulator-result.png` 由 Playwright 在脚本化流程 `ready: true` 后截取，并通过 stub anchor 完成一次备份/下载；确认 blob 是完整 `zmeow.keyboard-config` JSON。截图包含可见结果 `<pre>` 与右下角面板的备份日志。还原半程请按上面的 drill 另行验证。

## Limitations

- 仅 Chromium / Edge：模拟器依赖真实 `HIDDevice` / `SerialPort` 全局对象来 patch 原型。
- 需要安全上下文（`http://127.0.0.1`、`http://localhost` 或 HTTPS）。
- 只验证用户脚本 / tap 接线，不验证固件行为；硬件验证用 Playground + 真机。
- 不测试 Tampermonkey 注入，只把构建产物当普通页面脚本加载。
