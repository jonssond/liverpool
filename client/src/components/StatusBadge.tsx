import type { OrderStatus } from '../constants/orderStatus';
import type { ExchangeStatus } from '../services/exchangeApi';

interface StatusBadgeProps {
  status: OrderStatus | ExchangeStatus | 'ATIVO' | 'INATIVO' | boolean;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const displayStatus =
    typeof status === 'boolean'
      ? status
        ? 'ATIVO'
        : 'INATIVO'
      : status.toString().toUpperCase();

  let colorClasses: string;

  switch (displayStatus) {
    case 'ATIVO':
    case 'APROVADA':
    case 'ENTREGUE':
      colorClasses = 'bg-emerald-100 text-emerald-800 border-emerald-300';
      break;
    case 'INATIVO':
    case 'REPROVADA':
    case 'TROCA NEGADA':
    case 'CANCELADO':
      colorClasses = 'bg-rose-100 text-rose-800 border-rose-300';
      break;
    case 'EM PROCESSAMENTO':
      colorClasses = 'bg-blue-100 text-blue-800 border-blue-300';
      break;
    case 'EM TRANSPORTE':
      colorClasses = 'bg-teal-100 text-teal-800 border-teal-300';
      break;
    case 'TROCA SOLICITADA':
      colorClasses = 'bg-purple-100 text-purple-800 border-purple-300';
      break;
    case 'TROCA ACEITA':
      colorClasses = 'bg-cyan-100 text-cyan-800 border-cyan-300';
      break;
    case 'TROCA PROCESSADA':
      colorClasses = 'bg-neutral-200 text-neutral-800 border-neutral-300';
      break;
    default:
      colorClasses = 'bg-neutral-100 text-neutral-800 border-neutral-300';
  }

  return (
    <span className={`inline-block px-2.5 py-0.5 text-[9px] font-bold rounded-lg border uppercase tracking-wider ${colorClasses}`}>
      {displayStatus === 'ATIVO' ? 'Ativo' : displayStatus === 'INATIVO' ? 'Inativo' : displayStatus}
    </span>
  );
}
