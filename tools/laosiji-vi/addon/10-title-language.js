// Ô chọn ngôn ngữ đích cho "Dịch tiêu đề" trong bảng Cài đặt chính (đồng bộ với khoá title_translate_language của upstream 3.8.2+).
// Bản vá title-translate-languages trong patches.mjs đã thêm "vi" (mặc định) và "ko" vào danh sách ngôn ngữ gốc của upstream.
(() => {
  const KEY = 'title_translate_language';
  const LEGACY_KEY = 'title_translate_target_lang';
  const OPTIONS = [
    ['vi', 'Tiếng Việt'],
    ['en', 'English'],
    ['zh-CN', 'Tiếng Trung (Giản thể)'],
    ['zh-TW', 'Tiếng Trung (Phồn thể)'],
    ['ko', 'Tiếng Hàn'],
  ];
  const VALID = new Set(OPTIONS.map(([v]) => v));

  // Di chuyển 1 lần cấu hình ngôn ngữ từ khoá cũ (bản < 3.8.2-vi) sang khoá mới của upstream.
  try {
    const current = String(GM_getValue(KEY, '') || '');
    if (!VALID.has(current)) {
      const legacy = String(GM_getValue(LEGACY_KEY, '') || '');
      if (VALID.has(legacy)) GM_setValue(KEY, legacy);
    }
  } catch (_) {}

  const readLang = () => {
    try {
      const value = String(GM_getValue(KEY, 'vi') || 'vi');
      return VALID.has(value) ? value : 'vi';
    } catch (_) {
      return 'vi';
    }
  };

  const inject = () => {
    const anchor = document.querySelector('#sp-title-translate');
    if (!anchor) return;
    const existing = document.querySelector('#sp-title-translate-lang');
    if (existing) return;
    const row = anchor.closest('.sp-setting-row');
    if (!row) return;
    const current = readLang();
    const label = document.createElement('label');
    label.className = 'sp-setting-row';
    label.innerHTML = '<span class="sp-setting-copy"><strong>Ngôn ngữ dịch tiêu đề</strong><small>Chọn ngôn ngữ đích khi dịch tiêu đề</small></span>';
    const select = document.createElement('select');
    select.className = 'sp-select';
    select.id = 'sp-title-translate-lang';
    for (const [value, text] of OPTIONS) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      option.selected = value === current;
      select.appendChild(option);
    }
    select.addEventListener('change', () => {
      try { GM_setValue(KEY, select.value); } catch (_) {}
      try {
        const rt = (typeof unsafeWindow !== 'undefined' && unsafeWindow.__LAOSIJI_RUNTIME__) || window.__LAOSIJI_RUNTIME__;
        rt?.syncTitleTranslate?.();
      } catch (_) {}
    });
    label.appendChild(select);
    row.insertAdjacentElement('afterend', label);
  };

  const start = () => {
    inject();
    new MutationObserver(inject).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.documentElement) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
