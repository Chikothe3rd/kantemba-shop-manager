// A made-up shop. The prices are examples, not market prices.
import { addCustomer, addProduct, emptyShop, sell, shift, spend } from './shop.js';
export function exampleShop(today) {
  let s = emptyShop();
  for (const [name, cost, price, stock, reorder] of [['Mealie meal 10 kg', 15500, 18000, 34, 8], ['Cooking oil 750 ml', 3400, 4200, 52, 12], ['Sugar 1 kg', 2300, 2800, 70, 15], ['Bread', 1700, 2100, 88, 10], ['Eggs, tray of 30', 7200, 8500, 22, 5], ['Kapenta 100 g', 1500, 2000, 40, 10], ['Washing soap', 900, 1300, 60, 15], ['Candles, pack of 6', 1100, 1500, 30, 8], ['Matches', 80, 150, 90, 20]])
    s = addProduct(s, { name, cost, price, stock, reorder }, name.toLowerCase().replace(/\W+/g, '-'));
  s = addCustomer(addCustomer(s, { name: 'Ba Mercy (example)', limit: 50000 }, 'mercy'), { name: 'Mr Example, barber', limit: 20000 }, 'barber');
  const ids = s.products.map(p => p.id);
  for (let d = 6; d >= 0; d--) for (let k = 0; k < 4 + (d % 3); k++)
    s = sell(s, { basket: { [ids[(d + k) % 9]]: 1 + (k % 2), [ids[3]]: 2 + (d % 2) }, customerId: k === 1 && d % 3 === 0 ? 'mercy' : k === 2 && d === 4 ? 'barber' : null, date: shift(today, -d) }, `sale-${d}-${k}`);
  s = spend(s, { what: 'Transport from town', ngwee: 6000, date: shift(today, -3) }, 'e1');
  return spend(s, { what: 'Electricity units', ngwee: 5000, date: today }, 'e2');
}
