import fs from 'node:fs';
import path from 'node:path';
import { db, seedDatabase, SQLITE_PATH } from './db.js';
import { defaultSettings } from '../src/data/initialData.js';

const PORT = Number(process.env.PORT || process.env.API_PORT || 3001);
const DIST_DIR = path.resolve(import.meta.dir, '..', 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');

const computePartStatus = (stock, minStock) => {
  const s = Number(stock) || 0;
  const m = Number(minStock) || 0;
  if (s <= 0) return 'Habis';
  if (s <= m) return 'Menipis';
  return 'Aman';
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
    },
  });

const encodeToken = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    roleLabel: user.roleLabel,
    iat: Date.now(),
  };
  return `bsk_${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
};

const decodeToken = (req) => {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token.startsWith('bsk_')) return null;
  try {
    const raw = Buffer.from(token.slice(4), 'base64url').toString('utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed?.email || !parsed?.role) return null;
    return parsed;
  } catch {
    return null;
  }
};

const requireAuth = (req) => {
  const user = decodeToken(req);
  if (!user) {
    return { error: json({ message: 'Sesi tidak valid atau belum login.' }, 401), user: null };
  }
  return { error: null, user };
};

const requireAdmin = (req) => {
  const { error, user } = requireAuth(req);
  if (error) return { error, user: null };
  if (user.role !== 'admin') {
    return {
      error: json(
        { message: 'Akses ditolak: Role Viewer hanya memiliki izin baca (Read-Only).' },
        403
      ),
      user: null,
    };
  }
  return { error: null, user };
};

const parseBody = async (req) => {
  try {
    return await req.json();
  } catch {
    return null;
  }
};

const enrichSparePart = (part) => ({
  ...part,
  status: computePartStatus(part.stock, part.minStock),
});

const parseSupplierRow = (row) => {
  let cats = [];
  try {
    cats = row.suppliedCategories ? JSON.parse(row.suppliedCategories) : [];
  } catch {
    cats = [];
  }
  return {
    ...row,
    suppliedCategories: cats,
  };
};

const getSettingsObject = () => {
  const row = db.query('SELECT data FROM settings WHERE id = 1').get();
  if (!row?.data) return { ...defaultSettings };
  try {
    return { ...defaultSettings, ...JSON.parse(row.data) };
  } catch {
    return { ...defaultSettings };
  }
};

const getEnrichedTransactions = ({ type, category, q } = {}) => {
  const rows = db
    .query(`
      SELECT
        t.*,
        COALESCE(sp.code, '-') AS sparePartCode,
        COALESCE(sp.unit, 'Pcs') AS unit,
        COALESCE(l.name, '-') AS locationName,
        COALESCE(l.zone, '-') AS locationZone,
        COALESCE(s.name, '-') AS defaultSupplierName,
        sp.stock AS currentPartStock
      FROM transactions t
      LEFT JOIN spare_parts sp ON sp.id = t.sparePartId
      LEFT JOIN locations l ON l.id = sp.locationId
      LEFT JOIN suppliers s ON s.id = sp.supplierId
      ORDER BY t.createdAt DESC
    `)
    .all();

  let items = rows.map((trx) => ({
    ...trx,
    totalAmount: Number(trx.totalAmount) || Number(trx.quantity) * Number(trx.unitPrice || 0),
  }));

  if (type && type !== 'Semua') {
    items = items.filter((t) => t.type === type);
  }
  if (category && category !== 'Semua') {
    items = items.filter((t) => t.category === category);
  }
  if (q) {
    const query = q.toLowerCase();
    items = items.filter(
      (t) =>
        t.sparePartName?.toLowerCase().includes(query) ||
        t.referenceNo?.toLowerCase().includes(query) ||
        t.supplierName?.toLowerCase().includes(query) ||
        t.customerVehicle?.toLowerCase().includes(query) ||
        t.id?.toLowerCase().includes(query)
    );
  }
  return items;
};

const getEnrichedTransactionById = (id) => {
  const row = db
    .query(`
      SELECT
        t.*,
        COALESCE(sp.code, '-') AS sparePartCode,
        COALESCE(sp.unit, 'Pcs') AS unit,
        COALESCE(l.name, '-') AS locationName,
        COALESCE(l.zone, '-') AS locationZone,
        COALESCE(s.name, '-') AS defaultSupplierName,
        sp.stock AS currentPartStock
      FROM transactions t
      LEFT JOIN spare_parts sp ON sp.id = t.sparePartId
      LEFT JOIN locations l ON l.id = sp.locationId
      LEFT JOIN suppliers s ON s.id = sp.supplierId
      WHERE t.id = ?
    `)
    .get(id);

  if (!row) return null;
  return {
    ...row,
    totalAmount: Number(row.totalAmount) || Number(row.quantity) * Number(row.unitPrice || 0),
  };
};

const exportFullDatabase = () => ({
  spareParts: db.query('SELECT * FROM spare_parts ORDER BY createdAt DESC').all(),
  categories: db.query('SELECT * FROM categories').all(),
  locations: db.query('SELECT * FROM locations').all(),
  suppliers: db.query('SELECT * FROM suppliers').all().map(parseSupplierRow),
  transactions: getEnrichedTransactions(),
  movementChartData: db.query('SELECT month, masuk, keluar, restock FROM movement_chart ORDER BY id ASC').all(),
  settings: getSettingsObject(),
});

Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const { pathname, searchParams } = url;
    const method = req.method.toUpperCase();

    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Health check
    if (pathname === '/api/health' && method === 'GET') {
      return json({
        status: 'ok',
        service: 'BengkelStock API',
        database: 'SQLite (bun:sqlite)',
        sqlitePath: SQLITE_PATH,
        timestamp: new Date().toISOString(),
      });
    }

    // ================= AUTH =================
    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await parseBody(req);
      const email = String(body?.email || '').trim().toLowerCase();
      const password = String(body?.password || '').trim();
      const requestedRole = body?.role;

      if (!email || !password) {
        return json({ message: 'Email dan kata sandi wajib diisi.' }, 400);
      }

      let matched = db
        .query('SELECT * FROM users WHERE LOWER(email) = ?')
        .get(email);

      if (matched) {
        if (password !== matched.password && password !== 'google_oauth_token') {
          return json({ message: 'Kata sandi salah untuk akun tersebut.' }, 401);
        }
      } else {
        const role = requestedRole === 'viewer' ? 'viewer' : 'admin';
        const defaultUser = db.query('SELECT avatar FROM users WHERE role = ?').get(role);
        matched = {
          id: `USR-${Date.now().toString().slice(-4)}`,
          name: body?.name || (role === 'admin' ? 'Budi Pratama' : 'Agus Santoso'),
          email,
          role,
          roleLabel:
            role === 'admin'
              ? 'Kepala Gudang & Logistik (Admin)'
              : 'Mekanik / Tamu (Viewer)',
          avatar: defaultUser?.avatar || '',
        };
      }

      const safeUser = {
        id: matched.id,
        name: body?.name || matched.name,
        email: matched.email,
        role: matched.role,
        roleLabel: matched.roleLabel,
        avatar: matched.avatar,
        isAuthenticated: true,
        lastLogin: new Date().toISOString(),
      };
      const token = encodeToken(safeUser);
      return json({ user: safeUser, token });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const { error, user } = requireAuth(req);
      if (error) return error;
      return json({ user: { ...user, isAuthenticated: true } });
    }

    // ================= SPARE PARTS =================
    if (pathname === '/api/spare-parts' && method === 'GET') {
      const rows = db.query('SELECT * FROM spare_parts ORDER BY createdAt DESC').all();
      let items = rows.map(enrichSparePart);
      const q = (searchParams.get('q') || '').trim().toLowerCase();
      const category = searchParams.get('category');
      const status = searchParams.get('status');
      const locationId = searchParams.get('locationId');
      const sort = searchParams.get('sort');
      const order = (searchParams.get('order') || 'asc').toLowerCase();

      if (q) {
        items = items.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        );
      }
      if (category && category !== 'Semua') {
        items = items.filter((p) => p.category === category);
      }
      if (status && status !== 'Semua') {
        items = items.filter((p) => p.status === status);
      }
      if (locationId && locationId !== 'Semua') {
        items = items.filter((p) => p.locationId === locationId);
      }
      if (sort) {
        const dir = order === 'desc' ? -1 : 1;
        items.sort((a, b) => {
          if (sort === 'name') return a.name.localeCompare(b.name) * dir;
          if (sort === 'stock') return (Number(a.stock) - Number(b.stock)) * dir;
          if (sort === 'sellPrice') return (Number(a.sellPrice) - Number(b.sellPrice)) * dir;
          if (sort === 'code') return a.code.localeCompare(b.code) * dir;
          return 0;
        });
      }

      return json(items);
    }

    if (pathname === '/api/spare-parts' && method === 'POST') {
      const { error } = requireAdmin(req);
      if (error) return error;

      const body = await parseBody(req);
      if (!body?.code?.trim() || !body?.name?.trim()) {
        return json({ message: 'Kode SKU dan Nama Spare Part wajib diisi.' }, 400);
      }

      const settings = getSettingsObject();
      const stock = Number(body.stock ?? 0);
      const minStock = Number(body.minStock ?? settings.defaultMinStock ?? 10);
      const purchasePrice = Number(body.purchasePrice ?? 0);
      const sellPrice = Number(body.sellPrice ?? 0);

      if (stock < 0 || minStock < 0 || purchasePrice < 0 || sellPrice < 0) {
        return json({ message: 'Nilai stok dan harga tidak boleh negatif.' }, 400);
      }

      const codeTrimmed = body.code.trim();
      const duplicate = db
        .query('SELECT id FROM spare_parts WHERE LOWER(code) = LOWER(?)')
        .get(codeTrimmed);
      if (duplicate) {
        return json({ message: `Kode SKU "${codeTrimmed}" sudah terdaftar.` }, 400);
      }

      const existingIds = db.query('SELECT id FROM spare_parts').all();
      const nextNum =
        existingIds.reduce((max, p) => {
          const m = String(p.id).match(/SP-(\d+)/);
          return m ? Math.max(max, Number(m[1])) : max;
        }, 0) + 1;

      const newPart = {
        id: body.id || `SP-${String(nextNum).padStart(3, '0')}`,
        code: codeTrimmed,
        name: body.name.trim(),
        category: body.category || 'Pelumas & Cairan',
        stock,
        minStock,
        unit: body.unit || 'Pcs',
        purchasePrice,
        sellPrice,
        locationId: body.locationId || null,
        supplierId: body.supplierId || null,
        description: body.description || '',
        lastUpdated: new Date().toISOString(),
        createdAt: Date.now(),
      };

      db.prepare(`
        INSERT INTO spare_parts (
          id, code, name, category, stock, minStock, unit,
          purchasePrice, sellPrice, locationId, supplierId, description, lastUpdated, createdAt
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        newPart.id,
        newPart.code,
        newPart.name,
        newPart.category,
        newPart.stock,
        newPart.minStock,
        newPart.unit,
        newPart.purchasePrice,
        newPart.sellPrice,
        newPart.locationId,
        newPart.supplierId,
        newPart.description,
        newPart.lastUpdated,
        newPart.createdAt
      );

      return json(enrichSparePart(newPart), 201);
    }

    const partAdjustMatch = pathname.match(/^\/api\/spare-parts\/([^/]+)\/adjust$/);
    if (partAdjustMatch && method === 'POST') {
      const { error, user } = requireAdmin(req);
      if (error) return error;

      const id = decodeURIComponent(partAdjustMatch[1]);
      const part = db.query('SELECT * FROM spare_parts WHERE id = ?').get(id);
      if (!part) {
        return json({ message: 'Spare part tidak ditemukan.' }, 404);
      }

      const body = await parseBody(req);
      const newStock = Number(body?.newStock);
      if (Number.isNaN(newStock) || newStock < 0) {
        return json({ message: 'Jumlah stok baru harus >= 0.' }, 400);
      }

      const settings = getSettingsObject();
      const nowIso = new Date().toISOString();
      const diff = newStock - Number(part.stock);

      const runAdjust = db.transaction(() => {
        if (diff !== 0) {
          const trxType = diff > 0 ? 'IN' : 'OUT';
          const absQty = Math.abs(diff);
          const unitPrice = trxType === 'IN' ? Number(part.purchasePrice) : Number(part.sellPrice);
          const totalAmount = absQty * unitPrice;
          const trxId = `TRX-${trxType}-${Date.now().toString().slice(-4)}`;

          db.prepare(`
            INSERT INTO transactions (
              id, type, sparePartId, sparePartName, category, quantity, unitPrice, totalAmount,
              stockBefore, stockAfter, date, time, referenceNo, supplierName, customerVehicle,
              notes, handledBy, createdAt
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            trxId,
            trxType,
            part.id,
            part.name,
            part.category,
            absQty,
            unitPrice,
            totalAmount,
            Number(part.stock),
            newStock,
            nowIso.split('T')[0],
            new Date().toTimeString().slice(0, 5),
            `ADJ-${Date.now().toString().slice(-6)}`,
            trxType === 'IN' ? 'Penyesuaian Stok Gudang' : null,
            trxType === 'OUT' ? 'Koreksi Stok / Opname' : null,
            body?.reason || 'Penyesuaian Manual',
            user.name || settings.adminName,
            Date.now()
          );
        }

        db.prepare('UPDATE spare_parts SET stock = ?, lastUpdated = ? WHERE id = ?').run(
          newStock,
          nowIso,
          part.id
        );
      });

      runAdjust();
      const updated = db.query('SELECT * FROM spare_parts WHERE id = ?').get(part.id);
      return json(enrichSparePart(updated));
    }

    const partDetailMatch = pathname.match(/^\/api\/spare-parts\/([^/]+)$/);
    if (partDetailMatch) {
      const id = decodeURIComponent(partDetailMatch[1]);
      const existing = db
        .query('SELECT * FROM spare_parts WHERE LOWER(id) = LOWER(?) OR LOWER(code) = LOWER(?)')
        .get(id, id);

      if (method === 'GET') {
        if (!existing) return json({ message: 'Spare part tidak ditemukan.' }, 404);
        return json(enrichSparePart(existing));
      }

      if (method === 'PUT' || method === 'PATCH') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existing) return json({ message: 'Spare part tidak ditemukan.' }, 404);

        const body = await parseBody(req);
        if (!body?.code?.trim() || !body?.name?.trim()) {
          return json({ message: 'Kode SKU dan Nama Spare Part wajib diisi.' }, 400);
        }

        const codeTrimmed = body.code.trim();
        const duplicate = db
          .query('SELECT id FROM spare_parts WHERE LOWER(code) = LOWER(?) AND id != ?')
          .get(codeTrimmed, existing.id);
        if (duplicate) {
          return json({ message: `Kode SKU "${codeTrimmed}" sudah digunakan spare part lain.` }, 400);
        }

        const updated = {
          code: codeTrimmed,
          name: body.name.trim(),
          category: body.category ?? existing.category,
          stock: body.stock !== undefined ? Number(body.stock) : Number(existing.stock),
          minStock: body.minStock !== undefined ? Number(body.minStock) : Number(existing.minStock),
          unit: body.unit ?? existing.unit,
          purchasePrice:
            body.purchasePrice !== undefined ? Number(body.purchasePrice) : Number(existing.purchasePrice),
          sellPrice:
            body.sellPrice !== undefined ? Number(body.sellPrice) : Number(existing.sellPrice),
          locationId: body.locationId !== undefined ? body.locationId : existing.locationId,
          supplierId: body.supplierId !== undefined ? body.supplierId : existing.supplierId,
          description: body.description !== undefined ? body.description : existing.description,
          lastUpdated: new Date().toISOString(),
        };

        if (
          updated.stock < 0 ||
          updated.minStock < 0 ||
          updated.purchasePrice < 0 ||
          updated.sellPrice < 0
        ) {
          return json({ message: 'Nilai stok dan harga tidak boleh negatif.' }, 400);
        }

        db.prepare(`
          UPDATE spare_parts
          SET code = ?, name = ?, category = ?, stock = ?, minStock = ?, unit = ?,
              purchasePrice = ?, sellPrice = ?, locationId = ?, supplierId = ?,
              description = ?, lastUpdated = ?
          WHERE id = ?
        `).run(
          updated.code,
          updated.name,
          updated.category,
          updated.stock,
          updated.minStock,
          updated.unit,
          updated.purchasePrice,
          updated.sellPrice,
          updated.locationId || null,
          updated.supplierId || null,
          updated.description || '',
          updated.lastUpdated,
          existing.id
        );

        const row = db.query('SELECT * FROM spare_parts WHERE id = ?').get(existing.id);
        return json(enrichSparePart(row));
      }

      if (method === 'DELETE') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existing) return json({ message: 'Spare part tidak ditemukan.' }, 404);

        db.prepare('DELETE FROM spare_parts WHERE id = ?').run(existing.id);
        return json({ message: 'Spare part berhasil dihapus.', deleted: existing });
      }
    }

    // ================= CATEGORIES =================
    if (pathname === '/api/categories' && method === 'GET') {
      return json(db.query('SELECT * FROM categories').all());
    }
    if (pathname === '/api/categories' && method === 'POST') {
      const { error } = requireAdmin(req);
      if (error) return error;
      const body = await parseBody(req);
      if (!body?.name?.trim()) return json({ message: 'Nama kategori wajib diisi.' }, 400);
      const count = db.query('SELECT COUNT(*) as c FROM categories').get().c;
      const id = body.id || `CAT-${String(count + 1).padStart(2, '0')}`;
      const created = {
        id,
        name: body.name.trim(),
        code: body.code || '',
        icon: body.icon || 'Tag',
        description: body.description || '',
      };
      db.prepare('INSERT INTO categories (id, name, code, icon, description) VALUES (?, ?, ?, ?, ?)').run(
        created.id,
        created.name,
        created.code,
        created.icon,
        created.description
      );
      return json(created, 201);
    }
    const catMatch = pathname.match(/^\/api\/categories\/([^/]+)$/);
    if (catMatch) {
      const id = decodeURIComponent(catMatch[1]);
      const existing = db.query('SELECT * FROM categories WHERE id = ?').get(id);
      if (method === 'PUT' || method === 'PATCH') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existing) return json({ message: 'Kategori tidak ditemukan.' }, 404);
        const body = await parseBody(req);
        const updated = { ...existing, ...body, id };
        db.prepare('UPDATE categories SET name = ?, code = ?, icon = ?, description = ? WHERE id = ?').run(
          updated.name,
          updated.code || '',
          updated.icon || '',
          updated.description || '',
          id
        );
        return json(updated);
      }
      if (method === 'DELETE') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existing) return json({ message: 'Kategori tidak ditemukan.' }, 404);
        db.prepare('DELETE FROM categories WHERE id = ?').run(id);
        return json({ message: 'Kategori berhasil dihapus.', deleted: existing });
      }
    }

    // ================= LOCATIONS =================
    if (pathname === '/api/locations' && method === 'GET') {
      return json(db.query('SELECT * FROM locations').all());
    }
    if (pathname === '/api/locations' && method === 'POST') {
      const { error } = requireAdmin(req);
      if (error) return error;
      const body = await parseBody(req);
      if (!body?.name?.trim()) return json({ message: 'Nama lokasi rak wajib diisi.' }, 400);
      const count = db.query('SELECT COUNT(*) as c FROM locations').get().c;
      const id = body.id || `LOC-${String(count + 1).padStart(2, '0')}`;
      const created = {
        id,
        name: body.name.trim(),
        zone: body.zone || 'Zona Depan',
        capacity: Number(body.capacity) || 100,
        description: body.description || '',
      };
      db.prepare('INSERT INTO locations (id, name, zone, capacity, description) VALUES (?, ?, ?, ?, ?)').run(
        created.id,
        created.name,
        created.zone,
        created.capacity,
        created.description
      );
      return json(created, 201);
    }
    const locMatch = pathname.match(/^\/api\/locations\/([^/]+)$/);
    if (locMatch) {
      const id = decodeURIComponent(locMatch[1]);
      const existing = db.query('SELECT * FROM locations WHERE id = ?').get(id);
      if (method === 'PUT' || method === 'PATCH') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existing) return json({ message: 'Lokasi tidak ditemukan.' }, 404);
        const body = await parseBody(req);
        const updated = { ...existing, ...body, id, capacity: Number(body?.capacity ?? existing.capacity) || 100 };
        db.prepare('UPDATE locations SET name = ?, zone = ?, capacity = ?, description = ? WHERE id = ?').run(
          updated.name,
          updated.zone || '',
          updated.capacity,
          updated.description || '',
          id
        );
        return json(updated);
      }
      if (method === 'DELETE') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existing) return json({ message: 'Lokasi tidak ditemukan.' }, 404);
        db.prepare('DELETE FROM locations WHERE id = ?').run(id);
        return json({ message: 'Lokasi berhasil dihapus.', deleted: existing });
      }
    }

    // ================= SUPPLIERS =================
    if (pathname === '/api/suppliers' && method === 'GET') {
      const rows = db.query('SELECT * FROM suppliers').all();
      return json(rows.map(parseSupplierRow));
    }
    if (pathname === '/api/suppliers' && method === 'POST') {
      const { error } = requireAdmin(req);
      if (error) return error;
      const body = await parseBody(req);
      if (!body?.name?.trim()) return json({ message: 'Nama supplier wajib diisi.' }, 400);
      const count = db.query('SELECT COUNT(*) as c FROM suppliers').get().c;
      const id = body.id || `SUP-${String(count + 1).padStart(2, '0')}`;
      const cats = Array.isArray(body.suppliedCategories) ? body.suppliedCategories : [];
      const created = {
        id,
        name: body.name.trim(),
        contactPerson: body.contactPerson || '',
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
        suppliedCategories: cats,
      };
      db.prepare(`
        INSERT INTO suppliers (id, name, contactPerson, phone, email, address, suppliedCategories)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        created.id,
        created.name,
        created.contactPerson,
        created.phone,
        created.email,
        created.address,
        JSON.stringify(cats)
      );
      return json(created, 201);
    }
    const supMatch = pathname.match(/^\/api\/suppliers\/([^/]+)$/);
    if (supMatch) {
      const id = decodeURIComponent(supMatch[1]);
      const existingRaw = db.query('SELECT * FROM suppliers WHERE id = ?').get(id);
      if (method === 'PUT' || method === 'PATCH') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existingRaw) return json({ message: 'Supplier tidak ditemukan.' }, 404);
        const existing = parseSupplierRow(existingRaw);
        const body = await parseBody(req);
        const updated = { ...existing, ...body, id };
        const cats = Array.isArray(updated.suppliedCategories) ? updated.suppliedCategories : [];
        db.prepare(`
          UPDATE suppliers
          SET name = ?, contactPerson = ?, phone = ?, email = ?, address = ?, suppliedCategories = ?
          WHERE id = ?
        `).run(
          updated.name,
          updated.contactPerson || '',
          updated.phone || '',
          updated.email || '',
          updated.address || '',
          JSON.stringify(cats),
          id
        );
        return json({ ...updated, suppliedCategories: cats });
      }
      if (method === 'DELETE') {
        const { error } = requireAdmin(req);
        if (error) return error;
        if (!existingRaw) return json({ message: 'Supplier tidak ditemukan.' }, 404);
        db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
        return json({ message: 'Supplier berhasil dihapus.', deleted: parseSupplierRow(existingRaw) });
      }
    }

    // ================= TRANSACTIONS =================
    if (pathname === '/api/transactions' && method === 'GET') {
      const items = getEnrichedTransactions({
        type: searchParams.get('type'),
        category: searchParams.get('category'),
        q: (searchParams.get('q') || '').trim(),
      });
      return json(items);
    }

    if (pathname === '/api/transactions/incoming' && method === 'POST') {
      const { error, user } = requireAdmin(req);
      if (error) return error;

      const body = await parseBody(req);
      const part = db.query('SELECT * FROM spare_parts WHERE id = ?').get(body?.sparePartId);
      if (!part) {
        return json({ message: 'Spare part tidak ditemukan.' }, 404);
      }

      const qty = Number(body.quantity);
      if (Number.isNaN(qty) || qty <= 0) {
        return json({ message: 'Jumlah barang masuk harus lebih dari 0.' }, 400);
      }

      const unitPrice = Number(body.unitPrice) || Number(part.purchasePrice) || 0;
      if (unitPrice < 0) {
        return json({ message: 'Harga beli tidak boleh negatif.' }, 400);
      }

      const settings = getSettingsObject();
      const stockBefore = Number(part.stock);
      const nextStock = stockBefore + qty;
      const trxCount = db.query('SELECT COUNT(*) as c FROM transactions').get().c;
      const trxId = `TRX-IN-${String(trxCount + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;
      const nowIso = new Date().toISOString();

      const insertAndUpdate = db.transaction(() => {
        db.prepare(`
          INSERT INTO transactions (
            id, type, sparePartId, sparePartName, category, quantity, unitPrice, totalAmount,
            stockBefore, stockAfter, date, time, referenceNo, supplierName, customerVehicle,
            notes, handledBy, createdAt
          )
          VALUES (?, 'IN', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
        `).run(
          trxId,
          part.id,
          part.name,
          part.category,
          qty,
          unitPrice,
          unitPrice * qty,
          stockBefore,
          nextStock,
          body.date || nowIso.split('T')[0],
          body.time || new Date().toTimeString().slice(0, 5),
          body.referenceNo || `PO-${Date.now().toString().slice(-6)}`,
          body.supplierName || 'Pemasok Umum',
          body.notes || 'Penerimaan stok gudang',
          body.handledBy || user.name || settings.adminName,
          Date.now()
        );

        db.prepare(`
          UPDATE spare_parts
          SET stock = ?, purchasePrice = ?, lastUpdated = ?
          WHERE id = ?
        `).run(
          nextStock,
          unitPrice > 0 ? unitPrice : Number(part.purchasePrice),
          nowIso,
          part.id
        );
      });

      insertAndUpdate();

      const updatedPart = db.query('SELECT * FROM spare_parts WHERE id = ?').get(part.id);
      return json(
        {
          transaction: getEnrichedTransactionById(trxId),
          updatedPart: enrichSparePart(updatedPart),
        },
        201
      );
    }

    if (pathname === '/api/transactions/outgoing' && method === 'POST') {
      const { error, user } = requireAdmin(req);
      if (error) return error;

      const body = await parseBody(req);
      const part = db.query('SELECT * FROM spare_parts WHERE id = ?').get(body?.sparePartId);
      if (!part) {
        return json({ message: 'Spare part tidak ditemukan.' }, 404);
      }

      const qty = Number(body.quantity);
      if (Number.isNaN(qty) || qty <= 0) {
        return json({ message: 'Jumlah barang keluar harus lebih dari 0.' }, 400);
      }
      if (qty > Number(part.stock)) {
        return json(
          {
            message: `Stok tidak mencukupi! Stok ${part.name} tersisa ${part.stock} ${part.unit || 'unit'}, diminta ${qty}.`,
          },
          400
        );
      }

      const settings = getSettingsObject();
      const unitPrice = Number(body.unitPrice) || Number(part.sellPrice) || 0;
      const stockBefore = Number(part.stock);
      const nextStock = Math.max(0, stockBefore - qty);
      const trxCount = db.query('SELECT COUNT(*) as c FROM transactions').get().c;
      const trxId = `TRX-OUT-${String(trxCount + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;
      const nowIso = new Date().toISOString();

      const insertAndUpdate = db.transaction(() => {
        db.prepare(`
          INSERT INTO transactions (
            id, type, sparePartId, sparePartName, category, quantity, unitPrice, totalAmount,
            stockBefore, stockAfter, date, time, referenceNo, supplierName, customerVehicle,
            notes, handledBy, createdAt
          )
          VALUES (?, 'OUT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
        `).run(
          trxId,
          part.id,
          part.name,
          part.category,
          qty,
          unitPrice,
          unitPrice * qty,
          stockBefore,
          nextStock,
          body.date || nowIso.split('T')[0],
          body.time || new Date().toTimeString().slice(0, 5),
          body.referenceNo || `SRV-${Date.now().toString().slice(-6)}`,
          body.customerVehicle?.trim() || 'Kendaraan Pelanggan',
          body.notes || 'Penggunaan servis bengkel',
          body.handledBy || user.name || settings.adminName,
          Date.now()
        );

        db.prepare(`
          UPDATE spare_parts
          SET stock = ?, lastUpdated = ?
          WHERE id = ?
        `).run(nextStock, nowIso, part.id);
      });

      insertAndUpdate();

      const updatedPart = db.query('SELECT * FROM spare_parts WHERE id = ?').get(part.id);
      return json(
        {
          transaction: getEnrichedTransactionById(trxId),
          updatedPart: enrichSparePart(updatedPart),
        },
        201
      );
    }

    const trxDetailMatch = pathname.match(/^\/api\/transactions\/([^/]+)$/);
    if (trxDetailMatch) {
      const id = decodeURIComponent(trxDetailMatch[1]);

      if (method === 'GET') {
        const trx = getEnrichedTransactionById(id);
        if (!trx) return json({ message: 'Transaksi tidak ditemukan.' }, 404);
        return json(trx);
      }

      if (method === 'DELETE') {
        const { error } = requireAdmin(req);
        if (error) return error;
        const trx = db.query('SELECT * FROM transactions WHERE id = ?').get(id);
        if (!trx) return json({ message: 'Transaksi tidak ditemukan.' }, 404);

        const rollbackAndDelete = db.transaction(() => {
          const part = db.query('SELECT * FROM spare_parts WHERE id = ?').get(trx.sparePartId);
          if (part) {
            const rollbackStock =
              trx.type === 'IN'
                ? Math.max(0, Number(part.stock) - Number(trx.quantity))
                : Number(part.stock) + Number(trx.quantity);
            db.prepare('UPDATE spare_parts SET stock = ?, lastUpdated = ? WHERE id = ?').run(
              rollbackStock,
              new Date().toISOString(),
              part.id
            );
          }
          db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
        });

        rollbackAndDelete();
        return json({ message: 'Transaksi dibatalkan dan stok dikembalikan.', deleted: trx });
      }
    }

    // ================= SETTINGS & SYSTEM =================
    if (pathname === '/api/settings' && method === 'GET') {
      return json(getSettingsObject());
    }

    if (pathname === '/api/settings' && (method === 'PUT' || method === 'PATCH')) {
      const { error } = requireAdmin(req);
      if (error) return error;
      const body = await parseBody(req);
      const merged = { ...getSettingsObject(), ...(body || {}) };
      db.prepare('INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)').run(
        JSON.stringify(merged)
      );
      return json(merged);
    }

    if (pathname === '/api/movement-chart' && method === 'GET') {
      return json(
        db.query('SELECT month, masuk, keluar, restock FROM movement_chart ORDER BY id ASC').all()
      );
    }

    if (pathname === '/api/system/reset' && method === 'POST') {
      const { error } = requireAdmin(req);
      if (error) return error;
      seedDatabase();
      return json({
        message: 'Database SQLite berhasil dikembalikan ke data awal.',
        data: exportFullDatabase(),
      });
    }

    if (pathname === '/api/system/export' && method === 'GET') {
      return json(exportFullDatabase());
    }

    if (pathname === '/api/system/import' && method === 'POST') {
      const { error } = requireAdmin(req);
      if (error) return error;
      const body = await parseBody(req);
      if (!body?.spareParts || !Array.isArray(body.spareParts)) {
        return json({ message: 'Format cadangan JSON tidak valid.' }, 400);
      }
      seedDatabase(body);
      return json({
        message: 'Data cadangan berhasil diimpor ke database SQLite.',
        data: exportFullDatabase(),
      });
    }

    if (pathname.startsWith('/api')) {
      return json({ message: `Endpoint ${method} ${pathname} tidak ditemukan.` }, 404);
    }

    // Serve built frontend static files (dist/) when available for single-port VPS deployment
    if ((method === 'GET' || method === 'HEAD') && fs.existsSync(DIST_INDEX)) {
      const safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const candidate = path.resolve(DIST_DIR, safeRel);
      if (candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return new Response(Bun.file(candidate));
      }
      return new Response(Bun.file(DIST_INDEX));
    }

    return json({ message: `Endpoint ${method} ${pathname} tidak ditemukan.` }, 404);
  },
});

console.log(`[BengkelStock API] Server berjalan di http://0.0.0.0:${PORT} (SQLite: ${SQLITE_PATH})`);
