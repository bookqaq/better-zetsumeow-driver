# @bookqaq/zmeow-sdk 文档

ZetsuMeow 磁轴键盘 SDK 的 API 参考。键盘走 **WebHID**、屏幕走 **Web Serial**，协议细节见 [PROTOCOL.md](PROTOCOL.md)。

- 入口：`@bookqaq/zmeow-sdk`（源码 `packages/zmeow-sdk/src/index.ts`，产物 `dist/index.js`）
- 测试入口：`@bookqaq/zmeow-sdk/testing`（假 WebHID / Web Serial）
- 零运行时依赖；导入模块不触碰 `navigator.hid` / `navigator.serial`
- 范围：只覆盖 ZetsuMeow 键盘，**不含 Wooting 代码，不做网络 I/O**；Wooting 导入在油猴包（`packages/zmeow-userscript/src/wooting/`），见 [TAP.md](TAP.md) §5

```ts
import { ZetsuKeyboard, ZmeowError, TimeoutError } from '@bookqaq/zmeow-sdk';
```

## 1. 连接与生命周期

### `ZetsuKeyboard.isSupported()`

```ts
static isSupported(): boolean
```

WebHID 是否可用（等价于 `isWebHidSupported()`）。

### `ZetsuKeyboard.requestDevice(options?)`

```ts
static requestDevice(options?: {
  vendorId?: number;
  productId?: number;
}): Promise<ZetsuKeyboard>
```

弹出 HID 选择框，按产品过滤。**必须在用户手势中调用**。已选设备按厂商接口评分排序，全部已授权接口作为候选，`connect()` 失败时依次回退。

### `ZetsuKeyboard.fromDevice(device, product?)`

```ts
static fromDevice(device: HidDeviceLike, product?: ProductInfo): ZetsuKeyboard
```

包装已授权的 `HIDDevice`（如来自 `navigator.hid.getDevices()`），不弹框。未知 VID/PID 抛 `UnsupportedError`。

### `ZetsuKeyboard.listGrantedInterfaces()`

```ts
static listGrantedInterfaces(): Promise<Array<{
  product: ProductInfo | null;
  device: HidInterfaceDescription;
  score: number | null;
}>>
```

诊断用：列出已授权 HID 接口、用途与评分，不打开设备。

### `connect(options?)`

```ts
connect(options?: { timeoutMs?: number; retries?: number }): Promise<this>
```

打开 HID，读设备信息（`cmd 1`）、`pz_num`（`cmd 2/12`）、F 区模式（`cmd 2/19`）并解析布局。默认 `timeoutMs = 800`、`retries = 2`。

- 候选接口打不开或首份回包失败时自动换下一个（复合设备的非厂商接口会拒绝 64 字节输出报告）。
- 已连接时幂等。
- 布局解析失败不抛错，`layout.mode` 变为 `'unknown'`，键级 API 随后抛 `UnknownLayoutError`。

### `disconnect(options?)`

```ts
disconnect(options?: { keepScreen?: boolean }): Promise<void>
```

结束按键测试（补发 `cmd 2/4 + 0xFF`），关闭屏幕串口（`keepScreen: true` 时保留），关闭 HID。**不调用** `HIDDevice.forget()`。

### `refreshLayout(options?)`

```ts
refreshLayout(options?: ConnectOptions): Promise<KeyLayout>
```

重读设备信息与 `cmd 2/19`，用于热插拔 F 区后刷新 65/79 布局。别名 `retryLayout()`。

典型连接流程：

```ts
const kb = await ZetsuKeyboard.requestDevice();
try {
  await kb.connect();
  console.log(kb.info.boardId, kb.layout?.mode);
} catch (error) {
  if (error instanceof ZmeowError) console.error(error.code, error.message);
} finally {
  await kb.disconnect();
}
```

---

