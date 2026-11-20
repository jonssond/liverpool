import { useState } from 'react';
import type { Order } from '../../mockData';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import { SalesAnalytics } from './SalesAnalytics';

interface DashboardProps {
  orders: Order[];
  onUpdateOrderStatus: (orderId: string, newStatus: Order['status']) => void;
}

const ITEMS_PER_PAGE = 10;
const ALL_STATUSES = ['Todos', 'EM ABERTO', 'EM PROCESSAMENTO', 'PAGAMENTO REALIZADO', 'EM TRÂNSITO', 'ENTREGUE', 'TROCA SOLICITADA', 'TROCA ACEITA', 'ITEM ENVIADO', 'ITEM RECEBIDO', 'TROCA PROCESSADA', 'CANCELADO'];

export default function Dashboard({ orders, onUpdateOrderStatus }: DashboardProps) {
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredOrders = orders.filter(order => {
    const matchesStatus = selectedStatusFilter === 'Todos' || order.status === selectedStatusFilter;
    const matchesSearch =
      order.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedOrders = filteredOrders.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const getNextAvailableStates = (currentStatus: Order['status']): Order['status'][] => {
    switch (currentStatus) {
      case 'EM ABERTO':
        return ['EM PROCESSAMENTO'];
      case 'EM PROCESSAMENTO':
        return ['PAGAMENTO REALIZADO', 'CANCELADO'];
      case 'PAGAMENTO REALIZADO':
        return ['EM TRÂNSITO'];
      case 'EM TRÂNSITO':
        return ['ENTREGUE'];
      case 'TROCA SOLICITADA':
        return ['TROCA ACEITA', 'TROCA NEGADA'];
      case 'ITEM ENVIADO':
        return ['ITEM RECEBIDO'];
      case 'ITEM RECEBIDO':
        return ['TROCA PROCESSADA'];
      default:
        return [];
    }
  };

  return (
    <div className="space-y-8 text-left font-sans animate-in fade-in duration-200">

      <SalesAnalytics />

      <div className="bg-white/80 border border-faded-olive/20 rounded-3xl p-6 md:p-8 shadow-sm">
        <h3 className="font-serif font-bold text-2xl text-vinyl-black mb-6">Painel de Gerenciamento de Pedidos</h3>

        <div className="flex flex-col md:flex-row gap-4 justify-between items-end mb-6">
          <div className="relative w-full md:w-80 text-left">
            <label className="text-xs font-bold text-faded-olive block mb-1">Pesquisar</label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Pesquisar por cliente ou Nº pedido..."
                className="w-full pl-10 pr-4 py-2 text-xs text-vinyl-black bg-paper-white border border-faded-olive/40 rounded-xl focus:outline-none focus:border-warm-amber"
              />
              <svg className="absolute left-3 top-2.5 w-4 h-4 text-faded-olive/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          <div className="w-full md:w-64">
            <label className="text-xs font-bold text-faded-olive block mb-1">Filtrar por Status</label>
            <select
              value={selectedStatusFilter}
              onChange={e => {
                setSelectedStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 text-xs text-vinyl-black bg-paper-white border border-faded-olive/40 rounded-xl focus:outline-none focus:border-warm-amber"
            >
              {ALL_STATUSES.map(st => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-faded-olive/20 text-faded-olive font-bold text-xs uppercase tracking-wider">
                <th className="pb-3 text-left">Pedido</th>
                <th className="pb-3 text-left">Cliente</th>
                <th className="pb-3 text-left">Itens</th>
                <th className="pb-3 text-left">Total</th>
                <th className="pb-3 text-left">Status Atual</th>
                <th className="pb-3 text-right">Alterar Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-faded-olive/10">
              {paginatedOrders.map(order => {
                const nextStates = getNextAvailableStates(order.status);
                return (
                  <tr key={order.id} className="hover:bg-faded-olive/5 transition">
                    <td className="py-4 font-bold text-vinyl-black">{order.id}</td>
                    <td className="py-4 text-vinyl-black">{order.customerName}</td>
                    <td className="py-4 text-xs max-w-[200px] truncate text-vinyl-black">
                      {order.items.map(it => `${it.quantity}x ${it.title}`).join(', ')}
                    </td>
                    <td className="py-4 font-bold text-warm-amber">R$ {Number(order.total).toFixed(2)}</td>
                    <td className="py-4" data-cy="dashboard-order-status">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-4 text-right">
                      {nextStates.length > 0 ? (
                        <div className="flex gap-1 justify-end">
                          {nextStates.map(nxt => (
                            <Button
                              key={nxt}
                              onClick={() => onUpdateOrderStatus(order.id, nxt)}
                              variant="primary"
                              size="sm"
                              className="px-2 py-1 text-[10px]"
                            >
                              {nxt}
                            </Button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-faded-olive/50 italic">Processo Finalizado</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {paginatedOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-faded-olive/60">
                    Nenhum pedido encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredOrders.length > 0 && (
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-faded-olive">
              Mostrando <span className="font-bold">{startIndex + 1}</span> a <span className="font-bold">{Math.min(startIndex + ITEMS_PER_PAGE, filteredOrders.length)}</span> de <span className="font-bold">{filteredOrders.length}</span> pedidos
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                variant="outline"
                size="sm"
                className="px-3 py-1 text-xs"
              >
                ← Anterior
              </Button>
              <div className="flex items-center gap-1 px-3 py-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-7 h-7 text-xs font-medium rounded-lg transition ${
                      currentPage === page
                        ? 'bg-warm-amber text-white'
                        : 'bg-gray-200 text-vinyl-black hover:bg-gray-300'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <Button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                variant="outline"
                size="sm"
                className="px-3 py-1 text-xs"
              >
                Próxima →
              </Button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
