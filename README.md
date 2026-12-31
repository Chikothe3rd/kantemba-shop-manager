# Kantemba

Runs a small shop from a phone: sales, stock, customer credit and profit. Works without internet.

**Live demo:** https://kantemba-shop-manager-chikoma.vercel.app

![The selling screen](docs/screenshot.png)

A kantemba is a small neighbourhood shop in Zambia.

## The problem

Small shops often keep the day's takings, the stock and the list of people who owe money in one exercise book, or in someone's head. It is hard to tell whether the shop made money.

## What it does

- Sells by tapping products, and takes them out of stock
- Records new stock and what it cost, and warns when a product is running low
- Keeps a credit book with a limit for each customer
- Shows sales, profit, expenses and the change in cash for the last seven days
- Works offline, and exports sales to a spreadsheet

## How profit is worked out

Profit is sales, minus what those goods cost, minus expenses. When stock arrives at a new price, the cost becomes the average of old and new. Cash is shown separately, because a sale on credit is profit without money in the box. Amounts are stored in ngwee as whole numbers, so nothing is lost to rounding.

## How it works

| File | What is in it |
| --- | --- |
| `src/shop.js` | All the rules: sales, stock, credit, profit |
| `src/app.js` | The pages |
| `src/example.js` | A made-up shop for the demo |
| `sw.js` | Keeps the app working offline |
| `test/shop.test.js` | Tests for the rules |

## Run it

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Any static file server works. Tests need Node 20 or later: `npm test`.

## Limits

Data is saved in one browser on one phone, with no backup or sharing between workers. It records mobile money payments but doesn't connect to any provider. It doesn't issue ZRA Smart Invoices.

## How it was built

Built with help from Claude, an AI assistant.
