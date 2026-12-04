import { SalesAnalyticsRepository, SalesDataPoint } from "../repositories/SalesAnalytics.repository.js";
import {
  parseDate,
  assertValidDateRange,
  assertPeriodWithinLimits,
  toEndOfDay,
} from "./analytics/dateRange.js";

export interface SalesAnalyticsResponse {
  startDate: string;
  endDate: string;
  categories: string[];
  data: SalesDataPoint[];
  availableCategories: string[];
}

export class SalesAnalyticsService {
  constructor(private readonly repository: SalesAnalyticsRepository) {}

  async analyze(
    startDate: string,
    endDate: string,
    categories: string[]
  ): Promise<SalesAnalyticsResponse> {
    const start = parseDate(startDate);
    const end = parseDate(endDate);

    assertValidDateRange(start, end);
    assertPeriodWithinLimits(start, end);

    if (categories.length === 0) {
      throw new Error("Selecione pelo menos uma categoria");
    }

    const endWithTime = toEndOfDay(end);

    const data = await this.repository.getSalesByPeriodAndCategories(
      start,
      endWithTime,
      categories
    );

    const availableCategories = await this.repository.getAvailableCategories();

    return {
      startDate,
      endDate,
      categories,
      data,
      availableCategories,
    };
  }

  async getAvailableCategories(): Promise<string[]> {
    return this.repository.getAvailableCategories();
  }
}
