export const STORAGE_KEY = 'mince-pie-challenge:v1';
export const MAX_SCORE = 5;
// Local-network HTTP on the party iPad does not expose crypto.randomUUID.
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
}
export function freshState() {
  return { version: 2, title: 'The Mince Pie Challenge', pies: [], orders: [], published: [], publishedCount: 0, finished: false };
}
export function ratings(state) {
  return state.orders.flatMap(order => order.status === 'cancelled' ? [] : order.items.filter(item => item.score !== null).map(item => ({ pieId: item.pieId, score: item.score })));
}
export function remaining(state, pieId) {
  const pie = state.pies.find(p => p.id === pieId);
  return pie.quantity - state.orders.filter(o => o.status !== 'cancelled').reduce((n, o) => n + o.items.filter(i => i.pieId === pieId).length, 0);
}
export function availablePies(state) { return state.pies.filter(p => remaining(state, p.id) > 0); }
export function placeOrder(state, { name, count, temperature, toppings }, random = Math.random) {
  if (state.finished) throw new Error('This challenge has finished.');
  if (!name.trim() || name.trim().length > 60) throw new Error('Please enter a name (up to 60 characters).');
  const available = availablePies(state);
  if (!Number.isInteger(count) || count < 1 || count > available.length) throw new Error('Choose a number within the available varieties.');
  if (!['hot', 'cold'].includes(temperature) || !Array.isArray(toppings) || toppings.some(t => !['Cream', 'Custard', 'Ice cream'].includes(t))) throw new Error('Please check the serving choices.');
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }
  const order = { id: newId(), name: name.trim(), temperature, toppings: [...new Set(toppings)], status: 'pending', createdAt: new Date().toISOString(), items: available.slice(0, count).map(p => ({ pieId: p.id, score: null })) };
  state.orders.push(order);
  return order;
}
export function publish(state) {
  state.published = structuredClone(ratings(state));
  state.publishedCount = state.published.length;
}
export function addScore(state, orderId, pieId, score) {
  if (state.finished) throw new Error('This challenge has finished.');
  const order = state.orders.find(o => o.id === orderId);
  if (!order || !['served', 'complete'].includes(order.status)) throw new Error('Mark this order as served before scoring.');
  const item = order.items.find(i => i.pieId === pieId);
  if (!item || item.score !== null || !Number.isInteger(score) || score < 1 || score > MAX_SCORE) throw new Error('Choose a score from 1 to 5 for an unscored pie.');
  item.score = score;
  if (order.items.every(i => i.score !== null)) order.status = 'complete';
  if (ratings(state).length % 3 === 0) publish(state);
}
export function leaderboard(state) {
  return state.pies.map(pie => {
    const scores = state.published.filter(r => r.pieId === pie.id).map(r => r.score);
    return { ...pie, count: scores.length, average: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null };
  }).sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.number - b.number);
}
export function validateState(s) {
  const fail = () => { throw new Error('This file is not a valid Mince Pie Challenge backup.'); };
  if (!s || ![1, 2].includes(s.version) || typeof s.title !== 'string' || !s.title.trim() || s.title.length > 80 || typeof s.finished !== 'boolean' || !Array.isArray(s.pies) || !Array.isArray(s.orders) || !Array.isArray(s.published)) fail();
  const maxScore = s.version === 1 ? 10 : MAX_SCORE;
  if (s.pies.length > 100 || s.orders.length > 10000) fail();
  const ids = new Set(), numbers = new Set(), orderIds = new Set();
  for (const p of s.pies) {
    if (typeof p.id !== 'string' || ids.has(p.id) || !Number.isInteger(p.number) || p.number < 1 || p.number > 999 || numbers.has(p.number) || typeof p.source !== 'string' || !p.source.trim() || p.source.length > 100 || !Number.isInteger(p.quantity) || p.quantity < 0 || p.quantity > 10000) fail();
    ids.add(p.id); numbers.add(p.number);
  }
  for (const o of s.orders) {
    if (typeof o.id !== 'string' || orderIds.has(o.id) || typeof o.name !== 'string' || !o.name.trim() || o.name.length > 60 || !['hot', 'cold'].includes(o.temperature) || !Array.isArray(o.toppings) || o.toppings.some(t => !['Cream', 'Custard', 'Ice cream'].includes(t)) || !['pending', 'served', 'complete', 'cancelled'].includes(o.status) || !Array.isArray(o.items) || !o.items.length) fail();
    orderIds.add(o.id);
    const seen = new Set();
    for (const i of o.items) {
      if (!ids.has(i.pieId) || seen.has(i.pieId) || (i.score !== null && (!Number.isInteger(i.score) || i.score < 1 || i.score > maxScore))) fail();
      seen.add(i.pieId);
    }
    if ((o.status === 'pending' || o.status === 'cancelled') && o.items.some(i => i.score !== null)) fail();
    if ((o.status === 'complete') !== o.items.every(i => i.score !== null)) fail();
  }
  if (s.pies.some(p => remaining(s, p.id) < 0)) fail();
  const all = ratings(s);
  if (!Number.isInteger(s.publishedCount) || s.publishedCount !== s.published.length || s.published.length > all.length || (!s.finished && s.published.length % 3 !== 0) || (s.finished && s.published.length !== all.length)) fail();
  const pool = all.map(r => `${r.pieId}:${r.score}`);
  for (const r of s.published) {
    const i = pool.indexOf(`${r.pieId}:${r.score}`);
    if (i === -1) fail();
    pool.splice(i, 1);
  }
  if (s.version === 1) {
    const converted = structuredClone(s);
    converted.version = 2;
    for (const order of converted.orders) for (const item of order.items) if (item.score !== null) item.score = Math.ceil(item.score / 2);
    for (const rating of converted.published) rating.score = Math.ceil(rating.score / 2);
    return converted;
  }
  return s;
}
