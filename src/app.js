import { $, el, load, save, today, download } from './dom.js';
import * as B from './shop.js';
import { exampleShop } from './example.js';

const KEY = 'kantemba-v1';
const saved = load(KEY);
let shop = saved?.products ? saved : exampleShop(today());
let basket = {};
let buyer = '';

function say(text, bad = false) { $('note').textContent = text; $('note').className = bad ? 'note bad' : 'note'; }
function change(next, message = '') { save(KEY, next); shop = next; render(); say(message); }
function attempt(fn) { try { fn(); return true; } catch (e) { say(e.message, true); return false; } }
const id = () => crypto.randomUUID();
const field = (label, control) => el('label', { className: 'field' }, label, control);
const input = (name, props = {}) => el('input', { name, required: true, autocomplete: 'off', ...props });
const form = (title, fields, button, action, quiet) => el('form', { className: 'stack', onsubmit: e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); attempt(() => action(f)); } }, el('h3', { textContent: title }), fields, el('button', { className: quiet ? 'quiet' : '', textContent: button }));
const head = (...cells) => el('thead', {}, el('tr', {}, cells.map(([t, num]) => el('th', { scope: 'col', className: num ? 'num' : '', textContent: t }))));
const money = n => el('td', { className: 'num', textContent: B.kwacha(n) });

function put(productId, by) {
  const p = shop.products.find(x => x.id === productId); const next = (basket[productId] ?? 0) + by;
  if (next > p.stock) return say(p.stock ? `Only ${p.stock} ${p.name} left.` : `${p.name} is sold out.`, true);
  basket = { ...basket, [productId]: Math.max(0, next) }; if (!basket[productId]) delete basket[productId];
  say(''); render();
}

