import Button from '../../../components/Button';

interface SalesFilterFormProps {
  startDate: string;
  endDate: string;
  selectedCategories: string[];
  availableCategories: string[];
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  onCategoryToggle: (category: string) => void;
  onAnalyze: () => void;
  loading: boolean;
}

export function SalesFilterForm({
  startDate,
  endDate,
  selectedCategories,
  availableCategories,
  onStartDateChange,
  onEndDateChange,
  onCategoryToggle,
  onAnalyze,
  loading,
}: SalesFilterFormProps) {
  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <h2 className="text-xl font-bold text-gray-800 mb-2">Análise de Vendas</h2>
      <p className="text-sm text-gray-600 mb-6">
        Faturamento por categorias (Gêneros de Vinil)
      </p>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Data Inicial
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Data Final
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Categorias
        </label>
        <div className="flex flex-wrap gap-2">
          {availableCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => onCategoryToggle(cat)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition ${
                selectedCategories.includes(cat)
                  ? 'bg-orange-500 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <Button onClick={onAnalyze} disabled={loading} className="w-full">
        {loading ? 'Analisando...' : 'Analisar Vendas'}
      </Button>
    </div>
  );
}
