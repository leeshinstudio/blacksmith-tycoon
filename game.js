import { customers, grades, jobRotation, materials, orders, recipes, workshopLevels } from './data.js';

export const saveKey = 'blacksmith-tycoon.prototype.v1';
export const workshop = (state) => workshopLevels[state.level];
export const nextWorkshop = (state) => workshopLevels[state.level + 1];

function newLedger() {
  return { revenue: 0, expenses: 0, sold: 0 };
}

export function initialState() {
  return {
    version: 1,
    day: 1,
    gold: 34,
    work: workshopLevels[0].work,
    level: 0,
    materials: { iron: 5, wood: 4, coal: 3 },
    items: [],
    completed: [],
    today: newLedger(),
    yesterday: null,
    lifetimeSales: 0,
    crafted: 0,
    nextItem: 1,
    log: [{ day: 1, message: '대장간을 열었습니다.' }],
  };
}

export function loadGame(storage) {
  const raw = storage.getItem(saveKey);
  if (raw === null) return { state: initialState(), isNew: true };
  const state = JSON.parse(raw);
  const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
  const validLedger = (ledger) => ledger && [ledger.revenue, ledger.expenses, ledger.sold].every(isCount);
  const validItem = (item) => item && isCount(item.id) && Object.hasOwn(recipes, item.recipe) &&
    gradeRank(item.grade) >= 0 && (item.price === null || (isCount(item.price) && item.price >= 1 && item.price <= 999));
  if (state?.version !== 1 ||
      ![state.day, state.gold, state.work, state.crafted, state.nextItem].every(isCount) ||
      state.day < 1 ||
      !Object.keys(materials).every((id) => isCount(state.materials?.[id])) ||
      !Array.isArray(state.items) || !state.items.every(validItem) ||
      !Array.isArray(state.completed) || !state.completed.every((id) => typeof id === 'string') ||
      !Array.isArray(state.log) || !state.log.every((entry) => isCount(entry?.day) && typeof entry.message === 'string')) {
    throw new Error('저장 형식을 읽을 수 없습니다.');
  }
  state.level ??= 0;
  state.today ??= newLedger();
  state.yesterday ??= null;
  state.lifetimeSales ??= 0;
  if (!isCount(state.level) || !workshop(state) || state.work > workshop(state).work ||
      !isCount(state.lifetimeSales) || !validLedger(state.today) ||
      (state.yesterday !== null && !validLedger(state.yesterday))) {
    throw new Error('저장 형식을 읽을 수 없습니다.');
  }
  return { state, isNew: false };
}

export function dailyOrders(state) {
  return jobRotation[(state.day - 1) % jobRotation.length].map((template) => ({
    id: `${state.day}-${template}`,
    ...orders[template],
    completed: state.completed.includes(`${state.day}-${template}`) ||
      (state.day === 1 && state.completed.includes(template)),
  }));
}

export function canAfford(state, cost) {
  return Object.entries(cost).every(([id, count]) => state.materials[id] >= count);
}

export function gradeRank(id) {
  return grades.findIndex((grade) => grade.id === id);
}

export function suggestedPrice(item) {
  const recipe = recipes[item.recipe];
  const buyerBudgets = Object.values(customers).filter((buyer) => buyer.likes.includes(recipe.category))
    .map((buyer) => buyer.budget);
  return Math.min(recipe.value + gradeRank(item.grade) * 5, Math.max(0, ...buyerBudgets));
}

export function deliveryItem(state, order) {
  return state.items
    .filter((item) => item.recipe === order.recipe && item.price === null &&
      gradeRank(item.grade) >= gradeRank(order.minimumGrade))
    .sort((left, right) => gradeRank(left.grade) - gradeRank(right.grade))[0];
}

function record(state, message) {
  state.log.unshift({ day: state.day, message });
  state.log = state.log.slice(0, 12);
  return message;
}

function useWork(state, cost) {
  if (state.work <= 0) throw new Error('오늘 작업을 마쳤습니다. 하루를 마감하세요.');
  if (!canAfford(state, cost)) throw new Error('재료가 부족합니다.');
  state.work -= 1;
  for (const [id, count] of Object.entries(cost)) state.materials[id] -= count;
}

function completeOrder(state, id) {
  const order = dailyOrders(state).find((entry) => entry.id === id && !entry.completed);
  if (!order) throw new Error('오늘 남은 의뢰를 확인하세요.');
  if (order.type === 'repair') {
    useWork(state, order.materials);
  } else {
    const item = deliveryItem(state, order);
    if (!item) throw new Error('창고에 조건에 맞는 물품이 필요합니다.');
    state.items = state.items.filter(({ id }) => id !== item.id);
  }
  state.completed.push(id);
  state.gold += order.reward;
  state.today.revenue += order.reward;
  return record(state, `${customers[order.customer].name}의 의뢰 완료 · +${order.reward} G`);
}

