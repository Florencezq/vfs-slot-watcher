# Telegram Bot 配置教程

这份教程会带你拿到两个配置项：

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

有了这两个值，VFS Slot Watcher 才能在发现 slot 时给你的 Telegram 发消息。

## 第一步：创建 Telegram Bot

1. 打开 Telegram
2. 搜索 `@BotFather`
3. 点进去后发送：

```text
/newbot
```

4. BotFather 会让你输入 bot 的名字，可以随便取，比如：

```text
VFS Slot Watcher
```

5. 然后它会让你输入 bot 的 username。这个 username 必须以 `bot` 结尾，比如：

```text
my_vfs_slot_watcher_bot
```

6. 创建成功后，BotFather 会给你一串 token。

token 大概长这样：

```text
1234567890:AAxxxxxxxxxxxxxxxxxxxxxxxx
```

这个就是 `TELEGRAM_BOT_TOKEN`。

注意：token 等于这个 bot 的钥匙，不要发给别人，不要截图公开。

## 第二步：给你的 Bot 发消息

打开刚刚创建的 bot，给它发一句：

```text
hi
```

这一步很重要。你不先给 bot 发消息，它通常不能主动给你发通知。

## 第三步：查询 Chat ID

打开终端，把下面命令里的 `YOUR_TOKEN` 换成你的 bot token：

```bash
curl "https://api.telegram.org/botYOUR_TOKEN/getUpdates"
```

你会看到一段 JSON。找里面的 `chat`：

```json
"chat": {
  "id": 123456789,
  "type": "private",
  "first_name": "YourName"
}
```

这里的数字就是你的 `TELEGRAM_CHAT_ID`。

## 第四步：写入 `.env`

回到项目目录，复制配置模板：

```bash
cp .env.example .env
```

打开 `.env`，填入：

```bash
TELEGRAM_BOT_TOKEN=你的_bot_token
TELEGRAM_CHAT_ID=你的_chat_id
```

保存后重新启动 watcher：

```bash
npm run watch:vfs
```

启动时如果看到：

```text
Telegram notifications enabled.
```

说明 Telegram 配置已经被识别。

## 常见问题

### `getUpdates` 返回空数组

通常是因为你还没有给 bot 发消息。

请打开你的 bot，发送：

```text
hi
```

然后等几秒，再运行一次 `getUpdates`。

### 我找不到 `chat.id`

确认返回内容里有没有 `message`。如果没有，说明 bot 还没有收到你的消息。

### Telegram 还是收不到通知

检查这几项：

- `.env` 是否在项目根目录
- token 是否复制完整
- chat id 是否只填数字
- token 和 chat id 前后有没有多余空格
- 修改 `.env` 后有没有重新启动程序

### 可以发到群里吗

可以，但步骤略不同：

1. 把 bot 拉进群
2. 在群里发一条消息
3. 再运行 `getUpdates`
4. 找群聊对应的 `chat.id`

群聊的 `chat.id` 可能是负数，这是正常的。