const pages = {
  sell() {
    const lines = Object.entries(basket).map(([pid, count]) => ({ ...shop.products.find(p => p.id === pid), count }));
    const sum = B.total(lines);
    return [
      el('h2', { textContent: 'What are they buying?' }),
      el('div', { className: 'till' },
        shop.products.length ? el('ul', { className: 'plain shelf' }, shop.products.map(p => { const left = p.stock - (basket[p.id] ?? 0); return el('li', {}, el('button', { type: 'button', id: `p-${p.id}`, disabled: left < 1, onclick: () => put(p.id, 1) }, el('span', { textContent: p.name }), el('strong', { textContent: B.kwacha(p.price) }), el('small', { textContent: left < 1 ? 'None left' : `${left} left` }))); }))
          : el('p', { className: 'empty' }, 'Your shelf is empty. ', el('a', { href: '#stock', textContent: 'Add your first product' }), '.'),
        el('section', { className: 'slip', 'aria-label': 'This sale' }, el('h3', { textContent: 'This sale' }),
          lines.length ? el('ul', { className: 'plain' }, lines.map(l => el('li', {}, el('span', { textContent: l.name }), el('span', { className: 'num', textContent: B.kwacha(l.price * l.count) }), el('span', { className: 'step' }, el('button', { type: 'button', className: 'quiet', id: `less-${l.id}`, 'aria-label': `One less ${l.name}`, textContent: '−', onclick: () => put(l.id, -1) }), el('b', { textContent: l.count }), el('button', { type: 'button', className: 'quiet', id: `more-${l.id}`, 'aria-label': `One more ${l.name}`, textContent: '+', onclick: () => put(l.id, 1) })))))
            : el('p', { className: 'soft', textContent: 'Tap a product to add it.' }),
          el('p', { className: 'sum' }, 'Total ', el('strong', { textContent: B.kwacha(sum) })),
          field('Paid with', el('select', { id: 'buyer', onchange: e => { buyer = e.target.value; } }, el('option', { value: '', textContent: 'Cash or mobile money' }), shop.customers.map(c => el('option', { value: c.id, selected: c.id === buyer, textContent: `Credit: ${c.name}` })))),
          el('button', { type: 'button', id: 'finish', disabled: !lines.length, textContent: 'Finish sale', onclick: () => attempt(() => { const next = B.sell(shop, { basket, customerId: buyer || null, date: today() }, id()); const wasCredit = buyer; basket = {}; buyer = ''; change(next, `${B.kwacha(sum)} sale saved${wasCredit ? ' to the credit book' : ''}.`); }) }))),
    ];
  },
  stock() {
    const rows = shop.products.map(p => ({ p, ...B.stockLevel(shop, p, today()) })).sort((a, b) => b.low - a.low || (a.daysLeft ?? 999) - (b.daysLeft ?? 999));
    const low = rows.filter(r => r.low).length; const names = shop.products.map(p => el('option', { value: p.id, textContent: p.name }));
    return [
      el('h2', { textContent: low ? `${low} ${low === 1 ? 'product needs' : 'products need'} restocking` : 'Your shelves are fine' }), el('p', { className: 'lead', textContent: 'Days left is worked out from what you sold in the last 7 days.' }),
      el('div', { className: 'two' },
        rows.length ? el('div', { className: 'scroll' }, el('table', {}, head(['Product'], ['Left', 1], ['Days left', 1], ['You paid', 1], ['You sell at', 1]), el('tbody', {}, rows.map(r => el('tr', {}, el('th', { scope: 'row' }, r.p.name, r.low && el('span', { className: 'flag', textContent: r.p.stock ? 'Buy more' : 'Sold out' })), el('td', { className: 'num', textContent: r.p.stock }), el('td', { className: 'num', textContent: r.daysLeft ?? 'No sales' }), money(r.p.cost), money(r.p.price)))))) : el('p', { className: 'empty', textContent: 'No products yet.' }),
        el('div', { className: 'stack gap' },
          shop.products.length > 0 && form('New stock arrived', [field('Product', el('select', { name: 'p' }, names)), field('How many', input('n', { inputMode: 'numeric' })), field('Price you paid for each', input('c', { inputMode: 'decimal' }))], 'Add stock', f => change(B.restock(shop, { productId: f.p, count: B.toCount(f.n), cost: B.toNgwee(f.c), date: today() }, id()), 'Stock added.')),
          form('Add a product', [field('Name', input('name', { maxLength: 60 })), field('Price you paid', input('cost', { inputMode: 'decimal' })), field('Price you sell at', input('price', { inputMode: 'decimal' })), field('How many you have', input('stock', { inputMode: 'numeric' })), field('Warn me when I have', input('reorder', { inputMode: 'numeric', value: 5 }))], 'Add product', f => change(B.addProduct(shop, { name: f.name, cost: B.toNgwee(f.cost), price: B.toNgwee(f.price), stock: B.toCount(f.stock), reorder: B.toCount(f.reorder) }, id()), `${f.name.trim()} is on the shelf.`), true))),
    ];
  },
  credit() {
    const list = shop.customers.map(c => ({ c, owed: B.owes(shop, c.id) })).sort((a, b) => b.owed - a.owed); const all = list.reduce((a, x) => a + x.owed, 0);
    return [
      el('h2', { textContent: all ? `People owe you ${B.kwacha(all)}` : 'Nobody owes you anything' }), el('p', { className: 'lead', textContent: 'Each customer has a limit. The till stops a credit sale that would go past it.' }),
      el('div', { className: 'two' },
        list.length ? el('ul', { className: 'plain debts' }, list.map(({ c, owed }) => el('li', {}, el('strong', { textContent: c.name }), el('span', { className: 'num', textContent: B.kwacha(owed) }), el('progress', { max: c.limit, value: owed, 'aria-label': `${c.name} has used ${Math.round(owed / c.limit * 100)}% of their limit` }), el('small', { className: 'soft', textContent: `${B.kwacha(c.limit - owed)} left before the limit of ${B.kwacha(c.limit)}` })))) : el('p', { className: 'empty', textContent: 'Add a customer before you sell on credit.' }),
        el('div', { className: 'stack gap' },
          list.some(x => x.owed > 0) && form('Someone paid you back', [field('Customer', el('select', { name: 'c' }, list.filter(x => x.owed > 0).map(x => el('option', { value: x.c.id, textContent: `${x.c.name}, owes ${B.kwacha(x.owed)}` })))), field('Amount', input('a', { inputMode: 'decimal' }))], 'Save payment', f => change(B.repay(shop, { customerId: f.c, ngwee: B.toNgwee(f.a), date: today() }, id()), 'Payment saved.')),
          form('Add a customer', [field('Name', input('name', { maxLength: 60 })), field('Most they can owe', input('limit', { inputMode: 'decimal', placeholder: '200' }))], 'Add customer', f => change(B.addCustomer(shop, { name: f.name, limit: B.toNgwee(f.limit) }, id()), `${f.name.trim()} is in the credit book.`), true))),
    ];
  },
  money() {
    const week = B.days(shop, today()); const w = B.summary(shop, week[0].date, today()); const most = Math.max(1, ...week.map(d => d.sold));
    const row = (label, value, why) => el('tr', {}, el('th', { scope: 'row' }, label, why && el('small', { className: 'soft', textContent: why })), money(value));
    return [
      el('h2', { textContent: w.profit >= 0 ? `You made ${B.kwacha(w.profit)} in the last 7 days` : `You lost ${B.kwacha(-w.profit)} in the last 7 days` }), el('p', { className: 'lead', textContent: 'Profit is what you sold, minus what it cost you, minus expenses. Cash is what should be in the box.' }),
      el('div', { className: 'two' },
        el('div', { className: 'stack' }, el('h3', { textContent: 'Sales each day' }), el('ul', { className: 'plain chart' }, week.map(d => el('li', {}, el('span', { textContent: new Date(`${d.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' }) }), el('i', { style: `--w:${d.sold / most}` }), el('span', { className: 'num', textContent: B.kwacha(d.sold) })))),
          el('button', { type: 'button', className: 'quiet', textContent: 'Export sales for Excel', onclick: () => download(`sales-${today()}.csv`, B.toCSV([['Date', 'Product', 'Count', 'Price', 'Total', 'Credit customer'], ...shop.sales.flatMap(s => s.lines.map(l => [s.date, l.name, l.count, l.price / 100, l.price * l.count / 100, shop.customers.find(c => c.id === s.customerId)?.name ?? '']))])) })),
        el('div', { className: 'stack' }, el('table', {}, el('tbody', {}, row('Sold', w.sold), row('What it cost you', -w.cost), row('Expenses', -w.expenses), row('Profit', w.profit), row('Change in cash', w.cash, `Leaves out ${B.kwacha(w.onCredit)} sold on credit. Takes off ${B.kwacha(w.stockBought)} of new stock.`))),
          form('Record an expense', [field('What for', input('what', { maxLength: 60, placeholder: 'Transport, rent, electricity' })), field('Amount', input('a', { inputMode: 'decimal' }))], 'Save expense', f => change(B.spend(shop, { what: f.what, ngwee: B.toNgwee(f.a), date: today() }, id()), 'Expense saved.')))),
    ];
  },
};

function render() {
  const page = pages[location.hash.slice(1)] ? location.hash.slice(1) : 'sell'; const focus = document.activeElement?.id;
  document.querySelectorAll('nav a').forEach(a => a.hash === `#${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('page').replaceChildren(...pages[page]()); if (focus) $(focus)?.focus({ preventScroll: true });
}
addEventListener('hashchange', () => { say(''); render(); });
$('reset').onclick = () => { if (confirm('Clear this shop and bring back the example? This can’t be undone.')) attempt(() => { basket = {}; change(exampleShop(today()), 'The example shop is back.'); }); };
$('blank').onclick = () => { if (confirm('Remove every product and sale, and start your own shop? This can’t be undone.')) attempt(() => { basket = {}; location.hash = 'stock'; change(B.emptyShop(), 'Your shop is ready. Add your first product.'); }); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
