import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ShieldCheck, DollarSign, Clock, Loader2 } from 'lucide-react';

interface Customer {
  id: string;
  company_name: string;
}

interface Proposal {
  id: number;
  proposal_number: string;
}

interface Order {
  id: number;
  lead_id?: number;
  customer_id: string;
  proposal_id?: number;
  order_number: string;
  status: string;
  total_amount: number;
  confirmed_at: string;
  customer: Customer;
  proposal?: Proposal;
}

export const Orders: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/orders/');
      setOrders(response.data);
    } catch (err) {
      console.error('Failed to fetch orders', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleUpdateStatus = async (orderId: number, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      await api.put(`/orders/${orderId}/`, { status: nextStatus });
      await fetchOrders();
    } catch (err) {
      console.error('Failed to update order status', err);
      alert('Error updating order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-100">Confirmed Contract Orders</h2>
        <p className="text-sm text-gray-400">View won deals, delivery timelines, and installation status</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading orders registry...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
          <ShieldCheck className="w-12 h-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400 font-semibold text-sm">No confirmed orders found</p>
          <p className="text-gray-600 text-xs mt-1">Accept proposals in the Proposal Builder to generate active orders</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {orders.map((ord) => (
            <div
              key={ord.id}
              className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 hover:border-purple-500/20 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <span className="font-bold text-purple-400 uppercase tracking-wider text-sm">
                    {ord.order_number}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${
                    ord.status === 'Completed' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                    ord.status === 'Installed' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' :
                    ord.status === 'Cancelled' ? 'bg-red-950/20 text-red-400 border-red-500/10' :
                    'bg-blue-950/20 text-blue-400 border-blue-500/10'
                  }`}>
                    {ord.status}
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-bold text-gray-200">{ord.customer.company_name}</h4>
                  <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                    <Clock className="w-3.5 h-3.5" />
                    Confirmed: {new Date(ord.confirmed_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="text-xs text-gray-400 space-y-1">
                  {ord.proposal && (
                    <div>
                      <span className="text-gray-600">Proposal:</span> {ord.proposal.proposal_number}
                    </div>
                  )}
                  <div className="flex items-center gap-1 font-bold text-emerald-400 text-sm mt-2">
                    <DollarSign className="w-4 h-4" />
                    {Number(ord.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Status Update quick buttons */}
              {ord.status !== 'Completed' && ord.status !== 'Cancelled' && (
                <div className="flex gap-2 border-t border-gray-800 mt-4 pt-3 text-[10px] font-bold">
                  {ord.status === 'Confirmed' && (
                    <button
                      disabled={updatingId !== null}
                      onClick={() => handleUpdateStatus(ord.id, 'Processing')}
                      className="w-full py-1.5 bg-gray-800 text-gray-300 hover:bg-purple-600 hover:text-white rounded-lg cursor-pointer text-center transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      {updatingId === ord.id ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      Start Processing
                    </button>
                  )}
                  {ord.status === 'Processing' && (
                    <button
                      disabled={updatingId !== null}
                      onClick={() => handleUpdateStatus(ord.id, 'Installed')}
                      className="w-full py-1.5 bg-gray-800 text-gray-300 hover:bg-purple-600 hover:text-white rounded-lg cursor-pointer text-center transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      {updatingId === ord.id ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      Mark Installed
                    </button>
                  )}
                  {ord.status === 'Installed' && (
                    <button
                      disabled={updatingId !== null}
                      onClick={() => handleUpdateStatus(ord.id, 'Completed')}
                      className="w-full py-1.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-lg cursor-pointer text-center transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      {updatingId === ord.id ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      Complete Project
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
