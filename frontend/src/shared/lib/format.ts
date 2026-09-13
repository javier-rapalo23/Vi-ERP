const AMOUNT_FORMAT: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

/** Importe con símbolo de moneda. Centraliza el toLocaleString repetido. */
export function formatMoney(value: number, currencySymbol = "$") {
  return `${currencySymbol}${(value ?? 0).toLocaleString("es-AR", AMOUNT_FORMAT)}`;
}

/** Entero con separador de miles. */
export function formatCount(value: number) {
  return (value ?? 0).toLocaleString("es-AR");
}
