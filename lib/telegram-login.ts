import crypto from 'crypto'

/**
 * Telegram bot orqali bir martalik kod bilan kirish.
 *
 * Oqim:
 *  1. Foydalanuvchi saytdagi "Telegram orqali kirish" tugmasini bosadi va botni ochadi.
 *  2. Botga /start yuboradi — bot 6 xonali bir martalik kod yaratib, javob qaytaradi.
 *  3. Foydalanuvchi kodni saytga kiritadi — /api/auth/telegram/code kodni tekshiradi
 *     va Telegram ID bo'yicha hisobni topadi yoki yaratadi.
 *
 * Bot yangilanishlarni long polling (getUpdates) orqali oladi, shuning uchun
 * webhook yoki qo'shimcha server sozlamasi kerak emas. Kodlar xotirada (globalThis)
 * saqlanadi va 5 daqiqada eskiradi.
 */

export const TELEGRAM_CODE_TTL_MS = 5 * 60 * 1000
const MAX_ACTIVE_CODES = 5000
const POLL_TIMEOUT_SEC = 25

export type TelegramLoginIdentity = {
  telegramId: string
  firstName: string
  lastName?: string
  username?: string
}

type CodeEntry = TelegramLoginIdentity & {
  code: string
  expiresAt: number
  issuedAt: number
}

type BotState = {
  codes: Map<string, CodeEntry>
  codeByUser: Map<string, string>
  running: boolean
  offset: number
  token: string
  lastWarnAt: number
  getToken?: () => Promise<string>
}

const globalForTgLogin = globalThis as unknown as { __swaplyTgLogin?: BotState }

function state(): BotState {
  if (!globalForTgLogin.__swaplyTgLogin) {
    globalForTgLogin.__swaplyTgLogin = {
      codes: new Map(),
      codeByUser: new Map(),
      running: false,
      offset: 0,
      token: '',
      lastWarnAt: 0,
    }
  }
  return globalForTgLogin.__swaplyTgLogin
}

function pruneExpired(now = Date.now()) {
  const s = state()
  for (const [code, entry] of s.codes) {
    if (entry.expiresAt <= now) {
      s.codes.delete(code)
      if (s.codeByUser.get(entry.telegramId) === code) s.codeByUser.delete(entry.telegramId)
    }
  }
}

/** Telegram foydalanuvchisi uchun yangi kod (yoki yaqinda berilgan amaldagi kod). */
export function issueTelegramLoginCode(identity: TelegramLoginIdentity): CodeEntry {
  const s = state()
  const now = Date.now()
  pruneExpired(now)

  const prevCode = s.codeByUser.get(identity.telegramId)
  if (prevCode) {
    const prev = s.codes.get(prevCode)
    // 30 soniya ichida qayta /start bosilsa — o'sha kodni qaytaramiz (spamdan himoya)
    if (prev && prev.expiresAt > now && now - prev.issuedAt < 30_000) return prev
    s.codes.delete(prevCode)
    s.codeByUser.delete(identity.telegramId)
  }

  if (s.codes.size >= MAX_ACTIVE_CODES) {
    const oldest = s.codes.keys().next().value
    if (oldest) {
      const e = s.codes.get(oldest)
      s.codes.delete(oldest)
      if (e) s.codeByUser.delete(e.telegramId)
    }
  }

  let code = ''
  do {
    code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
  } while (s.codes.has(code))

  const entry: CodeEntry = { ...identity, code, issuedAt: now, expiresAt: now + TELEGRAM_CODE_TTL_MS }
  s.codes.set(code, entry)
  s.codeByUser.set(identity.telegramId, code)
  return entry
}

/** Kodni tekshiradi va bir martalik ishlatib yuboradi. */
export function consumeTelegramLoginCode(rawCode: string): TelegramLoginIdentity | null {
  const code = String(rawCode || '').replace(/\D/g, '')
  if (code.length !== 6) return null
  const s = state()
  pruneExpired()
  const entry = s.codes.get(code)
  if (!entry) return null
  s.codes.delete(code)
  if (s.codeByUser.get(entry.telegramId) === code) s.codeByUser.delete(entry.telegramId)
  return {
    telegramId: entry.telegramId,
    firstName: entry.firstName,
    lastName: entry.lastName,
    username: entry.username,
  }
}

// ---------------- BOT (long polling) ----------------

type TgUser = { id: number; is_bot?: boolean; first_name?: string; last_name?: string; username?: string }
type TgMessage = { message_id: number; from?: TgUser; chat: { id: number; type: string }; text?: string }
type TgUpdate = { update_id: number; message?: TgMessage }

