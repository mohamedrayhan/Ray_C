import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  TrendingUp,
  UserCheck,
  AlertCircle,
  Clock,
  Activity,
  Layers,
  BadgeAlert,
  Loader2,
  ShieldAlert
} from 'lucide-react';

interface MonthlyRevenueItem {
  month: string;
  total: number;
}

interface DashboardAnalytics {
  conversion_rate: number;
  total_leads: number;
  won_orders: number;
  total_proposals: number;
  monthly_revenue: MonthlyRevenueItem[];
  ticket_distribution: Record<string, number>;
  low_stock_count: number;
}

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const currentRole = typeof user?.role === 'string' ? user.role : user?.role?.name || 'Admin';

  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/reports/dashboard/');
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to load dashboard metrics', err);
    } finally {
      setIsLoading(false);
    }
  };

  const renderRevenueChart = () => {
    if (!analytics || !analytics.monthly_revenue || analytics.monthly_revenue.length === 0) {
      return (
        <div className="h-48 flex items-center justify-center text-gray-600 text-xs italic">
          No revenue transactions recorded yet.
        </div>
      );
    }

    const data = analytics.monthly_revenue;
    const maxVal = Math.max(...data.map(d => d.total), 1000);
    const chartHeight = 120;

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center text-xs text-gray-500">
          <span>Month-on-Month Revenue Summary</span>
          <span className="font-bold text-emerald-400">Total: ₹{data.reduce((s, d) => s + d.total, 0).toLocaleString('en-IN')}</span>
        </div>

        <div className="relative pt-6">
          <div className="flex items-end justify-between h-32 gap-4 pr-2">
            {data.map((d, idx) => {
              const barHeight = (d.total / maxVal) * chartHeight;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center group relative">
                  {/* Tooltip */}
                  <div className="absolute -top-8 bg-[#0d0e12] border border-gray-800 px-2 py-1 rounded text-[10px] text-gray-200 font-bold opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none shadow-xl">
                    ₹{d.total.toLocaleString('en-IN')}
                  </div>
                  {/* Bar */}
                  <div
                    style={{ height: `${Math.max(barHeight, 6)}px` }}
                    className="w-full bg-gradient-to-t from-purple-700/80 to-purple-500 rounded-t-lg transition-all duration-500 group-hover:from-purple-500 group-hover:to-purple-400 cursor-pointer shadow-lg shadow-purple-500/10"
                  />
                  {/* Label */}
                  <span className="text-[10px] text-gray-500 mt-2 truncate w-full text-center font-semibold">
                    {d.month.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderFunnelChart = () => {
    if (!analytics) return null;
    const leads = analytics.total_leads;
    const proposals = analytics.total_proposals;
    const orders = analytics.won_orders;

    const items = [
      { label: 'Total Leads Logged', count: leads, pct: 100 },
      { label: 'Proposals Drafted', count: proposals, pct: leads > 0 ? Math.round((proposals / leads) * 100) : 0 },
      { label: 'Won Sales Orders', count: orders, pct: leads > 0 ? Math.round((orders / leads) * 100) : 0 }
    ];

    return (
      <div className="space-y-4">
        {items.map((it, idx) => (
          <div key={idx} className="relative">
            <div className="flex justify-between items-center text-xs mb-1.5 font-bold">
              <span className="text-gray-400">{it.label}</span>
              <span className="text-gray-200">{it.count} ({it.pct}%)</span>
            </div>
            <div className="w-full bg-[#0d0e12] border border-gray-800 rounded-full h-3 overflow-hidden">
              <div
                style={{ width: `${it.pct}%` }}
                className={`h-full rounded-full bg-gradient-to-r ${
                  idx === 0 ? 'from-blue-600 to-blue-400' :
                  idx === 1 ? 'from-purple-600 to-purple-400' :
                  'from-emerald-600 to-emerald-400'
                }`}
              />
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderAdminDashboard = () => (
    <div className="space-y-6">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#16171d] border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-purple-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-gray-400">YTD Revenue</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-gray-100">
            ₹{analytics?.monthly_revenue?.reduce((s, m) => s + m.total, 0).toLocaleString('en-IN') || '0'}
          </div>
          <div className="text-[10px] text-gray-500 mt-2 font-medium">Aggregated across catalog sales</div>
        </div>

        <div className="bg-[#16171d] border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-blue-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-gray-400">Total Leads</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-gray-100">{analytics?.total_leads || 0}</div>
          <div className="text-[10px] text-gray-500 mt-2 font-medium">Acquisition pipeline conversion funnel</div>
        </div>

        <div className="bg-[#16171d] border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-amber-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-gray-400">Complaints Status</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-gray-100">
            {analytics?.ticket_distribution?.['Open'] || 0}
          </div>
          <div className="text-[10px] text-amber-400 mt-2 font-medium flex items-center gap-1">
            <span>{analytics?.ticket_distribution?.['Assigned'] || 0} currently dispatched engineer tickets</span>
          </div>
        </div>

        <div className="bg-[#16171d] border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-emerald-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-gray-400">Conversion Rate</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-400">{analytics?.conversion_rate || 0}%</div>
          <div className="text-[10px] text-gray-500 mt-2 font-medium">Leads converted to won sales orders</div>
        </div>
      </div>

      {/* Analytics & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#16171d] border border-gray-800 p-6 rounded-2xl">
          <h3 className="text-sm font-bold mb-4 text-gray-200 flex items-center gap-2 uppercase tracking-wider text-[11px]">
            <Activity className="w-5 h-5 text-purple-400" />
            Sales Funnel analytics
          </h3>
          {renderFunnelChart()}
        </div>

        <div className="bg-[#16171d] border border-gray-800 p-6 rounded-2xl">
          <h3 className="text-sm font-bold mb-4 text-gray-200 flex items-center gap-2 uppercase tracking-wider text-[11px]">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            Revenue Growth
          </h3>
          {renderRevenueChart()}
        </div>

        <div className="bg-[#16171d] border border-gray-800 p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold mb-4 text-gray-200 flex items-center gap-2 uppercase tracking-wider text-[11px]">
              <BadgeAlert className="w-5 h-5 text-red-400" />
              Critical Alerts
            </h3>
            <ul className="space-y-4">
              {analytics && analytics.low_stock_count > 0 ? (
                <li className="flex items-start gap-3 p-3 bg-red-950/20 border border-red-500/15 rounded-xl text-xs">
                  <ShieldAlert className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-red-300">Inventory Alert ({analytics.low_stock_count} items)</p>
                    <p className="text-[10px] text-gray-500">One or more items are below safety reorder threshold.</p>
                  </div>
                </li>
              ) : (
                <li className="flex items-start gap-3 p-3 bg-green-950/15 border border-green-500/10 rounded-xl text-xs text-green-400">
                  <Activity className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Warehouse Stock Levels Healthy</p>
                    <p className="text-[10px] text-gray-500">All hardware counts are above reorder limits.</p>
                  </div>
                </li>
              )}
              
              <li className="flex items-start gap-3 p-3 bg-[#0d0e12] border border-gray-800 rounded-xl text-xs">
                <Clock className="w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-gray-400">Routine Checkup</p>
                  <p className="text-[10px] text-gray-600">Review open support complaints queue.</p>
                </div>
              </li>
            </ul>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">System Monitoring Status:</span>
              <span className="font-bold text-purple-400 flex items-center gap-1">Online</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const getRoleType = (role: string): 'Admin' | 'Sales' | 'Service' => {
    const r = role.toLowerCase();
    if (r.includes('admin') || r.includes('manager') || r.includes('account')) {
      return 'Admin';
    }
    if (r.includes('sales') || r.includes('support') || r.includes('dealer')) {
      return 'Sales';
    }
    return 'Service';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-800/80">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-100 capitalize">
            {currentRole} Dashboard
          </h1>
          <p className="text-sm text-gray-500 mt-1">Welcome back, {user?.name || 'User'}</p>
        </div>
        <div className="flex items-center gap-2 bg-[#16171d] border border-gray-800 p-1.5 rounded-xl">
          <span className="text-xs font-semibold text-gray-500 px-3 uppercase text-[10px]">Quick Role Filter</span>
          <div className="flex gap-1">
            {[
              { label: 'Admin', role: 'Admin' },
              { label: 'Sales', role: 'Sales Executive' },
              { label: 'Service', role: 'Service Engineer' }
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  if (user) {
                    Object.defineProperty(user, 'role', { value: item.role, writable: true });
                    window.location.reload();
                  }
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                  getRoleType(currentRole) === item.label ? 'bg-purple-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-8 h-8 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Compiling business intelligence report...</span>
        </div>
      ) : (
        renderAdminDashboard()
      )}
    </div>
  );
};
