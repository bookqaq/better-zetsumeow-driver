# 页面 Tap 与主动连接

`ZetsuTap` 是 SDK 的「页面桥」层，面向**已经运行官方网页驱动**的场景。两种能力可同时存在：

| 模式 | 入口 | 行为 |
| --- | --- | --- |
| Tap（观察/改写） | `ZetsuTap.install()` | 在页面主世界 patch `HIDDevice.prototype` / `SerialPort.prototype`，拦截官方驱动调用，可观察、改写或丢弃帧 |
| Active（主动连接） | `tap.connectKeyboard()` / `tap.connectScreen()` | 用已打开的 HID 句柄或串口端口创建 `ZetsuKeyboard` / `ZetsuScreen`；不开关页面句柄 |

油猴脚本只**调用**入口并渲染状态，不直接 patch WebHID/WebSerial；tap 逻辑全在 SDK 内。

```ts
const tap = await ZetsuTap.install({ product: ZETSU63_PRODUCT });

tap.on('status', ({ state, fingerprint, reasons }) => console.log(state, fingerprint, reasons));
tap.on('frame', (frame) => { if (frame.direction === 'out') console.log(frame.kind, frame.frame.command); });

const keyboard = await tap.connectKeyboard();   // 需用户手势；页面已连接时复用句柄
const screen = await tap.connectScreen();

await tap.disconnect();   // 只关闭主动连接，页面句柄与 tap 保留
await tap.stop();         // 卸载 tap 并关闭主动连接
```

## 1. Tap 的工作方式

### HID

`HidTap` 安装以下包装，都只在 VID/PID 匹配时生效：

- `HIDDevice.prototype.sendReport`：解析 64 字节 `0xAB` 帧，调用 `onHidOut`，可改写/丢弃。
- `oninputreport` 的 setter：包裹官方 handler，调用 `onHidIn`，可改写/丢弃输入帧。
- `addEventListener('inputreport')`：兼容改用事件监听的驱动。
- `open` / `close`：只更新 tap 状态，不改变句柄生命周期。
- 额外挂原生 `inputreport` 监听，保证页面未注册 handler 时主动连接也能收回包。

### Serial

`SerialTap` **不用 `tee()`**：官方读循环长期锁住 `readable`，`tee()` 会永久锁源流。改用透明代理：

- 代理 `readable.getReader()` 的 `read()`，在页面消费的同时观察/回放每个 chunk。
- 代理 `writable.getWriter()` 的 `write()`，解析完整串口帧后调 `onSerialOut`，可改写/丢弃。
- `open` / `close` 只更新状态，不关闭页面端口。
- `createPortFacade(port)` 给主动连接虚拟 `SerialPortLike`：`readable` 由 tap 输入 sink 供给，`writable` 经 hooks 写真实端口，`open` / `close` 为 no-op。

## 2. Hooks

```ts
interface TapHooks {
  onHidOut?(frame: ParsedFrame, device: HidDeviceLike):
    Uint8Array | null | undefined | Promise<Uint8Array | null | undefined>;
  onHidIn?(frame: ParsedFrame, device: HidDeviceLike): Uint8Array | null | undefined;
  onSerialOut?(frame: SerialFrame, port: SerialPortLike):
    Uint8Array | null | undefined | Promise<Uint8Array | null | undefined>;
  onSerialIn?(frame: SerialFrame, port: SerialPortLike): void;
}
```

| 返回值 | 含义 |
| --- | --- |
| `undefined` | 原样放行 |
| `null` | 丢弃该帧 |
| `Uint8Array` | 替换帧字节；HID 必须完整 64 字节，串口必须完整 `0xAB...` 帧 |

HID 输入 hook 必须同步（浏览器事件 handler 同步）；HID/Serial 输出 hook 可异步。

```ts
const tap = await ZetsuTap.install({
  hooks: {
    onHidOut: (frame) => {
      if (frame.command !== 19) return undefined;
      const payload = frame.payload.slice();
      payload[4] = Math.min(10, payload[4] ?? 0);  // 改写亮度并重建 CRC
      return buildFrame(19, payload);
    },
  },
});
```

