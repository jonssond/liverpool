import { SalesAnalyticsRepository, SalesDataPoint } from "../repositories/SalesAnalytics.repository.js";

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
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new Error("Data inválida fornecida");
    }

    if (start > end) {
      throw new Error("Data inicial não pode ser maior que data final");
    }

    const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays < 27) {
      throw new Error("O período de análise deve ser de no mínimo 1 mês.");
    }

    const monthsDiff =
      (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
      (end.getUTCMonth() - start.getUTCMonth());
    if (monthsDiff > 24 || diffDays > 732) {
      throw new Error("O período de análise deve ser de no máximo 24 meses.");
    }

    if (categories.length === 0) {
      throw new Error("Selecione pelo menos uma categoria");
    }

    end.setUTCHours(23, 59, 59, 999);

    const data = await this.repository.getSalesByPeriodAndCategories(
      start,
      end,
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
