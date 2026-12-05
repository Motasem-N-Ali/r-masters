// Backups: download everything as one JSON file, restore from such a file.
// Also explains how to keep the map working at the defense without internet.

import { busy, toast } from '../ui.js';
import { fetchSnapshot } from '../../shared/backend/index.js';
import { downloadJson, readSnapshotFile } from '../../shared/store.js';
import { TABLES, MAP_URL } from '../../shared/config.js';
import { formatNumber } from '../../shared/format.js';

export const backupView = {
  title: 'النسخ الاحتياطي',
  render(root, ctx) {
    const local = ctx.backend.mode === 'local';
    const m = ctx.model();
    root.innerHTML = `
      <header class="view-head">
        <h1>النسخ الاحتياطي والعمل دون اتصال</h1>
        <p>نسخة احتياطية = ملف واحد فيه كل البيانات (الحواجز، المقابلات، المفتاح…). الصور المرفوعة لا تدخل في الملف؛ تبقى روابطها فقط.</p>
      </header>
      <div class="cards-grid">
        <section class="card">
          <h2>تنزيل نسخة احتياطية</h2>
          <p>تحتوي حاليًا: ${formatNumber(m.checkpoints.length)} حاجزًا، ${formatNumber(m.interviews.length)} مقابلة، ${formatNumber(m.posts.length)} منشورًا.</p>
          <p class="muted">يُنصح بتنزيل نسخة بعد كل جلسة إدخال، وقبل يوم المناقشة.</p>
          <button type="button" class="btn btn-primary" data-download>تنزيل الملف</button>
        </section>
        <section class="card">
          <h2>استعادة من نسخة احتياطية</h2>
          <p><b>تحذير:</b> تستبدل الاستعادة كل البيانات الحالية بمحتوى الملف.</p>
          <label class="btn btn-danger">اختيار ملف للاستعادة<input type="file" accept="application/json,.json" hidden data-restore></label>
        </section>
        <section class="card">
          <h2>يوم المناقشة: العمل دون إنترنت</h2>
          <ol class="steps">
            <li>قبل المناقشة بيوم، افتح <a href="${MAP_URL}" target="_blank" rel="noopener">الخريطة</a> على الحاسوب الذي ستعرض منه وأنت متصل بالإنترنت، وانتظر حتى تظهر في «عن الرسالة» عبارة «جاهزة للعمل دون اتصال».</li>
            <li>بعد ذلك تعمل الخريطة على ذلك الحاسوب حتى دون إنترنت، بآخر بيانات شاهدتها.</li>
            <li>للاحتياط: احمل ملف نسخة احتياطية. إذا تعذّر كل شيء، اسحب الملف وأفلته فوق الخريطة فتُعرض بياناته.</li>
          </ol>
        </section>
        ${
          local
            ? `<section class="card">
          <h2>الوضع المحلي</h2>
          <p>الموقع غير متصل بـ Supabase بعد، فالبيانات محفوظة في هذا المتصفح فقط وتبدأ بأمثلة تجريبية.</p>
          <button type="button" class="btn btn-danger" data-reset>إعادة البيانات التجريبية</button>
        </section>`
            : ''
        }
      </div>`;

    root.querySelector('[data-download]').addEventListener('click', (e) =>
      busy(e.currentTarget, async () => {
        const snapshot = await fetchSnapshot(ctx.backend);
        downloadJson(snapshot, `thesis-map-backup-${new Date().toISOString().slice(0, 10)}.json`);
      }),
    );

    root.querySelector('[data-restore]').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const ok = await busy(null, async () => {
        const snapshot = await readSnapshotFile(file);
        const t = snapshot.tables;
        const summary = `${formatNumber(t.checkpoints?.length ?? 0)} حاجزًا و${formatNumber(t.interviews?.length ?? 0)} مقابلة`;
        if (!window.confirm(`سيُستبدل كل المحتوى الحالي بمحتوى الملف (${summary}). متابعة؟`)) return false;
        // Children first when clearing, parents first when filling.
        for (const table of [...TABLES].reverse()) if (table !== 'site_settings') await ctx.backend.replaceAll(table, []);
        for (const table of TABLES) await ctx.backend.replaceAll(table, t[table] ?? []);
        await ctx.reload();
        return true;
      });
      if (ok) {
        toast('تمت الاستعادة');
        this.render(root, ctx);
      }
    });

    root.querySelector('[data-reset]')?.addEventListener('click', async () => {
      if (!window.confirm('ستُحذف كل التعديلات المحلية وتعود الأمثلة التجريبية. متابعة؟')) return;
      ctx.backend.resetDemo();
      await ctx.reload();
      toast('أُعيدت البيانات التجريبية');
      this.render(root, ctx);
    });
  },
};
