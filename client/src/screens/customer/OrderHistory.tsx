import { useState } from 'react';
import type { Order } from '../../mockData';
import type { ExchangeRequest } from '../../services/exchangeApi';
import { apiCreateExchange } from '../../services/exchangeApi';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { Textarea } from '../../components/Input';

interface OrderHistoryProps {
  orders: Order[];
  exchanges: ExchangeRequest[];
  onUpdateOrderStatus: (orderId: string, newStatus: Order['status']) => void;
  onExchangeCreated: () => Promise<void> | void;
}

export default function OrderHistory({
  orders,
  exchanges,
  onUpdateOrderStatus,
  onExchangeCreated,
}: OrderHistoryProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [exchangeOrder, setExchangeOrder] = useState<Order | null>(null);
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const [exchangeReason, setExchangeReason] = useState('');
  const [exchangeError, setExchangeError] = useState<string | null>(null);
  const [submittingExchange, setSubmittingExchange] = useState(false);

  const getOrderExchanges = (orderId: string) =>
    exchanges.filter(ex => ex.orderId === orderId);

  const getAvailableQtyForItem = (orderId: string, vinylId: string, purchasedQty: number): number => {
    const usedQty = exchanges
      .filter(ex => ex.orderId === orderId && ex.status !== 'TROCA NEGADA')
      .reduce((sum, ex) => {
        const found = ex.items.find(it => it.vinylId === vinylId);
        return sum + (found ? Number(found.quantity) : 0);
      }, 0);
    return Math.max(0, purchasedQty - usedQty);
  };

  const openExchangeModal = (order: Order) => {
    const initial: Record<string, number> = {};
    const firstAvailable = order.items.find(
      it => getAvailableQtyForItem(order.id, it.vinylId, it.quantity) > 0
    );
    if (firstAvailable) {
      initial[firstAvailable.vinylId] = 1;
    }
    setSelectedQuantities(initial);
    setExchangeReason('');
    setExchangeError(null);
    setExchangeOrder(order);
  };

  const toggleItemSelection = (vinylId: string, availableQty: number) => {
    setSelectedQuantities(prev => {
      if (prev[vinylId]) {
        const copy = { ...prev };
        delete copy[vinylId];
        return copy;
      }
      return { ...prev, [vinylId]: Math.min(1, availableQty) };
    });
  };

  const updateItemQty = (vinylId: string, qty: number, maxQty: number) => {
    const clamped = Math.max(1, Math.min(maxQty, qty));
    setSelectedQuantities(prev => ({ ...prev, [vinylId]: clamped }));
  };

  const handleRequestExchangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exchangeOrder) return;
    setExchangeError(null);

    const items = Object.entries(selectedQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([vinylId, quantity]) => ({ vinylId, quantity }));

    if (items.length === 0) {
      setExchangeError('Selecione pelo menos um item para solicitar a troca.');
      return;
    }

    if (!exchangeReason.trim()) {
      setExchangeError('Por favor, informe o motivo da solicitação.');
      return;
    }

    setSubmittingExchange(true);
    try {
      await apiCreateExchange({
        orderId: exchangeOrder.id,
        customerId: exchangeOrder.customerId,
        reason: exchangeReason.trim(),
        items,
      });
      setExchangeOrder(null);
      setExchangeReason('');
      setSelectedQuantities({});
      await onExchangeCreated();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao solicitar troca.';
      setExchangeError(message);
    } finally {
      setSubmittingExchange(false);
    }
  };

  return (
    <div className="space-y-6 text-left font-sans animate-in fade-in duration-200">

      <div className="bg-white/80 border border-faded-olive/20 rounded-3xl p-6 md:p-8 shadow-sm">
        <h3 className="font-serif font-bold text-2xl text-vinyl-black mb-6">Seus Pedidos</h3>

        {orders.length === 0 ? (
          <div className="py-12 text-center text-faded-olive/60">
            <svg className="w-16 h-16 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <p className="font-serif text-lg font-bold text-vinyl-black">Nenhum pedido registrado</p>
            <p className="text-xs mt-1">Quando você finalizar compras, elas aparecerão aqui.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-faded-olive/20 text-faded-olive font-bold text-xs uppercase tracking-wider">
                  <th className="pb-3 text-left">Nº Pedido</th>
                  <th className="pb-3 text-left">Data</th>
                  <th className="pb-3 text-left">Total</th>
                  <th className="pb-3 text-left">Status</th>
                  <th className="pb-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-faded-olive/10" data-cy="orders-tbody">
                {orders.map(order => {
                  const orderExchanges = getOrderExchanges(order.id);
                  const hasAvailableItemsForExchange = order.items.some(
                    it => getAvailableQtyForItem(order.id, it.vinylId, it.quantity) > 0
                  );

                  return (
                    <tr key={order.id} className="hover:bg-faded-olive/5 transition" data-cy={`order-row-${order.id}`}>
                      <td className="py-4 font-bold text-vinyl-black" data-cy="order-id">{order.id}</td>
                      <td className="py-4 text-xs text-faded-olive">
                        {new Date(order.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="py-4 font-bold text-warm-amber" data-cy="order-total">R$ {Number(order.total).toFixed(2)}</td>
                      <td className="py-4 space-y-1" data-cy="order-status">
                        <StatusBadge status={order.status} />
                        {orderExchanges.map(ex => (
                          <div key={ex.id} className="mt-1">
                            <StatusBadge status={ex.status} />
                          </div>
                        ))}
                      </td>
                      <td className="py-4 text-right space-x-2">
                        <Button
                          onClick={() => setSelectedOrder(order)}
                          variant="outline"
                          size="sm"
                          data-cy={`btn-details-${order.id}`}
                        >
                          Detalhes
                        </Button>

                        {(order.status === 'EM PROCESSAMENTO' || order.status === 'APROVADA') && (
                          <Button
                            onClick={async () => {
                              if (confirm('Tem certeza de que deseja cancelar este pedido?')) {
                                try {
                                  await onUpdateOrderStatus(order.id, 'CANCELADO');
                                } catch (err: unknown) {
                                  alert(err instanceof Error ? err.message : 'Erro ao cancelar pedido.');
                                }
                              }
                            }}
                            variant="danger"
                            size="sm"
                          >
                            Cancelar
                          </Button>
                        )}

                        {order.status === 'ENTREGUE' && hasAvailableItemsForExchange && (
                          <Button
                            onClick={() => openExchangeModal(order)}
                            variant="secondary"
                            size="sm"
                            data-cy={`btn-request-exchange-${order.id}`}
                          >
                            Solicitar Troca
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Expanded Order Details Modal */}
      <Modal
        isOpen={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        title={`Pedido: ${selectedOrder?.id}`}
        maxWidthClass="max-w-2xl"
      >
        {selectedOrder && (
          <>
            <div className="flex justify-between items-center mb-6">
              <span className="text-xs font-bold text-faded-olive uppercase">Status do Pedido:</span>
              <StatusBadge status={selectedOrder.status} />
            </div>

            <div className="space-y-4 max-h-60 overflow-y-auto mb-6">
              {selectedOrder.items.map(item => (
                <div key={item.vinylId} className="flex items-center gap-4 py-2 border-b border-faded-olive/5 last:border-none">
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    className="w-12 h-12 rounded-lg object-cover bg-black border border-neutral-700"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif font-bold text-sm text-vinyl-black truncate">{item.title}</h4>
                    <p className="text-xs text-faded-olive">{item.artist}</p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-vinyl-black">{item.quantity} x R$ {Number(item.price).toFixed(2)}</p>
                    <p className="text-warm-amber font-bold mt-0.5">Subtotal: R$ {(item.quantity * Number(item.price)).toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-faded-olive/5 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 text-vinyl-black">
                <h5 className="font-bold text-faded-olive uppercase tracking-wider">Resumo Financeiro</h5>
                <p><span className="text-faded-olive">Subtotal:</span> R$ {Number(selectedOrder.subtotal).toFixed(2)}</p>
                <p><span className="text-faded-olive">Frete:</span> R$ {Number(selectedOrder.freight).toFixed(2)}</p>
                {Number(selectedOrder.discount) > 0 && (
                  <p className="text-emerald-700 font-medium"><span className="text-emerald-700">Desconto:</span> R$ {Number(selectedOrder.discount).toFixed(2)}</p>
                )}
                <p className="font-bold text-warm-amber text-sm"><span className="text-faded-olive">Total:</span> R$ {Number(selectedOrder.total).toFixed(2)}</p>
              </div>

              <div className="space-y-1.5 text-vinyl-black">
                <h5 className="font-bold text-faded-olive uppercase tracking-wider">Forma de Pagamento</h5>
                <p className="font-medium text-vinyl-black">{selectedOrder.paymentDetails}</p>
                <p className="text-[10px] text-faded-olive/60 mt-2">
                  Data do Pedido: {new Date(selectedOrder.createdAt).toLocaleString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <Button onClick={() => setSelectedOrder(null)} variant="secondary">
                Fechar Detalhes
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* Exchange Request Modal */}
      <Modal
        isOpen={exchangeOrder !== null}
        onClose={() => setExchangeOrder(null)}
        title={`Solicitar Troca — ${exchangeOrder?.id || ''}`}
        maxWidthClass="max-w-lg"
      >
        {exchangeOrder && (
          <form onSubmit={handleRequestExchangeSubmit} className="space-y-4">
            {exchangeError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium" data-cy="exchange-error-banner">
                {exchangeError}
              </div>
            )}

            <div className="space-y-2 text-left">
              <label className="text-xs font-bold text-faded-olive block">
                Selecione os itens e quantidades para troca
              </label>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {exchangeOrder.items.map(item => {
                  const availableQty = getAvailableQtyForItem(exchangeOrder.id, item.vinylId, item.quantity);
                  const isSelected = Boolean(selectedQuantities[item.vinylId]);
                  const selectedQty = selectedQuantities[item.vinylId] || 1;

                  return (
                    <div
                      key={item.vinylId}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        availableQty === 0
                          ? 'bg-neutral-100 border-faded-olive/10 opacity-50'
                          : isSelected
                          ? 'border-warm-amber bg-warm-amber/5'
                          : 'border-faded-olive/20 bg-paper-white'
                      }`}
                    >
                      <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={availableQty === 0}
                          checked={isSelected}
                          onChange={() => toggleItemSelection(item.vinylId, availableQty)}
                          className="accent-warm-amber w-4 h-4"
                          data-cy={`chk-exchange-item-${item.vinylId}`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-vinyl-black truncate">{item.title}</p>
                          <p className="text-[11px] text-faded-olive">
                            R$ {Number(item.price).toFixed(2)} • Disponível: {availableQty} de {item.quantity}
                          </p>
                        </div>
                      </label>

                      {isSelected && availableQty > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-faded-olive font-bold">Qtd:</span>
                          <input
                            type="number"
                            min={1}
                            max={availableQty}
                            value={selectedQty}
                            onChange={e => updateItemQty(item.vinylId, parseInt(e.target.value, 10) || 1, availableQty)}
                            className="w-16 px-2 py-1 text-xs font-bold text-vinyl-black bg-white border border-faded-olive/30 rounded-lg text-center"
                            data-cy={`input-exchange-qty-${item.vinylId}`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <Textarea
              label="Motivo da Troca *"
              required
              rows={3}
              value={exchangeReason}
              onChange={e => setExchangeReason(e.target.value)}
              placeholder="Ex: disco riscado, encarte avariado, troca por outro título..."
              data-cy="textarea-exchange-reason"
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={submittingExchange}
              data-cy="btn-submit-exchange"
            >
              {submittingExchange ? 'Enviando...' : 'Enviar Solicitação de Troca'}
            </Button>
          </form>
        )}
      </Modal>

    </div>
  );
}
