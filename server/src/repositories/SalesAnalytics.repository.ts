import { Repository } from "typeorm";
import { Order } from "../entities/Order.entity.js";
import { ANALYTICS_ELIGIBLE_STATUSES } from "../constants/order-status.js";

export interface SalesDataPoint {
  month: string; // MM/YYYY
  category: string;
  totalSales: number;
}

export class SalesAnalyticsRepository {
  constructor(private readonly ormRepo: Repository<Order>) {}

  async getSalesByPeriodAndCategories(
    startDate: Date,
    endDate: Date,
    categories: string[]
  ): Promise<SalesDataPoint[]> {
    if (categories.length === 0) return [];

    const rows = await this.ormRepo.manager.query<
      Array<{ month: string; category: string; total_sales: string | number }>
    >(
      `
      SELECT
        TO_CHAR(date_trunc('month', o."createdAt"), 'MM/YYYY') AS month,
        date_trunc('month', o."createdAt") AS month_date,
        item->>'category' AS category,
        SUM(COALESCE((item->>'price')::numeric, 0) * COALESCE((item->>'quantity')::integer, 0)) AS total_sales
      FROM orders o
      CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
      WHERE o."createdAt" BETWEEN $1 AND $2
        AND o.status = ANY($3::text[])
        AND item->>'category' = ANY($4::text[])
      GROUP BY month_date, item->>'category'
      ORDER BY month_date ASC, category ASC
      `,
      [startDate, endDate, [...ANALYTICS_ELIGIBLE_STATUSES], categories]
    );

    return rows.map((row) => ({
      month: row.month,
      category: row.category,
      totalSales: parseFloat(Number(row.total_sales).toFixed(2)),
    }));
  }

  async getAvailableCategories(): Promise<string[]> {
    const rows = await this.ormRepo.manager.query<Array<{ genre: string }>>(
      `SELECT DISTINCT genre FROM vinyls WHERE genre IS NOT NULL AND genre <> '' ORDER BY genre ASC`
    );
    return rows.map((r) => r.genre);
  }
}