## 2. 实例属性

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `product` | `ProductInfo` | 产品定义（VID/PID、布局、屏幕尺寸、行程范围） |
| `isConnected` | `boolean` | 是否已连接 |
| `info` | `Readonly<DeviceInfo>` | 设备信息快照，连接后填充 |
| `layout` | `KeyLayout \| null` | 当前布局；连接前为 `null` |
| `keys` | `readonly KeyDef[]` | 当前布局的键（`layout.keys` 快捷方式） |
| `isFRowInstalled` | `boolean` | 是否安装 F 区模块（79 键） |
| `deviceHandle` | `HidDeviceLike` | 当前 HID 设备 |
| `interfaceInfo` | `HidInterfaceDescription` | 当前接口的 usagePage / usage / 报告长度 |
| `screen` | `ZetsuScreen` | 屏幕句柄；读取属性不做 I/O |
| `isScreenOpen` | `boolean` | 串口是否已打开 |
| `activeKeyTest` | `'stroke' \| 'tap' \| null` | 正在运行的按键测试流 |

`DeviceInfo`：`boardId`、`sn`、`firmwareVersion`、`runMode`（`'app'` / `'boot'`）、`runModeNum`、`pzNum`、`isMac`、`winLock`、`highPrecision`、`isLock`、`lightSleep`、`fMode`；未读取过为 `null`。

`KeyDef`：`hardCode`（矩阵位置，配置命令的标识）、`hidCode`（默认输出 usage）、`hidCodeFn1`、`selfCode`、`scanId`、`keyCode`、`textCode`、`title`、`status`、`travel`、`maxTravel`、`minTravel`、`isFast`、`isFRow`、`geometry {x,y,w,h,img}`。

---

## 3. 键引用 KeyRef

```ts
type KeyRef = number | string | { hardCode: number } | { textCode: string };
```

作为**源键**：

- `number` → `hardCode`
- `string` → 优先 `textCode`（`'KeyA'`），其次 `title`（`'A'`），也接受 `'0x2A'` / `'42'`
- 对象 → 按 `hardCode` 或 `textCode` 查找

作为**目标键**：

- `number` → HID usage
- `string` → 优先从 `KEY_CATALOG`（186 键）按名称 / `textCode` 查 usage，其次数字字符串

> 同一个 `number` 在源键位置是 hardCode、在目标键位置是 HID usage，最容易踩坑。

---

## 4. 读取 API

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `getDeviceInfo()` | `DeviceInfo` | 重新读取 `cmd 1` |
| `getKeyMap(layer?)` | `Map<hardCode, KeyMapEntry>` | 某层重映射表；`0 / 1 / 2`，默认 0 |
| `getLight()` | `LightState` | 当前灯效 |
| `getKeyColors()` | `Map<hardCode, KeyColor>` | 单键颜色（亮度压到 `0..10`） |
| `getFeatures()` | `Map<hardCode, FeatureKind>` | 每个键的高级功能 |
| `getFeature(key)` | `FeatureConfig \| null` | 单键高级功能配置 |
| `getTravelConfig()` | `Map<hardCode, TravelEntry>` | 行程配置 |
| `getKeyTravel(key)` | `TravelEntry \| null` | 单键行程（内部读整表） |
| `getWinLock()` | `boolean` | 锁 Win 状态 |
| `getMacMode()` | `boolean` | Mac 模式；**当前固件不回复，抛 `TimeoutError`** |
| `getFMode()` | `number` | F 区模式原始字节（79 = 已装 F 区） |
| `getStatus()` | `boolean` | 设备状态位 |
| `getLightSleep()` | `number` | 灯光休眠分钟数 |

多帧读取（重映射 4 帧、特性 3 帧、键色 6 帧、行程 12 帧）合并到最后一个满帧后返回。帧间静默 90ms 视为收齐；首帧最长等 1.5s（共享句柄下官方驱动收发会让首帧晚到）。

`getKeyMap()` 超时自动重试一次（间隔 200ms）；连续两次超时才抛 `TimeoutError`。`KeyMapEntry`：`{ hardCode, hidCode, title, textCode }`。

---

## 5. 写入 API

### 灯效

