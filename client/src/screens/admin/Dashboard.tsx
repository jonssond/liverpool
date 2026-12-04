import { useState, useEffect, useCallback } from 'react';
import type { Order } from '../../mockData';
import {
  ORDER_STATUSES,
  ORDER_STATUS_TRANSITIONS,
} from '../../constants/orderStatus';
import type { ExchangeRequest } from '../../services/exchangeApi';
import {
  apiGetExchanges,
  apiApproveExchange,
  apiDenyExchange,
  apiReceiveExchange,
} from '../../services/exchangeApi';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import Pagination from '../../components/Pagination';
import { SalesAnalytics } from './SalesAnalytics';

interface DashboardProps {
  orders: Order[];
  onUpdateOrderStatus: (orderId: string, newStatus: Order['status']) => Promise<void> | void;
  onDataChanged?: () => Promise<void> | void;
}

const ITEMS_PER_PAGE = 10;
const ALL_STATUSES = ['Todos', ...ORDER_STATUSES];

const EXCHANGE_STATUS_FILTERS = [
  'Todos',
  'TROCA SOLICITADA',
  'TROCA ACEITA',
  'TROCA NEGADA',
  'TROCA PROCESSADA',
];

export default function Dashboard({ orders, onUpdateOrderStatus, onDataChanged }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'exchanges'>('orders');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [orderStatusError, setOrderStatusError] = useState<string | null>(null);

  const [exchanges, setExchanges] = useState<ExchangeRequest[]>([]);
  const [exchangeStatusFilter, setExchangeStatusFilter] = useState<string>('Todos');
  const [exchangeSearch, setExchangeSearch] = useState('');
  const [exchangeActionMessage, setExchangeActionMessage] = useState<string | null>(null);
  const [exchangeError, setExchangeError] = useState<string | null>(null);

  const loadExchanges = useCallback(async () => {
    try {
      const data = await apiGetExchanges(exchangeStatusFilter);
      setExchanges(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao carregar trocas.';
      setExchangeError(message);
    }
  }, [exchangeStatusFilter]);

  useEffect(() => {
    loadExchanges();
  }, [loadExchanges]);

  const handleApproveExchange = async (id: string) => {
    setExchangeError(null);
    setExchangeActionMessage(null);
    try {
      await apiApproveExchange(id);
      setExchangeActionMessage(`Troca ${id} aprovada (TROCA ACEITA).`);
      await loadExchanges();
      if (onDataChanged) await onDataChanged();
    } catch (err: unknown) {
      setExchangeError(err instanceof Error ? err.message : 'Erro ao aprovar troca.');
    }
  };

  const handleDenyExchange = async (id: string) => {
    setExchangeError(null);
    setExchangeActionMessage(null);
    try {
      await apiDenyExchange(id);
      setExchangeActionMessage(`Troca ${id} negada (TROCA NEGADA).`);
      await loadExchanges();
      if (onDataChanged) await onDataChanged();
    } catch (err: unknown) {
      setExchangeError(err instanceof Error ? err.message : 'Erro ao negar troca.');
    }
  };

  const handleReceiveExchange = async (id: string) => {
    setExchangeError(null);
    setExchangeActionMessage(null);
    try {
      const result = await apiReceiveExchange(id);
      setExchangeActionMessage(
        `Recebimento registrado! Cupom de troca gerado: ${result.coupon.code} (R$ ${Number(result.coupon.value).toFixed(2)})`
      );
      await loadExchanges();
      if (onDataChanged) await onDataChanged();
    } catch (err: unknown) {
      setExchangeError(err instanceof Error ? err.message : 'Erro ao registrar recebimento.');
    }
  };

  const filteredOrders = orders.filter(order => {
    const matchesStatus = selectedStatusFilter === 'Todos' || order.status === selectedStatusFilter;
    const matchesSearch =
      order.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const filteredExchanges = exchanges.filter(ex => {
    const matchesSearch =
      ex.customerName.toLowerCase().includes(exchangeSearch.toLowerCase()) ||
      ex.orderId.toLowerCase().includes(exchangeSearch.toLowerCase()) ||
      ex.id.toLowerCase().includes(exchangeSearch.toLowerCase());
    return matchesSearch;
  });

  const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedOrders = filteredOrders.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const getNextAvailableStates = (currentStatus: Order['status']): readonly Order['status'][] => {
    return ORDER_STATUS_TRANSITIONS[currentStatus] || [];
  };

  const handleOrderStatusClick = async (orderId: string, newStatus: Order['status']) => {
    setOrderStatusError(null);
    try {
      await onUpdateOrderStatus(orderId, newStatus);
    } catch (err: unknown) {
      setOrderStatusError(err instanceof Error ? err.message : 'Erro ao atualizar status do pedido.');
    }
  };

  const pendingExchangesCount = exchanges.filter(
    ex => ex.status === 'TROCA SOLICITADA' || ex.status === 'TROCA ACEITA'
  ).length;

  return (
    <div className="space-y-8 text-left font-sans animate-in fade-in duration-200">

      <SalesAnalytics />

      {/* Tab Navigation */}
      <div className="flex gap-3 border-b border-faded-olive/20 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
            activeTab === 'orders'
              ? 'bg-vinyl-black text-paper-white shadow-sm'
              : 'bg-white/60 text-faded-olive hover:bg-white'
          }`}
          data-cy="tab-admin-orders"
        >
          Pedidos ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('exchanges')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'exchanges'
              ? 'bg-vinyl-black text-paper-white shadow-sm'
              : 'bg-white/60 text-faded-olive hover:bg-white'
          }`}
          data-cy="tab-admin-exchanges"
        >
          <span>Trocas</span>
          {pendingExchangesCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-warm-amber text-white">
              {pendingExchangesCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'orders' && (
        <div className="bg-white/80 border border-faded-olive/20 rounded-3xl p-6 md:p-8 shadow-sm">
          <h3 className="font-serif font-bold text-2xl text-vinyl-black mb-6">Painel de Gerenciamento de Pedidos</h3>

          {orderStatusError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium" data-cy="order-status-error">
              {orderStatusError}
            </div>
          )}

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
                    <tr key={order.id} className="hover:bg-faded-olive/5 transition" data-cy={`admin-order-row-${order.id}`}>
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
                                onClick={() => handleOrderStatusClick(order.id, nxt)}
                                variant="primary"
                                size="sm"
                                className="px-2 py-1 text-[10px]"
                                data-cy={`btn-status-${order.id}-${nxt}`}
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

          {filteredOrders.length > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              itemsShowing={{
                start: startIndex + 1,
                end: Math.min(startIndex + ITEMS_PER_PAGE, filteredOrders.length),
                total: filteredOrders.length,
              }}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      )}

      {activeTab === 'exchanges' && (
        <div className="bg-white/80 border border-faded-olive/20 rounded-3xl p-6 md:p-8 shadow-sm" data-cy="admin-exchanges-panel">
          <h3 className="font-serif font-bold text-2xl text-vinyl-black mb-6">Gerenciamento de Trocas e Devoluções</h3>

          {exchangeError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {exchangeError}
            </div>
          )}

          {exchangeActionMessage && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium" data-cy="exchange-action-success">
              {exchangeActionMessage}
            </div>
          )}

          <div className="flex flex-col md:flex-row gap-4 justify-between items-end mb-6">
            <div className="relative w-full md:w-80 text-left">
              <label className="text-xs font-bold text-faded-olive block mb-1">Pesquisar Troca</label>
              <input
                type="text"
                value={exchangeSearch}
                onChange={e => setExchangeSearch(e.target.value)}
                placeholder="Pesquisar por cliente, pedido ou ID..."
                className="w-full px-4 py-2 text-xs text-vinyl-black bg-paper-white border border-faded-olive/40 rounded-xl focus:outline-none focus:border-warm-amber"
              />
            </div>

            <div className="w-full md:w-64">
              <label className="text-xs font-bold text-faded-olive block mb-1">Filtrar por Status</label>
              <select
                value={exchangeStatusFilter}
                onChange={e => setExchangeStatusFilter(e.target.value)}
                className="w-full px-4 py-2 text-xs text-vinyl-black bg-paper-white border border-faded-olive/40 rounded-xl focus:outline-none focus:border-warm-amber"
              >
                {EXCHANGE_STATUS_FILTERS.map(st => (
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
                  <th className="pb-3 text-left">ID / Pedido</th>
                  <th className="pb-3 text-left">Cliente</th>
                  <th className="pb-3 text-left">Itens</th>
                  <th className="pb-3 text-left">Motivo</th>
                  <th className="pb-3 text-left">Valor Cupom</th>
                  <th className="pb-3 text-left">Status</th>
                  <th className="pb-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-faded-olive/10" data-cy="exchanges-tbody">
                {filteredExchanges.map(ex => (
                  <tr key={ex.id} className="hover:bg-faded-olive/5 transition" data-cy={`exchange-row-${ex.id}`}>
                    <td className="py-4">
                      <p className="font-bold text-vinyl-black">{ex.id}</p>
                      <p className="text-[11px] text-faded-olive">{ex.orderId}</p>
                    </td>
                    <td className="py-4 text-vinyl-black">{ex.customerName}</td>
                    <td className="py-4 text-xs text-vinyl-black">
                      {ex.items.map(it => `${it.quantity}x ${it.title} (R$ ${Number(it.unitPrice).toFixed(2)})`).join(', ')}
                    </td>
                    <td className="py-4 text-xs text-faded-olive max-w-[180px] truncate" title={ex.reason}>
                      {ex.reason}
                    </td>
                    <td className="py-4 font-bold text-warm-amber">
                      R$ {Number(ex.totalValue).toFixed(2)}
                      {ex.generatedCouponCode && (
                        <span className="block text-[10px] font-mono text-emerald-700 mt-0.5">
                          {ex.generatedCouponCode}
                        </span>
                      )}
                    </td>
                    <td className="py-4" data-cy="exchange-status">
                      <StatusBadge status={ex.status} />
                    </td>
                    <td className="py-4 text-right space-x-1">
                      {ex.status === 'TROCA SOLICITADA' && (
                        <>
                          <Button
                            onClick={() => handleApproveExchange(ex.id)}
                            variant="success"
                            size="sm"
                            className="px-2 py-1 text-[10px]"
                            data-cy={`btn-approve-exchange-${ex.id}`}
                          >
                            Aprovar
                          </Button>
                          <Button
                            onClick={() => handleDenyExchange(ex.id)}
                            variant="danger"
                            size="sm"
                            className="px-2 py-1 text-[10px]"
                            data-cy={`btn-deny-exchange-${ex.id}`}
                          >
                            Negar
                          </Button>
                        </>
                      )}

                      {ex.status === 'TROCA ACEITA' && (
                        <Button
                          onClick={() => handleReceiveExchange(ex.id)}
                          variant="primary"
                          size="sm"
                          className="px-2 py-1 text-[10px]"
                          data-cy={`btn-receive-exchange-${ex.id}`}
                        >
                          Registrar Recebimento
                        </Button>
                      )}

                      {(ex.status === 'TROCA NEGADA' || ex.status === 'TROCA PROCESSADA') && (
                        <span className="text-xs text-faded-olive/50 italic">Concluída</span>
                      )}
                    </td>
                  </tr>
                ))}

                {filteredExchanges.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-faded-olive/60">
                      Nenhuma solicitação de troca encontrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
