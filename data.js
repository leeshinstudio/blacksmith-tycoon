export const materials = {
  iron: { name: '철괴', price: 6, symbol: '◆' },
  wood: { name: '목재', price: 4, symbol: '▰' },
  coal: { name: '석탄', price: 3, symbol: '●' },
};

// Array order determines quality rank.
export const grades = [
  { id: 'common', name: '일반' },
  { id: 'uncommon', name: '희귀' },
  { id: 'rare', name: '레어' },
  { id: 'legendary', name: '전설' },
  { id: 'mythic', name: '신화' },
];

export const recipes = {
  sickle: { name: '철 낫', category: '농기구', symbol: '☾', materials: { iron: 1, wood: 1 }, value: 24 },
  knife: { name: '식칼', category: '생활용품', symbol: '◭', materials: { iron: 1, coal: 1 }, value: 22 },
  shield: { name: '나무 방패', category: '방어구', symbol: '⬟', materials: { iron: 1, wood: 2 }, value: 32 },
  dagger: { name: '철 단검', category: '무기', symbol: '✦', materials: { iron: 2, wood: 1 }, value: 35 },
  hammer: { name: '작업 망치', category: '대장장이 도구', symbol: '⚒', materials: { iron: 2, wood: 1 }, value: 35, tool: true },
  pickaxe: { name: '철 곡괭이', category: '채집 도구', symbol: '⛏', materials: { iron: 2, wood: 2 }, value: 40, tool: true },
};

// A small set of customers for prototype testing.
export const customers = {
  mira: { name: '미라', occupation: '농부', portrait: 'mira', likes: ['농기구', '생활용품'], budget: 31 },
  roan: { name: '로안', occupation: '여행 상인', portrait: 'roan', likes: ['생활용품', '농기구'], budget: 38 },
  eda: { name: '에다', occupation: '마을 경비병', portrait: 'eda', likes: ['방어구', '무기'], budget: 46 },
};

export const orders = {
  'mira-sickle-repair': {
    customer: 'mira', type: 'repair', recipe: 'sickle', title: '무뎌진 낫 수리',
    materials: { coal: 1 }, reward: 16,
  },
  'eda-shield-order': {
    customer: 'eda', type: 'commission', recipe: 'shield', title: '순찰용 방패 제작',
    minimumGrade: 'common', reward: 40,
  },
  'roan-knife-order': {
    customer: 'roan', type: 'commission', recipe: 'knife', title: '여행용 식칼 제작',
    minimumGrade: 'common', reward: 29,
  },
  'eda-dagger-repair': {
    customer: 'eda', type: 'repair', recipe: 'dagger', title: '흔들리는 단검 손잡이 수리',
    materials: { wood: 1 }, reward: 20,
  },
};

export const jobRotation = [
  ['mira-sickle-repair', 'eda-shield-order'],
  ['eda-dagger-repair', 'roan-knife-order'],
];

export const workshopLevels = [
  { work: 3, shelves: 3, cost: 0 },
  { work: 4, shelves: 4, cost: 65 },
  { work: 5, shelves: 5, cost: 150 },
  { work: 6, shelves: 6, cost: 320 },
];