## 3. 状态、指纹与适配

```ts
type TapState = 'idle' | 'active' | 'readonly' | 'disabled';

interface TapStatus {
  state: TapState;
  mode: 'tap' | 'active' | 'both';
  fingerprint: TapFingerprint;
  hid: { attached: boolean; connected: boolean; device: HidDeviceLike | null };
  serial: { attached: boolean; connected: boolean; port: SerialPortLike | null };
  frames: { hidOut: number; hidIn: number; serialOut: number; serialIn: number };
  adapterId: string | null;
  reasons: string[];
}
```

`TapFingerprint`：

- `indexHash` / `hidHash` / `screenHash`：官方页面资源 SHA-256；
- `productOk`：`window.data.keys_product_list` 是否仍与 `ZETSU63_PRODUCT` 一致；
- `firmwareVersion`：捕获的 `cmd 1` 回包固件版本；
- `protocolOk`：`cmd 1` / `cmd 2/19` 是否仍可解码；
- `checked` / `hashKnown`：是否做过 hash 比对、是否匹配基线；
- `reasons`：人类可读原因。

| 状态 | 条件 | 建议行为 |
| --- | --- | --- |
| `active` | 产品表/协议通过，或已知 hash，或已加载匹配 adapter | 允许白名单改写 |
| `readonly` | hash 未知或固件不在测试列表，但协议可解析 | 不改写页面流量，只观察；面板显示「通过 tap 代理连接」 |
| `disabled` | 无 WebHID/Serial、产品表不一致、协议解码失败 | 完全放行，提示「暂不可用」 |
| `idle` | tap 已安装但尚未连接设备 | 等待页面连接 |

当前基线：

| 项目 | 值 |
| --- | --- |
| `hid` 资源 | `1cd39f45ae0a7f10132c089b51fd090a9ef6b759a75ac7cca79afdeb7c4e87ab` |
| `screen` 资源 | `125f4951257039e483e7a4bfb0796a9e009b1bd9a10162986904fc79b9dc80f5` |
| `index` 资源 | `ccd124898e70de5e5f0243f9a4d78248dcc79ee5daec8553cbcf9eadade42396` |
| 产品 | `id 10011` / `vid 14470` / `pid 16385` / `usage 1` / `usagePages [65280, 255]` / `head 0xAB` |
| 已测固件 | `1.1.1` |

`refreshFingerprint()` 在 `DOMContentLoaded` 后读取资源并 hash；产品表出现时自动刷新一次。资源变化但协议可解析时停在 `readonly`，不会静默改写。

「只读」只限制页面流量改写，不限制主动连接。面板把 `readonly` 显示为「通过 tap 代理连接」：备份/还原/导入经 `connectKeyboard()` 复用句柄，只依赖协议字节，按钮不因该状态禁用。

适配新版本可传 `adapter`：

```ts
const tap = await ZetsuTap.install({
  adapter: {
    id: 'driver-2026-12',
    hidHashes: ['<new hid sha256>'],
    firmwareVersions: ['1.2.0'],
    hooks: { onHidOut: (frame) => { /* 新版改写 */ return undefined; } },
  },
});
```

adapter 的 `hidHashes` / `screenHashes` / `firmwareVersions` 都匹配时 `status.adapterId` 有值，未知 hash 不会压到 `readonly`。`allowUnknownHashes: true` 只应在人工 diff 新驱动后使用。没有 adapter 时，优先在 `onHidOut` / `onSerialOut` 按 command/payload 白名单改写，并保持 `readonly` 下默认不写。

## 4. 主动连接

### 键盘

```ts
const keyboard = await tap.connectKeyboard();
```

- tap 已捕获页面打开的 `HIDDevice`：用 `TapHidTransport` 共享，`open()`/`close()` no-op；`keyboard.disconnect()` 只清 SDK 状态并补发测试结束帧，不关闭页面句柄。
- 否则走 `ZetsuKeyboard.requestDevice()`（需用户手势），成功后 tap 捕获新设备。

### 屏幕

