import { customers, grades, materials, recipes } from './data.js';
import { canAfford, dailyOrders, deliveryItem, initialState, loadGame, nextWorkshop, play, saveKey, suggestedPrice, workshop } from './game.js';

const stats = document.querySelector('#stats');
const board = document.querySelector('#board');
const navigation = document.querySelector('#navigation');
const log = document.querySelector('#log');
const dialog = document.querySelector('#story');
const accounts = document.querySelector('#accounts');
const saveStatus = document.querySelector('#save-status');
const announcement = document.querySelector('#announcement');

let state;
let view = 'shop';
let feedback = '';
let allowSave = true;

try {
  ({ state } = loadGame(localStorage));
} catch {
  state = initialState();
  allowSave = false;
  saveStatus.textContent = '저장 데이터를 읽을 수 없어 이번 플레이는 저장하지 않습니다.';
}

function save() {
  if (!allowSave) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
    saveStatus.textContent = '이 브라우저에 자동 저장됨';
  } catch {
    saveStatus.textContent = '자동 저장을 완료하지 못했습니다.';
  }
}

function costText(cost) {
  return Object.entries(cost).map(([id, count]) => `${materials[id].name} ${count}`).join(' · ');
}

function action(label, type, id, enabled = true, style = 'primary') {
  return `<button type="button" class="${style}" data-action="${type}" data-id="${id}" ${enabled ? '' : 'disabled'}>${label}</button>`;
}

function heading(title, description, detail = '') {
  return `<div class="board-heading"><div><h2>${title}</h2><p>${description}</p></div>${detail}</div>
    <p class="feedback" role="alert" ${feedback ? '' : 'hidden'}>${feedback}</p>`;
}

function renderShop() {
  const displayed = state.items.filter((item) => item.price !== null).length;
  const inventory = state.items.filter((item) => item.price === null && !recipes[item.recipe].tool).length;
  const { work, shelves } = workshop(state);
  const next = nextWorkshop(state);
  const stations = [
    ['⚒︎', '제작 작업대', `오늘 작업 ${state.work} / ${work}회 남음`, 'forge'],
    ['◇', '판매 진열대', `진열 ${displayed} / ${shelves}칸 · 판매 재고 ${inventory}개`, 'shelf'],
    ['▰', '재료 상점', '철괴 · 목재 · 석탄', 'supplies'],
  ];
  const upgrade = next ?
    action(`${next.cost} G로 확장`, 'upgrade', 'workshop', state.gold >= next.cost) : '';
  return heading('대장간 운영', '수리와 제작으로 벌고, 작업대와 진열대를 확장해 더 많이 판매하세요.') +
    `<div class="station-grid">${stations.map(([icon, title, status, target]) =>
      `<button class="station" data-view="${target}"><span class="item-icon" aria-hidden="true">${icon}</span>
      <span><strong>${title}</strong><small>${status}</small></span></button>`
    ).join('')}</div>
    <h3 class="subheading">오늘의 일감</h3>` + renderOrderCards() +
    `<article class="card compact expansion"><span class="item-icon" aria-hidden="true">▥</span>
      <div class="card-main"><p class="customer">대장간 ${state.level + 1}단계</p><h3>시설 확장</h3>
      <p class="requirement">${next ? `다음 단계 · 하루 작업 ${next.work}회 · 진열대 ${next.shelves}칸` : '최대 단계에 도달했습니다.'}</p></div>${upgrade}
    </article>`;
}

