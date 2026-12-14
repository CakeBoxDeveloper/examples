/* ════════════════════════════════════════════════════════════════
   lib/validate.js — правила валидации заявок.
   ОДИН файл и для браузера (window.LeadValidate), и для сервера
   (require('../lib/validate')), чтобы правила не разъезжались.

   validate(kind, input) → { ok, fields: ['name', ...], data }
   kind: 'order' | 'feedback'
   fields — имена полей с ошибкой (совпадают с name= в форме).
════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LeadValidate = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TYPES    = ['web', 'ad', 'print', 'motion', 'video', '3d'];
  var CHANNELS = ['telegram', 'whatsapp', 'email'];

  var LIMITS = {
    task:     { min: 3, max: 200 },
    comment:  { max: 2000 },
    message:  { min: 3, max: 2000 },
    contact:  { max: 254 }
  };

  function str(v) { return typeof v === 'string' ? v.trim() : ''; }

  // убираем управляющие символы и схлопываем пробелы в однострочных полях
  function oneLine(v) {
    return str(v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // в многострочных оставляем переводы строк
  function multiLine(v) {
    return str(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
                 .replace(/\n{3,}/g, '\n\n');
  }

  function hasLetterOrDigit(v) { return /[\p{L}\p{N}]/u.test(v); }

  /* ── контакты ── */
  function normTelegram(v) {
    v = oneLine(v).replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
                  .replace(/^(t\.me|telegram\.me)\//i, '')
                  .replace(/^@/, '').replace(/[/?#].*$/, '');
    return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v) ? '@' + v : null;
  }
  function normPhone(v) {
    v = oneLine(v).replace(/[\s\-().]/g, '');
    return /^\+?[0-9]{10,15}$/.test(v) ? v : null;
  }
  function normEmail(v) {
    v = oneLine(v).toLowerCase();
    if (v.length > LIMITS.contact.max) return null;
    return /^[^\s@<>()\[\]\\,;:]+@[^\s@<>()\[\]\\,;:]+\.[^\s@<>()\[\]\\,;:.]{2,}$/.test(v) ? v : null;
  }

  function normContact(channel, v) {
    if (channel === 'telegram') return normTelegram(v);
    if (channel === 'whatsapp') return normPhone(v);
    if (channel === 'email')    return normEmail(v);
    return null;
  }
  // любой допустимый контакт (если канал не выбран / форма обратной связи)
  function guessContact(v) {
    var t = normEmail(v);
    if (t) return { channel: 'email', value: t };
    t = normPhone(v);
    if (t) return { channel: 'whatsapp', value: t };
    t = normTelegram(v);
    if (t) return { channel: 'telegram', value: t };
    return null;
  }

  /* ── заявка ── */
  function validateOrder(input) {
    var fields = [];
    var data = {};

    var types = Array.isArray(input.type) ? input.type : (input.type ? [input.type] : []);
    types = types.filter(function (t, i) { return TYPES.indexOf(t) >= 0 && types.indexOf(t) === i; });
    if (!types.length) fields.push('type');
    data.types = types;

    var task = oneLine(input.name);
    if (task.length < LIMITS.task.min || task.length > LIMITS.task.max || !hasLetterOrDigit(task)) fields.push('name');
    data.task = task;

    var channel = CHANNELS.indexOf(input.channel) >= 0 ? input.channel : '';
    if (!channel) fields.push('channel');
    data.channel = channel;

    var contactRaw = oneLine(input.contact);
    if (channel) {
      var c = normContact(channel, contactRaw);
      if (!c) fields.push('contact');
      data.contact = c || contactRaw;
    } else {
      // канал не выбран: подсвечиваем канал, а контакт — только если он вообще ни на что не похож
      var g = guessContact(contactRaw);
      if (!g) fields.push('contact');
      data.contact = g ? g.value : contactRaw;
    }

    var comment = multiLine(input.comment);
    if (comment.length > LIMITS.comment.max) fields.push('comment');
    data.comment = comment;

    return { ok: !fields.length, fields: fields, data: data };
  }

  /* ── обратная связь ── */
  function validateFeedback(input) {
    var fields = [];
    var data = {};

    var contactRaw = oneLine(input.fb_contact);
    var g = guessContact(contactRaw);
    if (!g) fields.push('fb_contact');
    data.contact = g ? g.value : contactRaw;
    data.channel = g ? g.channel : '';

    var msg = multiLine(input.fb_message);
    if (msg.length < LIMITS.message.min || msg.length > LIMITS.message.max || !hasLetterOrDigit(msg)) fields.push('fb_message');
    data.message = msg;

    return { ok: !fields.length, fields: fields, data: data };
  }

  function validate(kind, input) {
    input = input || {};
    return kind === 'feedback' ? validateFeedback(input) : validateOrder(input);
  }

  return { validate: validate, LIMITS: LIMITS, TYPES: TYPES, CHANNELS: CHANNELS };
});