```ts
const screen = await tap.connectScreen({ reusePagePort: true });
```

- 页面已打开串口：`createPortFacade(port)` + `ZetsuScreen({ port, openPort: false })`，不重新 `requestPort()`，也不关闭端口。
  - 复用依赖页面读循环仍在运行；若页面已停止读取（`data.serial_open` 为 false / reader 已取消），tap 收不到数据，应改走自己的 `requestPort()` 或先恢复页面连接。
- 页面未打开串口：正常 `ZetsuScreen.open()`（手势内 `requestPort()`）。

### 与官方页面并发

tap 只观察页面已在发的帧；主动连接会在同一句柄上额外发请求。回包没有 request id，只有 `cmd`/`sub`：

- 默认先用 tap；主动连接只在用户点击后使用，避开官方写入/轮询时段。
- 需要并发时串行化主动操作，并在 hook 里记录/过滤回包，避免把页面回包当自己的。
- 不要在 `connect()` 进行中让页面发同一 `cmd` 的请求。

## 5. 油猴脚本：Better ZetsuMeow Driver（只调用）

`packages/zmeow-userscript`（`@bookqaq/better-zmeow-driver`，展示名 **Better ZetsuMeow Driver**）是薄壳 + Wooting 导入扩展：

- `src/sdk.ts` 与 `src/wooting/` import SDK；
- `src/main.ts` 只调用 `ZetsuTap.install()`、`tap.on(...)`、`connectKeyboard()`、`connectScreen()`、`disconnect()`，以及 `sdk.ts` 的备份/恢复封装与 Wooting 导入管线；
- `src/ui.ts` 只渲染 shadow DOM 面板。备份/下载、加载/还原在 debug 构建分两步，release 合并为一步；还原/导入成功后弹「刷新页面」确认框（立即刷新才 `location.reload()`，取消/关闭/Esc 不刷新）；布局不一致时弹确认框（debug/release 均有），确认后以 `allowLayoutMismatch: true` 写入，取消不写入。布局询问逻辑可在 `sdk.ts` 的 `restoreBackup` 通过 `onLayoutMismatch` 钩子自定义；
- 产物是单个 IIFE（含 SDK），无需额外 `@require`；
- 运行在 Tampermonkey **授权沙箱**（`@grant GM_xmlhttpRequest` / `GM.xmlHttpRequest` / `unsafeWindow` + `@sandbox JavaScript`）：GM 负责 Wooting 取数（`@connect api.wooting.io`）；tap patch 经 `unsafeWindow` 锚定到**宿主页面 realm**——`sdk.ts` 的 `resolvePageEnvironment()` 把页面 realm 的 `HIDDevice` / `SerialPort` / `navigator` 经 `ZetsuTap.environment` 注入，patch 打在传入原型上。无 manager（测试、模拟器）时回退 `globalThis`；跨 realm 字节判断用 `ArrayBuffer.isView`，不要用 `instanceof`。

### Wooting 导入（`src/wooting/` 扩展）

SDK 不含 Wooting 代码、不发网络请求；导入完全由扩展实现，分两步：

**一、取数与解析（不碰设备）**

- 分享码：`sdk.ts` 的 `fetchWootingProfile(code)` 调 `fetchWootingShare`（GET Wootility 分享接口，固定 `origin: https://wootility.io`）。优先 `GM_xmlhttpRequest`（从扩展后台发出，不受页面 CORS 限制；兼容 `GM.xmlHttpRequest` Promise 变体），无 manager 时回退页面 `fetch`（驱动页会被 CORS 拦截，导入会明确失败）。
- 拿到响应后 `summarizeWootingProfile` 摘要型号。分享接口限流约 40 次 / 10s（响应带 `x-ratelimit-*`）；HTTP 429 归为网络/限流失败。
- **型号预检**：只认 60HE 家族（`target.device` 4/5/9/11 → `compact65`）与 80HE 家族（10/12 → `extended79`）；One（0）、Two（1 / 3 / 6）、UwU（7 / 8）、Lekker（2）、未知 id 抛 `UnsupportedError`，明确写「不支持，且不做重叠键部分迁移」。预检在受保护传输之前，不支持的型号不会写设备。矩阵见 [WOOTING-IMPORT.md](WOOTING-IMPORT.md)。

