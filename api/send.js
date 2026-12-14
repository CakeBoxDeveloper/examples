/**
 * Vercel Serverless Function для відправки форм в Telegram
 * Підтримує: feedbackForm, contactForm
 * Валідація: honeypot, rate limiting, server-side validation
 */

// ═══════════════════════════════════════════════════════════
// КОНФІГУРАЦІЯ (з environment variables)
// ═══════════════════════════════════════════════════════════

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://edelwez.cc';
const THREAD_ID = process.env.TELEGRAM_THREAD_ID; // опціонально
const TIMEZONE = process.env.TIMEZONE || 'Europe/Kiev';

// Rate limiting: в пам'яті (для production використовуйте Redis/Vercel KV)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 хвилина
const RATE_LIMIT_MAX = 3; // максимум 3 запити за хвилину з одного IP

// ═══════════════════════════════════════════════════════════
// ВАЛІДАТОРИ (дзеркало app.js)
// ═══════════════════════════════════════════════════════════

const VALIDATORS = {
  fb_contact: {
    pattern: /^.{2,}$/,
    error: 'Мінімум 2 символи'
  },
  fb_message: {
    pattern: /^.{10,}$/,
    error: 'Мінімум 10 символів'
  },
  name: {
    pattern: /^.{2,}$/,
    error: 'Мінімум 2 символи'
  },
  contact: {
    pattern: /^.{3,}$/,
    error: 'Мінімум 3 символи'
  },
  comment: {
    pattern: /^.{10,}$/,
    error: 'Мінімум 10 символів'
  }
};

function validateField(name, value) {
  const validator = VALIDATORS[name];
  if (!validator) return { valid: true };
  
  const valid = validator.pattern.test(value);
  return {
    valid,
    error: valid ? null : validator.error
  };
}

// ═══════════════════════════════════════════════════════════
// HTML ESCAPE (безпека)
// ═══════════════════════════════════════════════════════════

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, m => map[m]);
}

// ═══════════════════════════════════════════════════════════
// RATE LIMITING
// ═══════════════════════════════════════════════════════════

function checkRateLimit(ip) {
  const now = Date.now();
  const userRequests = rateLimitMap.get(ip) || [];
  
  // Видаляємо старі запити (поза вікном)
  const recentRequests = userRequests.filter(timestamp => now - timestamp < RATE_LIMIT_WINDOW);
  
  if (recentRequests.length >= RATE_LIMIT_MAX) {
    return {
      allowed: false,
      retryAfter: Math.ceil((recentRequests[0] + RATE_LIMIT_WINDOW - now) / 1000)
    };
  }
  
  // Додаємо новий запит
  recentRequests.push(now);
  rateLimitMap.set(ip, recentRequests);
  
  // Очищаємо старі записи (cleanup)
  if (rateLimitMap.size > 1000) {
    for (const [key, timestamps] of rateLimitMap.entries()) {
      if (timestamps.every(t => now - t > RATE_LIMIT_WINDOW)) {
        rateLimitMap.delete(key);
      }
    }
  }
  
  return { allowed: true };
}

// ═══════════════════════════════════════════════════════════
// ФОРМАТУВАННЯ ПОВІДОМЛЕНЬ
// ═══════════════════════════════════════════════════════════

function formatTimestamp() {
  const date = new Date();
  // Форматування за timezone
  const options = {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  };
  return new Intl.DateTimeFormat('uk-UA', options).format(date);
}

function formatFeedbackMessage(data) {
  const contact = escapeHtml(data.fb_contact || '');
  const message = escapeHtml(data.fb_message || '');
  const timestamp = formatTimestamp();
  
  return `<b>📝 Нова заявка (Feedback)</b>\n\n` +
         `<b>Контакт:</b> ${contact}\n` +
         `<b>Повідомлення:</b>\n${message}\n\n` +
         `<i>⏰ ${timestamp}</i>`;
}

