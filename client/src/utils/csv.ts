import type { Trade } from "../types";

function splitCSVRow(row: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < row.length; i++) {
    const char = row[i];
    const next = row[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

// EXPORT TRADES TO CSV
export function exportTradesToCSV(trades: Trade[]): void {
  if (!trades || trades.length === 0) {
    alert("No trades available to export.");
    return;
  }

  const headers = [
    "ID",
    "Entry Date",
    "Exit Date",
    "Ticker / Pair",
    "Action",
    "Size / Lots / Shares",
    "Entry Price",
    "Exit Price",
    "Holding Period (Min)",
    "Realized PnL",
    "Commission",
    "Exit Type",
    "Exit Reason",
    "Exchange",
    "Notes",
  ];

  const rows = trades.map((t) => [
    t.id ?? "",
    t.entry_date ? new Date(t.entry_date).toISOString().split("T")[0] : "",
    t.exit_date ? new Date(t.exit_date).toISOString().split("T")[0] : "",
    `"${(t.ticker || "").replace(/"/g, '""')}"`,
    `"${(t.action || t.type || "").replace(/"/g, '""')}"`,
    t.shares ?? 0,
    t.entry_price ?? 0,
    t.exit_price ?? "",
    t.holding_period_minutes ?? "",
    t.realized_pnl ?? 0,
    t.commission ?? 0,
    `"${(t.exit_type || "").replace(/"/g, '""')}"`,
    `"${(t.exit_reason || "").replace(/"/g, '""')}"`,
    `"${(t.exchange || "SMART").replace(/"/g, '""')}"`,
    `"${(t.notes || "").replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(","), ...rows.map((e) => e.join(","))].join(
    "\n",
  );

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `trades_export_${new Date().toISOString().split("T")[0]}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// PARSE & SANITIZE IMPORTED CSV
export function parseTradesCSV(csvText: string): Omit<Trade, "id">[] {
  const lines = csvText.split(/\r\n|\n/).filter((line) => line.trim() !== "");
  if (lines.length < 2) return [];

  const dataLines = lines.slice(1);

  return dataLines
    .map((line) => {
      const cells = splitCSVRow(line);
      const clean = (idx: number) => (cells[idx] ?? "").trim();

      const ticker = (clean(3) || "UNKNOWN").toUpperCase();
      const actionRaw = clean(4).toUpperCase();
      const action: "BUY" | "SELL" = actionRaw.includes("SELL")
        ? "SELL"
        : "BUY";

      const exitPriceRaw = clean(7);
      const holdingRaw = clean(8);
      const exitTypeRaw = clean(11);

      return {
        entry_date: clean(1) || new Date().toISOString().split("T")[0],
        exit_date: clean(2) || null,
        ticker,
        action,
        shares: parseFloat(clean(5)) || 0,
        entry_price: parseFloat(clean(6)) || 0,
        exit_price:
          exitPriceRaw !== "" ? parseFloat(exitPriceRaw) || null : null,
        holding_period_minutes:
          holdingRaw !== "" ? parseFloat(holdingRaw) || null : null,
        realized_pnl: parseFloat(clean(9)) || 0,
        commission: parseFloat(clean(10)) || 0,
        exit_type: exitTypeRaw ? (exitTypeRaw as Trade["exit_type"]) : null,
        exit_reason: clean(12) || null,
        exchange: clean(13) || "SMART",
        notes: clean(14) || "Imported via CSV",
      };
    })
    .filter((trade) => trade.shares > 0 && trade.entry_price > 0);
}
