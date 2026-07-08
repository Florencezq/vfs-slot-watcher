# VFS Slot Watcher

一个用于 **VFS 意大利签证预约 slot 监测 + Telegram 通知** 的小工具。

它会打开一个真实的 Chromium 浏览器窗口。你自己登录 VFS、自己输入验证码；进入预约详情页后，程序会按固定间隔检查是否有可用 slot。如果发现可以进入下一步，它会立刻通过 Telegram 通知你，并打开付款/下一步页面，让你自己接手付款。

## 适合谁

- 不想一直手动盯着 `Slots Not Available` 页面的人
- 想用 Telegram 在手机上及时收到提醒的人
- 想自己掌控预约流程、不想把账号和护照信息交给代抢的人

## 这个工具会做什么

- 打开一个可见的 Chromium 浏览器窗口
- 等你手动登录 VFS、手动输入验证码
- 登录成功后，用当前页面的登录状态检查 slot
- 默认每 15 分钟检查一次
- 如果 VFS 后端要求等待更久，会按后端返回的时间等待
- 捕获浏览器弹窗内容，并发送 Telegram 通知
- 如果检测到可进入下一步，会打开 VFS payload/付款下一步页面

## 这个工具不会做什么

- 不会绕过验证码
- 不会破解或绕过 VFS 后端限制
- 不会高频刷接口
- 不会自动输入付款信息
- 不会自动付款
- 不会点击最终支付或确认按钮

请只用于你自己的预约流程，并遵守网站规则。

## 环境要求

- macOS、Windows 或 Linux
- Node.js 18 或以上
- Telegram 账号，用于手机通知

检查电脑是否已经安装 Node.js：

```bash
node --version
npm --version
```

如果没有安装，请去 [nodejs.org](https://nodejs.org/) 下载并安装。

## 安装项目

如果你已经把项目放到本地，进入项目目录后运行：

```bash
npm install
npx playwright install chromium
```

如果是从 GitHub 克隆：

```bash
git clone <your-private-repo-url>
cd vfs-slot-watcher
npm install
npx playwright install chromium
```

## 配置 Telegram 通知

Telegram 不是必须的，但强烈建议配置。否则你需要一直看电脑终端输出。

最简步骤：

1. 打开 Telegram，搜索 `@BotFather`
2. 发送 `/newbot`
3. 按提示创建一个 bot，拿到 bot token
4. 打开你创建的 bot，给它发一句 `hi`
5. 用下面命令查你的 chat id，把 `YOUR_TOKEN` 换成你的 bot token：

```bash
curl "https://api.telegram.org/botYOUR_TOKEN/getUpdates"
```

6. 在返回内容里找到：

```json
"chat": {
  "id": 123456789
}
```

这里的数字就是 `TELEGRAM_CHAT_ID`。

更详细的图文式步骤见：[docs/telegram.md](docs/telegram.md)。

## 创建 `.env`

复制配置模板：

```bash
cp .env.example .env
```

然后编辑 `.env`：

```bash
TELEGRAM_BOT_TOKEN=你的_bot_token
TELEGRAM_CHAT_ID=你的_chat_id
CHECK_INTERVAL_MINUTES=15
AUTO_OPEN_PAYLOAD=true
USER_DATA_DIR=.vfs-playwright-profile
```

重要：`.env` 里面有敏感信息，不要上传到 GitHub，不要截图发给别人。

## 启动监测

```bash
npm run watch:vfs
```

启动后会打开一个 Chromium 窗口。

你需要做的事：

1. 在打开的浏览器里登录 VFS
2. 手动输入验证码
3. 等页面进入预约详情页
4. 不要关闭浏览器和终端
5. 等 Telegram 通知

如果检测到 slot：

- 程序会发 Telegram 通知
- 如果 `AUTO_OPEN_PAYLOAD=true`，程序会打开 VFS 的付款/下一步页面
- 你自己接手完成付款或后续操作

## 防止电脑睡眠

如果电脑睡眠，监测会停止。macOS 可以运行：

```bash
caffeinate -dimsu
```

停止防睡眠：在对应终端里按 `Ctrl+C`。

Windows 用户请在系统设置里临时关闭自动睡眠。

## 配置项说明

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | 空 | Telegram bot token |
| `TELEGRAM_CHAT_ID` | 空 | Telegram 接收人的 chat id |
| `CHECK_INTERVAL_MINUTES` | `15` | 检查间隔，建议不要低于 15 |
| `AUTO_OPEN_PAYLOAD` | `true` | 检测到 slot 后是否自动打开下一步页面 |
| `USER_DATA_DIR` | `.vfs-playwright-profile` | 浏览器登录状态保存目录 |

## VFS 状态含义

程序会读取 VFS 后端返回的状态：

- `status=1`：可能有可用 slot；程序会通知你，并按配置打开下一步页面
- `status=2`：可能已经锁定过 slot；请手动检查浏览器
- `status=3`：`Slots Not Available`；没有号，继续等待
- `status=4`：后端要求等待；程序会按 `waittime` 等待

## 常见问题

### Telegram 收不到通知

- 确认你已经给 bot 发过消息，比如 `hi`
- 确认 `.env` 里的 `TELEGRAM_BOT_TOKEN` 正确
- 确认 `.env` 里的 `TELEGRAM_CHAT_ID` 正确
- 修改 `.env` 后要重新启动程序

### 程序又回到登录页

VFS 登录态可能过期了。请在打开的浏览器里重新登录。

### 打开付款页后程序停止了

这是正常的。进入付款/下一步页面后，需要你自己接手，程序不会继续自动操作。

### 一直显示 `Slots Not Available`

这表示当前没有可用 slot。程序会继续等待下一轮检查。

### 可以把间隔调得更短吗

不建议。VFS 页面本身提示点击后需要等待一段时间，后端也可能返回 `waittime`。建议保持 15 分钟或更长。

## 隐私与安全

不要提交这些内容到 GitHub：

- `.env`
- Telegram token
- 浏览器 profile
- VFS request/session id
- 护照号
- 邮箱和手机号
- 预约信或签证材料 PDF

本项目的 `.gitignore` 已经排除了常见敏感文件，但提交前仍建议运行：

```bash
git status --short
```

确认没有个人文件被加入。

## 开发检查

```bash
npm run check
```

## License

MIT
# vfs-slot-watcher
