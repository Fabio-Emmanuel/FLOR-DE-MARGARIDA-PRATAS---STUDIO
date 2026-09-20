/**
 * Utilitários de formatação para moeda brasileira (Real - BRL),
 * datas brasileiras (DD/MM/AAAA) e telefones.
 */

export function formatCurrency(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatDateBR(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '-';
  if (typeof dateInput === 'string') {
    // Se já estiver em DD/MM/AAAA
    if (/^\d{2}\/\d{2}\/\d{4}/.test(dateInput)) {
      return dateInput;
    }
    // Se for formato ISO YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
      const [y, m, d] = dateInput.substring(0, 10).split('-');
      return `${d}/${m}/${y}`;
    }
  }
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleDateString('pt-BR');
}

export function formatDateTimeBR(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '-';
  if (typeof dateInput === 'string' && dateInput.includes('/') && dateInput.includes(':')) {
    return dateInput;
  }
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getCurrentDateBR(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${d}/${m}/${y}`;
}

export function getCurrentDateTimeBR(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${d}/${m}/${y} ${h}:${min}`;
}

export function parseBRDateToISO(dateBR: string): string {
  if (!dateBR) return '';
  const parts = dateBR.split('/');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateBR;
}

export function parseISOToBRDate(dateISO: string): string {
  if (!dateISO) return '';
  const parts = dateISO.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateISO;
}

export function isDateOverdue(dateStr: string): boolean {
  if (!dateStr) return false;
  let date: Date;
  if (dateStr.includes('/')) {
    const [d, m, y] = dateStr.split('/');
    date = new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59);
  } else {
    date = new Date(dateStr);
    date.setHours(23, 59, 59, 999);
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return date.getTime() < now.getTime();
}

export function isDateToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const todayStr = getCurrentDateBR();
  if (dateStr.startsWith(todayStr)) return true;
  const isoToday = new Date().toISOString().substring(0, 10);
  return dateStr.startsWith(isoToday);
}

export function formatPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length === 11) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  }
  if (clean.length === 10) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
  }
  return phone;
}

export const formatPhoneBR = formatPhone;

export function cleanPhoneForWhatsApp(phone: string): string {
  let clean = phone.replace(/\D/g, '');
  if (clean.length === 10 || clean.length === 11) {
    clean = '55' + clean;
  }
  return clean;
}