function renderOrderCards() {
  const active = dailyOrders(state).filter((order) => !order.completed);
  const content = active.map((order) => {
    const customer = customers[order.customer];
    const repair = order.type === 'repair';
    const eligible = repair ? state.work > 0 && canAfford(state, order.materials) : deliveryItem(state, order);
    const details = repair ? `${costText(order.materials)} · 작업 1회` : `${recipes[order.recipe].name} · 일반 이상`;
    const status = repair ? (state.work ? '수리하기' : '오늘 작업 마감') :
      (eligible ? '납품하기' : '제작으로 이동');
    const control = repair || eligible ?
      action(status, 'order', order.id, eligible) :
      `<button class="secondary" data-recipe="${order.recipe}">${status} <span aria-hidden="true">→</span></button>`;
    return `<article class="card order-card">
      <div class="portrait ${customer.portrait}" aria-hidden="true"></div>
      <div class="card-main"><p class="customer">${customer.name} <span>· ${customer.occupation}</span></p>
        <h3>${order.title}</h3>
        <p class="requirement">${details}</p></div>
      <div class="card-controls"><span class="tag">${repair ? '수리' : '맞춤 제작'}</span>
        <span class="reward">${order.reward} G</span>${control}</div>
    </article>`;
  });
  return content.join('') || '<p class="empty">오늘 일감을 모두 마쳤습니다. 다음 영업일에 새 일감이 들어옵니다.</p>';
}

function renderOrders() {
  return heading('의뢰 장부', '수리에는 작업 기회 1회가 필요합니다. 맞춤 제작품은 창고에서 바로 납품할 수 있습니다.') +
    renderOrderCards();
}

function renderForge() {
  const content = Object.entries(recipes).map(([id, recipe]) => `<article class="card compact" id="recipe-${id}">
    <span class="item-icon" aria-hidden="true">${recipe.symbol}</span>
    <div class="card-main"><p class="customer">${recipe.category}</p><h3>${recipe.name}</h3>
      <p class="requirement">${costText(recipe.materials)} · 작업 1회</p></div>
    ${action(state.work ? '제작하기' : '오늘 작업 마감', 'craft', id,
    state.work > 0 && canAfford(state, recipe.materials))}
  </article>`);
  return heading('제작 작업대', '제작을 시작하면 재료와 작업 기회 1회를 사용합니다.') +
    `<ul class="grade-list" aria-label="장비 등급 순서">${grades.map((grade) =>
      `<li class="grade ${grade.id}">${grade.name}</li>`).join('')}</ul>${content.join('')}`;
}

function renderShelf() {
  const shelfSize = workshop(state).shelves;
  const displayed = state.items.filter((item) => item.price !== null);
  const inventory = state.items.filter((item) => item.price === null);
  function itemCard(item) {
    const recipe = recipes[item.recipe];
    const grade = grades.find(({ id }) => id === item.grade);
    const listed = item.price !== null;
    return `<article class="card compact stock-card">
      <span class="item-icon" aria-hidden="true">${recipe.symbol}</span>
      <div class="card-main"><p class="grade ${grade.id}">${grade.name}</p><h3>${recipe.name}</h3>
        <p class="requirement">${recipe.tool ? '전용 도구 · 창고 보관' : `권장가 ${suggestedPrice(item)} G`}</p></div>
      ${recipe.tool ? '' : `<form class="price-form" data-stock="${item.id}">
        <label class="sr-only" for="price-${item.id}">${recipe.name} 판매가</label>
        <input id="price-${item.id}" name="price" type="number" inputmode="numeric" min="1" max="999"
          required value="${item.price ?? suggestedPrice(item)}">
        <button type="submit" class="secondary" ${!listed && displayed.length >= shelfSize ? 'disabled' : ''}>
          ${listed ? '가격 수정' : '진열하기'}</button>
        ${listed ? action('내리기', 'remove', item.id, true, 'quiet') : ''}
      </form>`}
    </article>`;
  }
  return heading('진열대', '하루를 마감하면 손님들이 취향과 예산에 맞는 물품을 삽니다.',
    `<span class="count">${displayed.length} / ${shelfSize}칸</span>`) +
    (displayed.map(itemCard).join('') || '<p class="empty">진열대가 비어 있습니다.</p>') +
    '<h3 class="subheading">창고</h3>' +
    (inventory.map(itemCard).join('') || '<p class="empty">보관 중인 완성품이 없습니다.</p>');
}

