// Only group invite links are supported; the app does not send WhatsApp messages.
export function whatsappGroupUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'chat.whatsapp.com' &&
      !url.username && !url.password && !url.port && /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)
      ? url.href : '';
  } catch { return ''; }
}
