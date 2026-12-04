import { useState } from 'react';
import { salesAnalyticsApi, type SalesAnalyticsResponse } from '../services/salesAnalyticsApi';
import { buildChartData, buildMonthRange, buildMonthsFromPoints, type ChartRow } from '../utils/salesChart';

interface UseSalesAnalysisResult {
  data: ChartRow[];
  loading: boolean;
  error: string;
  responseTime: number;
  analyze: (startDate: string, endDate: string, categories: string[]) => Promise<void>;
}

export function useSalesAnalysis(): UseSalesAnalysisResult {
  const [data, setData] = useState<ChartRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [responseTime, setResponseTime] = useState(0);

  function validateAnalysisForm(
    startDate: string,
    endDate: string,
    categories: string[]
  ): string | null {
    if (!startDate || !endDate) {
      return 'Preencha as datas de início e fim';
    }
    if (categories.length === 0) {
      return 'Selecione pelo menos uma categoria';
    }
    return null;
  }

  async function analyze(
    startDate: string,
    endDate: string,
    categories: string[]
  ): Promise<void> {
    const validationError = validateAnalysisForm(startDate, endDate, categories);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');
    const startTime = performance.now();

    try {
      const result: SalesAnalyticsResponse = await salesAnalyticsApi.analyzeSales(
        startDate,
        endDate,
        categories
      );
      const endTime = performance.now();
      setResponseTime(Number((endTime - startTime).toFixed(2)));

      let monthsList = buildMonthRange(startDate, endDate);
      if (monthsList.length === 0) {
        monthsList = buildMonthsFromPoints(result.data);
      }

      const chartData = buildChartData(result.data, monthsList, categories);
      setData(chartData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao analisar vendas');
      setData([]);
    } finally {
      setLoading(false);
    }
  }

  return { data, loading, error, responseTime, analyze };
}