function renderSupplies() {
  return heading('재료 상점', '작업에 쓸 재료를 한 개씩 살 수 있습니다.') +
    Object.entries(materials).map(([id, material]) => `<article class="card compact">
      <span class="item-icon" aria-hidden="true">${material.symbol}</span>
      <div class="card-main"><h3>${material.name}</h3><p class="requirement">보유 ${state.materials[id]}개</p></div>
      ${action(`${material.price} G에 구입`, 'buy', id, state.gold >= material.price)}
    </article>`).join('');
}

const views = { shop: renderShop, orders: renderOrders, forge: renderForge, shelf: renderShelf, supplies: renderSupplies };

function render() {
  const monthDay = (state.day - 1) % 30 + 1;
  const season = ['봄', '여름', '가을', '겨울'][Math.floor((state.day - 1) / 30) % 4];
  document.querySelector('.hero .eyebrow').textContent = `${season} · 마을 어귀`;
  stats.innerHTML = [
    ['▣', '날짜', `${season} ${monthDay}일`],
    ['◈', '보유 금화', `${state.gold} G`],
    ['⚒', '남은 작업', `${state.work} / ${workshop(state).work}`],
    ['▰', '보유 재료', costText(state.materials)],
  ].map(([icon, label, value]) => `<div class="stat"><span class="stat-icon" aria-hidden="true">${icon}</span>
    <div><div class="stat-label">${label}</div><strong>${value}</strong></div></div>`).join('');
  for (const tab of navigation.querySelectorAll('button')) {
    if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  board.innerHTML = views[view]();
  const yesterday = state.yesterday;
  accounts.innerHTML = `<div><dt>오늘 매출</dt><dd>${state.today.revenue} G</dd></div>
    <div><dt>오늘 지출</dt><dd>${state.today.expenses} G</dd></div>
    <div><dt>누적 판매</dt><dd>${state.lifetimeSales}개</dd></div>` +
    (yesterday ? `<div><dt>어제 순수입</dt><dd>${yesterday.revenue - yesterday.expenses} G</dd></div>` : '');
  log.replaceChildren(...state.log.slice(0, 5).map(({ day, message }) => {
    const entry = document.createElement('li');
    const date = document.createElement('span');
    date.textContent = `${day}일차`;
    const description = document.createElement('p');
    description.textContent = message;
    entry.append(date, description);
    return entry;
  }));
}

function perform(type, id, price) {
  try {
    const result = play(state, type, id, price);
    state = result.state;
    feedback = '';
    announcement.textContent = result.message;
    save();
    render();
    return true;
  } catch (error) {
    feedback = error.message;
    render();
    return false;
  }
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const fromBoard = board.contains(button);
  const { action: type, id, view: selected, recipe } = button.dataset;
  if (type) {
    if (type === 'day') view = 'shop';
    perform(type, id);
    board.querySelector(`button[data-action="${type}"][data-id="${id}"]:not(:disabled)`)?.focus();
  } else if (selected || recipe) {
    view = selected || 'forge';
    feedback = '';
    render();
    if (recipe) {
      const target = document.getElementById(`recipe-${recipe}`);
      target.scrollIntoView({ block: 'nearest' });
      target.querySelector('button:not(:disabled)')?.focus();
    } else if (fromBoard) {
      navigation.querySelector(`[data-view="${selected}"]`)?.focus();
    }
  }
});

board.addEventListener('submit', (event) => {
  const form = event.target;
  if (!form.matches('[data-stock]')) return;
  event.preventDefault();
  perform('stock', form.dataset.stock, Number(new FormData(form).get('price')));
  document.getElementById(`price-${form.dataset.stock}`)?.focus();
});

document.querySelector('#story-button').addEventListener('click', () => dialog.showModal());
render();
save();