**二、转换与还原（走 SDK 还原路径）**

- `wootingToBackup(profile, { layers: [0, 1] })` 把 profile 转成 `KeyboardConfig`：纯转换、不碰设备，**总是转到 profile 原生布局**，跨布局交给还原路径。固定 layer 0/1；layer 2（Fn2）及更多层忽略并记 `warnings`。
- 导入**不会**在写入前读取/备份设备配置；需要保留时先用面板「备份」。
- DEBUG 构建额外下载中间产物 `wooting-import-<时间戳>.json`（release 跳过）。中间 JSON 不带 `restoreOptions`：离线还原无静态键色的 profile 时，显式传 `{ restoreLight: false, restoreKeyColors: false, restoreFeatures: false }`，否则会改写灯效。
- 随后在**受保护传输**（安全视图 + 页面输入静默 + 成功弹窗询问刷新）里调 `restoreBackup`（即 SDK `restoreKeyboardConfig`），verify、写入节奏、布局过滤与备份还原共用：
  - `wootingRestoreOptions()`：无静态键色（缺 `rgb.kbdArray`）时 `restoreLight=false`、`restoreKeyColors=false`；无高级键时 `restoreFeatures=false`；有高级键时 `clearExtraFeatures: false`，导入是**补丁**而非全量恢复；
  - 布局不一致复用 `Panel.confirmLayoutMismatch`，shared/skipped 来自 SDK `layoutOverlapInfo`；
  - 转换：过滤恒等重映射（固件会规范化，写它无效果还干扰回读）；有键色时 `light` 合成 mode 255（先灯效后键色，满足 cmd 20 前置，见 PROTOCOL 9.2）；亮度 0..255 → 0..10；`akc` 的 SOCD / MT / TGL / RS 导入（两键功能键对唯一），DKS / gamepad / lightbar / tachyon / digital / tick rate 跳过并记 `warnings`；`version > 15` 抛 `WootingProfileVersionError`。完整单位、RT、schema 与键对规则见 [WOOTING-IMPORT.md](WOOTING-IMPORT.md) §3–4。

```bash
pnpm -F @bookqaq/better-zmeow-driver build
# dist/better-zmeow-driver.user.js              主脚本（tap + 面板 + Wooting 取数）
# dist/better-zmeow-driver.release.user.js      release 模式

pnpm -F @bookqaq/better-zmeow-driver release
# dist/release/better-zmeow-driver.user.js      面向用户的发布包
# release metadata 含 @downloadURL / @updateURL（默认 jsDelivr）
```

键盘模拟器在 `apps/simulator/`，`pnpm serve` 后打开 `http://localhost:8099/apps/simulator/`。

安装注意：

- **单脚本安装**（tap 与 Wooting 取数合并）；首次请求 `api.wooting.io` 时允许 `@connect`。
- 授权沙箱（`@sandbox JavaScript`）：tap 经 `unsafeWindow` 注入页面 realm，Wooting 取数走 `GM_xmlhttpRequest`，互不干扰。
- `@run-at document-start` 越早越好；SDK 打在同一 IIFE，避免 `@require` 延迟。
- Tampermonkey MV3 需开启 “Allow User Scripts”，Content Script API 设为 “UserScripts API Dynamic”。
- 本地页面必须 `https://` 或 `http://localhost`；`file://` 没有 WebHID/Web Serial。

## 6. 限制

- 只内置 `Zetsu63` 产品；新增型号需扩展 `PRODUCTS`，否则状态变 `disabled`。
- HID 回包无事务 id；并发主动客户端无法完全避免回包串台。
- 官方页面每次连接都会 `forget()` 已授权 HID 设备；tap 不阻止，也不缓存旧句柄。
- 页面更新后内部实现可能变化；tap 只依赖 Web API 与协议字节。
- 仅桌面 Chromium（Chrome / Edge）。