```ts
setLight(patch: {
  mode?: number;        // 0 关闭，1..9 灯效，255 轴体单键自定义（颜色来自 cmd 20）
  speed?: number;       // 0..100
  turn?: number;        // 0 正向 / 1 反向
  brightness?: number;  // 0..10
  colorful?: number;
  rgb?: HexColor | { r: number; g: number; b: number };
}): Promise<void>
```

未传字段沿用上次状态（连接后默认 `mode:1, speed:80, turn:0, brightness:8`）。非法值抛 `ValidationError`；`mode 255` 合法，官方驱动直接写 255，备份恢复依赖这一点。

```ts
setKeyColor(
  keys: KeyRef | KeyRef[],
  color: HexColor | Rgb,
  options?: { brightness?: number },
): Promise<void>

setKeyColors(entries: Array<{
  key: KeyRef;
  color: HexColor | Rgb;
  brightness?: number;
}>): Promise<void>
```

`setKeyColors` 按颜色打包 `cmd 20`（每帧最多 11 键），适合恢复整张键盘 RGB。

### 重映射

```ts
setKeyRemap(
  source: KeyRef,
  target: KeyRef,
  options?: { layer?: 0 | 1 | 2; verify?: boolean; settleMs?: number },
): Promise<void>

resetKeyRemap(
  keys: KeyRef | KeyRef[],
  options?: { layer?: 0 | 1 | 2; mode?: 'default' | 'none'; settleMs?: number; verify?: boolean },
): Promise<number[]>   // 返回写入的 hardCode
```

- `resetKeyRemap`：`mode: 'default'`（默认）写布局表的 `hidCode`，恢复键自身功能；`mode: 'none'` 写 0，清空该层覆盖（多数键 Fn 层出厂状态）。
- `verify: true`：等待 `settleMs`（默认 250ms）回读该层，只重写未写入的键一次；仍不一致抛 `TransportError`。

```ts
await kb.setKeyRemap('KeyA', 'F1', { layer: 0, verify: true });
await kb.resetKeyRemap(['KeyA', 'KeyB'], { layer: 0 });
await kb.resetKeyRemap('KeyA', { layer: 1, mode: 'none' });
```

### 高级功能

```ts
setRS({ key1, key2, bottom?, ms? }): Promise<void>       // 深度优先
setSOCD({ key1, key2, first1?, first2?, bottom?, ms? }): Promise<void>  // 后覆盖
setMT({ key, hold, tap, ms? }): Promise<void>            // 点按双效，默认 200ms
setTGL({ key, target, ms? }): Promise<void>              // 点击持续
setMPT({ key, targets: [k1, k2, k3], mm: [m1, m2, m3] }): Promise<void> // 三行程触发
setEND({ key, target, ms? }): Promise<void>              // 弹起跟随，按 10ms 步进
clearFeature(key: KeyRef): Promise<void>
```

| 缩写 | 名称 | 说明 |
| --- | --- | --- |
| RS | 深度优先 | 优先触发按下更深的键。 |
| SOCD | 后覆盖 | 后按下的键自动释放前一个。 |
| MT | 点按双效 | 点击触发 `tap`，按住触发 `hold`。 |
| TGL | 点击持续 | 点击后持续触发，再次点击停止。 |
| MPT | 三行程触发 | 三个行程深度分别定义 3 种功能。 |
| END | 弹起跟随 | 抬起时触发另一个键。 |

> RS / SOCD / END 的 `ms` 按 `round(ms / 10)` 存储；`setEND` 默认 10ms（驱动硬编码）。

### 行程 / 快速触发

```ts
setKeyTravel(key: KeyRef, patch: {
  pressMm: number;       // 触发行程
  releaseMm: number;     // 旧版单值：未给下面两个字段时同时用于按下/抬起
  travelDownMm?: number; // 按下（触发/再触发）RT，对应固件 travel_down
  travelUpMm?: number;   // 松开（重置）RT，对应固件 travel_up
  deadDownMm?: number;
  deadUpMm?: number;
  fastOutMm?: number;
  fast?: boolean;        // true = 开启快速触发
}): Promise<void>

setTravelConfig(entries: Array<{ key: KeyRef } & KeyTravelPatch>): Promise<void>
```