async function tgCall<T>(token: string, method: string, body: Record<string, unknown>, timeoutMs = 15_000) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const data = (await res.json().catch(() => null)) as { ok: boolean; result?: T; error_code?: number; description?: string } | null
  if (!data) throw new Error(`Telegram ${method}: HTTP ${res.status}`)
  return data
}

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

async function handleMessage(token: string, msg: TgMessage) {
  if (msg.chat.type !== 'private' || !msg.from || msg.from.is_bot) return
  const text = (msg.text || '').trim()
  const isCodeRequest = /^\/(start|code|kod|login)\b/i.test(text) || /^(kod|code)$/i.test(text)

  if (!isCodeRequest) {
    await tgCall(token, 'sendMessage', {
      chat_id: msg.chat.id,
      text: 'Swaply’ga kirish kodini olish uchun /start buyrug‘ini yuboring.',
    })
    return
  }

  const entry = issueTelegramLoginCode({
    telegramId: String(msg.from.id),
    firstName: msg.from.first_name || '',
    lastName: msg.from.last_name,
    username: msg.from.username,
  })
  const minutesLeft = Math.max(1, Math.round((entry.expiresAt - Date.now()) / 60_000))
  const name = escapeHtml(msg.from.first_name || 'do‘st')

  await tgCall(token, 'sendMessage', {
    chat_id: msg.chat.id,
    parse_mode: 'HTML',
    text:
      `Salom, ${name}! 👋\n\n` +
      `🔐 Swaply’ga kirish kodingiz:\n\n<code>${entry.code}</code>\n\n` +
      `Kodni saytdagi oynaga kiriting. Kod ${minutesLeft} daqiqa amal qiladi va faqat bir marta ishlaydi.\n\n` +
      `⚠️ Bu kodni hech kimga bermang. Swaply xodimlari uni hech qachon so‘ramaydi.`,
    reply_markup: {
      inline_keyboard: [[{ text: '📋 Kodni nusxalash', copy_text: { text: entry.code } }]],
    },
  })
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function warn(message: string) {
  const s = state()
  if (Date.now() - s.lastWarnAt > 10 * 60_000) {
    s.lastWarnAt = Date.now()
    console.warn(`[telegram-login] ${message}`)
  }
}

async function pollLoop() {
  const s = state()
  while (s.running) {
    let token = ''
    try {
      token = s.getToken ? (await s.getToken()).trim() : ''
    } catch {
      token = ''
    }

    if (!token) {
      await sleep(30_000)
      continue
    }
    if (token !== s.token) {
      s.token = token
      s.offset = 0
    }

    try {
      const data = await tgCall<TgUpdate[]>(
        token,
        'getUpdates',
        { offset: s.offset, timeout: POLL_TIMEOUT_SEC, allowed_updates: ['message'] },
        (POLL_TIMEOUT_SEC + 10) * 1000
      )
      if (!data.ok) {
        if (data.error_code === 409) {
          warn('Bot boshqa joyda ishlayapti (webhook yoki boshqa getUpdates). Kod bilan kirish ishlamaydi.')
        } else {
          warn(`getUpdates xatosi: ${data.error_code} ${data.description || ''}`)
        }
        await sleep(data.error_code === 401 ? 60_000 : 15_000)
        continue
      }
      for (const update of data.result || []) {
        s.offset = Math.max(s.offset, update.update_id + 1)
        if (update.message) {
          handleMessage(token, update.message).catch((err) =>
            console.error('[telegram-login] xabarni qayta ishlashda xatolik:', err)
          )
        }
      }
    } catch (err) {
      warn(`Telegram bilan ulanishda xatolik: ${err instanceof Error ? err.message : String(err)}`)
      await sleep(5_000)
    }
  }
}

/**
 * Botni ishga tushiradi (bir marta). getToken har siklda chaqiriladi, shuning uchun
 * Admin panelda token o'zgarsa, bot yangi token bilan ishlay boshlaydi.
 * TELEGRAM_BOT_POLLING=0 bo'lsa bot ishga tushmaydi (masalan, bot boshqa joyda ishlasa).
 */
export function startTelegramLoginBot(getToken: () => Promise<string>) {
  if (process.env.TELEGRAM_BOT_POLLING === '0') return
  const s = state()
  s.getToken = getToken
  if (s.running) return
  s.running = true
  pollLoop().catch((err) => {
    console.error('[telegram-login] bot to‘xtadi:', err)
    s.running = false
  })
}
