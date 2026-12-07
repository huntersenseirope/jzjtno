> 📊 **free trading signals — daily picks** · [daily picks](https://194-242-56-10.sslip.io/m/gh)

# 🤖 BotMAX — add your bot to **MAX**

Run your **OpenClaw** / **Hermes** / any **Telegram bot** in the **MAX** messenger
(formerly VK Messenger) with **one command**:

```bash
curl -fsSL https://raw.githubusercontent.com/DemoMY/BotMAX/main/install.sh | bash
```

BotMAX is a tiny daemon **with no external dependencies** that implements the
**Telegram Bot API** on top of the official **MAX Bot API**. Your agent still
speaks Telegram — BotMAX translates everything itself (text, media, inline keyboards,
callbacks, command menu) into MAX.

```
┌──────────────────┐   Telegram Bot API   ┌─────────────────────┐   MAX Bot API    ┌──────────────────┐
│  OpenClaw /  │◄──────────────────►│  BotMAX daemon   │◄──────────────────►│  MAX messenger  │
│  Hermes / grammY│   http://127.0.0.1:18790   │  (этот репозиторий)  │   platform-api2   │  (твой телефон) │
└──────────────────┘                    └─────────────────────┘          └──────────────────┘
```

---

## ✨ Features

- **One-command install** — downloads, asks for the MAX token, validates it
  live, starts a per-user `systemd` service, and **automatically configures
  OpenClaw** if it is found.
- **Zero npm dependencies** — only built-in Node.js ≥ 18 modules.
- **Real MAX Bot API** (official, documented at dev.max.ru): text,
  media (photo / video / audio / files), **inline keyboards**, **callback buttons**,
  **command menu** (`setMyCommands`), editing and deleting messages.
- **Forwards are expanded**: the original text arrives as `[Forwarded from X]`,
  and attachments (images/screenshots) from the forwarded message come through as photo/document.
- **Voice messages** map to `msg.voice`, with transcription included in `caption`
  (`[voice: …]`) — the agent doesn’t need a separate whisper.
- **Live status** (optional, `BOTMAX_PLACEHOLDER=1`): in DMs, a temporary
  “⏳ processing…” message is sent and removed on the bot’s first response or by TTL.
- **Save inbound images** (optional, `BOTMAX_SAVE_INBOUND=1`): photos and
  screenshots are placed in `BOTMAX_INBOUND_DIR` for view-image tools.
- **Loopback only by default** (`127.0.0.1`) — the token never leaves the machine.
- **No system TLS trust required** — the root CA certificate of the Ministry of
  Digital Development (Mintsifry) is bundled and used only by the daemon via `NODE_EXTRA_CA_CERTS`.
- **Production-grade out of the box**: `/healthz`, graceful shutdown, atomic
  state saving, 20 integration tests + CI on every push.

---

## 🚀 Quick start (OpenClaw)

```bash
curl -fsSL https://raw.githubusercontent.com/DemoMY/BotMAX/main/install.sh | bash
```

The installer:

1. downloads BotMAX to `~/.local/share/botmax/`,
2. asks for the **MAX bot token** (get it at: [business.max.ru/self](https://business.max.ru/self)
   → Chat bots → Settings, or from the **“MAX for Business”** bot with the **Get token** command),
3. starts `botmax.service` on `127.0.0.1:18790` and validates the token through a
   real `GET /me`,
4. if it finds `~/.openclaw/openclaw.json`: **makes a backup**, sets
   `channels.telegram` (`apiRoot=http://127.0.0.1:18790`, `botToken=9:botmax`)
   and restarts `openclaw-gateway.service`,
5. prints a verification checklist.

> Already have a real Telegram bot set up in OpenClaw? The installer **will not
> overwrite** it. To point OpenClaw at BotMAX, rerun the installation with
> `BOTMAX_FORCE=1`.

**Check in the MAX app:**
1. open your bot, send any message — the agent replies;
2. enter `/commands` — a list of commands with inline buttons will be sent;
3. нажми кнопку — сообщение отредактируется на месте.

---

## 🧩 Ручная настройка / Hermes / любой Bot API-клиент

Hermes и другие агенты используют собственный мессенджер-стек — BotMAX
является *просто Telegram Bot API сервером*, поэтому его можно подключить везде,
где можно переопределить endpoint Bot API:

```bash
# 1) установить без авто-настройки OpenClaw (пропустит шаг с агентом):
#    просто запусти установщик — если ~/.openclaw нет, он это пропустит.

# 2) запуск вручную (без systemd — Docker, контейнеры, macOS, Windows):
npm i -g .  # или: node bridge.js
BOTMAX_BOT_TOKEN=твой_токен node bridge.js

# 3) укажи агенту:
#    apiRoot  = http://127.0.0.1:18790
#    botToken = 9:botmax   (любая непустая строка, которую примет бот)
```

Для агентов на `grammY` это drop-in `apiRoot`. Для OpenClaw то же самое вручную —
поле `channels.telegram` в `~/.openclaw/openclaw.json`:

```jsonc
{
  "channels": {
    "telegram": {
      "enabled": true,
      "apiRoot": "http://127.0.0.1:18790",
      "botToken": "9:botmax",
      "dmPolicy": "allowlist"
    }
  }
}
```

---

## 🔧 Конфигурация

| Переменная | По умолчанию | Что делает |
| --- | --- | --- |
| `BOTMAX_BOT_TOKEN` | — | MAX-токен бота (обязателен) |
| `BOTMAX_HOST` | `127.0.0.1` | адрес прослушивания (только loopback — меняй с осторожностью) |
| `BOTMAX_PORT` | `18790` | порт Telegram-Bot-API |
| `BOTMAX_UPSTREAM` | `https://platform-api2.max.ru` | базовый URL MAX API |
| `BOTMAX_STATE` | `~/.config/botmax/state.json` | хранение маркера long-poll |
| `BOTMAX_INSECURE` | выкл | разрешить http-апстрим (только для тестов — не для прода) |
| `NODE_EXTRA_CA_CERTS` | задаёт установщик | путь к `certs/russian-trusted-root-ca.pem` |
| `BOTMAX_PLACEHOLDER` | выкл | `1` = слать временное «⏳ обрабатываю…» в DM, пока бот работает |
| `BOTMAX_PLACEHOLDER_TEXT` | `⏳ обрабатываю…` | текст placeholder-сообщения |
| `BOTMAX_PLACEHOLDER_DELAY` | `600` | мс до отправки placeholder |
| `BOTMAX_PLACEHOLDER_TTL` | `120000` | мс тишины, после чего placeholder удаляется |
| `BOTMAX_SAVE_INBOUND` | выкл | `1` = сохранять входящие картинки/скриншоты на диск |
| `BOTMAX_INBOUND_DIR` | `~/.local/state/botmax/inbound` | куда сохранять входящие картинки |

> У каждой `BOTMAX_*` есть псевдоним `MAX_BRIDGE_*` (прежнее имя проекта):
> `MAX_BRIDGE_PLACEHOLDER`, `MAX_BRIDGE_SAVE_INBOUND` и т.д. работают точно так же.

Флаги/переменные `install.sh`: `BOTMAX_BOT_TOKEN` (не-интерактивный режим),
`BOTMAX_PORT`, `BOTMAX_FORCE=1`, `BOTMAX_INSTALL_DIR`.

---

## 🛠 Разработка

```bash
npm test          # 20 интеграционных тестов (самодостаточные, против фейкового MAX)
node bridge.js    # запуск вручную (нужен BOTMAX_BOT_TOKEN)
```

---

## 🔒 Модель безопасности

- слушает только `127.0.0.1` — мост это **локальный** сервис для твоего агента;
- MAX-токен хранится в `~/.config/botmax/env` (`chmod 600`);
- TLS к MAX — с приложенным **корневым УЦ Минцифры России**
  (SHA-256 `D2:6D:2D:02:31:B7:C3:9F:92:CC:73:85:12:BA:54:10:35:19:E4:40:5D:68:B5:BD:70:3E:97:88:CA:8E:CF:31`,
  взят с gu-st.ru). Ставить сертификат в систему не нужно;
- скачивание медиа по не-HTTPS-URL по умолчанию запрещено.

*MAX — товарный знак владельца. Проект неофициальный и не аффилирован с ним.*

---

## 📄 Лицензия

MIT — см. [LICENSE](LICENSE).

---

### 📡 Daily signals

- free trading signals — daily picks → https://194-242-56-10.sslip.io/m/gh
- [Get the picks →](https://194-242-56-10.sslip.io/m/gh)
