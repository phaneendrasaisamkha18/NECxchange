export function normalizeRegId(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

export function normalizeHallTicket(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function normalizePhone(value) {
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, 10);
}

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  if (num <= 0) return 'Free';
  return `Rs. ${num.toLocaleString('en-IN')}`;
}

export function formatDate(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(isoString) {
  if (!isoString) return '00:00';
  const diff = Math.max(0, new Date(isoString).getTime() - Date.now());
  const mins = Math.floor(diff / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function addMonthsIso(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

export function addDaysIso(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function getCategoryLabel(categoryId) {
  const map = {
    drafter: 'Drafter',
    'lab apron': 'Lab Apron',
    'scientific calculator': 'Scientific Calculator',
    books: 'Books',
    other: 'Other',
  };
  return map[categoryId] || 'Other';
}
