// Social media platforms offered for curated posts.
export const PLATFORMS = [
  { key: 'facebook', name: 'فيسبوك', color: '#1b5fc1' },
  { key: 'x', name: 'إكس (تويتر)', color: '#1f1d1a' },
  { key: 'instagram', name: 'إنستغرام', color: '#b02e72' },
  { key: 'telegram', name: 'تيليغرام', color: '#1c86b8' },
  { key: 'tiktok', name: 'تيك توك', color: '#1f1d1a' },
  { key: 'youtube', name: 'يوتيوب', color: '#b3191f' },
  { key: 'whatsapp', name: 'واتساب', color: '#1d8a4a' },
  { key: 'other', name: 'أخرى', color: '#6b6458' },
];

const BY_KEY = new Map(PLATFORMS.map((p) => [p.key, p]));
export const platformOf = (key) => BY_KEY.get(key) ?? BY_KEY.get('other');
