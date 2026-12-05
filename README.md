# Better ZetsuMeow Driver

为 ZetsuMeow 网页驱动补上配置备份/恢复、Wooting profile 导入和状态面板；以 Tampermonkey 用户脚本运行，不修改官方驱动文件。

> 与 ZetsuMeow、Wooting Team 无隶属关系，详见[免责声明](#免责声明)。本项目以人工测试驱动开发，不对代码质量作保证。

## 功能

- **增强面板**：驱动页右下角显示连接状态、固件版本、页面指纹与操作日志。
- **代理连接**：观察官方驱动已建立的 WebHID / Web Serial 连接，不抢占设备；面板显示“通过 tap 代理连接”时备份、还原、导入均可正常使用。
- **配置备份 / 恢复**：重映射、灯效、单键颜色、行程、快速触发、高级键与杂项设置导出为 JSON；恢复时校验文件、逐项回读，丢写自动重试一次。
- **Wooting profile 导入**：分享码导入 60HE / 80HE 家族；不支持型号在写入前中止。
- **布局不一致保护**：备份布局与设备不一致时需确认，取消不写入。
- **中英文界面**：语言选择保存在浏览器。
- 备份需手动执行；恢复和导入都不会自动备份设备现有配置。

## 安装

要求：桌面版 Chrome / Edge（WebHID + Web Serial）、Tampermonkey；页面为 `https://driver.zetsumeow.com/`。不支持 Firefox / Safari / 移动端。

推荐从 jsDelivr 安装（自动更新同址）：
`https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.user.js`
无法访问时，从本仓库 **Releases** 下载 `better-zmeow-driver.user.js`，拖入浏览器或粘贴到 Tampermonkey 新建脚本。

1. 确认安装。脚本需要 `GM_xmlhttpRequest` / `unsafeWindow`；首次导入 Wooting 分享码时按需允许访问 `api.wooting.io`。
2. 打开驱动页并按官方流程连接键盘，右下角出现 **Better ZetsuMeow Driver** 面板。

> Tampermonkey MV3 需开启 **Allow User Scripts**，把 Content Script API 设为 **UserScripts API Dynamic**。

> 发布版只匹配 `https://driver.zetsumeow.com/`；`localhost` / `127.0.0.1` 仅用于本地调试构建。

> 发布版隐藏“连接键盘 / 连接屏幕 / 断开连接”按钮，设备连接由官方驱动页负责。

## 使用

| 操作 | 说明 |
| --- | --- |
| **备份** | 读取当前配置并下载 JSON。恢复或导入前建议先备份。 |
| **还原** | 选择备份 JSON，确认后写回；取消不写入。 |
| **Import Wooting profile** | 输入分享码，导入基础层 + 第一层 Fn（layer 0/1），走与还原相同的写入流程；完成后询问是否刷新页面。 |
| **设置** | 切换简体中文 / English，选择持久化。 |
| **状态与日志** | 连接状态、固件版本、页面指纹、进度与警告。 |

- 同一时间只让一个页面或程序持有键盘 HID / 屏幕串口。
- “通过 tap 代理连接”是正常工作状态；设备无响应时先在官方页断开再重连。
- 写入类操作必须由用户点击触发。

## 更新

发布版带 `@downloadURL` / `@updateURL`，Tampermonkey 会通过 npm CDN（默认 jsDelivr）检查更新。手动更新：从 **Releases** 下载最新脚本，在 Tampermonkey 中替换或重装；出现两个同名条目时删除旧条目。更新前建议先备份。旧版本文件名可能是 `zmeow-driver-tap.user.js`，升级后确认旧脚本已移除。

## 开发

Node ≥ 22.18、pnpm 11.24、TypeScript 5.9、最新桌面 Chromium。

- 先读 [AGENTS.md](AGENTS.md)（结构、约定、测试与真机验证流程）。
- 细节文档：[SDK](docs/SDK.md)、[Tap](docs/TAP.md)、[Wooting 导入](docs/WOOTING-IMPORT.md)、[协议](docs/PROTOCOL.md)、[发布](docs/RELEASE.md)；用户手册见 [apps/manual/README.md](apps/manual/README.md)。
- `pnpm install && pnpm check`；行为改动需补测试；涉及写入、协议或导入的 PR 请注明验证环境（浏览器、固件版本、布局）。
- 提交 issue 请附脚本版本、浏览器版本、键盘型号/固件、复现步骤与日志；勿粘贴 SN、分享码等敏感信息。
- PR 描述请简洁、面向人类，不要长篇大论或过度 AI 语气。

## 免责声明

- 独立第三方项目，与 ZetsuMeow、Wooting Team 及其关联公司无隶属或授权关系。
- 按“现状”提供，不对适用性、稳定性、兼容性或数据完整性作担保。
- 写入会改变按键映射、灯效、行程、快速触发、高级键等设置；请先备份并自担风险。
- Wooting 分享码会发送到 Wootility 官方接口，受其服务条款约束。
- 备份包含按键、灯效、行程等设置和固件版本，不含 SN / boardId；仍请妥善保管。
- 作者与贡献者不对使用造成的设备异常、配置或数据丢失承担责任；关键配置请优先使用官方驱动。

## 许可证

[MIT](LICENSE)
