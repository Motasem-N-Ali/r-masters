-- Optional starter legend, after the interview book's map legend. Run after schema.sql.
-- Everything here can be renamed, recolored or deleted later from /admin → مفتاح الخريطة.

insert into public.legend_items (kind, name, symbol, color, line_style, line_width, fill_opacity, sort) values
  ('checkpoint',   'حاجز عسكري دائم',          'box-x',  '#8c1c13', 'solid',  3,   0.55, 1),
  ('checkpoint',   'حاجز طيّار (مؤقت)',          'flying', '#c2571a', 'solid',  3,   0.55, 2),
  ('checkpoint',   'بوابة حديدية',              'gate',   '#3d3a7a', 'solid',  3,   0.55, 3),
  ('checkpoint',   'ساتر ترابي / مكعّبات',       'mound',  '#6b4f2a', 'solid',  3,   0.55, 4),
  ('travel_mode',  'بالسيارة على شارع معبّد',    'circle', '#1f1d1a', 'chain',  3,   0.55, 10),
  ('travel_mode',  'بالسيارة على طريق ترابي',    'circle', '#1f1d1a', 'ladder', 3,   0.55, 11),
  ('travel_mode',  'مشيًا على الأقدام',          'circle', '#8c1c13', 'dashed', 3,   0.55, 12),
  ('context_area', 'مستعمرة إسرائيلية',          'circle', '#2b2b2b', 'solid',  3,   0.55, 20),
  ('context_line', 'طريق التفافي',               'circle', '#7a7366', 'double', 2.5, 0.55, 21);
