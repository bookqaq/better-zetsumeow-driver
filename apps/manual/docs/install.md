# 安装

## 系统要求

| 项目 | 要求 |
| --- | --- |
| 浏览器 | 桌面版 Chrome / Edge（需要 WebHID 与 Web Serial） |
| 用户脚本管理器 | Tampermonkey，建议最新版 |
| 驱动页面 | `https://driver.zetsumeow.com/` |
| 网络 | 安装脚本和检查更新需要访问 GitHub 或 npm CDN |
| 不支持 | Firefox、Safari、移动端浏览器；`file://` 页面 |

::: info 为什么只支持桌面 Chromium
键盘走 WebHID、屏幕走 Web Serial，目前只有桌面 Chromium 内核完整支持这两类连接。
:::

## 安装脚本

发布版只匹配 `https://driver.zetsumeow.com/`。先安装 [Tampermonkey](https://www.tampermonkey.net/) 并启用。

### 方式一：npm CDN 直链（推荐）

https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.user.js

Tampermonkey 会接管安装；该地址也用于自动更新（见[更新](/update)）。

### 方式二：GitHub Releases

1. 打开[最新 Release](https://github.com/bookqaq/better-zetsumeow-driver/releases/latest)，下载 `better-zmeow-driver.user.js`。
2. 把 `.user.js` 拖进浏览器、打开其 URL，或在 Tampermonkey 新建脚本粘贴内容。
3. 在安装页确认名称 **Better ZetsuMeow Driver** 与版本号，点击安装。

## 权限说明

| 权限 | 用途 |
| --- | --- |
| `GM_xmlhttpRequest` / `GM.xmlHttpRequest` | 获取 Wooting 分享码对应的 profile，不受驱动页 CORS 限制 |
| `unsafeWindow` | 把 tap 注入官方驱动所在页面，观察 WebHID / Web Serial 调用 |
| `@connect api.wooting.io` | 仅允许访问 Wooting 分享接口 |
| `@sandbox JavaScript` | 让 tap 与脚本权限在受控沙箱中协作 |

首次使用分享码时 Tampermonkey 可能询问是否允许访问 `api.wooting.io`，选择允许。脚本不申请其他网站权限，也不后台常驻。

::: tip Tampermonkey MV3
在扩展设置中开启 **Allow User Scripts**，并把 Content Script API 设为 **UserScripts API Dynamic**，否则脚本可能无法在 `document-start` 注入。
:::

## 第一次运行

1. 打开 `https://driver.zetsumeow.com/`，右下角出现 **Better ZetsuMeow Driver** 面板。
2. 按官方流程连接键盘并授权 HID。
3. 状态显示 **已连接** 或 **通过 tap 代理连接** 即正常，可使用备份、还原和导入。
4. 需要改语言时打开 **设置** 页签选择简体中文 / English。

<img src="/screenshots/install-settings-language.png" width="362" alt="面板设置页签：语言下拉框（简体中文 / English）与提示文案" />

*设置页签的语言下拉框。*

打开 **主面板** 页签可看到连接状态、页面指纹、帧数和 SDK 状态，字段含义见[界面说明](/panel)。

<img src="/screenshots/install-panel-first-run.png" width="362" alt="连接键盘后的主面板" />

*连接键盘后的主面板。本例页面资源与脚本基线不一致，状态为「通过 tap 代理连接」。*

## 验证安装

| 检查项 | 期望结果 |
| --- | --- |
| Tampermonkey 脚本列表 | 名称为 **Better ZetsuMeow Driver**，版本与 Release 一致 |
| 驱动页右下角 | 出现同名面板，可展开 / 收起 |
| 主面板状态 | **已连接** 或 **通过 tap 代理连接**，两者均正常 |
| 操作日志 | 连接后有状态变化记录，正常操作无红色错误 |
| 备份 | 点击 **备份** 后下载 `zmeow-config-<时间戳>.json` |

::: tip 先做一次空备份
即使暂时不改配置，也建议先点一次 **备份** 验证读取链路；文件可以保留或丢弃，内容见[备份配置](/backup)。
:::

## 发布版与调试版

Release / npm CDN 安装的是 **release 构建**：

- **备份** 一步完成：读取后立即下载 JSON；
- **还原** 先打开选择文件 + 确认对话框，取消不写入；
- 不显示「连接键盘 / 连接屏幕 / 断开连接」按钮，设备连接由官方驱动页负责。

调试构建仅用于本地开发和模拟器，额外提供连接按钮和两步式备份/还原，不建议日常使用。见仓库 `AGENTS.md` 与 `apps/simulator/README.md`。

## 卸载

1. 在 Tampermonkey 脚本列表中删除 **Better ZetsuMeow Driver**。
2. 刷新驱动页。脚本不会修改官方驱动文件。

脚本只在驱动页 `localStorage` 保存语言（`zmeow-tap.locale`）。卸载不会改变键盘配置；恢复出厂请用官方驱动。

## 下一步

- [界面说明](/panel)
- [备份配置](/backup)
- [导入 Wooting 配置](/wooting)
