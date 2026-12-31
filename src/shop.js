// The rules of the shop. Money is whole ngwee, so sums never drift.

export const emptyShop = () => ({ products: [], customers: [], sales: [], restocks: [], repayments: [], expenses: [] });
const clean = t => String(t ?? '').trim().replace(/\s+/g, ' ');

export function toNgwee(text, what = 'an amount') {
  const t = String(text).replace(/[,\s]/g, '').replace(/^K/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t) || Number(t) <= 0) throw new Error(`Enter ${what} in kwacha, such as 18 or 18.50.`);
  return Math.round(Number(t) * 100);
}
export function toCount(text) {
  const n = Number(text);
  if (!Number.isInteger(n) || n < 1 || n > 100000) throw new Error('Enter a whole number, 1 or more.');
  return n;
}
export const kwacha = n => `${n < 0 ? '-' : ''}K${(Math.abs(n) / 100).toLocaleString('en-ZM', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function addProduct(shop, { name, cost, price, stock, reorder }, id) {
  name = clean(name);
  if (!name) throw new Error('Enter the product’s name.');
  if (shop.products.some(p => p.name.toLowerCase() === name.toLowerCase())) throw new Error(`${name} is already in your shop.`);
  if (price <= cost) throw new Error('The selling price must be more than you paid, or you lose money on each one.');
  return { ...shop, products: [...shop.products, { id, name, cost, price, stock, reorder }] };
}

/** New stock at a new price moves the average cost, so profit stays right for old and new items together. */
export function restock(shop, { productId, count, cost, date }, id) {
  const old = shop.products.find(p => p.id === productId);
  if (!old) throw new Error('Choose a product.');
  const average = Math.round((old.stock * old.cost + count * cost) / (old.stock + count));
  return { ...shop, products: shop.products.map(p => p === old ? { ...p, stock: p.stock + count, cost: average } : p), restocks: [...shop.restocks, { id, productId, count, cost, date }] };
}

export function addCustomer(shop, { name, limit }, id) {
  name = clean(name);
  if (!name) throw new Error('Enter the customer’s name.');
  if (shop.customers.some(c => c.name.toLowerCase() === name.toLowerCase())) throw new Error(`${name} is already in the credit book.`);
  return { ...shop, customers: [...shop.customers, { id, name, limit }] };
}

export const total = lines => lines.reduce((a, l) => a + l.price * l.count, 0);

export function owes(shop, customerId) {
  const bought = shop.sales.filter(s => s.customerId === customerId).reduce((a, s) => a + total(s.lines), 0);
  return bought - shop.repayments.filter(r => r.customerId === customerId).reduce((a, r) => a + r.ngwee, 0);
}

/**
 * Sell a basket of { productId: count }. It all goes through or nothing does.
 * The price and cost are copied into the sale, so changing a price later doesn't rewrite old profit.
 */
export function sell(shop, { basket, customerId = null, date }, id) {
  const lines = Object.entries(basket).filter(([, n]) => n > 0).map(([productId, count]) => {
    const p = shop.products.find(x => x.id === productId);
    if (!p) throw new Error('One of those products is no longer in the shop.');
    if (!Number.isInteger(count)) throw new Error('Sell whole items only.');
    if (count > p.stock) throw new Error(p.stock ? `Only ${p.stock} ${p.name} left.` : `${p.name} is sold out.`);
    return { productId, name: p.name, count, price: p.price, cost: p.cost };
  });
  if (!lines.length) throw new Error('Add something to the sale first.');
  if (customerId) {
    const c = shop.customers.find(x => x.id === customerId);
    if (!c) throw new Error('Choose a customer.');
    const after = owes(shop, customerId) + total(lines);
    if (after > c.limit) throw new Error(`${c.name} would owe ${kwacha(after)}. Their limit is ${kwacha(c.limit)}.`);
  }
  const sold = Object.fromEntries(lines.map(l => [l.productId, l.count]));
  return { ...shop, products: shop.products.map(p => sold[p.id] ? { ...p, stock: p.stock - sold[p.id] } : p), sales: [...shop.sales, { id, date, customerId, lines }] };
}

export function repay(shop, { customerId, ngwee, date }, id) {
  const owed = owes(shop, customerId);
  if (ngwee > owed) throw new Error(owed > 0 ? `That is more than they owe, which is ${kwacha(owed)}.` : 'This customer owes nothing.');
  return { ...shop, repayments: [...shop.repayments, { id, customerId, ngwee, date }] };
}

export function spend(shop, { what, ngwee, date }, id) {
  what = clean(what);
  if (!what) throw new Error('Say what the money was for.');
  return { ...shop, expenses: [...shop.expenses, { id, what, ngwee, date }] };
}

const between = (from, to) => x => x.date >= from && x.date <= to;
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

/** Profit and cash are different things: credit sales earn profit today but bring in no money yet. */
export function summary(shop, from, to) {
  const inside = between(from, to); const sales = shop.sales.filter(inside);
  const sold = sum(sales, s => total(s.lines)); const cost = sum(sales, s => sum(s.lines, l => l.cost * l.count)); const expenses = sum(shop.expenses.filter(inside), e => e.ngwee);
  const onCredit = sum(sales.filter(s => s.customerId), s => total(s.lines)); const repaid = sum(shop.repayments.filter(inside), r => r.ngwee); const stockBought = sum(shop.restocks.filter(inside), r => r.count * r.cost);
  return { sold, cost, expenses, profit: sold - cost - expenses, onCredit, repaid, stockBought, cash: sold - onCredit + repaid - expenses - stockBought, count: sales.length };
}

export function shift(date, days) {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
}

/** How long stock will last at the pace of the last 7 days. No recent sales means no guess. */
export function stockLevel(shop, product, today) {
  const recent = shop.sales.filter(between(shift(today, -6), today));
  const sold = sum(recent, s => sum(s.lines.filter(l => l.productId === product.id), l => l.count));
  return { sold, daysLeft: sold ? Math.floor(product.stock / (sold / 7)) : null, low: product.stock <= product.reorder };
}

export function days(shop, today, n = 7) {
  return Array.from({ length: n }, (_, i) => { const date = shift(today, i - n + 1); return { date, ...summary(shop, date, date) }; });
}

export function toCSV(rows) {
  return rows.map(r => r.map(v => { let t = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`; return /[",\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; }).join(',')).join('\r\n');
}
