import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

function createMockDb() {
  let nextMenuId = 3;
  let nextOrderId = 1;
  let nextItemId = 1;

  const state = {
    menus: [
      {
        id: 1,
        name: '아메리카노',
        description: '깔끔한 기본 커피',
        price: 4500,
        stock: 5,
        image_url: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 2,
        name: '카페라떼',
        description: '부드러운 우유 커피',
        price: 5000,
        stock: 2,
        image_url: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    orders: [],
    order_items: [],
  };

  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (normalized === 'SELECT 1') {
      return { rows: [{ '?column?': 1 }] };
    }

    if (normalized.startsWith('SELECT id, name, description, price, stock, image_url, created_at, updated_at FROM menus ORDER BY id ASC')) {
      return { rows: [...state.menus].sort((a, b) => a.id - b.id) };
    }

    if (normalized.startsWith('SELECT id, name, description, price, stock, image_url, created_at, updated_at FROM menus WHERE id = $1')) {
      return { rows: state.menus.filter((m) => m.id === params[0]) };
    }

    if (normalized.startsWith('SELECT id, stock FROM menus WHERE id = $1 FOR UPDATE')) {
      return { rows: state.menus.filter((m) => m.id === params[0]).map((m) => ({ id: m.id, stock: m.stock })) };
    }

    if (normalized.startsWith('SELECT id, name, price, stock FROM menus WHERE id = ANY($1::int[]) ORDER BY id ASC FOR UPDATE')) {
      const ids = new Set(params[0]);
      return {
        rows: state.menus
          .filter((m) => ids.has(m.id))
          .sort((a, b) => a.id - b.id)
          .map((m) => ({ id: m.id, name: m.name, price: m.price, stock: m.stock })),
      };
    }

    if (normalized.startsWith('INSERT INTO menus')) {
      const [name, description, price, stock, image_url] = params;
      if (state.menus.some((m) => m.name === name)) {
        const err = new Error('duplicate key');
        err.code = '23505';
        throw err;
      }
      const row = {
        id: nextMenuId++,
        name,
        description,
        price,
        stock,
        image_url,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.menus.push(row);
      return { rows: [row] };
    }

    if (normalized.startsWith('UPDATE menus SET name = $1')) {
      const [name, description, price, stock, image_url, id] = params;
      const menu = state.menus.find((m) => m.id === id);
      if (!menu) return { rows: [] };
      if (state.menus.some((m) => m.name === name && m.id !== id)) {
        const err = new Error('duplicate key');
        err.code = '23505';
        throw err;
      }
      Object.assign(menu, { name, description, price, stock, image_url, updated_at: new Date().toISOString() });
      return { rows: [menu] };
    }

    if (normalized.startsWith('UPDATE menus SET stock = $1')) {
      const [stock, id] = params;
      const menu = state.menus.find((m) => m.id === id);
      if (!menu) return { rows: [] };
      menu.stock = stock;
      menu.updated_at = new Date().toISOString();
      return { rows: [menu] };
    }

    if (normalized.startsWith('UPDATE menus SET stock = stock - $1')) {
      const [qty, id] = params;
      const menu = state.menus.find((m) => m.id === id);
      if (menu) menu.stock -= qty;
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE menus SET stock = stock + $1')) {
      const [qty, id] = params;
      const menu = state.menus.find((m) => m.id === id);
      if (menu) menu.stock += qty;
      return { rows: [] };
    }

    if (normalized.startsWith('DELETE FROM menus WHERE id = $1')) {
      const idx = state.menus.findIndex((m) => m.id === params[0]);
      if (idx === -1) return { rows: [] };
      const [removed] = state.menus.splice(idx, 1);
      return { rows: [{ id: removed.id }] };
    }

    if (normalized.startsWith('SELECT id, customer_name, status, total_price, created_at, updated_at FROM orders WHERE status = $1')) {
      return {
        rows: state.orders
          .filter((o) => o.status === params[0])
          .sort((a, b) => b.id - a.id),
      };
    }

    if (normalized.startsWith('SELECT id, customer_name, status, total_price, created_at, updated_at FROM orders WHERE id = $1')) {
      return { rows: state.orders.filter((o) => o.id === params[0]) };
    }

    if (normalized.startsWith('SELECT id, customer_name, status, total_price, created_at, updated_at FROM orders ORDER BY')) {
      return { rows: [...state.orders].sort((a, b) => b.id - a.id) };
    }

    if (normalized.startsWith('SELECT id, status FROM orders WHERE id = $1 FOR UPDATE')) {
      return { rows: state.orders.filter((o) => o.id === params[0]).map((o) => ({ id: o.id, status: o.status })) };
    }

    if (normalized.startsWith('SELECT id, order_id, menu_id, menu_name, unit_price, quantity, subtotal FROM order_items WHERE order_id = ANY($1::int[])')) {
      const ids = new Set(params[0]);
      return { rows: state.order_items.filter((i) => ids.has(i.order_id)) };
    }

    if (normalized.startsWith('SELECT id, order_id, menu_id, menu_name, unit_price, quantity, subtotal FROM order_items WHERE order_id = $1')) {
      return { rows: state.order_items.filter((i) => i.order_id === params[0]) };
    }

    if (normalized.startsWith('SELECT menu_id, quantity FROM order_items WHERE order_id = $1')) {
      return { rows: state.order_items.filter((i) => i.order_id === params[0]) };
    }

    if (normalized.startsWith('INSERT INTO orders')) {
      const [customer_name, total_price] = params;
      const row = {
        id: nextOrderId++,
        customer_name,
        status: 'PENDING',
        total_price,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.orders.push(row);
      return { rows: [row] };
    }

    if (normalized.startsWith('INSERT INTO order_items')) {
      const [order_id, menu_id, menu_name, unit_price, quantity, subtotal] = params;
      const row = {
        id: nextItemId++,
        order_id,
        menu_id,
        menu_name,
        unit_price,
        quantity,
        subtotal,
      };
      state.order_items.push(row);
      return { rows: [row] };
    }

    if (normalized.startsWith('UPDATE orders SET status = $1')) {
      const [status, id] = params;
      const order = state.orders.find((o) => o.id === id);
      if (order) {
        order.status = status;
        order.updated_at = new Date().toISOString();
      }
      return { rows: [] };
    }

    if (normalized.startsWith('DELETE FROM orders WHERE id = $1')) {
      const idx = state.orders.findIndex((o) => o.id === params[0]);
      if (idx !== -1) state.orders.splice(idx, 1);
      state.order_items = state.order_items.filter((i) => i.order_id !== params[0]);
      return { rows: [] };
    }

    throw new Error(`Unhandled SQL in mock: ${normalized}`);
  }

  return {
    state,
    query,
    async withTransaction(callback) {
      const snapshot = structuredClone(state);
      try {
        return await callback({ query });
      } catch (err) {
        state.menus = snapshot.menus;
        state.orders = snapshot.orders;
        state.order_items = snapshot.order_items;
        throw err;
      }
    },
  };
}

async function startTestServer() {
  const db = createMockDb();
  const app = createApp(db);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, baseUrl, db };
}

test('Menus CRUD & stock updates work properly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    let res = await fetch(`${baseUrl}/api/menus`);
    assert.equal(res.status, 200);
    let menus = await res.json();
    assert.equal(menus.length, 2);

    res = await fetch(`${baseUrl}/api/menus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '콜드브루',
        description: '시원한 커피',
        price: 5200,
        stock: 10,
      }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.name, '콜드브루');
    assert.equal(created.stock, 10);

    res = await fetch(`${baseUrl}/api/menus/${created.id}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: -3 }),
    });
    assert.equal(res.status, 200);
    const patched = await res.json();
    assert.equal(patched.stock, 7);

    res = await fetch(`${baseUrl}/api/menus/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '디카페인 콜드브루',
        description: '카페인 적은 커피',
        price: 5500,
        stock: 8,
      }),
    });
    assert.equal(res.status, 200);
    const updated = await res.json();
    assert.equal(updated.name, '디카페인 콜드브루');
    assert.equal(updated.price, 5500);

    res = await fetch(`${baseUrl}/api/menus/${created.id}`, { method: 'DELETE' });
    assert.equal(res.status, 200);
  } finally {
    server.close();
  }
});

test('Order creation deducts stock and cancellation restores stock', async () => {
  const { server, baseUrl, db } = await startTestServer();
  try {
    let res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: '테이블 3',
        items: [
          { menuId: 1, quantity: 2 },
          { menuId: 2, quantity: 1 },
        ],
      }),
    });
    assert.equal(res.status, 201);
    const order = await res.json();
    assert.equal(order.total_price, 14000);
    assert.equal(order.status, 'PENDING');
    assert.equal(db.state.menus.find((m) => m.id === 1).stock, 3);
    assert.equal(db.state.menus.find((m) => m.id === 2).stock, 1);

    // Ordering beyond remaining stock fails and rolls back
    res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ menuId: 2, quantity: 5 }],
      }),
    });
    assert.equal(res.status, 400);
    assert.equal(db.state.menus.find((m) => m.id === 2).stock, 1);

    // Cancel order restores stock
    res = await fetch(`${baseUrl}/api/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'CANCELLED' }),
    });
    assert.equal(res.status, 200);
    const cancelled = await res.json();
    assert.equal(cancelled.status, 'CANCELLED');
    assert.equal(db.state.menus.find((m) => m.id === 1).stock, 5);
    assert.equal(db.state.menus.find((m) => m.id === 2).stock, 2);
  } finally {
    server.close();
  }
});
