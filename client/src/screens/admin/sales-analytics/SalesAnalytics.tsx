import { useState, useEffect } from 'react';
import { useSalesAnalysis } from '../../../hooks/useSalesAnalysis';
import { salesAnalyticsApi } from '../../../services/salesAnalyticsApi';
import { SalesFilterForm } from './SalesFilterForm';
import { SalesChart } from './SalesChart';
import { SalesTable } from './SalesTable';

export function SalesAnalytics() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const { data, loading, error, responseTime, analyze } = useSalesAnalysis();

  useEffect(() => {
    setStartDate('2025-11-10');
    setEndDate('2026-03-15');
  }, []);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const categories = await salesAnalyticsApi.getCategories();
        setAvailableCategories(categories);
        const defaultCategories = ['Rock', 'Jazz', 'Pop', 'Electronic', 'Classical'].filter(
          (cat) => categories.includes(cat)
        );
        setSelectedCategories(defaultCategories.length > 0 ? defaultCategories : categories.slice(0, 5));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro desconhecido';
        console.error('Erro ao carregar categorias:', message);
      }
    };
    fetchCategories();
  }, []);

  const toggleCategory = (category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <SalesFilterForm
        startDate={startDate}
        endDate={endDate}
        selectedCategories={selectedCategories}
        availableCategories={availableCategories}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onCategoryToggle={toggleCategory}
        onAnalyze={() => analyze(startDate, endDate, selectedCategories)}
        loading={loading}
      />

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-700">
          {error}
        </div>
      )}

      {responseTime > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 text-green-700">
          Tempo de resposta: {responseTime}ms
        </div>
      )}

      {data.length > 0 && (
        <>
          <SalesChart data={data} categories={selectedCategories} />
          <SalesTable data={data} categories={selectedCategories} />
        </>
      )}
    </div>
  );
}
