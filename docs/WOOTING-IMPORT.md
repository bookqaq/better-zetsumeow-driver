# Wootility Web 配置导入

本文记录 **Better ZetsuMeow Driver** 从 Wootility Web profile 导入到 ZetsuMeow 键盘时的字段口径、支持范围与限制。实现位于 `packages/zmeow-userscript/src/wooting/`。

## 1. 数据流与 schema

Wootility Web v5.4.2 的分享 profile 先经 Wootility 自身迁移；当前页面 schema 为 **15**。

接受：裸 profile、`{ "data": profile }`、单元素数组、`{ "data": [profile] }`。多 profile 数组明确报错，不猜测。

| schema | 导入策略 |
| --- | --- |
| `> 15` | 拒绝，抛 `WootingProfileVersionError`；面板提示版本过新 |
| `9–15` | 按 §4 功能矩阵兼容 |
| `< 9` | 尽力导入，记录 legacy warning；不推测旧 remap / DKS 结构 |

## 2. 支持设备

| 型号 | `target.device` | Zetsu 目标布局 |
| --- | --- | --- |
| Wooting 60HE / 60HE AVR / 60HE+ / 60HE v2 | 4 / 5 / 9 / 11 | `compact65` |
| Wooting 80HE / 80HE+ | 10 / 12 | `extended79` |

不支持且不做重叠键部分迁移：Wooting One（0）、Two（1）、Two HE（3 / 6）、UwU（7 / 8）、Lekker 模块（2）、未知 device id。预检在设备写入之前，不支持型号不进入还原流程。

## 3. 字段口径

| 字段 | 说明 |
| --- | --- |
| `cfg.actuationPoint` | 全局触发点；v15 的 14-bit 原始值按 Wootility 的 0.1mm 显示网格取整 |
| `cfg.enableRapidTrigger` | 全局 RT 开关 |
| `cfg.rapidTriggerSensitivity` | KEY PRESS - ACTIVATE，映射 `travelDownMm` |
| `cfg.rapidTriggerSecondarySensitivity` | KEY RELEASE - DEACTIVATE，映射 `travelUpMm`；缺省回退主值 |
| `cfg.rapidTriggerStrictActuationRange` | 映射 `fastOutMm`：`true` → `pressMm`，`false` → 0 |
| `cfg.perKeyRapidTrigger` | 支持 `true` / `false` / `null` / `{ sensitivity, secondarySensitivity, strictActuationRange }`；`false` 显式关闭并优先于全局 |
| `analog.customActuations` | 逐键自定义触发点（保留 0.01mm）；无全局 `actPoint` 时只导入显式自定义键 |
| `rgb.kbdArray` | 静态逐键颜色；亮度 0..255 → 0..10 写入每个键，全局亮度固定 10 |
| `remap` | 按键重映射；固定导出 layer 0/1 |
| `akc` | SOCD / MT / TGL / Rappy Snappy；DKS 跳过 |

模拟量单位按 schema + 数值量级识别：`v0–v2` 8-bit `0..255 → 0..4mm`；`v3–v14` mm，其中 v9+ 的 14-bit 迁移设备按量级识别；`v15+` 固定为 14-bit 整数（`16383 = 4.0mm`）。v12 自定义触发值 `0.1mm` 步进，v14+ 直接用 mm。

v15 的 14-bit 全局触发点带逐键校准噪声；Wootility 显示为 0.1mm 网格，因此导入前先按 0.1mm 取整（如 `8224 → 2.0mm`）。逐键自定义触发点和 RT 灵敏度保留两位小数（如 `1670 → 0.41mm`、`642 → 0.16mm`）。分享码不含逐键校准范围，无法逐位还原内部原始值。

导入时 Zetsu 顶部/底部死区固定写 **0**，避免 0.1mm 触发点被默认 0.2mm 吞掉。

## 4. 功能迁移矩阵

