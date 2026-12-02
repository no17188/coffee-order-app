const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `요청 처리 중 오류가 발생했습니다. (${response.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/api/health'),

  getMenus: () => request('/api/menus'),
  createMenu: (payload) =>
    request('/api/menus', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMenu: (id, payload) =>
    request(`/api/menus/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adjustMenuStock: (id, payload) =>
    request(`/api/menus/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteMenu: (id) =>
    request(`/api/menus/${id}`, {
      method: 'DELETE',
    }),

  getOrders: (status = '') => {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/api/orders${query}`);
  },
  createOrder: (payload) =>
    request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateOrderStatus: (id, status) =>
    request(`/api/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteOrder: (id) =>
    request(`/api/orders/${id}`, {
      method: 'DELETE',
    }),
};
