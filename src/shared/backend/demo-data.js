// Demo content for LOCAL MODE only (no Supabase configured). Every name says it is an example;
// places are approximate and invented. It exists so the site can be tried before real data exists.

const ids = {
  catPermanent: '00000000-0000-4000-8000-000000000101',
  catFlying: '00000000-0000-4000-8000-000000000102',
  catGate: '00000000-0000-4000-8000-000000000103',
  catMound: '00000000-0000-4000-8000-000000000104',
  modeCar: '00000000-0000-4000-8000-000000000201',
  modeDirt: '00000000-0000-4000-8000-000000000202',
  modeFoot: '00000000-0000-4000-8000-000000000203',
  ctxSettlement: '00000000-0000-4000-8000-000000000301',
  ctxBypass: '00000000-0000-4000-8000-000000000302',
  fieldWait: '00000000-0000-4000-8000-000000000401',
  fieldHours: '00000000-0000-4000-8000-000000000402',
  fieldStatus: '00000000-0000-4000-8000-000000000403',
  tagWait: '00000000-0000-4000-8000-000000000501',
  tagBlocked: '00000000-0000-4000-8000-000000000502',
  tagInjury: '00000000-0000-4000-8000-000000000503',
  cpA: '00000000-0000-4000-8000-000000000601',
  cpB: '00000000-0000-4000-8000-000000000602',
  cpC: '00000000-0000-4000-8000-000000000603',
  cpD: '00000000-0000-4000-8000-000000000604',
};

const now = '2025-01-01T00:00:00.000Z';

const line = (coords, modeId) => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: coords },
  properties: { mode_id: modeId },
});

const legend = [
  { id: ids.catPermanent, kind: 'checkpoint', name: 'حاجز عسكري دائم', description: '', symbol: 'box-x', color: '#8c1c13', size: 1, sort: 1 },
  { id: ids.catFlying, kind: 'checkpoint', name: 'حاجز طيّار (مؤقت)', description: '', symbol: 'flying', color: '#c2571a', size: 1, sort: 2 },
  { id: ids.catGate, kind: 'checkpoint', name: 'بوابة حديدية', description: '', symbol: 'gate', color: '#3d3a7a', size: 1, sort: 3 },
  { id: ids.catMound, kind: 'checkpoint', name: 'ساتر ترابي / مكعّبات', description: '', symbol: 'mound', color: '#6b4f2a', size: 1, sort: 4 },
  { id: ids.modeCar, kind: 'travel_mode', name: 'بالسيارة على شارع معبّد', description: '', color: '#1f1d1a', line_width: 3, line_style: 'chain', sort: 10 },
  { id: ids.modeDirt, kind: 'travel_mode', name: 'بالسيارة على طريق ترابي', description: '', color: '#1f1d1a', line_width: 3, line_style: 'ladder', sort: 11 },
  { id: ids.modeFoot, kind: 'travel_mode', name: 'مشيًا على الأقدام', description: '', color: '#8c1c13', line_width: 3, line_style: 'dashed', sort: 12 },
  { id: ids.ctxSettlement, kind: 'context_area', name: 'مستعمرة إسرائيلية', description: 'طبقة سياقية', color: '#2b2b2b', fill_opacity: 0.55, sort: 20 },
  { id: ids.ctxBypass, kind: 'context_line', name: 'طريق التفافي', description: 'طبقة سياقية', color: '#7a7366', line_width: 2.5, line_style: 'double', sort: 21 },
].map((i) => ({
  symbol: 'circle',
  symbol_url: null,
  size: 1,
  line_width: 3,
  line_style: 'solid',
  fill_opacity: 0.6,
  visible_default: true,
  created_at: now,
  ...i,
}));

