import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client.js';
import OrderView from './components/OrderView.jsx';
import AdminView from './components/AdminView.jsx';

export default function App() {
  const [tab, setTab] = useState('order');
  const [menus, setMenus] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [menuList, orderList] = await Promise.all([api.getMenus(), api.getOrders()]);
      setMenus(menuList);
      setOrders(orderList);
    } catch (err) {
      setError(err.message || '백엔드 서버 또는 데이터베이스에 연결할 수 없습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateOrder(payload) {
    const created = await api.createOrder(payload);
    await loadData();
    return created;
  }

  async function handleCreateMenu(payload) {
    await api.createMenu(payload);
    await loadData();
  }

  async function handleUpdateMenu(id, payload) {
    await api.updateMenu(id, payload);
    await loadData();
  }

  async function handleAdjustStock(id, payload) {
    const updated = await api.adjustMenuStock(id, payload);
    setMenus((prev) => prev.map((m) => (m.id === id ? updated : m)));
  }

  async function handleDeleteMenu(id) {
    await api.deleteMenu(id);
    await loadData();
  }

  async function handleUpdateOrderStatus(id, status) {
    await api.updateOrderStatus(id, status);
    await loadData();
  }

  async function handleDeleteOrder(id) {
    await api.deleteOrder(id);
    await loadData();
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              ☕
            </span>
            <div>
              <h1>커피 주문 앱</h1>
              <p className="brand-sub">Coffee Order &amp; Store Management</p>
            </div>
          </div>

          <nav className="main-nav" aria-label="화면 전환">
            <button
              type="button"
              className={`nav-tab ${tab === 'order' ? 'active' : ''}`}
              onClick={() => setTab('order')}
            >
              주문하기
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'admin' ? 'active' : ''}`}
              onClick={() => setTab('admin')}
            >
              관리자
            </button>
          </nav>
        </div>
      </header>

      <main className="main-content">
        {error && (
          <div className="alert alert-error global-error">
            <span>{error}</span>
            <button type="button" className="btn btn-secondary" onClick={loadData}>
              다시 시도
            </button>
          </div>
        )}

        {tab === 'order' ? (
          <OrderView
            menus={menus}
            orders={orders}
            loading={loading}
            onCreateOrder={handleCreateOrder}
            onRefresh={loadData}
          />
        ) : (
          <AdminView
            menus={menus}
            orders={orders}
            loading={loading}
            onCreateMenu={handleCreateMenu}
            onUpdateMenu={handleUpdateMenu}
            onAdjustStock={handleAdjustStock}
            onDeleteMenu={handleDeleteMenu}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onDeleteOrder={handleDeleteOrder}
            onRefresh={loadData}
          />
        )}
      </main>
    </div>
  );
}
