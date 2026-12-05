// The list-and-form sections: subject tags, checkpoint fields, social posts, legend items.

import { crudView } from '../crud.js';
import { esc, recolorSymbolGrid } from '../ui.js';
import { formatDate, formatNumber } from '../../shared/format.js';
import { LINE_STYLES, swatchHtml } from '../../shared/symbols.js';
import { PLATFORMS, platformOf } from '../../shared/platforms.js';

const today = () => new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------------------------------------

export const tagsView = crudView({
  table: 'subject_tags',
  title: 'مواضيع المقابلات',
  addLabel: 'موضوع جديد',
  intro: 'وسوم تُلصق بالمقابلات (مثل: انتظار طويل، منع المرور، إصابة). يستطيع زائر الخريطة أن يختار موضوعًا فتبرز الحواجز التي وردت في مقابلات عنه.',
  emptyText: 'لا توجد مواضيع بعد.',
  rows: (ctx) => ctx.model().tags,
  label: (r) => `<span class="chip"><span class="chip-dot" style="background:${esc(r.color)}"></span>${esc(r.name)}</span>`,
  sub: (r, ctx) => `${formatNumber(ctx.model().interviews.filter((i) => i.tag_ids.includes(r.id)).length)} مقابلة`,
  defs: () => [
    { name: 'name', label: 'اسم الموضوع', required: true },
    { name: 'color', label: 'اللون', type: 'color' },
    { name: 'sort', label: 'الترتيب', type: 'number', step: 1, help: 'الرقم الأصغر يظهر أولًا.' },
  ],
  defaults: (ctx) => ({ name: '', color: '#b45309', sort: ctx.model().tags.length + 1 }),
  validate: (v) => (v.name ? '' : 'اكتب اسم الموضوع.'),
  toRow: (v) => ({ name: v.name, color: v.color, sort: v.sort ?? 0 }),
  deleteWarning: (r, ctx) => {
    const n = ctx.model().interviews.filter((i) => i.tag_ids.includes(r.id)).length;
    return n ? `سيُزال هذا الموضوع من ${formatNumber(n)} مقابلة.` : '';
  },
});

// ---------------------------------------------------------------------------------------------

const FIELD_TYPES = [
  { value: 'number', label: 'رقم (مثل: مدة الانتظار بالدقائق)' },
  { value: 'text', label: 'نص قصير' },
  { value: 'select', label: 'اختيار من قائمة' },
];

export const fieldsView = crudView({
  table: 'field_definitions',
  title: 'حقول الحواجز',
  addLabel: 'حقل جديد',
  intro:
    'المعلومات التي تُعبّأ لكل حاجز وتظهر في تبويب «نظرة عامة» (مثل: متوسط مدة الانتظار، ساعات العمل، عدد الإصابات). أضف ما يناسب زاوية الرسالة؛ يمكن تغيير الحقول في أي وقت.',
  emptyText: 'لا توجد حقول بعد.',
  rows: (ctx) => ctx.model().fields,
  label: (r) => esc(r.label),
  sub: (r) => `${FIELD_TYPES.find((t) => t.value === r.type)?.label.split(' (')[0] ?? ''}${r.unit ? ` · ${esc(r.unit)}` : ''}${r.show_on_card ? ' · في البطاقة' : ''}`,
  defs: () => [
    { name: 'label', label: 'اسم الحقل', required: true },
    { name: 'type', label: 'نوع القيمة', type: 'select', options: FIELD_TYPES },
    { name: 'unit', label: 'الوحدة (اختياري)', placeholder: 'دقيقة، ساعة، كم…', showIf: (v) => v.type !== 'select' },
    { name: 'options', label: 'الخيارات', type: 'textarea', rows: 3, help: 'خيار في كل سطر، أو افصل بينها بفاصلة.', showIf: (v) => v.type === 'select' },
    { name: 'show_on_card', type: 'checkbox', label: 'يظهر في البطاقة الصغيرة على الخريطة (حقلان على الأكثر)' },
    { name: 'sort', label: 'الترتيب', type: 'number', step: 1 },
  ],
  defaults: (ctx) => ({ label: '', type: 'number', unit: '', options: '', show_on_card: false, sort: ctx.model().fields.length + 1 }),
  validate: (v) => {
    if (!v.label) return 'اكتب اسم الحقل.';
    if (v.type === 'select' && !splitOptions(v.options).length) return 'أضف خيارًا واحدًا على الأقل.';
    return '';
  },
  toRow: (v) => ({
    label: v.label,
    type: v.type,
    unit: v.type === 'select' ? '' : v.unit,
    options: v.type === 'select' ? splitOptions(v.options).join('، ') : '',
    show_on_card: v.show_on_card,
    sort: v.sort ?? 0,
  }),
  deleteWarning: () => 'ستختفي قيم هذا الحقل من جميع الحواجز.',
});

