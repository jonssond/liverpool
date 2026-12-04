import { useState, useEffect, useCallback } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Link, 
  NavLink, 
  useLocation,
  useNavigate
} from 'react-router-dom';
import {
  INITIAL_VINYLS,
  INITIAL_CUSTOMERS,
  INITIAL_COUPONS
} from './mockData';
import type { 
  Vinyl, 
  Customer, 
  Coupon, 
  Order,
  Address
} from './mockData';

import Storefront from './screens/customer/Storefront';
import Cart from './screens/customer/Cart';
import OrderHistory from './screens/customer/OrderHistory';
import Coupons from './screens/customer/Coupons';
import ItemDetails from './screens/customer/ItemDetails';
import CustomerCrud from './screens/admin/CustomerCrud';
import Dashboard from './screens/admin/Dashboard';
import Chatbot from './components/Chatbot';
import SuccessModal from './components/SuccessModal';
import { apiGetCustomers } from './services/customerApi';
import { apiGetOrders, apiGetCoupons, apiCreateOrder, apiUpdateOrderStatus } from './services/orderApi';
import { apiGetCustomerExchanges, type ExchangeRequest } from './services/exchangeApi';

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = location.pathname.startsWith('/admin');

  const [vinyls, setVinyls] = useState<Vinyl[]>(INITIAL_VINYLS);
  const [customers, setCustomers] = useState<Customer[] | null>();
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [exchanges, setExchanges] = useState<ExchangeRequest[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('c1');

  const refreshVinyls = useCallback(async () => {
    try {
      const res = await fetch('/api/vinyls');
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setVinyls(data);
      }
    } catch (err: unknown) {
      console.warn('Could not fetch vinyls from server:', err instanceof Error ? err.message : err);
    }
  }, []);

  const refreshCustomers = useCallback(async () => {
    try {
      const data = await apiGetCustomers();
      if (Array.isArray(data) && data.length > 0) {
        setCustomers(data);
      }
    } catch (err: unknown) {
      console.warn('Could not fetch customers from server:', err instanceof Error ? err.message : err);
    }
  }, []);

  const refreshCoupons = useCallback(async (custId: string) => {
    try {
      const data = await apiGetCoupons(custId);
      if (Array.isArray(data)) {
        setCoupons(data);
      }
    } catch (err: unknown) {
      console.warn('Could not fetch coupons from server:', err instanceof Error ? err.message : err);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    try {
      const data = await apiGetOrders();
      if (Array.isArray(data)) {
        setOrders(data);
      }
    } catch (err: unknown) {
      console.warn('Could not fetch orders from server:', err instanceof Error ? err.message : err);
    }
  }, []);

  const refreshExchanges = useCallback(async (custId: string) => {
    try {
      const data = await apiGetCustomerExchanges(custId);
      if (Array.isArray(data)) {
        setExchanges(data);
      }
    } catch (err: unknown) {
      console.warn('Could not fetch exchanges from server:', err instanceof Error ? err.message : err);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    await Promise.all([
      refreshVinyls(),
      refreshCustomers(),
      refreshOrders(),
      refreshCoupons(selectedCustomerId),
      refreshExchanges(selectedCustomerId),
    ]);
  }, [refreshVinyls, refreshCustomers, refreshOrders, refreshCoupons, refreshExchanges, selectedCustomerId]);

  useEffect(() => {
    refreshVinyls();
    refreshCustomers();
    refreshOrders();
  }, [refreshVinyls, refreshCustomers, refreshOrders]);

  useEffect(() => {
    refreshCoupons(selectedCustomerId);
    refreshExchanges(selectedCustomerId);
  }, [selectedCustomerId, refreshCoupons, refreshExchanges]);
  
  const [cart, setCart] = useState<{ vinyl: Vinyl; quantity: number }[]>([]);
  const [successModal, setSuccessModal] = useState({ isOpen: false, title: '', message: '' });

  const diogoUser = customers?.find(c => c.id === selectedCustomerId) || INITIAL_CUSTOMERS.find(c => c.id === selectedCustomerId) || INITIAL_CUSTOMERS[0]; 

  const handleAddToCart = (product: Vinyl, qtyToAdd = 1) => {
    if (product.stock <= 0) {
      alert("RN0031: Produto indisponível em estoque.");
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.vinyl.id === product.id);
      if (existing) {
        const newQty = Math.min(product.stock, existing.quantity + qtyToAdd);
        return prev.map(item => item.vinyl.id === product.id ? { ...item, quantity: newQty } : item);
      }
      const initialQty = Math.min(product.stock, Math.max(1, qtyToAdd));
      return [...prev, { vinyl: product, quantity: initialQty }];
    });
    navigate('/checkout');
  };

  const handleUpdateQuantity = (vinylId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveItem(vinylId);
      return;
    }
    setCart(prev => prev.map(item => {
      if (item.vinyl.id === vinylId) {
        const product = vinyls.find(v => v.id === vinylId);
        const stockLimit = product ? product.stock : 99;
        return { ...item, quantity: Math.min(stockLimit, quantity) };
      }
      return item;
    }));
  };

  const handleRemoveItem = (vinylId: string) => {
    setCart(prev => prev.filter(item => item.vinyl.id !== vinylId));
  };

  const handleCheckout = async (orderPayload: {
    items: { vinyl: Vinyl; quantity: number }[];
    deliveryAddress: Address;
    saveAddressToProfile: boolean;
    cards: Array<{
      id?: string;
      number: string;
      name: string;
      brand: string;
      cvv?: string;
      amount: number;
    }>;
    saveCardToProfile: boolean;
    selectedCoupons: Coupon[];
    subtotal: number;
    freight: number;
    discount: number;
    total: number;
    surplusExchangeCouponValue: number;
  }) => {
    try {
      const apiPayload = {
        customerId: diogoUser.id,
        items: orderPayload.items.map(it => ({
          vinylId: it.vinyl.id,
          title: it.vinyl.title,
          artist: it.vinyl.artist,
          category: it.vinyl.genre,
          coverUrl: it.vinyl.coverUrl,
          price: it.vinyl.price,
          quantity: it.quantity,
        })),
        deliveryAddress: orderPayload.deliveryAddress,
        saveAddressToProfile: orderPayload.saveAddressToProfile,
        cards: orderPayload.cards,
        saveCardToProfile: orderPayload.saveCardToProfile,
        couponCodes: orderPayload.selectedCoupons.map(c => c.code),
      };

      const result = await apiCreateOrder(apiPayload);
      const newOrder = result.order;

      setOrders(prev => [newOrder, ...prev.filter(o => o.id !== newOrder.id)]);
      await refreshAllData();
      setCart([]);
      navigate('/my-orders');

      setTimeout(() => {
        if (result.generatedExchangeCoupon) {
          setSuccessModal({
            isOpen: true,
            title: 'Compra Finalizada!',
            message: `Pedido ${newOrder.id} criado com status EM PROCESSAMENTO!\nCupom de troca gerado: ${result.generatedExchangeCoupon.code} (R$ ${Number(result.generatedExchangeCoupon.value).toFixed(2)})`
          });
        } else {
          setSuccessModal({
            isOpen: true,
            title: 'Compra Efetuada!',
            message: `Pedido ${newOrder.id} criado com status EM PROCESSAMENTO.`
          });
        }
      }, 100);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      alert(`Erro ao finalizar pedido: ${message}`);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      const updated = await apiUpdateOrderStatus(orderId, newStatus);
      setOrders(prevOrders =>
        prevOrders.map(order => (order.id === orderId ? updated : order))
      );
      await refreshAllData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao atualizar status do pedido.';
      alert(message);
    }
  };

  const handleAddCustomer = (cust: Customer) => {
    setCustomers(prev => [cust, ...(prev ?? [])]);
  };

  const handleUpdateCustomer = (cust: Customer) => {
    setCustomers(prev => (prev ?? []).map(c => c.id === cust.id ? cust : c));
  };

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-paper-white text-vinyl-black font-sans selection:bg-warm-amber selection:text-paper-white relative flex flex-col justify-between">
      
      {/* HEADER COMPONENT */}
      <header className="border-b border-faded-olive/20 bg-vinyl-black text-paper-white sticky top-0 z-40 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-6">
          
          {/* Logo & title */}
          <Link to="/" className="flex items-center gap-3 select-none hover:opacity-90 transition">
            <img
              src="/logo.png"
              alt="Liverpool Discos Logo"
              className="w-12 h-12 object-contain"
            />
            <div className="text-left">
              <h1 className="font-serif font-bold text-2xl tracking-tight text-paper-white">
                Liverpool Discos
              </h1>
              <span className="text-[9px] uppercase tracking-widest text-warm-amber font-bold block">
                Premium Vinyl Records
              </span>
            </div>
          </Link>

          {/* Customer Selector */}
          {!isAdmin && (
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white/10 border border-warm-amber/40 text-paper-white text-sm font-bold focus:outline-none focus:border-warm-amber transition"
            >
              {(customers && customers.length > 0 ? customers : INITIAL_CUSTOMERS).map(cust => (
                <option key={cust.id} value={cust.id} className="bg-vinyl-black">
                  {cust.name}
                </option>
              ))}
            </select>
          )}

          {/* Navigation Links based on role */}
          <nav className="flex flex-wrap items-center gap-4 text-xs font-bold uppercase tracking-wider">
            {!isAdmin ? (
              <>
                <NavLink
                  to="/"
                  className={({ isActive }) => 
                    `px-3 py-2 transition rounded-xl ${isActive ? 'text-warm-amber bg-white/5' : 'text-faded-olive hover:text-paper-white'}`
                  }
                >
                  Discos 
                </NavLink>
                <NavLink
                  to="/checkout"
                  className={({ isActive }) => 
                    `px-3 py-2 transition rounded-xl flex items-center gap-1.5 ${isActive ? 'text-warm-amber bg-white/5' : 'text-faded-olive hover:text-paper-white'}`
                  }
                >
                  Carrinho
                  {totalCartCount > 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-warm-amber text-white">
                      {totalCartCount}
                    </span>
                  )}
                </NavLink>
                <NavLink
                  to="/my-orders"
                  className={({ isActive }) => 
                    `px-3 py-2 transition rounded-xl ${isActive ? 'text-warm-amber bg-white/5' : 'text-faded-olive hover:text-paper-white'}`
                  }
                >
                  Meus Pedidos
                </NavLink>
                <NavLink
                  to="/my-coupons"
                  className={({ isActive }) => 
                    `px-3 py-2 transition rounded-xl ${isActive ? 'text-warm-amber bg-white/5' : 'text-faded-olive hover:text-paper-white'}`
                  }
                >
                  Meus Cupons
                </NavLink>
                <Link
                  to="/admin"
                  className="px-4 py-2 border border-warm-amber/60 text-warm-amber hover:bg-warm-amber hover:text-paper-white transition rounded-xl ml-2 font-extrabold"
                >
                  Painel ADM
                </Link>
              </>
            ) : (
              <>
                <NavLink
                  to="/admin"
                  end
                  className={({ isActive }) =>
                    `px-3 py-2 transition rounded-xl ${isActive ? 'text-warm-amber bg-white/5' : 'text-faded-olive hover:text-paper-white'}`
                  }
                >
                  Painel Geral
                </NavLink>
                <NavLink
                  to="/admin/customers"
                  className={({ isActive }) =>
                    `px-3 py-2 transition rounded-xl ${isActive ? 'text-warm-amber bg-white/5' : 'text-faded-olive hover:text-paper-white'}`
                  }
                >
                  Clientes
                </NavLink>
                <Link
                  to="/"
                  className="px-4 py-2 border border-faded-olive/60 text-faded-olive hover:bg-white/5 hover:text-paper-white transition rounded-xl ml-2"
                >
                  Sair do Admin
                </Link>
              </>
            )}
          </nav>

        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-6xl mx-auto w-full px-6 py-8 flex-1 flex flex-col justify-start">
        <Routes>
          {/* Client Routes */}
          <Route path="/" element={<Storefront vinyls={vinyls} onAddToCart={handleAddToCart} />} />
          <Route path="/item/:id" element={<ItemDetails vinyls={vinyls} onAddToCart={handleAddToCart} />} />
          <Route 
            path="/checkout" 
            element={
              <Cart
                cartItems={cart}
                customer={diogoUser}
                coupons={coupons}
                onUpdateQuantity={handleUpdateQuantity}
                onRemoveItem={handleRemoveItem}
                onCheckout={handleCheckout}
              />
            } 
          />
          <Route 
            path="/my-orders" 
            element={
              <OrderHistory 
                orders={orders.filter(o => o.customerId === diogoUser.id)} 
                exchanges={exchanges}
                onUpdateOrderStatus={handleUpdateOrderStatus} 
                onExchangeCreated={refreshAllData}
              />
            } 
          />
          <Route path="/my-coupons" element={<Coupons coupons={coupons} />} />

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <Dashboard
                orders={orders}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onDataChanged={refreshAllData}
              />
            }
          />
          <Route
            path="/admin/customers"
            element={
              <CustomerCrud
                customers={customers}
                onAddCustomer={handleAddCustomer}
                onUpdateCustomer={handleUpdateCustomer}
              />
            }
          />
        </Routes>
      </main>

      {/* Floating Chatbot widget (only on customer routes) */}
      {!isAdmin && <Chatbot customerId={selectedCustomerId} onAddProductToCart={handleAddToCart} />}

      {/* Success Modal */}
      <SuccessModal
        isOpen={successModal.isOpen}
        title={successModal.title}
        message={successModal.message}
        onClose={() => setSuccessModal({ isOpen: false, title: '', message: '' })}
      />

      {/* FOOTER */}
      <footer className="border-t border-faded-olive/15 bg-white/40 py-8 text-center text-xs text-faded-olive">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>Liverpool Discos &copy; 2026. Todos os direitos reservados.</p>
          <div className="flex gap-4">
            <span className="hover:text-vinyl-black transition cursor-pointer">Termos de Uso</span>
            <span className="hover:text-vinyl-black transition cursor-pointer">Política de Privacidade</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
