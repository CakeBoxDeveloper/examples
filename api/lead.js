/* ════════════════════════════════════════════════════════════════
   /api/lead — приём заявок и отправка в Telegram-бота.
   Vercel Serverless Function (Node.js 18+, глобальный fetch).

   Переменные окружения (Vercel → Settings → Environment Variables):
     TELEGRAM_BOT_TOKEN   токен от @BotFather                (обязательно)
     TELEGRAM_CHAT_ID     id чата/группы/канала куда слать   (обязательно)
     TELEGRAM_THREAD_ID   id темы (если форум-группа)        (по желанию)
     TIMEZONE             напр. Europe/Kyiv, по умолчанию UTC (по желанию)
     ALLOWED_ORIGINS      через запятую, напр.               (по желанию)
                          https://example.com,https://www.example.com
════════════════════════════════════════════════════════════════ */
const { validate } = require('../lib/validate');

const TYPE_LABELS = {
  web: 'Веб-сайт', uiux: 'UI/UX', branding: 'Брендинг',
  ad: 'Реклама', print: 'Полиграфия', motion: 'Моушн',
  video: 'Видео', '3d': '3D', bots: 'Боты', miniapp: 'Mini Apps'
};
const CHANNEL_LABELS = { telegram: 'Telegram', whatsapp: 'WhatsApp', viber: 'Viber', email: 'Email' };

/* ── простой лимит по IP (в памяти тёплого инстанса; см. README) ── */
const HITS = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;
function limited(ip) {
  const now = Date.now();
  const list = (HITS.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_HITS) { HITS.set(ip, list); return true; }
  list.push(now);
  HITS.set(ip, list);
  if (HITS.size > 5000) {            // чтобы Map не росла бесконечно
    for (const [k, v] of HITS) if (!v.some((t) => now - t < WINDOW_MS)) HITS.delete(k);
  }
  return false;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function contactLink(channel, value) {
  if (channel === 'telegram') return `<a href="https://t.me/${esc(value.slice(1))}">${esc(value)}</a>`;
  if (channel === 'whatsapp') return `<a href="https://wa.me/${esc(value.replace(/^\+/, ''))}">${esc(value)}</a>`;
  if (channel === 'email')    return `<a href="mailto:${esc(value)}">${esc(value)}</a>`;
  return esc(value);
}

function buildMessage(kind, data, meta) {
  const lines = [];
  const contactsText = Array.isArray(data.contacts) && data.contacts.length
    ? data.contacts.map((c) => `${esc(CHANNEL_LABELS[c.channel] || c.channel)}: ${contactLink(c.channel, c.value)}`).join('\n')
    : `${esc(CHANNEL_LABELS[data.channel] || data.channel)} — ${contactLink(data.channel, data.contact)}`;

  if (kind === 'order') {
    lines.push('🆕 <b>Новая заявка</b>');
    lines.push('');
    lines.push(`<b>Тип:</b> ${data.types.map((t) => esc(TYPE_LABELS[t] || t)).join(', ')}`);
    lines.push(`<b>Задача:</b> ${esc(data.task)}`);
    lines.push(`<b>Контакты:</b>\n${contactsText}`);
    if (data.comment) lines.push(`<b>Комментарий:</b>\n${esc(data.comment)}`);
  } else {
    lines.push('💬 <b>Обратная связь</b>');
    lines.push('');
    lines.push(`<b>Контакты:</b>\n${contactsText}`);
    lines.push(`<b>Сообщение:</b>\n${esc(data.message)}`);
  }
  lines.push('');
  lines.push(`<i>${esc(meta)}</i>`);
  let text = lines.join('\n');
  if (text.length > 4000) text = text.slice(0, 3990) + '…';   // лимит Telegram 4096
  return text;
}

function sameOriginOk(req) {
  const origin = req.headers.origin;
  if (!origin) return true;                          // curl / серверные вызовы
  const allowed = (process.env.ALLOWED_ORIGINS || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (allowed.length) return allowed.includes(origin);
  try { return new URL(origin).host === req.headers.host; } catch (e) { return false; }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method' });
  }
  if (!sameOriginOk(req)) return res.status(403).json({ ok: false, error: 'origin' });

  const token  = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('[lead] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID не заданы');
    return res.status(500).json({ ok: false, error: 'config' });
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ ok: false, error: 'rate' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, error: 'body' });

  // honeypot: боты заполняют скрытое поле — делаем вид, что всё ок
  if (typeof body.hp === 'string' && body.hp.trim() !== '') return res.status(200).json({ ok: true });

  const kind = body.kind === 'feedback' ? 'feedback' : 'order';
  let data;
  if (Array.isArray(body.contacts)) {
    const contacts = body.contacts
      .filter((c) => c && typeof c.value === 'string' && c.value.trim().length >= 2)
      .slice(0, 4)
      .map((c) => ({ channel: String(c.channel || ''), value: c.value.trim().slice(0, 200) }));
    if (!contacts.length) return res.status(422).json({ ok: false, error: 'validation' });
    if (kind === 'order') {
      const types = Array.isArray(body.types) ? body.types.map(String).filter(Boolean) : [];
      const task = String(body.task || '').trim();
      const comment = String(body.comment || '').trim();
      if (!types.length || task.length < 3) return res.status(422).json({ ok: false, error: 'validation' });
      data = { types, task, contacts, comment };
    } else {
      const message = String(body.message || '').trim();
      if (message.length < 3) return res.status(422).json({ ok: false, error: 'validation' });
      data = { contacts, message };
    }
  } else {
    const input = body.fields && typeof body.fields === 'object' ? body.fields : {};
    const result = validate(kind, input);
    if (!result.ok) return res.status(422).json({ ok: false, error: 'validation', fields: result.fields });
    data = result.data;
  }

  const country = req.headers['x-vercel-ip-country'];
  const tz = process.env.TIMEZONE || 'UTC';
  const when = new Date().toLocaleString('ru-RU', { timeZone: tz, hour12: false }) + (tz === 'UTC' ? ' UTC' : '');
  const text = buildMessage(kind, data, `${when}${country ? ' · ' + country : ''}`);

  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  if (process.env.TELEGRAM_THREAD_ID) payload.message_thread_id = Number(process.env.TELEGRAM_THREAD_ID);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
    if (!tg.ok) {
      const info = await tg.text().catch(() => '');
      console.error('[lead] Telegram error', tg.status, info.slice(0, 300));
      return res.status(502).json({ ok: false, error: 'upstream' });
    }
    if (Array.isArray(body.files) && body.files.length) {
      for (const f of body.files.slice(0, 5)) {
        if (!f || !f.data || !f.name) continue;
        const fd = new FormData();
        fd.append('chat_id', chatId);
        if (process.env.TELEGRAM_THREAD_ID) fd.append('message_thread_id', String(process.env.TELEGRAM_THREAD_ID));
        const buf = Buffer.from(String(f.data), 'base64');
        fd.append('document', new Blob([buf], { type: f.type || 'application/octet-stream' }), String(f.name).slice(0, 120));
        await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: 'POST', body: fd, signal: ctrl.signal });
      }
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[lead] fetch failed', e && e.message);
    return res.status(502).json({ ok: false, error: 'upstream' });
  } finally {
    clearTimeout(timer);
  }
};
