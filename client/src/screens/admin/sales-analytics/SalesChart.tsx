import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import type { ChartRow } from '../../../utils/salesChart';
import { colorForCategory, formatCurrencyAxis } from '../../../utils/salesChart';

interface SalesChartProps {
  data: ChartRow[];
  categories: string[];
}

export function SalesChart({ data, categories }: SalesChartProps) {
  if (data.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <h2 className="text-xl font-bold text-gray-800 mb-4">Histórico de Vendas</h2>
      <ResponsiveContainer width="100%" height={380}>
        <LineChart
          data={data}
          margin={{ top: 10, right: 30, left: 0, bottom: 50 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#4A5844" opacity={0.1} />
          <XAxis
            dataKey="month"
            label={{ value: 'Mês/Ano', position: 'insideBottomRight', offset: -10 }}
            stroke="#4A5844"
          />
          <YAxis
            label={{ value: 'Vendas (R$)', angle: -90, position: 'insideLeft' }}
            stroke="#4A5844"
            tickFormatter={formatCurrencyAxis}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#121212',
              color: '#F4EFE6',
              borderRadius: 8,
            }}
            labelStyle={{ color: '#F4EFE6' }}
            formatter={(value: any) =>
              typeof value === 'number'
                ? `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                : value
            }
          />
          <Legend wrapperStyle={{ paddingTop: 20 }} />
          {categories.map((cat, idx) => (
            <Line
              key={cat}
              type="monotone"
              dataKey={cat}
              stroke={colorForCategory(idx)}
              strokeWidth={3}
              dot={{ r: 5 }}
              activeDot={{ r: 7 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
