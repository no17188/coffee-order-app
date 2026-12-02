import { useMemo, useState } from 'react';
import { formatDateTime, formatPrice, STATUS_LABELS } from '../utils/format.js';

function CoffeeArtwork({ imageUrl, name }) {
  if (imageUrl) {
    return <img className="menu-thumb-img" src={imageUrl} alt={name} />;
  }
  return (
    <div className="menu-thumb-fallback" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
        <path
          d="M14 24h28v16c0 7.732-6.268 14-14 14s-14-6.268-14-14V24z"
          fill="#6F4E37"
          stroke="#3E2723"
          strokeWidth="2.5"
        />
        <path
          d="M42 28h5a5 5 0 0 1 0 10h-5"
          stroke="#3E2723"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path d="M10 56h36" stroke="#3E2723" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M22 17c0-3 3-3 3-6M30 17c0-3 3-3 3-6"
          stroke="#A67B5B"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function OrderView({
  menus,
  orders,
  loading,
  onCreateOrder,
  onRefresh,
}) {
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const cartQtyById = useMemo(() => {
    const map = new Map();
    for (const item of cart) {
      map.set(item.menuId, item.quantity);
    }
    return map;
  }, [cart]);

  const enrichedCart = useMemo(() => {
    const menuById = new Map(menus.map((m) => [m.id, m]));
    return cart
      .map((item) => {
        const menu = menuById.get(item.menuId);
        if (!menu) return null;
        return {
          ...item,
          name: menu.name,
          price: menu.price,
          stock: menu.stock,
          subtotal: menu.price * item.quantity,
        };
      })
      .filter(Boolean);
  }, [cart, menus]);

  const totalAmount = useMemo(
    () => enrichedCart.reduce((sum, item) => sum + item.subtotal, 0),
    [enrichedCart],
  );

  const totalCount = useMemo(
    () => enrichedCart.reduce((sum, item) => sum + item.quantity, 0),
    [enrichedCart],
  );

  function addToCart(menu) {
    setFeedback(null);
    const currentQty = cartQtyById.get(menu.id) || 0;
    if (currentQty >= menu.stock) {
      setFeedback({
        type: 'error',
        text: `'${menu.name}'의 남은 재고(${menu.stock}개)보다 많이 담을 수 없습니다.`,
      });
      return;
    }

    setCart((prev) => {
      const exists = prev.find((item) => item.menuId === menu.id);
      if (exists) {
        return prev.map((item) =>
          item.menuId === menu.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { menuId: menu.id, quantity: 1 }];
    });
  }

  function updateCartQuantity(menuId, delta) {
    setFeedback(null);
    const menu = menus.find((m) => m.id === menuId);
    if (!menu) return;

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.menuId !== menuId) return item;
          const nextQty = Math.min(item.quantity + delta, menu.stock);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0),
    );
  }

  function removeFromCart(menuId) {
    setCart((prev) => prev.filter((item) => item.menuId !== menuId));
  }

  async function handleSubmitOrder(event) {
    event.preventDefault();
    if (enrichedCart.length === 0 || submitting) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await onCreateOrder({
        customerName: customerName.trim() || '손님',
        items: enrichedCart.map((item) => ({
          menuId: item.menuId,
          quantity: item.quantity,
        })),
      });
      setCart([]);
      setCustomerName('');
      setFeedback({
        type: 'success',
        text: `주문 #${created.id}이(가) 접수되었습니다! (${formatPrice(created.total_price)})`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  const recentOrders = orders.slice(0, 5);

  return (
    <div className="order-layout">
      <section className="menu-section">
        <div className="section-header">
          <div>
            <h2>커피 메뉴</h2>
            <p className="muted-text">원하시는 커피를 선택해 장바구니에 담아주세요.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
            새로고침
          </button>
        </div>

        {loading && menus.length === 0 ? (
          <div className="empty-box">메뉴를 불러오는 중입니다...</div>
        ) : menus.length === 0 ? (
          <div className="empty-box">등록된 커피 메뉴가 없습니다. 관리자 화면에서 메뉴를 추가해 주세요.</div>
        ) : (
          <div className="menu-grid">
            {menus.map((menu) => {
              const inCartQty = cartQtyById.get(menu.id) || 0;
              const isSoldOut = menu.stock <= 0;
              const isMaxInCart = inCartQty >= menu.stock;

              return (
                <article
                  key={menu.id}
                  className={`menu-card ${isSoldOut ? 'is-sold-out' : ''}`}
                >
                  <div className="menu-card-top">
                    <CoffeeArtwork imageUrl={menu.image_url} name={menu.name} />
                    <span className={`stock-pill ${isSoldOut ? 'sold-out' : ''}`}>
                      {isSoldOut ? '품절' : `재고 ${menu.stock}개`}
                    </span>
                  </div>

                  <div className="menu-card-body">
                    <h3>{menu.name}</h3>
                    <p className="menu-desc">
                      {menu.description || '신선하게 추출한 스페셜티 커피'}
                    </p>
                  </div>

                  <div className="menu-card-footer">
                    <strong className="menu-price">{formatPrice(menu.price)}</strong>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isSoldOut || isMaxInCart}
                      onClick={() => addToCart(menu)}
                    >
                      {isSoldOut ? '품절' : isMaxInCart ? '최대 수량' : '담기'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <aside className="cart-sidebar">
        <form className="panel cart-panel" onSubmit={handleSubmitOrder}>
          <div className="panel-header">
            <h2>장바구니</h2>
            <span className="count-badge">{totalCount}잔</span>
          </div>

          {feedback && (
            <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {feedback.text}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="customer-name">주문자명 / 테이블 번호 (선택)</label>
            <input
              id="customer-name"
              type="text"
              placeholder="예: 손님, 3번 테이블"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              maxLength={100}
            />
          </div>

          {enrichedCart.length === 0 ? (
            <div className="empty-cart">장바구니가 비어 있습니다.</div>
          ) : (
            <ul className="cart-list">
              {enrichedCart.map((item) => (
                <li key={item.menuId} className="cart-item">
                  <div className="cart-item-info">
                    <strong>{item.name}</strong>
                    <span className="muted-text">
                      {formatPrice(item.price)} × {item.quantity} ={' '}
                      <strong>{formatPrice(item.subtotal)}</strong>
                    </span>
                  </div>
                  <div className="cart-item-controls">
                    <button
                      type="button"
                      className="qty-btn"
                      onClick={() => updateCartQuantity(item.menuId, -1)}
                      aria-label={`${item.name} 수량 감소`}
                    >
                      -
                    </button>
                    <span className="qty-value">{item.quantity}</span>
                    <button
                      type="button"
                      className="qty-btn"
                      disabled={item.quantity >= item.stock}
                      onClick={() => updateCartQuantity(item.menuId, 1)}
                      aria-label={`${item.name} 수량 증가`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() => removeFromCart(item.menuId)}
                      aria-label={`${item.name} 삭제`}
                    >
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="cart-summary">
            <div className="summary-row">
              <span>총 결제 금액</span>
              <strong className="total-price">{formatPrice(totalAmount)}</strong>
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={enrichedCart.length === 0 || submitting}
            >
              {submitting ? '주문 처리 중...' : '주문하기'}
            </button>
          </div>
        </form>

        <section className="panel recent-orders-panel">
          <div className="panel-header">
            <h3>최근 주문 현황</h3>
          </div>
          {recentOrders.length === 0 ? (
            <p className="muted-text">아직 접수된 주문이 없습니다.</p>
          ) : (
            <ul className="recent-order-list">
              {recentOrders.map((order) => (
                <li key={order.id} className="recent-order-item">
                  <div className="recent-order-top">
                    <span>
                      <strong>#{order.id}</strong> · {order.customer_name}
                    </span>
                    <span className={`status-badge status-${order.status.toLowerCase()}`}>
                      {STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>
                  <div className="recent-order-sub">
                    <span>
                      {order.items.map((i) => `${i.menu_name} ${i.quantity}잔`).join(', ')}
                    </span>
                    <span>{formatDateTime(order.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