export function splitOptions(text) {
  return String(text ?? '')
    .split(/[\n،,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------------------------

export const postsView = crudView({
  table: 'social_posts',
  title: 'منشورات وسائل التواصل',
  addLabel: 'منشور جديد',
  intro: 'ما يقوله الناس على وسائل التواصل عن كل حاجز. انسخ نص المنشور ورابطه؛ يظهر في تبويب «وسائل التواصل» للحاجز، ويفتح الرابط في نافذة جديدة.',
  emptyText: 'لا توجد منشورات بعد.',
  rows: (ctx) => {
    const m = ctx.model();
    return [...m.posts].sort((a, b) => String(m.checkpointById.get(a.checkpoint_id)?.name ?? '').localeCompare(String(m.checkpointById.get(b.checkpoint_id)?.name ?? ''), 'ar'));
  },
  group: (r, ctx) => ctx.model().checkpointById.get(r.checkpoint_id)?.name ?? 'بلا حاجز',
  label: (r) => {
    const p = platformOf(r.platform);
    return `<span class="platform-dot" style="background:${p.color}"></span>${esc(p.name)}${r.handle ? ` · <span dir="auto">${esc(r.handle)}</span>` : ''}`;
  },
  sub: (r) => `${r.posted_at ? `${esc(formatDate(r.posted_at))} · ` : ''}${esc(String(r.body ?? '').slice(0, 60))}`,
  defs: (ctx) => [
    {
      name: 'checkpoint_id',
      label: 'الحاجز',
      type: 'select',
      required: true,
      options: [{ value: '', label: '— اختر الحاجز —' }, ...ctx.model().checkpoints.map((c) => ({ value: c.id, label: c.name }))],
    },
    { name: 'platform', label: 'المنصّة', type: 'select', options: PLATFORMS.map((p) => ({ value: p.key, label: p.name })) },
    { name: 'handle', label: 'الناشر (اسم الحساب، اختياري)' },
    { name: 'posted_at', label: 'تاريخ النشر', type: 'date' },
    { name: 'body', label: 'نص المنشور', type: 'textarea', rows: 6, required: true, wide: true },
    { name: 'url', label: 'رابط المنشور', type: 'url', placeholder: 'https://…' },
  ],
  defaults: () => ({ checkpoint_id: '', platform: 'facebook', handle: '', posted_at: today(), body: '', url: '' }),
  validate: (v) => (!v.checkpoint_id ? 'اختر الحاجز.' : !v.body ? 'انسخ نص المنشور.' : ''),
  toRow: (v) => ({ ...v, posted_at: v.posted_at || null }),
});

// ---------------------------------------------------------------------------------------------

export const LEGEND_KINDS = [
  { value: 'checkpoint', label: 'فئة حواجز (رمز)' },
  { value: 'travel_mode', label: 'وسيلة تنقّل في المقابلات (خط)' },
  { value: 'context_area', label: 'طبقة سياقية — مساحة (مثل المستعمرات)' },
  { value: 'context_line', label: 'طبقة سياقية — خط (مثل الطرق الالتفافية)' },
  { value: 'context_point', label: 'طبقة سياقية — نقطة' },
];

const KIND_GROUP = {
  checkpoint: 'فئات الحواجز',
  travel_mode: 'وسائل التنقّل',
  context_area: 'طبقات سياقية',
  context_line: 'طبقات سياقية',
  context_point: 'طبقات سياقية',
};

const isPoint = (k) => k === 'checkpoint' || k === 'context_point';
const isLine = (k) => k === 'travel_mode' || k === 'context_line';

export const legendView = crudView({
  table: 'legend_items',
  title: 'مفتاح الخريطة',
  addLabel: 'عنصر جديد',
  intro:
    'كل ما يظهر في «مفتاح الخريطة»: فئات الحواجز ورموزها، وأشكال خطوط وسائل التنقّل في رحلات المقابلات، والطبقات السياقية. اختر الرمز واللون بحرية.',
  rows: (ctx) => {
    const order = ['checkpoint', 'travel_mode', 'context_area', 'context_line', 'context_point'];
    return [...ctx.model().legend].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || (a.sort ?? 0) - (b.sort ?? 0));
  },
  group: (r) => KIND_GROUP[r.kind],
  label: (r) => `<span class="item-swatch">${swatchHtml(r)}</span>${esc(r.name)}`,
  sub: (r) => (r.visible_default === false ? 'مخفي عند فتح الخريطة' : ''),
  defs: (ctx, values) => [
    ...(values.id ? [] : [{ name: 'kind', label: 'النوع', type: 'select', options: LEGEND_KINDS }]),
    { name: 'name', label: 'الاسم كما يظهر في المفتاح', required: true },
    { name: 'description', label: 'شرح قصير (اختياري)', type: 'textarea', rows: 2 },
    { name: 'color', label: 'اللون', type: 'color' },
    { name: 'symbol', label: 'الرمز', type: 'symbol', color: values.color, wide: true, showIf: (v) => isPoint(v.kind ?? values.kind) },
    {
      name: 'symbol_url',
      label: 'ملف الرمز المرفوع',
      type: 'file-svg',
      folder: 'symbols',
      help: 'SVG أو PNG مربّع. لا يُعاد تلوينه.',
      showIf: (v) => isPoint(v.kind ?? values.kind) && v.symbol === 'custom',
    },
    { name: 'size', label: 'حجم الرمز', type: 'range', min: 0.6, max: 1.8, step: 0.1, showIf: (v) => isPoint(v.kind ?? values.kind) },
    { name: 'line_style', label: 'شكل الخط', type: 'select', options: LINE_STYLES.map((s) => ({ value: s.key, label: s.name })), showIf: (v) => isLine(v.kind ?? values.kind) },
    { name: 'line_width', label: 'سماكة الخط', type: 'range', min: 1, max: 8, step: 0.5, showIf: (v) => isLine(v.kind ?? values.kind) },
    { name: 'fill_opacity', label: 'شفافية التعبئة', type: 'range', min: 0.1, max: 1, step: 0.05, showIf: (v) => (v.kind ?? values.kind) === 'context_area' },
    { name: 'visible_default', type: 'checkbox', label: 'ظاهر عند فتح الخريطة' },
    { name: 'sort', label: 'الترتيب داخل المجموعة', type: 'number', step: 1 },
  ],
  defaults: (ctx) => ({
    kind: 'checkpoint',
    name: '',
    description: '',
    color: '#8c1c13',
    symbol: 'box-x',
    symbol_url: '',
    size: 1,
    line_style: 'solid',
    line_width: 3,
    fill_opacity: 0.55,
    visible_default: true,
    sort: ctx.model().legend.length + 1,
  }),
  onValues: (fieldsEl, v) => recolorSymbolGrid(fieldsEl, v.color),
  preview: (v, ctx) => `<span class="muted">معاينة:</span> <span class="legend-preview">${swatchHtml({ ...v, kind: v.kind ?? 'checkpoint' })}</span> ${esc(v.name || '')}`,
  validate: (v) => {
    if (!v.name) return 'اكتب الاسم.';
    if (v.symbol === 'custom' && !v.symbol_url && isPoint(v.kind)) return 'ارفع ملف الرمز أو اختر رمزًا جاهزًا.';
    return '';
  },
  toRow: (v, ctx, existing) => {
    const kind = v.kind ?? existing?.kind;
    return {
      kind,
      name: v.name,
      description: v.description,
      color: v.color,
      symbol: v.symbol ?? existing?.symbol ?? 'circle',
      symbol_url: v.symbol_url || null,
      size: v.size ?? 1,
      line_style: v.line_style ?? existing?.line_style ?? 'solid',
      line_width: v.line_width ?? existing?.line_width ?? 3,
      fill_opacity: v.fill_opacity ?? existing?.fill_opacity ?? 0.55,
      visible_default: v.visible_default,
      sort: v.sort ?? 0,
    };
  },
  deleteWarning: (r, ctx) => {
    const m = ctx.model();
    if (r.kind === 'checkpoint') {
      const n = m.checkpoints.filter((c) => c.category_id === r.id).length;
      return n ? `${formatNumber(n)} حاجز من هذه الفئة سيصبح بلا فئة (رمز رمادي).` : '';
    }
    if (r.kind === 'travel_mode') return 'مقاطع الرحلات المرسومة بهذه الوسيلة ستظهر بخط رمادي.';
    const n = m.contextFeatures.filter((f) => f.legend_item_id === r.id).length;
    return n ? `ستُحذف معه ${formatNumber(n)} عناصر مرسومة في هذه الطبقة.` : '';
  },
});