- 单键只发一条记录；批量每块最多 4 键拆帧，`total` 始终是总键数。
- 官方写入节奏：先等 **10ms**，每块前 **5ms**，写完等 **块数×10 + 100ms**（单键约 125ms，58 键约 335ms，不含 HID 往返）。这段 settle 必要：固件异步处理，紧接着的 `cmd 41` / `cmd 47` 读会因排队超时（PROTOCOL 9.10）。
- 范围由布局定义（Zetsu63 磁轴 `0.01..4.0mm`）。官方 UI 的 `0.1..3.1mm` 只是滑条预设，不是硬件范围。
- 值编码前**量化到 0.01mm**（`mmToTravelBytes` 先四舍五入再编码），避免写后读回不一致。
- `deadDownMm` / `deadUpMm` 范围 `0..1mm`。
- RT 两段行程省略时都回退 `releaseMm`，旧单值写法兼容。Wooting 导入把 `rapidTriggerSensitivity`（KEY PRESS - ACTIVATE）→ `travelDownMm`，`rapidTriggerSecondarySensitivity`（KEY RELEASE - DEACTIVATE）→ `travelUpMm`。
- `fast: false` 时 `fastOutMm` 忽略。回读时 SDK 对普通键跳过 RT 字段，把 `releaseMm` / `travelDownMm` / `travelUpMm` 归一化为 `pressMm`、`fastOutMm` 归一化为 0；这是 SDK 语义，不代表固件写入值。

```ts
await kb.setKeyTravel('KeyA', { pressMm: 2.4, releaseMm: 1.6, fast: false });
const one = await kb.getKeyTravel('KeyA');
```

### 其它写入

```ts
setWinLock(value?: boolean): Promise<void>
setLightSleep(minutes: number): Promise<void> // 0..255
restoreDefaults(): Promise<void>              // 危险：恢复固件默认
```

锁 Win：官方只发 `cmd 2/7` 且第二字节固定 0，目标值被忽略，因此 **`[7, 0]` 是切换而非绝对设置**。省略参数时原样发送切换帧；传入 `value` 时先回读，仅不同才切换——幂等，绝不发 `[7, 1]`。`restoreKeyboardConfig` 因此能正确还原 `misc.winLock`：一致不写，不一致切换一次。

---

## 6. 重映射快照

快照是纯数据，可 `JSON.stringify` 存 `localStorage`；用于「恢复到本次修改前」。

```ts
interface RemapSnapshot {
  takenAt: number;
  layout: LayoutMode;                                   // 拍摄时布局
  layers: Record<number, Record<number, number>>;       // layer -> hardCode -> usage
}

captureRemapSnapshot(options?: {
  layers?: Array<0 | 1 | 2>;   // 默认 [0, 1]
}): Promise<RemapSnapshot>

restoreRemapSnapshot(snapshot: RemapSnapshot, options?: {
  layers?: Array<0 | 1 | 2>;   // 默认快照中所有层
  keys?: KeyRef | KeyRef[];    // 只回滚这些键
  dryRun?: boolean;            // 只读，返回差异
  settleMs?: number;           // 写后等待，默认 0
  verify?: boolean;            // 回读校验 + 一次重写
  verifyFailure?: 'throw' | 'report';  // 重写后仍不一致：抛错或返回 failed
}): Promise<RemapRestoreResult>

interface RemapRestoreResult {
  entries: Array<{
    layer: number;
    hardCode: number;
    title: string;
    textCode: string;
    from: number;   // 设备当前 usage
    to: number;     // 快照 usage
  }>;
  written: number;    // 实际写入键数（一致不重写）
  unchanged: number;
  skipped: number;    // 当前布局不认识的键
  failed: Array<RemapRestoreEntry>;  // verifyFailure:'report' 时未被采纳的键
}
```

- `verifyFailure: 'throw'`（默认）在写入未被采纳时抛 `TransportError`，消息带键名 + `0x` hardCode；`'report'` 不抛错，把键放进 `failed`。
- 只写与快照不同的键；`dryRun` 不发写报文。
- 快照布局与当前布局不一致抛 `ValidationError`（避免 65/79 互相污染）。
- 快照是**相对拍摄时刻**的：回滚不会猜到出厂值，恢复出厂用 `resetKeyRemap`。

