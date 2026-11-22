import { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { salesAnalyticsApi } from "../../services/salesAnalyticsApi";
import type { SalesDataPoint } from "../../services/salesAnalyticsApi";
import Button from "../../components/Button";
import { Input } from "../../components/Input";

const COLORS = [
  "#B85D43",
  "#D97724",
  "#F97316",
  "#7C3AED",
  "#06B6D4",
  "#10B981",
  "#EC4899",
  "#F59E0B",
];

export function SalesAnalytics() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [data, setData] = useState<
    Array<{
      month: string;
      [key: string]: string | number;
    }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [responseTime, setResponseTime] = useState(0);

  // Load available categories on mount
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const categories = await salesAnalyticsApi.getCategories();
        setAvailableCategories(categories);
      } catch (err: any) {
        setError("Erro ao carregar categorias: " + err.message);
      }
    };
    loadCategories();
  }, []);

  // Initialize dates to today and 30 days ago
  useEffect(() => {
    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    setEndDate(today.toISOString().split("T")[0]);
    setStartDate(thirtyDaysAgo.toISOString().split("T")[0]);
  }, []);

  const handleAnalyze = async () => {
    if (!startDate || !endDate) {
      setError("Preencha as datas de início e fim");
      return;
    }

    if (selectedCategories.length === 0) {
      setError("Selecione pelo menos uma categoria");
      return;
    }

    setLoading(true);
    setError("");
    const startTime = performance.now();

    try {
      const result = await salesAnalyticsApi.analyzeSales(
        startDate,
        endDate,
        selectedCategories
      );
      const endTime = performance.now();
      setResponseTime(Number((endTime - startTime).toFixed(2)));

      // Transform data for the chart
      const chartData: Array<{
        month: string;
        [key: string]: string | number;
      }> = [];
      const monthsSet = new Set<string>();

      result.data.forEach((point: SalesDataPoint) => {
        monthsSet.add(point.month);
      });

      Array.from(monthsSet)
        .sort()
        .forEach((month) => {
          const monthData: {
            month: string;
            [key: string]: string | number;
          } = { month };

          // Initialize all categories with 0
          selectedCategories.forEach((cat) => {
            monthData[cat] = 0;
          });

          result.data.forEach((point: SalesDataPoint) => {
            if (point.month === month) {
              monthData[point.category] = point.totalSales;
            }
          });

          chartData.push(monthData);
        });

      setData(chartData);
    } catch (err: any) {
      setError(err.message);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  return (
    <div>
      <div className="bg-white/80 border border-faded-olive/20 rounded-3xl p-6 md:p-8 shadow-sm mb-8">
        <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-6">
          <div>
            <h3 className="font-serif font-bold text-2xl text-vinyl-black">Análise de Vendas</h3>
            <p className="text-xs text-faded-olive mt-1">Faturamento por categorias (Gêneros de Vinil)</p>
          </div>
        </div>

        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <Input
            label="Data Inicial"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="Data Final"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm font-bold text-faded-olive mb-3">
            Categorias
          </label>
          <div className="flex flex-wrap gap-2">
            {availableCategories.map((category) => (
              <button
                key={category}
                onClick={() => toggleCategory(category)}
                className={`rounded-full px-4 py-2 font-medium transition-all transform ${
                  selectedCategories.includes(category)
                    ? "bg-warm-amber text-white shadow-md scale-105"
                    : "bg-gray-200 text-vinyl-black hover:bg-gray-300"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={handleAnalyze}
          disabled={loading}
          className="w-full bg-warm-amber hover:bg-soft-terracotta py-3 font-bold text-white disabled:bg-gray-400 transition-all"
        >
          {loading ? "Analisando..." : "Analisar Vendas"}
        </Button>
      </div>

      {error && (
        <div className="mb-6 rounded-lg bg-red-50 p-4 text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {responseTime > 0 && (
        <div className="mb-6 rounded-lg bg-green-50 p-4 text-green-700 border border-green-200">
          Tempo de resposta: {responseTime}ms
        </div>
      )}

      {data.length > 0 && (
        <div className="bg-white/80 border border-faded-olive/20 rounded-3xl p-6 md:p-8 shadow-sm">
          <h3 className="font-serif font-bold text-2xl text-vinyl-black mb-6">
            Histórico de Vendas
          </h3>

          <div className="relative border border-faded-olive/15 rounded-2xl bg-paper-white p-4 overflow-x-auto">
            <ResponsiveContainer width="100%" height={380}>
              <LineChart
                data={data}
                margin={{ top: 10, right: 30, left: 0, bottom: 50 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#4A5844" strokeOpacity="0.1" />
                <XAxis
                  dataKey="month"
                  label={{ value: "Mês/Ano", position: "insideBottomRight", offset: -10 }}
                  stroke="#4A5844"
                />
                <YAxis
                  label={{ value: "Vendas (R$)", angle: -90, position: "insideLeft" }}
                  stroke="#4A5844"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#121212",
                    border: "none",
                    borderRadius: "8px",
                    boxShadow: "0 4px 6px rgba(0,0,0,0.3)",
                  }}
                  labelStyle={{ color: "#F4EFE6" }}
                  formatter={(value) => {
                    if (typeof value === "number") {
                      return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
                    }
                    return value;
                  }}
                />
                <Legend wrapperStyle={{ paddingTop: "20px" }} />
                {selectedCategories.map((category, index) => (
                  <Line
                    key={category}
                    type="monotone"
                    dataKey={category}
                    stroke={COLORS[index % COLORS.length]}
                    strokeWidth={3}
                    dot={{ fill: COLORS[index % COLORS.length], r: 5 }}
                    activeDot={{ r: 7 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-faded-olive/20 text-faded-olive font-bold text-xs uppercase tracking-wider">
                  <th className="pb-3 text-left">Mês</th>
                  {selectedCategories.map((category) => (
                    <th key={category} className="pb-3 text-right">
                      {category}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-faded-olive/10">
                {data.map((row, idx) => (
                  <tr key={idx} className="hover:bg-faded-olive/5 transition">
                    <td className="py-4 font-bold text-vinyl-black">{row.month}</td>
                    {selectedCategories.map((category) => (
                      <td
                        key={`${idx}-${category}`}
                        className="py-4 text-right text-warm-amber font-semibold"
                      >
                        R${" "}
                        {typeof row[category] === "number"
                          ? row[category].toLocaleString("pt-BR", { minimumFractionDigits: 2 })
                          : "0,00"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
