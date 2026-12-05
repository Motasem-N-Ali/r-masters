// "عن الرسالة": a short text about the thesis, closed by default, plus how to use the map
// and whether the map is ready to run without internet.

import { escapeHtml, formatDate, paragraphs } from '../shared/format.js';

const OFFLINE_TEXT = {
  unsupported: '',
  working: 'جارٍ تجهيز الخريطة للعمل دون اتصال…',
  ready: '✓ الخريطة جاهزة للعمل دون اتصال بالإنترنت على هذا الجهاز.',
  failed: 'لم يكتمل تجهيز العمل دون اتصال. افتح الموقع مرة أخرى وأنت متصل بالإنترنت.',
};

export function createAbout(dialog, button, hooks) {
  function render() {
    const { model, origin, exportedAt, offline } = hooks.getState();
    const s = model.settings;
    const dataLine =
      origin === 'cache'
        ? `تُعرض الآن نسخة محفوظة من البيانات${exportedAt ? ` (${escapeHtml(formatDate(exportedAt))})` : ''} لتعذّر الاتصال بالخادم.`
        : origin === 'file'
          ? 'تُعرض الآن بيانات من ملف نسخة احتياطية.'
          : '';
    dialog.innerHTML = `
      <form method="dialog" class="about-inner">
        <button class="icon-btn about-close" value="close" aria-label="إغلاق">×</button>
        <h2 id="about-title">${escapeHtml(s.about_title || 'عن الرسالة')}</h2>
        <div class="prose book">${paragraphs(s.about_body) || '<p class="empty">لم يُكتب نص التعريف بعد.</p>'}</div>
        <h3>كيف تُقرأ الخريطة</h3>
        <ul class="howto">
          <li>كل رمز على الخريطة حاجز. افتح <b>مفتاح الخريطة</b> لمعرفة معنى الرموز والألوان.</li>
          <li>قرّب الخريطة لترى بطاقة صغيرة لكل حاجز، وانقر عليه لفتح تفاصيله.</li>
          <li>في تبويب <b>مقابلات</b> اختر مقابلة لترى رحلة الراوي مرسومة على الخريطة.</li>
        </ul>
        ${dataLine ? `<p class="about-note">${dataLine}</p>` : ''}
        ${OFFLINE_TEXT[offline] ? `<p class="about-note">${OFFLINE_TEXT[offline]}</p>` : ''}
      </form>`;
  }

  button.addEventListener('click', () => {
    render();
    dialog.showModal();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close(); // click on the backdrop
  });

  return { render: () => dialog.open && render() };
}
