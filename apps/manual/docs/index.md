---
layout: home

hero:
  name: Better ZetsuMeow Driver
  text: 赋能次元
  tagline: 为 ZetsuMeow 网页驱动补上配置备份 / 还原，并支持 Wooting 配置导入。
  image:
    src: /screenshots/home-panel-overview.png
    alt: home-panel-overview
  actions:
    - theme: brand
      text: 快速开始
      link: /install
    - theme: alt
      text: 界面说明
      link: /panel
    - theme: alt
      text: GitHub
      link: https://github.com/bookqaq/better-zetsumeow-driver

features:
  - title: 配置备份 / 还原
    details: 将重映射、灯效、单键颜色、行程、快速触发、高级键和杂项导出为 JSON；还原时逐项写入并回读校验，丢写自动重试一次。
  - title: Wooting profile 导入
    details: 用分享码把 Wootility 的 60HE / 80HE 配置迁移到 ZetsuMeow 键盘，固定导入基础层和第一层 Fn，不支持的功能写入日志。
  - title: 不抢占设备
    details: 观察官方驱动已建立的 WebHID / Web Serial 连接，不修改官方驱动文件，也不接管设备连接。
  - title: 写入保护
    details: 写入期间切换安全视图并隔离回包；布局不一致必须确认，取消不会写入任何内容。
---

## 这是什么

**Better ZetsuMeow Driver** 是运行在 Tampermonkey 中的用户脚本，配合
[ZetsuMeow 网页驱动](https://driver.zetsumeow.com/) 使用。它通过页面 tap 观察官方驱动已建立的 WebHID / Web Serial 连接，在驱动页右下角提供独立面板，用来：

- 备份当前键盘配置，或把之前导出的配置写回设备；
- 用 Wooting 分享码导入 60HE / 80HE 的 profile；
- 查看连接状态、页面指纹、帧数与操作日志。

脚本不修改官方驱动文件，也不替代官方驱动；键盘连接、断开和日常设置仍由官方页面负责。

::: warning 使用前请先备份
还原和 Wooting 导入会直接改写设备配置，且**不会自动备份**当前配置。第一次操作前请先在面板点一次 **备份**，把 JSON 保存到本地。
:::

## 版本与兼容性

| 项目 | 当前值 |
| --- | --- |
| 用户脚本版本 | <Version /> |
| 内置 SDK | <Version kind="sdk" /> |
| 驱动页面 | `https://driver.zetsumeow.com/` |
| 键盘布局 | `compact65`（65 键）/ `extended79`（79 键） |
| 已测固件基线 | `1.1.1` |
| 浏览器 | 桌面版 Chrome / Edge（需要 WebHID 与 Web Serial） |
| 许可证 | MIT |

`1.1.1` 是真机测试基线。其他固件通常可用；页面指纹或固件版本不在基线内时状态显示为
「通过 tap 代理连接」，这是正常工作模式，功能不受影响。协议回包无法解析时状态变为
「已禁用」，见[已知限制](/limits)。

## 快速开始

1. **安装脚本**：在 Tampermonkey 中安装最新版 `better-zmeow-driver.user.js`，确认所需权限。见[安装](/install)。
2. **连接键盘**：打开 `https://driver.zetsumeow.com/`，按官方流程连接键盘；右下角出现 **Better ZetsuMeow Driver** 面板。
3. **先备份再写入**：点击 **备份** 保存 JSON，之后再用**还原**或**导入 Wooting 配置**。见[备份配置](/backup)、[还原配置](/restore)、[导入 Wooting 配置](/wooting)。

## 阅读路径

| 你想…… | 从这里开始 |
| --- | --- |
| 第一次安装、确认脚本正常工作 | [安装](/install) |
| 看懂面板上的状态、指纹和日志 | [界面说明](/panel) |
| 保存一份当前配置 | [备份配置](/backup) |
| 把备份写回键盘 | [还原配置](/restore) |
| 从 Wootility 迁移 profile | [导入 Wooting 配置](/wooting) |
| 更新脚本 | [更新](/update) |
| 遇到报错、设备无响应 | [常见问题](/faq) |
| 了解能力边界和数据安全 | [已知限制](/limits)、[数据与隐私](/privacy) |

## 免责声明

- 本项目是独立第三方开源项目，与 ZetsuMeow、Wooting Team 及其关联公司无隶属或授权关系。
- 按「现状」提供，不对适用性、稳定性、兼容性或数据完整性作任何担保。
- 配置写入可能改变按键映射、灯效、行程、快速触发和高级键设置。请先备份并自行承担风险。

完整数据处理方式与免责条款见[数据与隐私](/privacy)。
