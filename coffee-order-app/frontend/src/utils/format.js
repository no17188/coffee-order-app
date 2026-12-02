export function formatPrice(amount) {
  return `${Number(amount || 0).toLocaleString('ko-KR')}원`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const STATUS_LABELS = {
  PENDING: '주문접수',
  PREPARING: '제조중',
  COMPLETED: '제조완료',
  CANCELLED: '취소',
};
