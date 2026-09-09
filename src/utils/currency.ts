/**
 * Indian Rupee (₹) Currency Formatter Utilities
 * Strictly displays the Indian Rupee symbol (₹) and never a dollar sign ($).
 */

export function formatINR(amount: number | string | null | undefined, options?: { showDecimals?: boolean }): string {
  if (amount === null || amount === undefined || amount === '') {
    return '₹0.00';
  }
  const numeric = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(numeric)) {
    return '₹0.00';
  }

  const showDecimals = options?.showDecimals ?? true;

  try {
    const formatted = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(numeric);

    // Replace standard 'INR ' or normalize symbol to ensure pristine ₹
    return formatted.replace(/^INR\s?/, '₹');
  } catch {
    // Fallback manual formatting
    const parts = numeric.toFixed(showDecimals ? 2 : 0).split('.');
    let integerPart = parts[0];
    const decimalPart = parts[1] ? `.${parts[1]}` : '';

    const lastThree = integerPart.substring(integerPart.length - 3);
    const otherNumbers = integerPart.substring(0, integerPart.length - 3);
    if (otherNumbers !== '') {
      integerPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
    }

    return `₹${integerPart}${decimalPart}`;
  }
}

export function formatINRCompact(amount: number): string {
  if (isNaN(amount) || amount === 0) return '₹0';
  const abs = Math.abs(amount);

  if (abs >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} Lakh`;
  }
  if (abs >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}k`;
  }
  return formatINR(amount, { showDecimals: false });
}
