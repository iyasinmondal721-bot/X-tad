import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("trademaster.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    asset TEXT NOT NULL,
    entry_price REAL NOT NULL,
    exit_price REAL NOT NULL,
    profit_loss REAL NOT NULL,
    rules_followed INTEGER DEFAULT 1,
    notes_well TEXT,
    notes_mistakes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  INSERT OR IGNORE INTO settings (key, value) VALUES ('initial_balance', '0');
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM settings").all();
    const result = settings.reduce((acc: any, curr: any) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
    res.json(result);
  });

  app.post("/api/settings", (req, res) => {
    const { initial_balance } = req.body;
    if (initial_balance !== undefined) {
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)")
        .run("initial_balance", initial_balance.toString());
    }
    res.json({ success: true });
  });

  app.get("/api/trades", (req, res) => {
    const trades = db.prepare("SELECT * FROM trades ORDER BY date DESC").all();
    res.json(trades);
  });

  app.post("/api/trades", (req, res) => {
    const { date, asset, entry_price, exit_price, profit_loss, rules_followed, notes_well, notes_mistakes } = req.body;
    const result = db.prepare(`
      INSERT INTO trades (date, asset, entry_price, exit_price, profit_loss, rules_followed, notes_well, notes_mistakes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(date, asset, entry_price, exit_price, profit_loss, rules_followed ? 1 : 0, notes_well, notes_mistakes);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete("/api/trades/:id", (req, res) => {
    db.prepare("DELETE FROM trades WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/withdrawals", (req, res) => {
    const withdrawals = db.prepare("SELECT * FROM withdrawals ORDER BY date DESC").all();
    res.json(withdrawals);
  });

  app.post("/api/withdrawals", (req, res) => {
    const { amount, date, notes } = req.body;
    const result = db.prepare(`
      INSERT INTO withdrawals (amount, date, notes)
      VALUES (?, ?, ?)
    `).run(amount, date, notes);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete("/api/withdrawals/:id", (req, res) => {
    db.prepare("DELETE FROM withdrawals WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/reset", (req, res) => {
    db.prepare("DELETE FROM trades").run();
    db.prepare("DELETE FROM withdrawals").run();
    db.prepare("UPDATE settings SET value = '0' WHERE key = 'initial_balance'").run();
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
