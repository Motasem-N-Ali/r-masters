// "عن الرسالة" text and the map's card zoom threshold.

import { busy, esc, renderForm, toast } from '../ui.js';
import { DEFAULT_CARD_ZOOM } from '../../shared/config.js';

export const settingsView = {
  title: 'عن الرسالة',
  render(root, ctx) {
    const s = ctx.model().settings;
    root.innerHTML = `
      <header class="view-head">
        <h1>عن الرسالة</h1>
        <p>يظهر هذا النص عند الضغط على زر «عن الرسالة» في الخريطة (لا يظهر تلقائيًا). العنوان يظهر أيضًا أعلى الخريطة.</p>
      </header>
      <section class="card narrow">
        <form class="form" novalidate>
          <div class="form-fields"></div>
          <div class="form-actions"><button type="submit" class="btn btn-primary">حفظ</button></div>
        </form>
      </section>`;
    const formEl = root.querySelector('form');
    const form = renderForm(
      root.querySelector('.form-fields'),
      [
        { name: 'about_title', label: 'عنوان الرسالة', wide: true },
        { name: 'about_body', label: 'نبذة قصيرة: سؤال الرسالة، المنهج، ما تعرضه الخريطة', type: 'textarea', rows: 12, wide: true, help: 'اترك سطرًا فارغًا بين الفقرات.' },
        {
          name: 'card_zoom',
          label: 'مستوى التقريب الذي تظهر عنده البطاقات الصغيرة',
          type: 'range',
          min: 10,
          max: 15,
          step: 0.5,
          wide: true,
          help: `الأصغر = تظهر البطاقات مبكرًا (مع خريطة أبعد). الافتراضي ${esc(DEFAULT_CARD_ZOOM)}.`,
        },
      ],
      { about_title: s.about_title, about_body: s.about_body, card_zoom: s.card_zoom },
    );
    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = form.getValues();
      const row = { about_title: v.about_title, about_body: v.about_body, card_zoom: v.card_zoom ?? DEFAULT_CARD_ZOOM, updated_at: new Date().toISOString() };
      const ok = await busy(formEl.querySelector('[type=submit]'), () => ctx.saveSettings(row));
      if (ok) toast('تم الحفظ');
    });
  },
};