---

## 7. 按键测试与事件

```ts
startKeyTest(options?: { mode?: 'stroke' | 'tap' }): Promise<void>
stopKeyTest(): Promise<void>
ensureKeyTestStopped(): Promise<boolean>   // 有测试时结束并返回 true
get activeKeyTest(): 'stroke' | 'tap' | null
```

- `stroke`（`cmd 2/3`）：约 50Hz 上报实时行程（`cmd 48`）。
- `tap`（`cmd 2/2`）：手感测试模式。
- 测试期间设备只发行程流，**不产生普通键入**；必须发结束命令（`cmd 2/4 + 0xFF`）恢复。`disconnect()` 自动补发，`ensureKeyTestStopped()` 可手动收尾。

### 事件

```ts
const off = kb.on('keyTravel', ({ hardCode, key, mm }) => { /* mm 两位小数；空闲帧 hardCode=0 不派发 */ });
kb.once('keyRelease', ({ hardCode, key }) => { /* FF FF = 抬起 */ });
kb.on('disconnect', ({ product }) => { /* 设备被拔掉 */ });
kb.on('error', (error) => { /* 链路 / 解码错误 */ });
kb.on('screen:disconnect', ({ product }) => { /* 屏幕串口断开 */ });
kb.on('input', ({ frame }) => { /* 所有原始 64 字节帧，调试用 */ });
off();
```

事件表：`disconnect`、`input`、`keyTravel`、`keyRelease`、`error`、`screen:disconnect`。

---

## 8. 屏幕（Web Serial）

键盘走 HID，屏幕走独立串口（115200 8N1）。连接键盘不触碰串口；只有用户手势中调用 `openScreen()` 才申请权限。

```ts
openScreen(options?: { reuseGrantedPort?: boolean }): Promise<void>
closeScreen(): Promise<void>
```

- `reuseGrantedPort: true` 先尝试 `navigator.serial.getPorts()` 复用已授权端口（无需手势），失败再弹框。
- 非手势调用抛 `ScreenPermissionRequiredError`。

### `kb.screen`（`ZetsuScreen`）

| 成员 | 说明 |
| --- | --- |
| `supported` | 产品是否有屏幕 |
| `isOpen` | 串口是否已打开 |
| `open()` | 申请端口并打开（需手势）；传 `{ port }` 直接挂载已有端口，`openPort: false` 表示不关闭它 |
| `openGranted()` | 静默复用已授权端口，返回是否成功 |
| `ensureOpen()` | 已打开则返回，否则按 `reuseGrantedPort` 决定是否静默打开 |
| `sendImage(options)` | 发送图像 |
| `close()` | 关闭串口 |

```ts
new ZetsuScreen({ product: ZETSU63_PRODUCT, port, openPort: false });

sendImage(options: {
  frames: Array<{ data: Uint8ClampedArray | Uint8Array; width: number; height: number }>;
  name?: string;                               // 默认 'gif1'，截断/补齐到 15 字节
  chunkSize?: number;                          // 113 分片，必须是 2 的倍数
  onProgress?: (p: ScreenProgress) => void;    // { phase: 'prepare' | 'transfer', percent }
}): Promise<void>
```

屏幕固定 **194×368**、最多 30 帧、RGB565 大端；`cmd 112` 准备（设备回 ACK）后 `cmd 113` 发像素。示例（截取一段）：

```ts
await kb.openScreen();               // 必须在 click 回调里直接调用
await kb.screen.sendImage({ frames: [{ data: imageData.data, width: 194, height: 368 }] });
await kb.closeScreen();
```

---

## 9. 传输层与测试注入

构造函数接受 `{ transport?, candidates? }`，可注入自定义传输层。

```ts
new ZetsuKeyboard(device, product?, {
  transport?: Transport;
  candidates?: HidDeviceLike[];
})
```

### `MockTransport`

```ts
new MockTransport({ autoOpen?: boolean; sendDelayMs?: number })
```

