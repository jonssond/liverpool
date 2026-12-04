import type { SalesDataPoint } from '../services/salesAnalyticsApi';

export interface ChartRow {
  month: string;
  [key: string]: string | number;
}

export const CATEGORY_COLORS = [
  '#B85D43',
  '#D97724',
  '#F97316',
  '#7C3AED',
  '#06B6D4',
  '#10B981',
  '#EC4899',
  '#F59E0B',
];

export function colorForCategory(index: number): string {
  return CATEGORY_COLORS[index % CATEGORY_COLORS.length];
}

export function buildMonthRange(startDate: string, endDate: string): string[] {
  const monthsList: string[] = [];
  const [sYear, sMonth] = startDate.split('-').map(Number);
  const [eYear, eMonth] = endDate.split('-').map(Number);

  if (sYear && sMonth && eYear && eMonth) {
    let curYear = sYear;
    let curMonth = sMonth;
    while (curYear < eYear || (curYear === eYear && curMonth <= eMonth)) {
      monthsList.push(`${String(curMonth).padStart(2, '0')}/${curYear}`);
      curMonth++;
      if (curMonth > 12) {
        curMonth = 1;
        curYear++;
      }
    }
  }
  return monthsList;
}

export function buildMonthsFromPoints(points: SalesDataPoint[]): string[] {
  const monthsSet = new Set<string>();
  points.forEach((point) => monthsSet.add(point.month));
  return Array.from(monthsSet).sort((a, b) => {
    const [am, ay] = a.split('/').map(Number);
    const [bm, by] = b.split('/').map(Number);
    return ay * 12 + am - (by * 12 + bm);
  });
}

export function buildChartData(
  points: SalesDataPoint[],
  months: string[],
  categories: string[]
): ChartRow[] {
  return months.map((month) => {
    const monthData: ChartRow = { month };

    categories.forEach((cat) => {
      monthData[cat] = 0;
    });

    points.forEach((point: SalesDataPoint) => {
      if (point.month === month) {
        monthData[point.category] = point.totalSales;
      }
    });

    return monthData;
  });
}

export function formatCurrency(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR')}`;
}

export function formatCurrencyAxis(val: number): string {
  return `R$ ${val.toLocaleString('pt-BR')}`;
}