function craft(state, id, random) {
  const recipe = recipes[id];
  if (!Object.hasOwn(recipes, id)) throw new Error('알 수 없는 제작법입니다.');
  useWork(state, recipe.materials);
  const roll = 100 * random() + Math.min(state.crafted, 10);
  const rank = [75, 91, 98, 102].filter((threshold) => roll >= threshold).length;
  const grade = grades[rank];
  state.items.push({ id: state.nextItem++, recipe: id, grade: grade.id, price: null });
  state.crafted += 1;
  return record(state, `${recipe.name} 제작 · ${grade.name}`);
}

function stock(state, id, price) {
  const item = state.items.find((entry) => entry.id === Number(id));
  if (!item || recipes[item.recipe].tool) throw new Error('진열할 수 없는 물품입니다.');
  if (!Number.isInteger(price) || price < 1 || price > 999) throw new Error('가격은 1~999 G로 입력하세요.');
  if (item.price === null && state.items.filter((entry) => entry.price !== null).length >= workshop(state).shelves) {
    throw new Error('진열대가 가득 찼습니다.');
  }
  item.price = price;
  return record(state, `${recipes[item.recipe].name} 진열 · ${price} G`);
}

function buy(state, id) {
  const material = materials[id];
  if (!Object.hasOwn(materials, id) || state.gold < material.price) throw new Error('재료를 살 금화가 부족합니다.');
  state.gold -= material.price;
  state.today.expenses += material.price;
  state.materials[id] += 1;
  return record(state, `${material.name} 1개 구입 · -${material.price} G`);
}

function closeDay(state) {
  const buyers = Object.values(customers);
  for (let visit = 0; visit < workshop(state).shelves; visit++) {
    const buyer = buyers[(state.day - 1 + visit) % buyers.length];
    const item = state.items.filter((entry) => entry.price !== null &&
      buyer.likes.includes(recipes[entry.recipe].category) &&
      entry.price <= Math.min(buyer.budget, suggestedPrice(entry)))
      .sort((left, right) => left.price - right.price)[0];
    if (!item) continue;
    state.gold += item.price;
    state.today.revenue += item.price;
    state.today.sold += 1;
    state.lifetimeSales += 1;
    state.items = state.items.filter(({ id }) => id !== item.id);
    record(state, `${buyer.name}에게 ${recipes[item.recipe].name} 판매 · +${item.price} G`);
  }
  state.yesterday = state.today;
  state.today = newLedger();
  state.day += 1;
  state.work = workshop(state).work;
  // Keep a repair available if the shop runs out of both supplies and cash.
  const repair = dailyOrders(state).find((order) => order.type === 'repair');
  for (const [id, count] of Object.entries(repair.materials)) {
    if (state.materials[id] < count && state.gold < materials[id].price) {
      state.materials[id] = count;
      record(state, `수리 손님이 ${materials[id].name}을 가져왔습니다.`);
    }
  }
  return record(state, `${state.day}일차 영업 시작 · 어제 ${state.yesterday.sold}개 판매 · 매출 ${state.yesterday.revenue} G`);
}

const actions = {
  upgrade(state) {
    const next = nextWorkshop(state);
    if (!next || state.gold < next.cost) throw new Error('대장간을 확장할 금화가 부족합니다.');
    state.gold -= next.cost;
    state.today.expenses += next.cost;
    state.work += next.work - workshop(state).work;
    state.level += 1;
    return record(state, `대장간 확장 · 작업 ${next.work}회 · 진열 ${next.shelves}칸`);
  },
  order: completeOrder,
  craft: (state, id, price, random) => craft(state, id, random),
  stock,
  remove(state, id) {
    const item = state.items.find((entry) => entry.id === Number(id) && entry.price !== null);
    if (!item) throw new Error('진열된 물품을 찾을 수 없습니다.');
    item.price = null;
    return record(state, `${recipes[item.recipe].name}을(를) 창고에 보관했습니다.`);
  },
  buy,
  day: closeDay,
};

export function play(current, action, id, price, random = Math.random) {
  if (!Object.hasOwn(actions, action)) throw new Error('지원하지 않는 작업입니다.');
  const state = structuredClone(current);
  const message = actions[action](state, id, price, random);
  return { state, message };
}