| 成员 | 说明 |
| --- | --- |
| `sent` | 已成功发出的帧（副本） |
| `emit(frame)` | 注入设备回包 |
| `failNextSend(error)` | 下一次 `send` 抛错（仅一次） |
| `setSendDelay(ms)` | 为后续 `send` 增加延迟 |
| `open()` / `close()` / `isOpen` | 链路状态 |

### `HidTransport`

```ts
new HidTransport(device: HidDeviceLike, { onDisconnect?: (device) => void })
```

WebHID 字节管道：构造时挂监听，`open()` 可重复打开；**永不调用 `forget()`**。

### `SerialTransport`

```ts
new SerialTransport(port: SerialPortLike, {
  baudRate?: number;
  openPort?: boolean;
  onDisconnect?: () => void;
})
```

屏幕串口管道；`openPort: false` 表示端口已由调用方（如被 tap 的页面）打开，`open()` / `close()` 不再调用 `SerialPort.open/close`。`onDisconnect` 只在非主动关闭时触发。

### WebHID / Web Serial 助手

| 函数 | 说明 |
| --- | --- |
| `isWebHidSupported()` / `isWebSerialSupported()` | 能力检测 |
| `getHidApi()` / `getSerialApi()` | 取 `navigator.hid` / `navigator.serial`（不可用返回 `null`） |
| `requestHidDevice(filters)` / `requestHidDevices(filters)` | 封装选择框与取消语义 |
| `getGrantedHidDevices()` | 已授权 HID 设备 |
| `rankHidInterfaces(devices, product)` | 按 usagePage / usage / 报告长度评分排序 |
| `describeHidDevice(device)` / `describeInterface(device)` | 诊断信息 |
| `outputReportBytes(device)` | 可用输出报告长度 |

### 测试入口 `@bookqaq/zmeow-sdk/testing`

```ts
import { FakeHid, FakeHidDevice, makeFakeDevice, FakeSerial, FakeSerialPort } from '@bookqaq/zmeow-sdk/testing';
```

- `FakeHidDevice` / `makeFakeDevice(options)`：可配置 VID/PID、collections、`open()` / `sendReport()` 失败，记录所有发出报告。
- `FakeHid` / `FakeSerial` / `FakeSerialPort`：模拟 `navigator.hid` / `navigator.serial`，记录调用并注入错误。

---

## 10. 错误类型

所有错误继承 `ZmeowError`，带 `code`：

| 类 | code | 场景 |
| --- | --- | --- |
| `UnsupportedError` | `UNSUPPORTED` | 环境不支持 WebHID / Web Serial，或设备不在支持列表 |
| `UserCancelledError` | `USER_CANCELLED` | 用户取消选择框 |
| `DeviceOpenError` | `DEVICE_OPEN` | `HIDDevice.open()` / `SerialPort.open()` 失败 |
| `NotConnectedError` | `NOT_CONNECTED` | 未连接就调用需要连接的 API |
| `UnknownKeyError` | `UNKNOWN_KEY` | 键不在当前布局（带 `key`） |
| `UnknownLayoutError` | `UNKNOWN_LAYOUT` | 布局未知（`cmd 2/19` 解析失败） |
| `ValidationError` | `VALIDATION` | 参数非法（层号、usage、行程范围、快照布局不符等） |
| `TimeoutError` | `TIMEOUT` | 设备未在超时内回包（带 `command` / `subCommand`） |
| `TransportError` | `TRANSPORT` | 报告发送失败、回包解码失败、写入校验失败 |
| `SerialPermissionError` | `SERIAL_PERMISSION` | 串口授权被拒 |
| `ScreenNotConnectedError` | `SCREEN_NOT_CONNECTED` | 串口未打开 |
| `ScreenPermissionRequiredError` | `SCREEN_PERMISSION_REQUIRED` | 非用户手势中打开屏幕 |
| `UnsupportedFeatureError` | `UNSUPPORTED_FEATURE` | 产品不支持该功能（如无屏幕） |

---

## 11. 主要类型

