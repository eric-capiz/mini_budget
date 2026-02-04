import { useState, useCallback, useEffect } from "react";
import "./App.css";

const STORAGE_KEY = "deposit-splitter-state";
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatMoney(n) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(n);
}

function nextId() {
  return (
    crypto.randomUUID?.() ??
    `id-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

const defaultBills = [
  { id: nextId(), name: "Car payment", amount: "650" },
  { id: nextId(), name: "Rent", amount: "150" },
  { id: nextId(), name: "Cell phone", amount: "110" },
];

const defaultDebts = [
  {
    id: nextId(),
    name: "Capital One credit card",
    balance: "5000",
    minPayment: "0",
  },
  {
    id: nextId(),
    name: "Bank of America credit card",
    balance: "7000",
    minPayment: "0",
  },
];

function getFreshDefaults() {
  return {
    bills: [
      { id: nextId(), name: "Car payment", amount: "650" },
      { id: nextId(), name: "Rent", amount: "150" },
      { id: nextId(), name: "Cell phone", amount: "110" },
    ],
    debts: [
      {
        id: nextId(),
        name: "Capital One credit card",
        balance: "5000",
        minPayment: "0",
      },
      {
        id: nextId(),
        name: "Bank of America credit card",
        balance: "7000",
        minPayment: "0",
      },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const now = new Date();
    return {
      currentMonth: data.currentMonth ?? now.getMonth() + 1,
      currentYear: data.currentYear ?? now.getFullYear(),
      paidBillsByMonth: data.paidBillsByMonth ?? {},
      paychecksPerMonth: data.paychecksPerMonth ?? "2",
      savingsFromPaidPercent: data.savingsFromPaidPercent ?? "50",
      bills:
        Array.isArray(data.bills) && data.bills.length > 0
          ? data.bills
          : defaultBills,
      debts:
        Array.isArray(data.debts) && data.debts.length > 0
          ? data.debts
          : defaultDebts,
      savedAllocations: Array.isArray(data.savedAllocations)
        ? data.savedAllocations
        : data.lastSavedAllocation
        ? [data.lastSavedAllocation]
        : [],
    };
  } catch {
    return null;
  }
}

function App() {
  const [deposit, setDeposit] = useState("");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const s = loadState();
    return s?.currentMonth ?? new Date().getMonth() + 1;
  });
  const [currentYear, setCurrentYear] = useState(() => {
    const s = loadState();
    return s?.currentYear ?? new Date().getFullYear();
  });
  const [paidBillsByMonth, setPaidBillsByMonth] = useState(() => {
    const s = loadState();
    return s?.paidBillsByMonth ?? {};
  });
  const [paychecksPerMonth, setPaychecksPerMonth] = useState(() => {
    const s = loadState();
    return s?.paychecksPerMonth ?? "2";
  });
  const [savingsFromPaidPercent, setSavingsFromPaidPercent] = useState(() => {
    const s = loadState();
    return s?.savingsFromPaidPercent ?? "50";
  });
  const [bills, setBills] = useState(() => {
    const s = loadState();
    return s?.bills ?? defaultBills;
  });
  const [debts, setDebts] = useState(() => {
    const s = loadState();
    return s?.debts ?? defaultDebts;
  });
  const [savedAllocations, setSavedAllocations] = useState(() => {
    const s = loadState();
    return s?.savedAllocations ?? [];
  });
  const [savedPage, setSavedPage] = useState(0);

  const monthKey = `${currentYear}-${currentMonth}`;
  const isBillPaidThisMonth = useCallback(
    (billId) => Boolean(paidBillsByMonth[monthKey]?.[billId]),
    [paidBillsByMonth, monthKey]
  );
  const toggleBillPaidForMonth = useCallback(
    (billId) => {
      setPaidBillsByMonth((prev) => {
        const month = prev[monthKey] ?? {};
        const next = {
          ...prev,
          [monthKey]: { ...month, [billId]: !month[billId] },
        };
        return next;
      });
    },
    [monthKey]
  );

  useEffect(() => {
    const state = {
      currentMonth,
      currentYear,
      paidBillsByMonth,
      paychecksPerMonth,
      savingsFromPaidPercent,
      bills,
      debts,
      savedAllocations,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [
    currentMonth,
    currentYear,
    paidBillsByMonth,
    paychecksPerMonth,
    savingsFromPaidPercent,
    bills,
    debts,
    savedAllocations,
  ]);

  const depositNum = Math.max(0, parseFloat(deposit) || 0);
  const payFreq = Math.max(1, parseInt(paychecksPerMonth, 10) || 1);
  const unpaidBillsThisPay = bills.reduce((sum, b) => {
    if (isBillPaidThisMonth(b.id)) return sum;
    return sum + (parseFloat(b.amount) || 0) / payFreq;
  }, 0);
  const remainderAfterBills = depositNum - unpaidBillsThisPay;
  const canCoverBillsThisPay = depositNum >= unpaidBillsThisPay;

  // Paid bills this month: their "share" per paycheck is freed. Put a % of that into savings.
  const paidBillsTotalThisMonth = bills.reduce((sum, b) => {
    if (!isBillPaidThisMonth(b.id)) return sum;
    return sum + (parseFloat(b.amount) || 0);
  }, 0);
  const freedPerPaycheck = paidBillsTotalThisMonth / payFreq;
  const savingsFromPaidPercentNum = Math.min(
    100,
    Math.max(0, parseFloat(savingsFromPaidPercent) || 50)
  );
  const savingsFromPaidBills =
    freedPerPaycheck * (savingsFromPaidPercentNum / 100);
  const availableForDebt = remainderAfterBills - savingsFromPaidBills;

  // Split remainder (after bills and savings): 70% to priority-1, 30% to others.
  const totalMin = debts.reduce(
    (s, d) => s + (parseFloat(d.minPayment) || 0),
    0
  );
  const extra = Math.max(0, availableForDebt - totalMin);
  const numCards = debts.length;
  const priorityShare = numCards > 0 ? 0.7 : 0;
  const restShare = numCards > 1 ? 0.3 / (numCards - 1) : 0;
  const suggestedDebtPayments = debts.map((d, i) => {
    const min = parseFloat(d.minPayment) || 0;
    const share = i === 0 ? priorityShare : restShare;
    return min + extra * share;
  });
  const totalCreditCardDebt = debts.reduce(
    (sum, d) => sum + (parseFloat(d.balance) || 0),
    0
  );

  const addBill = useCallback(() => {
    setBills((prev) => [...prev, { id: nextId(), name: "", amount: "" }]);
  }, []);

  const updateBill = useCallback((id, field, value) => {
    setBills((prev) =>
      prev.map((b) => (b.id === id ? { ...b, [field]: value } : b))
    );
  }, []);

  const removeBill = useCallback((id) => {
    setBills((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const addDebt = useCallback(() => {
    setDebts((prev) => [
      ...prev,
      { id: nextId(), name: "", balance: "0", minPayment: "0" },
    ]);
  }, []);

  const updateDebt = useCallback((id, field, value) => {
    setDebts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: value } : d))
    );
  }, []);

  const removeDebt = useCallback((id) => {
    setDebts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const moveDebt = useCallback(
    (index, direction) => {
      const next = index + direction;
      if (next < 0 || next >= debts.length) return;
      setDebts((prev) => {
        const copy = [...prev];
        [copy[index], copy[next]] = [copy[next], copy[index]];
        return copy;
      });
    },
    [debts.length]
  );

  const allocationLines = [];
  bills.forEach((b) => {
    const monthly = parseFloat(b.amount) || 0;
    const amtThisPay = monthly / payFreq;
    const paid = isBillPaidThisMonth(b.id);
    allocationLines.push({
      type: "bill",
      id: b.id,
      name: b.name || "—",
      amount: paid ? 0 : amtThisPay,
      paidThisMonth: paid,
    });
  });
  if (savingsFromPaidBills > 0) {
    allocationLines.push({
      type: "savings",
      id: "savings",
      name: "Savings (from paid bills)",
      amount: savingsFromPaidBills,
    });
  }
  debts.forEach((d, i) => {
    const amt = suggestedDebtPayments[i] || 0;
    allocationLines.push({
      type: "debt",
      id: d.id,
      name: d.name || "—",
      amount: amt,
    });
  });
  function saveForNextCheck() {
    const saved = {
      deposit: depositNum,
      savedAt: new Date().toISOString(),
      lines: allocationLines.map((line) => ({
        name: line.name,
        amount: line.amount,
      })),
    };
    setSavedAllocations((prev) => [saved, ...prev]);
    setSavedPage(0);
    setDeposit("");

    setDebts((prev) =>
      prev.map((d) => {
        const line = allocationLines.find(
          (l) => l.type === "debt" && l.id === d.id
        );
        if (!line || line.amount <= 0) return d;
        const currentBalance = parseFloat(d.balance) || 0;
        const newBalance = Math.max(0, currentBalance - line.amount);
        return { ...d, balance: String(newBalance.toFixed(2)) };
      })
    );

    setPaidBillsByMonth((prev) => {
      const month = prev[monthKey] ?? {};
      const next = { ...month };
      bills.forEach((b) => {
        next[b.id] = true;
      });
      return { ...prev, [monthKey]: next };
    });
  }

  const years = [];
  const y = new Date().getFullYear();
  for (let i = y - 1; i <= y + 2; i++) years.push(i);

  const CARDS_PER_PAGE = 2;
  const totalSavedPages = Math.max(
    1,
    Math.ceil(savedAllocations.length / CARDS_PER_PAGE)
  );
  const paginatedSaved = savedAllocations.slice(
    savedPage * CARDS_PER_PAGE,
    savedPage * CARDS_PER_PAGE + CARDS_PER_PAGE
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Deposit Splitter</h1>
        <p className="tagline">
          Bills first, then savings from paid bills. The rest goes to debt (70%
          top-priority card, 30% to the others).
        </p>
      </header>

      <section className="month-section">
        <label className="deposit-label">Month</label>
        <div className="month-year-row">
          <select
            className="month-select"
            value={currentMonth}
            onChange={(e) => setCurrentMonth(Number(e.target.value))}
            aria-label="Month"
          >
            {MONTH_NAMES.map((name, i) => (
              <option key={i} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
          <select
            className="year-select"
            value={currentYear}
            onChange={(e) => setCurrentYear(Number(e.target.value))}
            aria-label="Year"
          >
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
        <p className="month-hint">
          Tracking payments for {MONTH_NAMES[currentMonth - 1]} {currentYear}
        </p>
      </section>

      <section className="deposit-section">
        <label htmlFor="deposit" className="deposit-label">
          Amount you got paid
        </label>
        <div className="deposit-input-wrap">
          <span className="deposit-prefix">$</span>
          <input
            type="number"
            id="deposit"
            min={0}
            step={0.01}
            placeholder="0"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            className="deposit-input"
          />
        </div>
      </section>

      {depositNum > 0 && (
        <section className="allocation-section">
          <h2 className="allocation-heading">
            This paycheck ({formatMoney(depositNum)}), put:
          </h2>
          <ul className="allocation-list">
            {allocationLines.map((line) => (
              <li
                key={line.id}
                className={`allocation-item allocation-item--${line.type} ${
                  line.paidThisMonth ? "allocation-item--paid" : ""
                }`}
              >
                <span className="allocation-amount">
                  {formatMoney(line.amount)}
                </span>
                <span className="allocation-on">on</span>
                <span className="allocation-name">{line.name}</span>
                {line.paidThisMonth && (
                  <span className="allocation-note">— paid this month</span>
                )}
              </li>
            ))}
          </ul>
          {!canCoverBillsThisPay && (
            <p className="allocation-warn">
              This paycheck doesn’t cover this pay’s bills by{" "}
              {formatMoney(unpaidBillsThisPay - depositNum)}. Add more or adjust
              below.
            </p>
          )}
          <div className="allocation-actions">
            <button
              type="button"
              className="btn-save-next"
              onClick={saveForNextCheck}
            >
              Save & ready for next check
            </button>
          </div>
        </section>
      )}

      {savedAllocations.length > 0 && (
        <section className="saved-section">
          <h2 className="saved-heading">What’s been paid</h2>
          <div className="saved-cards">
            {paginatedSaved.map((saved, idx) => (
              <div
                key={`saved-${savedPage * CARDS_PER_PAGE + idx}`}
                className="saved-card"
              >
                <p className="saved-card-meta">
                  <span>{formatMoney(saved.deposit)}</span>
                  <span>{new Date(saved.savedAt).toLocaleDateString()}</span>
                </p>
                <ul className="allocation-list saved-list">
                  {saved.lines.map((line, i) => (
                    <li
                      key={i}
                      className="allocation-item allocation-item--saved"
                    >
                      <span className="allocation-amount">
                        {formatMoney(line.amount)}
                      </span>
                      <span className="allocation-on">on</span>
                      <span className="allocation-name">{line.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {totalSavedPages > 1 && (
            <div className="saved-pagination">
              <button
                type="button"
                className="btn-page"
                onClick={() => setSavedPage((p) => Math.max(0, p - 1))}
                disabled={savedPage === 0}
                aria-label="Previous page"
              >
                Previous
              </button>
              <span className="saved-page-num">
                Page {savedPage + 1} of {totalSavedPages}
              </span>
              <button
                type="button"
                className="btn-page"
                onClick={() =>
                  setSavedPage((p) => Math.min(totalSavedPages - 1, p + 1))
                }
                disabled={savedPage >= totalSavedPages - 1}
                aria-label="Next page"
              >
                Next
              </button>
            </div>
          )}
        </section>
      )}

      <section className="setup-section">
        <h2 className="setup-heading">Setup</h2>
        <p className="setup-hint">
          Bills are split across paychecks. Mark bills paid when you’ve paid
          them for the current month so we don’t allocate to them.
        </p>

        <div className="setup-block setup-inline">
          <h3 className="setup-title">Savings from paid bills</h3>
          <div className="setup-amount-wrap standalone">
            <input
              type="number"
              className="setup-amount"
              min={0}
              max={100}
              step={5}
              placeholder="50"
              value={savingsFromPaidPercent}
              onChange={(e) => setSavingsFromPaidPercent(e.target.value)}
            />
            <span className="setup-currency">%</span>
          </div>
          <span className="setup-suffix">
            of each paid bill’s share goes to savings this paycheck
          </span>
        </div>

        <div className="setup-block setup-inline">
          <h3 className="setup-title">Paychecks per month</h3>
          <input
            type="number"
            className="setup-number"
            min={1}
            max={12}
            value={paychecksPerMonth}
            onChange={(e) => setPaychecksPerMonth(e.target.value)}
          />
          <span className="setup-suffix">
            so bills are split (e.g. 2 = half each pay)
          </span>
        </div>

        <div className="setup-block">
          <h3 className="setup-title">Monthly bills</h3>
          <p className="setup-sub">
            Mark “Paid this month” when you’ve paid so we skip it this month.
          </p>
          <ul className="setup-list">
            {bills.map((b) => (
              <li key={b.id} className="setup-row bill-row">
                <input
                  type="text"
                  className="setup-name"
                  placeholder="Bill name"
                  value={b.name}
                  onChange={(e) => updateBill(b.id, "name", e.target.value)}
                />
                <div className="setup-amount-wrap">
                  <span className="setup-currency">$</span>
                  <input
                    type="number"
                    className="setup-amount"
                    min={0}
                    step={0.01}
                    placeholder="0"
                    value={b.amount}
                    onChange={(e) => updateBill(b.id, "amount", e.target.value)}
                  />
                </div>
                <label className="paid-checkbox">
                  <input
                    type="checkbox"
                    checked={isBillPaidThisMonth(b.id)}
                    onChange={() => toggleBillPaidForMonth(b.id)}
                  />
                  <span>Paid this month</span>
                </label>
                <button
                  type="button"
                  className="btn-remove"
                  onClick={() => removeBill(b.id)}
                  aria-label="Remove"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-add" onClick={addBill}>
            + Add bill
          </button>
        </div>

        <div className="setup-block">
          <h3 className="setup-title">Credit cards</h3>
          <p className="setup-sub">
            Update “owed” when you use the card. First card gets 70% of extra
            (priority); rest is split so every card gets something. Total owed
            on cards:
          </p>
          <p className="total-debt-line">
            <strong>{formatMoney(totalCreditCardDebt)}</strong> across{" "}
            {debts.length} card{debts.length !== 1 ? "s" : ""}
          </p>
          <ul className="setup-list">
            {debts.map((d, index) => (
              <li key={d.id} className="setup-row debt-row">
                <span className="priority-num">{index + 1}</span>
                <input
                  type="text"
                  className="setup-name"
                  placeholder="Card name"
                  value={d.name}
                  onChange={(e) => updateDebt(d.id, "name", e.target.value)}
                />
                <div className="setup-amount-wrap small">
                  <span className="setup-currency">$</span>
                  <input
                    type="number"
                    className="setup-amount"
                    min={0}
                    step={0.01}
                    placeholder="Owed"
                    value={d.balance}
                    onChange={(e) =>
                      updateDebt(d.id, "balance", e.target.value)
                    }
                    title="Total owed (update when you use the card)"
                  />
                </div>
                <span className="setup-label">owed</span>
                <span className="setup-pay-display">
                  {formatMoney(suggestedDebtPayments[index] ?? 0)} pay
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => moveDebt(index, -1)}
                    disabled={index === 0}
                    aria-label="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => moveDebt(index, 1)}
                    disabled={index === debts.length - 1}
                    aria-label="Move down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn-remove"
                    onClick={() => removeDebt(d.id)}
                    aria-label="Remove"
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-add" onClick={addDebt}>
            + Add card
          </button>
        </div>

        <div className="setup-block setup-reset">
          <button
            type="button"
            className="btn-reset"
            onClick={() => {
              if (
                !window.confirm("Clear all saved data and reset to defaults?")
              )
                return;
              localStorage.removeItem(STORAGE_KEY);
              const now = new Date();
              const { bills: defaultBillsList, debts: defaultDebtsList } =
                getFreshDefaults();
              setDeposit("");
              setCurrentMonth(now.getMonth() + 1);
              setCurrentYear(now.getFullYear());
              setPaidBillsByMonth({});
              setPaychecksPerMonth("2");
              setSavingsFromPaidPercent("50");
              setBills(defaultBillsList);
              setDebts(defaultDebtsList);
              setSavedAllocations([]);
              setSavedPage(0);
            }}
          >
            Reset all data
          </button>
          <p className="setup-reset-hint">
            Restores original bills, cards, and clears history.
          </p>
        </div>
      </section>
    </div>
  );
}

export default App;
