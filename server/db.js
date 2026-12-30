import path from 'node:path';
import { Database } from 'bun:sqlite';
import {
  initialCategories,
  initialLocations,
  initialSuppliers,
  initialSpareParts,
  initialTransactions,
  initialMovementChartData,
  defaultSettings,
} from '../src/data/initialData.js';

export const SQLITE_PATH = path.resolve(import.meta.dir, 'bengkel_stock.sqlite');

const DEMO_USERS = [
  {
    id: 'USR-01',
    name: 'Budi Pratama',
    email: 'admin@bengkelstock.com',
    password: 'bengkel123',
    role: 'admin',
    roleLabel: 'Kepala Gudang & Logistik (Admin)',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'USR-02',
    name: 'Agus Santoso',
    email: 'viewer@bengkelstock.com',
    password: 'viewer123',
    role: 'viewer',
    roleLabel: 'Mekanik / Tamu (Viewer)',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
  },
];

export const db = new Database(SQLITE_PATH, { create: true });

// Enable WAL mode & foreign key constraints
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Initialize relational schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'viewer')),
    roleLabel TEXT NOT NULL,
    avatar TEXT
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT,
    icon TEXT,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone TEXT,
    capacity INTEGER NOT NULL DEFAULT 100,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contactPerson TEXT,
    phone TEXT,
    email TEXT,
    address TEXT,
    suppliedCategories TEXT
  );

  CREATE TABLE IF NOT EXISTS spare_parts (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    minStock INTEGER NOT NULL DEFAULT 10,
    unit TEXT NOT NULL DEFAULT 'Pcs',
    purchasePrice REAL NOT NULL DEFAULT 0,
    sellPrice REAL NOT NULL DEFAULT 0,
    locationId TEXT REFERENCES locations(id) ON DELETE SET NULL,
    supplierId TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
    description TEXT,
    lastUpdated TEXT,
    createdAt INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK(type IN ('IN', 'OUT')),
    sparePartId TEXT NOT NULL,
    sparePartName TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unitPrice REAL NOT NULL DEFAULT 0,
    totalAmount REAL NOT NULL DEFAULT 0,
    stockBefore INTEGER,
    stockAfter INTEGER,
    date TEXT NOT NULL,
    time TEXT,
    referenceNo TEXT,
    supplierName TEXT,
    customerVehicle TEXT,
    notes TEXT,
    handledBy TEXT,
    createdAt INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS movement_chart (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,
    masuk INTEGER NOT NULL DEFAULT 0,
    keluar INTEGER NOT NULL DEFAULT 0,
    restock INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    data TEXT NOT NULL
  );
`);

export const seedDatabase = (payload = null) => {
  const source = {
    categories: payload?.categories || initialCategories,
    locations: payload?.locations || initialLocations,
    suppliers: payload?.suppliers || initialSuppliers,
    spareParts: payload?.spareParts || initialSpareParts,
    transactions: payload?.transactions || initialTransactions,
    movementChartData: payload?.movementChartData || initialMovementChartData,
    settings: { ...defaultSettings, ...(payload?.settings || {}) },
  };

  const runSeed = db.transaction(() => {
    db.exec('DELETE FROM transactions;');
    db.exec('DELETE FROM spare_parts;');
    db.exec('DELETE FROM suppliers;');
    db.exec('DELETE FROM locations;');
    db.exec('DELETE FROM categories;');
    db.exec('DELETE FROM movement_chart;');
    db.exec('DELETE FROM settings;');
    db.exec('DELETE FROM users;');

    const insertUser = db.prepare(`
      INSERT INTO users (id, name, email, password, role, roleLabel, avatar)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of DEMO_USERS) {
      insertUser.run(u.id, u.name, u.email, u.password, u.role, u.roleLabel, u.avatar);
    }

    const insertCat = db.prepare(`
      INSERT INTO categories (id, name, code, icon, description)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const c of source.categories) {
      insertCat.run(c.id, c.name, c.code || '', c.icon || '', c.description || '');
    }

    const insertLoc = db.prepare(`
      INSERT INTO locations (id, name, zone, capacity, description)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const l of source.locations) {
      insertLoc.run(l.id, l.name, l.zone || '', Number(l.capacity) || 100, l.description || '');
    }

    const insertSup = db.prepare(`
      INSERT INTO suppliers (id, name, contactPerson, phone, email, address, suppliedCategories)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of source.suppliers) {
      const catsJson = JSON.stringify(
        Array.isArray(s.suppliedCategories) ? s.suppliedCategories : []
      );
      insertSup.run(
        s.id,
        s.name,
        s.contactPerson || '',
        s.phone || '',
        s.email || '',
        s.address || '',
        catsJson
      );
    }

    const insertPart = db.prepare(`
      INSERT INTO spare_parts (
        id, code, name, category, stock, minStock, unit,
        purchasePrice, sellPrice, locationId, supplierId, description, lastUpdated, createdAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const baseTime = Date.now();
    source.spareParts.forEach((p, idx) => {
      // Preserve array order: earlier items have higher createdAt so ORDER BY createdAt DESC keeps order
      insertPart.run(
        p.id,
        p.code,
        p.name,
        p.category,
        Number(p.stock) || 0,
        Number(p.minStock) || 10,
        p.unit || 'Pcs',
        Number(p.purchasePrice) || 0,
        Number(p.sellPrice) || 0,
        p.locationId || null,
        p.supplierId || null,
        p.description || '',
        p.lastUpdated || new Date().toISOString(),
        baseTime - idx
      );
    });

    const insertTrx = db.prepare(`
      INSERT INTO transactions (
        id, type, sparePartId, sparePartName, category, quantity, unitPrice, totalAmount,
        stockBefore, stockAfter, date, time, referenceNo, supplierName, customerVehicle,
        notes, handledBy, createdAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    source.transactions.forEach((t, idx) => {
      const qty = Number(t.quantity) || 0;
      const price = Number(t.unitPrice) || 0;
      insertTrx.run(
        t.id,
        t.type,
        t.sparePartId,
        t.sparePartName,
        t.category,
        qty,
        price,
        Number(t.totalAmount) || qty * price,
        t.stockBefore ?? null,
        t.stockAfter ?? null,
        t.date,
        t.time || '',
        t.referenceNo || '',
        t.supplierName ?? null,
        t.customerVehicle ?? null,
        t.notes || '',
        t.handledBy || '',
        baseTime - idx
      );
    });

    const insertChart = db.prepare(`
      INSERT INTO movement_chart (month, masuk, keluar, restock)
      VALUES (?, ?, ?, ?)
    `);
    for (const m of source.movementChartData) {
      insertChart.run(m.month, Number(m.masuk) || 0, Number(m.keluar) || 0, Number(m.restock) || 0);
    }

    db.prepare('INSERT INTO settings (id, data) VALUES (1, ?)').run(
      JSON.stringify(source.settings)
    );
  });

  runSeed();
};

// Seed automatically if database has no users or settings yet
const ensureSeeded = () => {
  const userCount = db.query('SELECT COUNT(*) as count FROM users').get();
  const settingsRow = db.query('SELECT COUNT(*) as count FROM settings').get();
  if (!userCount?.count || !settingsRow?.count) {
    seedDatabase();
  }
};

ensureSeeded();