| 类型 | 用途 |
| --- | --- |
| `KeyDef` | 键定义（hardCode / hidCode / textCode / title / geometry …） |
| `KeyLayout` | 运行时布局（mode / keyCount / hasFRow / byHardCode / byTextCode …） |
| `ProductInfo` | 产品定义（VID/PID、布局表、屏幕尺寸、行程范围） |
| `DeviceInfo` | 设备信息（boardId、sn、固件、运行模式、各项状态） |
| `LightState` / `KeyColor` | 灯效与单键颜色 |
| `FeatureKind` / `FeatureConfig` | 高级功能种类与配置 |
| `TravelEntry` / `TravelConfigEntry` | 行程配置 |
| `RemapSnapshot` / `RemapRestoreResult` / `RemapRestoreEntry` | 重映射快照与回滚结果 |
| `describeRemapEntries` / `RemapEntryLabel` | 未采纳的重映射键格式化为 `J (0x30), F11 (0x0B)` |
| `KeyboardConfig` / `RestoreConfigResult` | JSON 配置备份与恢复结果 |
| `LayoutOverlapInfo` | 布局重叠统计（见 §14） |
| `KeyboardEvents` | 事件载荷表 |
| `Transport` / `HidDeviceLike` / `SerialPortLike` | 传输层接口 |

完整字段以 `src/types.ts` 与 `keyboard.ts` 为准（产物含 `.d.ts`）。

---

## 12. 内置数据

| 导出 | 内容 |
| --- | --- |
| `ZETSU63_PRODUCT` | Zetsu63 产品定义（`0x3886:0x4001`，194×368 屏幕，两种布局） |
| `KEY_LAYOUTS` | `compact65`（65 键）与 `extended79`（79 键）布局表 |
| `KEY_CATALOG` | 186 个可映射目标键（标准键、多媒体、系统热键…），含 `usage` / `textCode` |
| `LIGHT_MODES` | 10 种灯效（0 = 关闭） |
| `LIGHT_BRIGHTNESS_MAX` | 亮度上限（10） |

---

## 13. 限制与注意事项

页面 Tap / 主动连接见 [TAP.md](TAP.md)：`install()` 在页面主世界观察/改写 HID/Serial，不开关页面句柄；`connectKeyboard()` / `connectScreen()` 在已捕获句柄上建立主动连接。

- 仅桌面 Chrome / Edge 的 WebHID / Web Serial，且为 `https://` 或 `http://localhost`。
- 同一时间只能有一个页面 / 程序占用键盘 HID 或屏幕串口。
- 布局在 `connect()` 时读一次；插拔 F 区后调用 `refreshLayout()`。
- `getMacMode()`（`cmd 2/18`）在已测固件上必然超时。
- 写入可能被静默丢弃（`sendReport` 成功但值未变），关键写入用 `verify: true`。
- 按键测试期间不产生普通键入；断开前结束测试（`disconnect()` 已处理）。
- 屏幕尺寸、帧数上限、命令字是产品常量（`ProductInfo.screen`）。

---

## 14. 配置备份 / 恢复

### 14.1 JSON 配置备份 / 恢复

`captureKeyboardConfig()` 读取当前设置生成纯数据文档；`restoreKeyboardConfig()` 写回。两者都按差异写入，值相同的键不重发。

```ts
const config = await captureKeyboardConfig(kb);
const json = stringifyKeyboardConfig(config);       // 建议下载为 .json
const result = await restoreKeyboardConfig(kb, json);
console.log(result.remap?.written, result.colors, result.travel, result.features);
```

可靠性默认值（对应固件「确认写入但不生效 / 静默丢弃」）：

