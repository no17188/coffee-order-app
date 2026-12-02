import { useMemo, useState } from 'react';
import { formatDateTime, formatPrice, STATUS_LABELS } from '../utils/format.js';

const EMPTY_FORM = {
  name: '',
  description: '',
  price: '',
  stock: '',
  image_url: '',
};

export default function AdminView({
  menus,
  orders,
  loading,
  onCreateMenu,
  onUpdateMenu,
  onAdjustStock,
  onDeleteMenu,
  onUpdateOrderStatus,
  onDeleteOrder,
  onRefresh,
}) {
  const [activeSubTab, setActiveSubTab] = useState('orders');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editingMenuId, setEditingMenuId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const stats = useMemo(() => {
    const counts = { total: orders.length, PENDING: 0, PREPARING: 0, COMPLETED: 0 };
    for (const order of orders) {
      if (counts[order.status] !== undefined) {
        counts[order.status] += 1;
      }
    }
    const soldOutMenus = menus.filter((m) => m.stock <= 0).length;
    return { ...counts, soldOutMenus };
  }, [orders, menus]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ALL') return orders;
    return orders.filter((order) => order.status === statusFilter);
  }, [orders, statusFilter]);

  function startEditMenu(menu) {
    setEditingMenuId(menu.id);
    setForm({
      name: menu.name,
      description: menu.description || '',
      price: String(menu.price),
      stock: String(menu.stock),
      image_url: menu.image_url || '',
    });
    setFeedback(null);
  }

  function resetForm() {
    setEditingMenuId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSaveMenu(event) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        stock: Number(form.stock === '' ? 0 : form.stock),
        image_url: form.image_url.trim(),
      };

      if (editingMenuId) {
        await onUpdateMenu(editingMenuId, payload);
        setFeedback({ type: 'success', text: `'${payload.name}' 메뉴가 수정되었습니다.` });
      } else {
        await onCreateMenu(payload);
        setFeedback({ type: 'success', text: `'${payload.name}' 메뉴가 등록되었습니다.` });
      }
      resetForm();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleStockDelta(menuId, delta) {
    setFeedback(null);
    try {
      await onAdjustStock(menuId, { delta });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDeleteMenu(menu) {
    if (!window.confirm(`'${menu.name}' 메뉴를 삭제하시겠습니까?`)) return;
    setFeedback(null);
    try {
      await onDeleteMenu(menu.id);
      if (editingMenuId === menu.id) resetForm();
      setFeedback({ type: 'success', text: `'${menu.name}' 메뉴가 삭제되었습니다.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleStatusChange(orderId, status) {
    setFeedback(null);
    try {
      await onUpdateOrderStatus(orderId, status);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDeleteOrder(orderId) {
    if (!window.confirm(`주문 #${orderId} 내역을 삭제하시겠습니까?`)) return;
    setFeedback(null);
    try {
      await onDeleteOrder(orderId);
      setFeedback({ type: 'success', text: `주문 #${orderId}이(가) 삭제되었습니다.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="admin-layout">
      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">총 주문</span>
          <strong className="kpi-value">{stats.total}건</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">주문접수</span>
          <strong className="kpi-value">{stats.PENDING}건</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">제조중</span>
          <strong className="kpi-value">{stats.PREPARING}건</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">제조완료</span>
          <strong className="kpi-value">{stats.COMPLETED}건</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">품절 메뉴</span>
          <strong className="kpi-value">{stats.soldOutMenus}개</strong>
        </div>
      </section>

      <div className="admin-toolbar">
        <div className="subtab-group">
          <button
            type="button"
            className={`subtab-btn ${activeSubTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('orders')}
          >
            주문 현황 관리
          </button>
          <button
            type="button"
            className={`subtab-btn ${activeSubTab === 'menus' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('menus')}
          >
            메뉴 · 재고 관리
          </button>
        </div>

        <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
          새로고침
        </button>
      </div>

      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      {activeSubTab === 'orders' ? (
        <section className="panel">
          <div className="panel-header panel-header-wrap">
            <h2>주문 상태 관리</h2>
            <div className="filter-pills">
              {[
                { key: 'ALL', label: '전체' },
                { key: 'PENDING', label: '주문접수' },
                { key: 'PREPARING', label: '제조중' },
                { key: 'COMPLETED', label: '제조완료' },
                { key: 'CANCELLED', label: '취소' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`filter-pill ${statusFilter === item.key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="empty-box">표시할 주문이 없습니다.</div>
          ) : (
            <div className="order-list">
              {filteredOrders.map((order) => (
                <article key={order.id} className="order-row-card">
                  <div className="order-row-main">
                    <div className="order-row-title">
                      <strong>주문 #{order.id}</strong>
                      <span className="customer-tag">{order.customer_name}</span>
                      <span className={`status-badge status-${order.status.toLowerCase()}`}>
                        {STATUS_LABELS[order.status] || order.status}
                      </span>
                      <span className="muted-text">{formatDateTime(order.created_at)}</span>
                    </div>
                    <ul className="order-items-inline">
                      {order.items.map((item) => (
                        <li key={item.id}>
                          {item.menu_name} × {item.quantity} ({formatPrice(item.subtotal)})
                        </li>
                      ))}
                    </ul>
                    <div className="order-row-total">
                      합계: <strong>{formatPrice(order.total_price)}</strong>
                    </div>
                  </div>

                  <div className="order-row-actions">
                    {order.status === 'PENDING' && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleStatusChange(order.id, 'PREPARING')}
                      >
                        제조 시작
                      </button>
                    )}
                    {order.status === 'PREPARING' && (
                      <button
                        type="button"
                        className="btn btn-success"
                        onClick={() => handleStatusChange(order.id, 'COMPLETED')}
                      >
                        제조 완료
                      </button>
                    )}
                    {(order.status === 'PENDING' || order.status === 'PREPARING') && (
                      <button
                        type="button"
                        className="btn btn-warning"
                        onClick={() => handleStatusChange(order.id, 'CANCELLED')}
                      >
                        주문 취소
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-danger-outline"
                      onClick={() => handleDeleteOrder(order.id)}
                    >
                      삭제
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="menu-admin-grid">
          <form className="panel menu-form-panel" onSubmit={handleSaveMenu}>
            <div className="panel-header">
              <h2>{editingMenuId ? '커피 메뉴 수정' : '새 커피 메뉴 등록'}</h2>
              {editingMenuId && (
                <button type="button" className="btn btn-secondary" onClick={resetForm}>
                  취소
                </button>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="menu-name">메뉴 이름 *</label>
              <input
                id="menu-name"
                type="text"
                required
                maxLength={100}
                placeholder="예: 아메리카노"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="form-field">
              <label htmlFor="menu-desc">설명</label>
              <textarea
                id="menu-desc"
                rows={3}
                placeholder="원두 특징이나 간단한 메뉴 설명"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="form-row-two">
              <div className="form-field">
                <label htmlFor="menu-price">가격 (원) *</label>
                <input
                  id="menu-price"
                  type="number"
                  required
                  min="0"
                  step="100"
                  placeholder="4500"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label htmlFor="menu-stock">재고 수량 *</label>
                <input
                  id="menu-stock"
                  type="number"
                  required
                  min="0"
                  step="1"
                  placeholder="20"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="menu-image">이미지 URL (선택)</label>
              <input
                id="menu-image"
                type="url"
                placeholder="https://..."
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? '저장 중...' : editingMenuId ? '수정 내용 저장' : '메뉴 추가'}
            </button>
          </form>

          <section className="panel">
            <div className="panel-header">
              <h2>재고 및 메뉴 목록</h2>
              <span className="count-badge">{menus.length}개</span>
            </div>

            {menus.length === 0 ? (
              <div className="empty-box">등록된 커피 메뉴가 없습니다.</div>
            ) : (
              <div className="inventory-list">
                {menus.map((menu) => (
                  <div key={menu.id} className="inventory-row">
                    <div className="inventory-info">
                      <div className="inventory-title">
                        <strong>{menu.name}</strong>
                        <span className={`stock-pill ${menu.stock <= 0 ? 'sold-out' : ''}`}>
                          {menu.stock <= 0 ? '품절' : `재고 ${menu.stock}개`}
                        </span>
                      </div>
                      <span className="muted-text">{formatPrice(menu.price)}</span>
                      {menu.description && <p className="inventory-desc">{menu.description}</p>}
                    </div>

                    <div className="inventory-actions">
                      <div className="stock-step-group">
                        <button
                          type="button"
                          className="qty-btn"
                          disabled={menu.stock <= 0}
                          onClick={() => handleStockDelta(menu.id, -1)}
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => handleStockDelta(menu.id, 1)}
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => handleStockDelta(menu.id, 5)}
                        >
                          +5
                        </button>
                      </div>

                      <div className="crud-btn-group">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => startEditMenu(menu)}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          onClick={() => handleDeleteMenu(menu)}
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
