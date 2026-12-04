export function parseDate(value: string): Date {
  return new Date(value);
}

export function assertValidDateRange(start: Date, end: Date): void {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Data inválida fornecida');
  }

  if (start > end) {
    throw new Error('Data inicial não pode ser maior que data final');
  }
}

export function assertPeriodWithinLimits(start: Date, end: Date): void {
  const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays < 27) {
    throw new Error('O período de análise deve ser de no mínimo 1 mês.');
  }

  const monthsDiff =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth());
  if (monthsDiff > 24 || diffDays > 732) {
    throw new Error('O período de análise deve ser de no máximo 24 meses.');
  }
}

export function toEndOfDay(date: Date): Date {
  const result = new Date(date);
  result.setUTCHours(23, 59, 59, 999);
  return result;
}