| 功能 | 支持度 | 规则 / 限制 |
| --- | --- | --- |
| 基础层 remap | 完全 | 跳过恒等项；未知 keycode 或目标布局不存在的键记 warning |
| Fn / 第 2 层 remap | 部分 | 固定导入 layer 0/1；Zetsu 只有一个 Fn 层，layer 2（Fn2）及更多层忽略并记 warning |
| 静态逐键 RGB | 完全 | 只取 `rgb.kbdArray`；没有则不写设备灯效；全局亮度固定 10，亮度落在每个键上 |
| RGB effects / `rgb.layers` | 不可 / 部分 | 不导入动态效果和多层颜色，只取静态 `kbdArray`；记 warning |
| 触发点 / RT | 完全 | 0.1–4.0mm；方向口径见 §3；支持全局和 per-key |
| per-key RT | 完全 | `false`、`null`、布尔、v15 对象均兼容；`false` 优先于全局 |
| 自定义触发点 | 完全 | 支持 v12 的 0.1mm、v14 的 mm、v15 的 14-bit（`16383 = 4.0mm`） |
| SOCD | 完全 | mode 1 中立、2 第一键优先、3 第二键优先、4 后输入优先；`inputBothWhenBottomedOut` / `inputBothOnBottomOut` 映射 `bottom` |
| Rappy Snappy (RS) | 完全 | 第二键 + `bottom`；`socd` 模式无 Zetsu 等价，忽略 |
| Mod Tap (MT) | 完全 | `holdKey` / `tapKey` → usage；`holdDuration` → `tapMs` |
| Toggle (TGL) | 完全 | `toggleKey.keybind`（支持嵌套 `keybind.byte`）→ target usage |
| DKS | 不可 | SDK 无 DKS 写命令；不能等价成 MPT |
| MPT / END | N/A | Wootility share 格式无对应字段 |
| gamepad / lightbar | 不可 | Zetsu 无等价协议 / 设置 |
| tachyon / digital / tick rate | 不可 | Zetsu 无等价设置；记 warning |
| 媒体 / 音量 / 键盘亮度 | 完全 | 上/下一首、播放/暂停、停止、静音、音量± → Zetsu 多媒体键；键盘亮度± → Zetsu 亮度键 |
| 系统 / 浏览器功能 | 部分 | 媒体播放器、Email、计算器、我的电脑、网页搜索/主页/后退/刷新/书签可映射；网页前进、关机、睡眠、屏幕控制、Launchpad、显示器亮度± 无对应，记 warning |
| 配置切换 / Fn / 锁定 | 不可 | P1–P4、Mode、Cycle、Fn Lock、Key Lock、Fn 2/Fn 3 无 Zetsu 对应（只有一个 Fn 层），跳过并记 warning |
| 鼠标键（Wooting 1–5） | 不可 | Zetsu 有鼠标键目标，但 Wooting 5 个鼠标键语义未对齐，暂不映射 |
| profile 元数据 | 不可 | 只进 warning，不写设备 |

### 两键功能的键对规则

SOCD 与 RS 都是一对两键的功能：

- 同一无序键对（`A→B` 与 `B→A`）只导入一次；
- 一个键（源键或目标键）只能出现在一个同功能键对中；
- 自配对、重复对、与已有键对冲突的条目跳过并记 warning；
- SOCD 与 RS 使用独立键对集合。

## 5. 布局、层与还原

- 转换目标始终是设备原生布局；跨布局由 SDK restore 按 hardCode 过滤，并在面板弹确认框。
- 60HE 左上 `(1,0)` 是 Esc，而 `compact65` 没有 Escape 且没有 hardCode 0，该格按 key-code 语义跳过；不会改写成 Backquote。
- ISO / JIS 额外键没有 Zetsu cell 时跳过并 warning。
- 80HE 的 `PageUp` 在 Wooting `(1,16)`，映射到 `extended79` 的 hardCode 78；漏掉会导致该键无颜色/无重映射。
- AKC 不支持按层作用域；`akc.layer != 0` 跳过并 warning。
- `restoreOptions` 按 profile 内容决定：无静态键色时 `restoreLight` / `restoreKeyColors` 为 `false`；无高级键时 `restoreFeatures` 为 `false`；有颜色时 `verifyLight` 为 `true`；`clearExtraFeatures` 保持 `false`。
- `verifyLight` 在 remap/travel/features 写完后回读灯效模式与键色，丢写重写一次；设备未返回的键色（无灯位）记 warning，不中断还原。
- 导入路径带 `onRemapVerifyFailure: 'warn'`：某层重映射未被采纳（如 Fn 层拒绝媒体 usage）时还原不中断，警告与面板日志列出具体按键（名称 + `0x` hardCode），其余行程/键色照常写入。
- DEBUG 构建下载的中间 JSON 不带 `restoreOptions`；离线还原无静态颜色的 profile 时需显式关闭灯效写入。

## 6. 相关代码

- `src/wooting/profile.ts`：解析、版本守卫、设备预检、错误类型。
- `src/wooting/convert.ts`：share profile → 转换计划。
- `src/wooting/backup.ts`：转换计划 → SDK 备份文档与 `restoreOptions`。
- `src/wooting/share.ts`：分享码取数。
- `src/wooting/index.ts`：对外导出。
