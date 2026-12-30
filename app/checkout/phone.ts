export function formatPakistaniPhoneInput(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+92") || (digits.startsWith("923") && digits.length >= 11)) {
    digits = `0${digits.slice(2)}`;
  }
  digits = digits.slice(0, 11);
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}

export function normalizePakistaniPhoneForOrder(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/^03[0-9]{9}$/.test(digits)) {
    return `+92${digits.slice(1)}`;
  }
  if (/^923[0-9]{9}$/.test(digits)) {
    return `+${digits}`;
  }
  return null;
}

export function pakistaniPhoneDigits(raw: string): string | null {
  const normalized = normalizePakistaniPhoneForOrder(raw);
  return normalized ? normalized.slice(1) : null;
}
