import type { ChartRow } from '../../../utils/salesChart';

interface SalesTableProps {
  data: ChartRow[];
  categories: string[];
}

export function SalesTable({ data, categories }: SalesTableProps) {
  if (data.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className="px-4 py-2 text-left font-semibold text-gray-700">Mês/Ano</th>
            {categories.map((cat) => (
              <th key={cat} className="px-4 py-2 text-right font-semibold text-gray-700">
                {cat}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr key={idx} className="border-b hover:bg-gray-50">
              <td className="px-4 py-2 font-medium text-gray-800">{row.month}</td>
              {categories.map((cat) => (
                <td key={cat} className="px-4 py-2 text-right text-gray-700">
                  {typeof row[cat] === 'number'
                    ? `R$ ${row[cat].toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                    : '0,00'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