function formatContactMessage(data) {
  const types = data.types || [];
  const name = escapeHtml(data.name || '');
  const channel = data.channel || '';
  const contact = escapeHtml(data.contact || '');
  const comment = escapeHtml(data.comment || '');
  const timestamp = formatTimestamp();
  
  const typesText = types.length > 0 
    ? types.map(t => `• ${escapeHtml(t)}`).join('\n')
    : '<i>не вказано</i>';
  
  const channelEmoji = {
    telegram: '✈️ Telegram',
    whatsapp: '💬 WhatsApp',
    email: '📧 Email',
    other: '📞 Інше'
  };
  
  return `<b>💼 Нова заявка (Контакт)</b>\n\n` +
         `<b>Тип проекту:</b>\n${typesText}\n\n` +
         `<b>Ім'я:</b> ${name}\n` +
         `<b>Канал зв'язку:</b> ${channelEmoji[channel] || channel}\n` +
         `<b>Контакт:</b> ${contact}\n` +
         `<b>Коментар:</b>\n${comment}\n\n` +
         `<i>⏰ ${timestamp}</i>`;
}

// ═══════════════════════════════════════════════════════════
// ВІДПРАВКА В TELEGRAM
// ═══════════════════════════════════════════════════════════

async function sendToTelegram(text) {
  if (!BOT_TOKEN || !CHAT_ID) {
    throw new Error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID');
  }
  
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  
  const payload = {
    chat_id: CHAT_ID,
    text: text,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  
  // Додаємо message_thread_id якщо вказано (для топіків)
  if (THREAD_ID) {
    payload.message_thread_id = parseInt(THREAD_ID, 10);
  }
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  
  const result = await response.json();
  
  if (!result.ok) {
    throw new Error(`Telegram API error: ${result.description || 'Unknown'}`);
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════
// MAIN HANDLER
// ═══════════════════════════════════════════════════════════

export default async function handler(req, res) {
  // CORS headers
  const origin = req.headers.origin || req.headers.referer;
  const isAllowedOrigin = origin && origin.startsWith(ALLOWED_ORIGIN);
  
  res.setHeader('Access-Control-Allow-Origin', isAllowedOrigin ? origin : ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
  
  // Preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  // Тільки POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  try {
    const data = req.body;
    
    // 1. Перевірка honeypot
    if (data.hp_check) {
      console.log('[SECURITY] Honeypot triggered');
      // Успішна відповідь для бота (але нічого не відправляємо)
      return res.status(200).json({ success: true, message: 'Form submitted' });
    }
    
    // 2. Rate limiting
    const clientIp = req.headers['x-forwarded-for']?.split(',')[0] || 
                     req.headers['x-real-ip'] || 
                     req.socket.remoteAddress || 
                     'unknown';
    
    const rateLimitResult = checkRateLimit(clientIp);
    if (!rateLimitResult.allowed) {
      return res.status(429).json({
        error: 'Too many requests',
        retryAfter: rateLimitResult.retryAfter
      });
    }
    
    // 3. Визначення типу форми
    const formId = data.formId;
    if (!formId || !['feedbackForm', 'contactForm'].includes(formId)) {
      return res.status(400).json({ error: 'Invalid form ID' });
    }
    
    // 4. Валідація полів
    const errors = {};
    
    if (formId === 'feedbackForm') {
      const fbContactValidation = validateField('fb_contact', data.fb_contact);
      const fbMessageValidation = validateField('fb_message', data.fb_message);
      
      if (!fbContactValidation.valid) errors.fb_contact = fbContactValidation.error;
      if (!fbMessageValidation.valid) errors.fb_message = fbMessageValidation.error;
    } else if (formId === 'contactForm') {
      // types не обов'язкове
      const nameValidation = validateField('name', data.name);
      const contactValidation = validateField('contact', data.contact);
      const commentValidation = validateField('comment', data.comment);
      
      if (!nameValidation.valid) errors.name = nameValidation.error;
      if (!contactValidation.valid) errors.contact = contactValidation.error;
      if (!commentValidation.valid) errors.comment = commentValidation.error;
      
      // channel обов'язкове
      if (!data.channel) {
        errors.channel = 'Оберіть канал зв\'язку';
      }
    }
    
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Validation failed', fields: errors });
    }
    
    // 5. Форматування повідомлення
    const message = formId === 'feedbackForm' 
      ? formatFeedbackMessage(data)
      : formatContactMessage(data);
    
    // 6. Відправка в Telegram
    await sendToTelegram(message);
    
    // 7. Успішна відповідь
    return res.status(200).json({
      success: true,
      message: 'Form submitted successfully'
    });
    
  } catch (error) {
    console.error('[ERROR]', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}
