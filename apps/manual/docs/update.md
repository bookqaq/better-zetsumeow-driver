# 更新

当前手册对应脚本版本：<Version />。

## 自动更新

发布版 metadata 带自动更新地址：

```text
@downloadURL  https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.user.js
@updateURL    https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.meta.js
```

Tampermonkey 定期读取 `@updateURL`，比较 `@version` 后提示，再从 `@downloadURL` 下载。看到提示确认即可。

## 手动更新

1. 先在面板里[备份配置](/backup)。
2. 打开[最新 Release](https://github.com/bookqaq/better-zetsumeow-driver/releases/latest)，下载新的 `better-zmeow-driver.user.js`。
3. 在 Tampermonkey 中打开已安装脚本，用新内容替换；或重新安装该文件。
4. 脚本列表出现两个 **Better ZetsuMeow Driver** 时，删除旧条目。
5. 重新打开驱动页并连接键盘，确认面板正常、版本号正确。

也可直接使用 npm CDN：

```text
https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver/better-zmeow-driver.user.js
```

## 查看当前版本

在 Tampermonkey 脚本列表或详情中查看 `@version`。面板不显示脚本版本，只显示内置 SDK 是否可用。

## 更新地址

更新地址写在**已安装的脚本**里。更换地址后旧安装仍访问旧地址，需要用新地址重装或发布包含新地址的版本。默认固定 jsDelivr：

| 服务 | 更新基址 |
| --- | --- |
| jsDelivr | `https://cdn.jsdelivr.net/npm/@bookqaq/better-zmeow-driver` |

仅在自建静态目录时才需要覆盖。

## 更新后检查

| 检查项 | 期望 |
| --- | --- |
| Tampermonkey 版本 | 与最新 Release 一致 |
| 面板出现 | 打开驱动页后右下角正常显示 |
| 连接状态 | **已连接** 或 **通过 tap 代理连接**，均正常 |
| 备份 / 还原 | 各做一次最小验证；写入后检查 `警告` 行 |
| 语言设置 | 语言选择仍生效 |

## 更新失败或回滚

- **自动更新未触发**：在 Tampermonkey 手动「检查更新」，或按上面的步骤手动安装。
- **CDN 404 / 仍是旧版**：确认 npm 已发布；jsDelivr 有缓存，可等待或从 GitHub Release 手动安装。
- **新版本有问题**：从 Releases 重装上一个可用版本；不要复用或覆盖已发布 tag。
- **回退后仍提示更新**：自动更新跟随 npm `latest`，可临时关闭该脚本的自动更新或等待修复版。

旧版本文件名可能是 `zmeow-driver-tap.user.js`。升级后确认旧脚本已替换或移除，避免两个脚本同时注入。

## 下一步

- [安装](/install)
- [常见问题](/faq)