export const DEMO_TABLES = {
  site_settings: [
    {
      id: 1,
      about_title: 'عنوان الرسالة (مثال – يُعدَّل من لوحة الإدارة)',
      about_body:
        'هذا نص تجريبي. اكتب هنا سؤال الرسالة وفكرتها في سطور قليلة، وكيف جُمعت المقابلات، وما الذي تعرضه الخريطة.\n\nانقر على أي حاجز لفتح تفاصيله، ثم اختر مقابلة لرسم رحلة الراوي على الخريطة.',
      card_zoom: 12.5,
      updated_at: now,
    },
  ],
  legend_items: legend,
  field_definitions: [
    { id: ids.fieldWait, label: 'متوسط مدة الانتظار', type: 'number', unit: 'دقيقة', options: '', show_on_card: true, sort: 1, created_at: now },
    { id: ids.fieldHours, label: 'ساعات العمل', type: 'text', unit: '', options: '', show_on_card: false, sort: 2, created_at: now },
    { id: ids.fieldStatus, label: 'حالة الإغلاق', type: 'select', unit: '', options: 'مفتوح عادةً، يُغلق أحيانًا، مغلق', show_on_card: true, sort: 3, created_at: now },
  ],
  subject_tags: [
    { id: ids.tagWait, name: 'انتظار طويل', color: '#b45309', sort: 1, created_at: now },
    { id: ids.tagBlocked, name: 'منع المرور', color: '#7f1d1d', sort: 2, created_at: now },
    { id: ids.tagInjury, name: 'إصابة', color: '#1e3a8a', sort: 3, created_at: now },
  ],
  checkpoints: [
    {
      id: ids.cpA,
      name: 'حاجز تجريبي (أ)',
      category_id: ids.catPermanent,
      lat: 31.956,
      lng: 35.175,
      description: 'وصف تجريبي للحاجز. يُستبدل بوصف حقيقي من لوحة الإدارة.',
      fields: { [ids.fieldWait]: 45, [ids.fieldHours]: '٦ صباحًا – ١٠ مساءً', [ids.fieldStatus]: 'يُغلق أحيانًا' },
      thumbnail_url: null,
      created_at: now,
    },
    {
      id: ids.cpB,
      name: 'حاجز تجريبي (ب)',
      category_id: ids.catFlying,
      lat: 31.9905,
      lng: 35.135,
      description: 'مثال على حاجز مؤقت.',
      fields: { [ids.fieldWait]: 90, [ids.fieldStatus]: 'يُغلق أحيانًا' },
      thumbnail_url: null,
      created_at: now,
    },
    {
      id: ids.cpC,
      name: 'حاجز تجريبي (ج)',
      category_id: ids.catPermanent,
      lat: 31.872,
      lng: 35.214,
      description: '',
      fields: { [ids.fieldWait]: 120, [ids.fieldStatus]: 'مفتوح عادةً' },
      thumbnail_url: null,
      created_at: now,
    },
    { id: ids.cpD, name: 'بوابة تجريبية (د)', category_id: ids.catGate, lat: 32.03, lng: 35.262, description: '', fields: {}, thumbnail_url: null, created_at: now },
  ],
  interviews: [
    {
      id: '00000000-0000-4000-8000-000000000701',
      number: '1',
      title: 'مثال توضيحي: الطريق إلى العمل',
      tag_ids: [ids.tagWait],
      narrator: 'اسم الراوي (مثال)',
      researcher: 'اسم الباحث (مثال)',
      interview_date: '2025-01-15',
      body:
        'هذا نص تجريبي يوضّح شكل المقابلة كما ستظهر للقارئ. استبدله بنص المقابلة الحقيقي من لوحة الإدارة.\n\nخرجنا من القرية في الصباح الباكر بالسيارة على الشارع الرئيسي، ثم أُغلق الحاجز فاضطررنا لسلوك طريق ترابي، وأكملنا الطريق مشيًا على الأقدام.\n\nيمكن أن يمتد النص لعدة فقرات، وتظهر كل فقرة منفصلة.',
      youtube_links: [],
      routes: [
        {
          id: '00000000-0000-4000-8000-000000000711',
          from: 'قرية تجريبية',
          to: 'رام الله',
          date: '2025-01-15',
          features: [
            line([[35.094, 32.006], [35.112, 31.999], [35.135, 31.9905]], ids.modeCar),
            line([[35.135, 31.9905], [35.148, 31.982], [35.16, 31.97], [35.175, 31.956]], ids.modeDirt),
            line([[35.175, 31.956], [35.186, 31.94], [35.196, 31.922], [35.204, 31.905]], ids.modeFoot),
          ],
        },
      ],
      checkpoint_ids: [ids.cpB, ids.cpA],
      media: [],
      created_at: now,
    },
    {
      id: '00000000-0000-4000-8000-000000000702',
      number: '2',
      title: 'مثال توضيحي: إغلاق مفاجئ',
      tag_ids: [ids.tagBlocked, ids.tagInjury],
      narrator: 'اسم الراوي (مثال)',
      researcher: 'اسم الباحث (مثال)',
      interview_date: '2025-02-03',
      body: 'نص تجريبي لمقابلة ثانية. يُستبدل بالنص الحقيقي.',
      youtube_links: [{ title: 'رابط فيديو (مثال)', url: 'https://www.youtube.com/' }],
      routes: [
        {
          id: '00000000-0000-4000-8000-000000000721',
          from: 'بلدة تجريبية',
          to: 'رام الله',
          date: '2025-02-03',
          features: [line([[35.232, 31.845], [35.222, 31.86], [35.214, 31.872], [35.209, 31.89], [35.205, 31.902]], ids.modeCar)],
        },
      ],
      checkpoint_ids: [ids.cpC],
      media: [],
      created_at: now,
    },
  ],
  social_posts: [
    { id: '00000000-0000-4000-8000-000000000801', checkpoint_id: ids.cpA, platform: 'facebook', handle: 'صفحة إخبارية (مثال)', posted_at: '2025-02-10', body: 'منشور تجريبي: الحاجز مغلق منذ الصباح والطابور طويل جدًا.', url: 'https://example.com/', created_at: now },
    { id: '00000000-0000-4000-8000-000000000802', checkpoint_id: ids.cpA, platform: 'x', handle: '@example', posted_at: '2025-02-11', body: 'منشور تجريبي ثانٍ عن ساعات الانتظار.', url: 'https://example.com/', created_at: now },
    { id: '00000000-0000-4000-8000-000000000803', checkpoint_id: ids.cpC, platform: 'telegram', handle: 'قناة محلية (مثال)', posted_at: '2025-02-05', body: 'منشور تجريبي: أزمة خانقة على الحاجز.', url: 'https://example.com/', created_at: now },
  ],
  // No demo context shapes: any invented settlement/road drawn on real land would mislead.
  context_features: [],
};
