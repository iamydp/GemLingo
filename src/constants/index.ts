// Sorted by total speakers (native + L2) descending
export const SUPPORTED_LANGUAGES = [
  // Europe (28)
  {code: 'en', flag: '🇺🇸'},
  {code: 'es', flag: '🇪🇸'},
  {code: 'fr', flag: '🇫🇷'},
  {code: 'pt', flag: '🇧🇷'},
  {code: 'ru', flag: '🇷🇺'},
  {code: 'de', flag: '🇩🇪'},
  {code: 'it', flag: '🇮🇹'},
  {code: 'pl', flag: '🇵🇱'},
  {code: 'uk', flag: '🇺🇦'},
  {code: 'nl', flag: '🇳🇱'},
  {code: 'ro', flag: '🇷🇴'},
  {code: 'el', flag: '🇬🇷'},
  {code: 'hu', flag: '🇭🇺'},
  {code: 'cs', flag: '🇨🇿'},
  {code: 'sr', flag: '🇷🇸'},
  {code: 'sv', flag: '🇸🇪'},
  {code: 'bg', flag: '🇧🇬'},
  {code: 'hy', flag: '🇦🇲'},
  {code: 'da', flag: '🇩🇰'},
  {code: 'fi', flag: '🇫🇮'},
  {code: 'no', flag: '🇳🇴'},
  {code: 'sk', flag: '🇸🇰'},
  {code: 'hr', flag: '🇭🇷'},
  {code: 'ka', flag: '🇬🇪'},
  {code: 'lt', flag: '🇱🇹'},
  {code: 'sl', flag: '🇸🇮'},
  {code: 'lv', flag: '🇱🇻'},
  {code: 'et', flag: '🇪🇪'},
  // East Asia (3)
  {code: 'zh', flag: '🇨🇳'},
  {code: 'ja', flag: '🇯🇵'},
  {code: 'ko', flag: '🇰🇷'},
  // South Asia (3)
  {code: 'hi', flag: '🇮🇳'},
  {code: 'ur', flag: '🇵🇰'},
  {code: 'ne', flag: '🇳🇵'},
  // Southeast Asia (8)
  {code: 'vi', flag: '🇻🇳'},
  {code: 'th', flag: '🇹🇭'},
  {code: 'id', flag: '🇮🇩'},
  {code: 'ms', flag: '🇲🇾'},
  {code: 'tl', flag: '🇵🇭'},
  {code: 'my', flag: '🇲🇲'},
  {code: 'lo', flag: '🇱🇦'},
  {code: 'km', flag: '🇰🇭'},
  // Central Asia (4)
  {code: 'uz', flag: '🇺🇿'},
  {code: 'kk', flag: '🇰🇿'},
  {code: 'az', flag: '🇦🇿'},
  {code: 'mn', flag: '🇲🇳'},
  // Middle East (4)
  {code: 'ar', flag: '🇸🇦'},
  {code: 'he', flag: '🇮🇱'},
  {code: 'fa', flag: '🇮🇷'},
  {code: 'tr', flag: '🇹🇷'},
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const COUNTRY_TO_LANGUAGE: Record<string, LanguageCode> = {
  CN: 'zh',
  TW: 'zh',
  HK: 'zh',
  US: 'en',
  GB: 'en',
  AU: 'en',
  CA: 'en',
  NZ: 'en',
  IN: 'hi',
  JP: 'ja',
  KR: 'ko',
  ES: 'es',
  MX: 'es',
  AR: 'es',
  CO: 'es',
  CL: 'es',
  PE: 'es',
  FR: 'fr',
  BE: 'fr',
  DE: 'de',
  AT: 'de',
  CH: 'de',
  IT: 'it',
  BR: 'pt',
  PT: 'pt',
  SA: 'ar',
  AE: 'ar',
  EG: 'ar',
  JO: 'ar',
  RU: 'ru',
  TH: 'th',
  VN: 'vi',
  ID: 'id',
  MY: 'ms',
  PH: 'tl',
  TR: 'tr',
  PK: 'ur',
  IR: 'fa',
  PL: 'pl',
  UA: 'uk',
  RO: 'ro',
  NL: 'nl',
  SE: 'sv',
  NO: 'no',
  DK: 'da',
  FI: 'fi',
  GR: 'el',
  HU: 'hu',
  CZ: 'cs',
  SK: 'sk',
  BG: 'bg',
  RS: 'sr',
  HR: 'hr',
  SI: 'sl',
  LT: 'lt',
  LV: 'lv',
  EE: 'et',
  GE: 'ka',
  AM: 'hy',
  AZ: 'az',
  UZ: 'uz',
  KZ: 'kk',
  MN: 'mn',
  NP: 'ne',
  MM: 'my',
  LA: 'lo',
  KH: 'km',
  IL: 'he',
};

export type SceneMode =
  | 'general'
  | 'dining'
  | 'hotel'
  | 'transport'
  | 'shopping'
  | 'medical'
  | 'sightseeing';

export const SCENE_MODES: SceneMode[] = [
  'general',
  'dining',
  'hotel',
  'transport',
  'shopping',
  'medical',
  'sightseeing',
];

export const SCENE_PROMPTS: Record<SceneMode, string> = {
  general:
    'You are a professional translator. Translate the following text accurately and naturally.',
  dining:
    'You are a restaurant translation assistant. Translate with focus on food, menu items, ordering, dietary requirements, and dining etiquette.',
  hotel:
    'You are a hotel translation assistant. Translate with focus on accommodation, check-in/out, room service, amenities, and booking.',
  transport:
    'You are a transportation translation assistant. Translate with focus on directions, tickets, schedules, stations, and navigation.',
  shopping:
    'You are a shopping translation assistant. Translate with focus on prices, bargaining, sizes, colors, and product descriptions.',
  medical:
    'You are a medical translation assistant. Translate with focus on symptoms, medications, allergies, emergencies, and healthcare. Prioritize clarity and precision.',
  sightseeing:
    'You are a tourism translation assistant. Translate with focus on attractions, tickets, guided tours, cultural context, and photography.',
};

export const COLORS = {
  primary: '#6C5CE7',
  primaryLight: '#a29bfe',
  primaryBg: '#f0edff',
  success: '#27ae60',
  successBg: '#e8f5e9',
  warning: '#fdcb6e',
  danger: '#e17055',
  text: '#2d3436',
  textSecondary: '#636e72',
  background: '#f8f9fa',
  white: '#ffffff',
  border: '#dfe6e9',
  disabled: '#b2bec3',
};
