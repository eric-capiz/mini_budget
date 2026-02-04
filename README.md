# Deposit Splitter

A React budget planner that splits each paycheck into bills, savings (from paid bills), and debt payments. All data is stored in your browser and persists across sessions.

## What it does

You enter the amount you got paid. The app tells you exactly what to put where: how much toward each bill, how much into savings (when you’ve already paid some bills), and how much on each credit card. When you’re done, **Save & ready for next check** records the allocation, updates card balances, and marks bills as paid for the month.

## Features

- **Deposit & month/year** — Enter paycheck amount and track which month/year you’re in (dropdowns).
- **Monthly bills** — Add/remove bills (e.g. car payment, rent, cell phone) with editable amounts. Bills are split evenly across your paychecks (e.g. 2 paychecks = half each pay).
- **Paid this month** — Mark individual bills as paid for the current month so they’re excluded from this paycheck’s allocation. When a bill is paid, part of what would have gone to it can go to **savings** instead.
- **Savings from paid bills** — In Setup you set a percentage (default 50%). For each paycheck, that percentage of the “freed” amount (from bills you already paid this month) is allocated to **Savings (from paid bills)**. The rest of the freed amount stays in the pool that goes to debt.
- **Credit cards** — Add/remove cards with balance and minimum payment. Reorder priority (top card gets 70% of available debt money, the rest split evenly among the others). Balances update when you use **Save & ready for next check**.
- **Paychecks per month** — How many times you get paid per month (e.g. 2). Used to split bills and freed-up amounts per paycheck.
- **Allocation summary** — “This paycheck ($X), put: $Y on [item]” for each bill, savings (if any), and each card.
- **Save & ready for next check** — Saves the current allocation to history, clears the deposit field, subtracts payments from card balances, and marks all bills as paid for the current month. Ready for the next paycheck.
- **Saved allocations** — Paginated history of past allocations (2 per page) with date and breakdown.
- **Reset all data** — One-click reset (with confirmation) to default bills, cards, and settings; clears all saved allocations and localStorage.

## How the allocation works

1. **Bills** — Unpaid monthly bills are split across paychecks. This paycheck’s share is subtracted from the deposit.
2. **Savings** — If any bills are marked “paid this month,” their share per paycheck is “freed.” A percentage of that (set in Setup) goes to **Savings (from paid bills)**.
3. **Debt** — What’s left goes to credit cards: **70%** to the first (top-priority) card, **30%** split evenly among the rest. Minimum payments are included; extra is distributed by that 70/30 rule.

There is no “keep in checking” minimum; every dollar is allocated to bills, savings from paid bills, or debt.

## Tech

- **React 19** + **Vite 7**
- **Persistence** — `localStorage` (key: `deposit-splitter-state`). Data survives closing the tab and stopping the dev server; it’s tied to the site origin (e.g. `http://localhost:5173`).

## Run it

```bash
cd deposit-splitter
npm install
npm run dev
```

Open the URL shown (e.g. `http://localhost:5173`). To build for production:

```bash
npm run build
npm run preview
```

## Defaults (after Reset all data)

- **Bills:** Car payment $650, Rent $150, Cell phone $110
- **Cards:** Capital One $5,000, Bank of America $7,000 (min $0)
- **Paychecks per month:** 2
- **Savings from paid bills:** 50%
- **Month/Year:** current
- **Paid / history:** cleared