- `verifyRemap` 默认 **true**：每层写完等 `settleMs`（250ms）回读，只重写未写入的键一次；仍不一致抛 `TransportError`。
- `onRemapVerifyFailure` 默认 `'throw'`；`'warn'` 时把未采纳键汇总成 warning（`Remap writes were not adopted: layer 1: F11 (0x0B), …`）并继续写行程/特性。Wooting 导入用 `'warn'`（profile 可能含 Fn 层不接受的目标）。
- `verifyTravel` 默认 **true**：按官方节奏写完并 settle 后回读，丢写键重写一次，仍不一致记 warning（不抛错）。
- `verifyLight` 默认 **false**：回读 `cmd 19` 模式与 `cmd 20` 键色，丢写/未采纳的条目重写一次；设备未返回的键色（无对应灯位）记 warning，不中断还原。Wooting 导入在存在静态颜色时开启。
- `writeGapMs` 默认 **300**：批量 `cmd 35` 写入间隔。
- `featureGapMs` 默认 **500**：高级键 set 后、单独 cancel 后、每次 `cmd 47` 读前；`featureClearGapMs` 默认 **1000**（官方预清后 sleep(1000)，MPT 为 500；SDK 用保守值）：`cmd 47` 清除到写新 feature 之间。紧贴写入会被固件丢掉，也会让后续读排队超时。
- 备份时某层读不到（固件不支持、共享句柄瞬时超时）记 `warnings` 并跳过该层，其余层照常；恢复时文件里没有的层保持原样。

备份内容：

| 字段 | 内容 |
| --- | --- |
| `remap.layers` | 0 / 1 / 2 三层 `hardCode -> HID usage`（读不到的层缺失，见 `warnings`） |
| `light` | 模式、速度、方向、亮度、colorful、颜色 |
| `keyColors` | 每键颜色与亮度 |
| `travel` | 每键触发行程、释放行程、死区、快速触发 |
| `features` | RS / SOCD / MT / TGL / MPT / END / DKS 配置 |
| `misc` | Win 锁、灯光休眠 |
| `product` / `layout` / `firmwareVersion` | 来源设备信息；不含 SN / boardId |

默认恢复全部；`restoreLight`、`restoreKeyColors`、`restoreTravel`、`restoreFeatures`、`restoreMisc` 可单独跳过。`allowLayoutMismatch: true` 允许 65→79 恢复（重叠键生效，未知键计入 `warnings`）。

- 恢复前自动结束按键测试。
- 设备上不存在的 feature 会写入；多出来的默认清理（`clearExtraFeatures: false` 保留）。
- 写 feature 前先清除该键已有 feature（**即使 kind 相同**），等 `featureClearGapMs` 再写；清除前做可恢复性校验，DKS / 缺参数条目只记 `warnings`，不先清设备。
- 写后回读 feature 列表：未采纳的键「清理 + 重写」一轮，仍不生效记 `warnings`。
- **DKS 无法恢复**：SDK 无写命令；默认跳过并记 `warnings`，`onUnsupportedFeature: 'error'` 改为报错。
- 备份不含 SN / boardId；固件版本保留用于诊断。旧备份遗留的 `boardId` / `serialNumber` 解析时丢弃。

#### `layoutOverlapInfo(sourceLayout, targetLayout)`

```ts
function layoutOverlapInfo(
  sourceLayout: 'compact65' | 'extended79',
  targetLayout: 'compact65' | 'extended79',
): LayoutOverlapInfo
```

按 `hardCode` 集合计算重叠，返回 `{ sourceLayout, targetLayout, sharedKeys, skippedKeys }`：

- `sharedKeys`：两布局共有键数，跨布局恢复时写入；
- `skippedKeys`：源布局有、目标不认识的键数，跳过并计入 `warnings`。

纯数据计算，不连设备。配置还原（`allowLayoutMismatch: true`）与 Wooting 导入的「布局不一致」对话框都用它统计，保证口径一致。

### 14.2 Better ZetsuMeow Driver（油猴脚本）

- **Backup JSON**：连接键盘后下载当前设置；
- **Restore JSON**：选择备份文件后写回；
- **Import Wooting profile**：Wooting 导入是油猴包扩展（`packages/zmeow-userscript/src/wooting/`）：分享码取回、转成备份格式 JSON 后走 `restoreKeyboardConfig()`；布局不一致确认框同样生效。完整流程见 [TAP.md](TAP.md) §5。

脚本只调用 SDK，不直接 patch `navigator.hid` / `navigator.serial`。
