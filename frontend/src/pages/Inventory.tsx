import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Boxes,
  PlusCircle,
  FileText,
  Search,
  Loader2,
  AlertTriangle,
  History,
  TrendingDown,
  TrendingUp,
  CheckCircle2,
  X
} from 'lucide-react';

interface InventoryItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  stock_level: number;
  reorder_threshold: number;
  unit_price: number;
}

interface StockMovement {
  id: number;
  item_id: number;
  quantity: number;
  movement_type: string;
  reference_id?: string;
  notes?: string;
  created_at: string;
  item?: InventoryItem;
}

interface PurchaseRequisition {
  id: number;
  item_id: number;
  quantity: number;
  status: string;
  requested_by_id?: string;
  created_at: string;
  updated_at: string;
  item?: InventoryItem;
  requested_by?: {
    name: string;
  };
}

export const Inventory: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'ledger' | 'requisitions'>('catalog');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [requisitions, setRequisitions] = useState<PurchaseRequisition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { user } = useAuth();
  const roleName = typeof user?.role === 'string' ? user.role : user?.role?.name;
  const userRole = roleName || 'Technician';
  const isManagerOrAdmin = ['Admin', 'Manager', 'Accounts'].includes(userRole);

  // Search & Filter
  const [catalogSearch, setCatalogSearch] = useState('');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [reqSearch, setReqSearch] = useState('');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [isReqModalOpen, setIsReqModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Form: Create Item
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Camera');
  const [newStock, setNewStock] = useState(0);
  const [newThreshold, setNewThreshold] = useState(5);
  const [newPrice, setNewPrice] = useState(0.0);
  const [newCostPrice, setNewCostPrice] = useState(0.0);

  // Form: Adjust Stock
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustType, setAdjustType] = useState('Manual Adjustment');
  const [adjustDirection, setAdjustDirection] = useState<'in' | 'out'>('in');

  // Form: Purchase Requisition
  const [reqQty, setReqQty] = useState(1);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [itemsRes, movementsRes, reqsRes] = await Promise.all([
        api.get('/inventory/'),
        api.get('/inventory/movements/'),
        api.get('/inventory/requisitions/')
      ]);
      setItems(itemsRes.data);
      setMovements(movementsRes.data);
      setRequisitions(reqsRes.data);
    } catch (err) {
      console.error('Failed to load inventory details', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.post('/inventory/', {
        sku: newSku,
        name: newName,
        category: newCategory,
        stock_level: Number(newStock),
        reorder_threshold: Number(newThreshold),
        unit_price: Number(newPrice),
        cost_price: Number(newCostPrice)
      });
      alert('Inventory item registered successfully!');
      setIsCreateModalOpen(false);
      
      // Reset
      setNewSku('');
      setNewName('');
      setNewCategory('Camera');
      setNewStock(0);
      setNewThreshold(5);
      setNewPrice(0.0);
      setNewCostPrice(0.0);

      fetchData();
    } catch (err) {
      console.error('Failed to create inventory item', err);
      alert('Error registering inventory item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || adjustQty <= 0) return;
    setIsSubmitting(true);
    const finalQty = adjustDirection === 'in' ? adjustQty : -adjustQty;
    try {
      await api.post('/inventory/adjust/', {
        item_id: selectedItem.id,
        quantity: finalQty,
        movement_type: adjustType,
        notes: adjustNotes || undefined
      });
      alert('Stock adjustment recorded successfully!');
      setIsAdjustModalOpen(false);
      setAdjustQty(0);
      setAdjustNotes('');
      setAdjustType('Manual Adjustment');
      setSelectedItem(null);
      fetchData();
    } catch (err) {
      console.error('Failed to adjust stock level', err);
      alert('Error adjusting stock. Verify you have sufficient inventory.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || reqQty <= 0) return;
    setIsSubmitting(true);
    try {
      await api.post('/inventory/requisitions/', {
        item_id: selectedItem.id,
        quantity: Number(reqQty)
      });
      alert('Purchase requisition filed successfully!');
      setIsReqModalOpen(false);
      setReqQty(1);
      setSelectedItem(null);
      fetchData();
    } catch (err) {
      console.error('Failed to file requisition', err);
      alert('Error filing purchase order requisition.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApproveReq = async (reqId: number) => {
    if (!window.confirm('Are you sure you want to approve this purchase requisition?')) return;
    try {
      await api.put(`/inventory/requisitions/${reqId}/approve/`);
      alert('Purchase requisition Approved!');
      fetchData();
    } catch (err) {
      console.error('Failed to approve requisition', err);
      alert('Error approving requisition.');
    }
  };

  const handleCompleteReq = async (reqId: number) => {
    if (!window.confirm('Mark requisition as completed? This will add quantity to inventory levels.')) return;
    try {
      await api.put(`/inventory/requisitions/${reqId}/complete/`);
      alert('Purchase requisition completed and stock loaded!');
      fetchData();
    } catch (err) {
      console.error('Failed to complete requisition', err);
      alert('Error completing requisition.');
    }
  };

  const filteredItems = items.filter(it =>
    it.sku.toLowerCase().includes(catalogSearch.toLowerCase()) ||
    it.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
    it.category.toLowerCase().includes(catalogSearch.toLowerCase())
  );

  const filteredMovements = movements.filter(m =>
    m.item?.name.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
    m.movement_type.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
    (m.reference_id && m.reference_id.toLowerCase().includes(ledgerSearch.toLowerCase()))
  );

  const filteredReqs = requisitions.filter(r =>
    r.item?.name.toLowerCase().includes(reqSearch.toLowerCase()) ||
    r.status.toLowerCase().includes(reqSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-100">Inventory & Purchasing</h2>
          <p className="text-sm text-gray-400">Manage surveillance components stock directory, log movements, and requisition replenishment buy orders.</p>
        </div>
        {isManagerOrAdmin && (
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-purple-500/10"
          >
            <PlusCircle className="w-4.5 h-4.5" />
            Add Stock Item
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-800 gap-6">
        <button
          onClick={() => setActiveTab('catalog')}
          className={`pb-3 text-sm font-bold border-b-2 px-1 cursor-pointer transition-colors ${
            activeTab === 'catalog'
              ? 'border-purple-500 text-purple-400'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Stock Catalog ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 text-sm font-bold border-b-2 px-1 cursor-pointer transition-colors ${
            activeTab === 'ledger'
              ? 'border-purple-500 text-purple-400'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Movement Ledger
        </button>
        <button
          onClick={() => setActiveTab('requisitions')}
          className={`pb-3 text-sm font-bold border-b-2 px-1 cursor-pointer transition-colors ${
            activeTab === 'requisitions'
              ? 'border-purple-500 text-purple-400'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Requisitions ({requisitions.length})
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading warehouse details...</span>
        </div>
      ) : activeTab === 'catalog' ? (
        // CATALOG TAB
        <div className="space-y-4">
          <div className="flex items-center bg-[#16171d] border border-gray-800 px-3.5 py-2.5 rounded-xl gap-2 max-w-md">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search SKU or item name..."
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              className="w-full bg-transparent outline-none text-xs text-gray-200 placeholder:text-gray-600"
            />
          </div>

          {filteredItems.length === 0 ? (
            <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
              <Boxes className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400 font-semibold text-sm">No items in warehouse catalog</p>
              <p className="text-gray-600 text-xs mt-1">Register components or hardware to initiate tracking</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredItems.map((it) => {
                const isLowStock = it.stock_level <= it.reorder_threshold;
                return (
                  <div
                    key={it.id}
                    className={`bg-[#16171d] border rounded-2xl p-5 hover:border-purple-500/20 transition-all flex flex-col justify-between ${
                      isLowStock ? 'border-red-500/20 shadow-lg shadow-red-500/5' : 'border-gray-800'
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block">{it.sku}</span>
                          <h4 className="text-sm font-bold text-gray-200 mt-0.5">{it.name}</h4>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[9px] font-semibold bg-[#0d0e12] border border-gray-800 text-gray-400">
                          {it.category}
                        </span>
                      </div>

                      {/* Stock level indicators */}
                      <div className="grid grid-cols-3 gap-3 border-t border-b border-gray-800/60 py-3.5">
                        <div>
                          <span className="text-[9px] text-gray-600 uppercase font-bold block">Current Stock</span>
                          <span className={`text-sm font-extrabold flex items-center gap-1.5 mt-0.5 ${
                            isLowStock ? 'text-red-400' : 'text-green-400'
                          }`}>
                            {it.stock_level}
                            {isLowStock && <AlertTriangle className="w-4 h-4 text-red-500" />}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] text-gray-600 uppercase font-bold block">Cost Price (CP)</span>
                          <span className="text-sm font-bold text-gray-400 mt-0.5 flex items-center">
                            ₹{(it as any).cost_price?.toLocaleString('en-IN') || 0}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] text-gray-600 uppercase font-bold block">Unit Price (UP)</span>
                          <span className="text-sm font-bold text-gray-200 mt-0.5 flex items-center">
                            ₹{it.unit_price.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      {isLowStock && (
                        <div className="p-2 bg-red-950/15 border border-red-500/10 rounded-xl flex items-center gap-2 text-[10px] text-red-400 font-semibold">
                          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                          <span>Reorder Warning (Threshold: {it.reorder_threshold})</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 border-t border-gray-800 mt-4 pt-3.5">
                      <button
                        onClick={() => {
                          setSelectedItem(it);
                          setIsAdjustModalOpen(true);
                        }}
                        className="w-full py-2 bg-purple-950/20 hover:bg-purple-600 text-purple-400 hover:text-white border border-purple-500/10 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex justify-center items-center gap-1"
                      >
                        Adjust Stock
                      </button>
                      {isLowStock && (
                        <button
                          onClick={() => {
                            setSelectedItem(it);
                            setIsReqModalOpen(true);
                          }}
                          className="w-full py-2 bg-red-950/20 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/10 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex justify-center items-center gap-1"
                        >
                          Request PO
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'ledger' ? (
        // MOVEMENT LEDGER TAB
        <div className="space-y-4">
          <div className="flex items-center bg-[#16171d] border border-gray-800 px-3.5 py-2.5 rounded-xl gap-2 max-w-md">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search movements ledger..."
              value={ledgerSearch}
              onChange={(e) => setLedgerSearch(e.target.value)}
              className="w-full bg-transparent outline-none text-xs text-gray-200 placeholder:text-gray-600"
            />
          </div>

          {filteredMovements.length === 0 ? (
            <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
              <History className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400 font-semibold text-sm">No stock movements logged</p>
              <p className="text-gray-600 text-xs mt-1">Manual adjustments or project purchases will log history here</p>
            </div>
          ) : (
            <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-800 bg-[#0d0e12]/60 text-gray-500 text-[10px] font-bold uppercase tracking-wider">
                      <th className="p-4">Date</th>
                      <th className="p-4">Item Details</th>
                      <th className="p-4">Movement Type</th>
                      <th className="p-4">Quantity</th>
                      <th className="p-4">Reference</th>
                      <th className="p-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/55 text-xs text-gray-300">
                    {filteredMovements.map((move) => {
                      const isAddition = move.quantity >= 0;
                      return (
                        <tr key={move.id} className="hover:bg-gray-800/10">
                          <td className="p-4 text-gray-500">
                            {new Date(move.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="p-4 space-y-0.5">
                            <span className="font-bold text-gray-200 block">{move.item?.name}</span>
                            <span className="text-[10px] text-gray-500">{move.item?.sku}</span>
                          </td>
                          <td className="p-4 text-gray-400">{move.movement_type}</td>
                          <td className="p-4 font-extrabold">
                            <span className={`flex items-center gap-1 ${
                              isAddition ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {isAddition ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                              {isAddition ? `+${move.quantity}` : move.quantity}
                            </span>
                          </td>
                          <td className="p-4 text-purple-400 font-bold">{move.reference_id || 'N/A'}</td>
                          <td className="p-4 text-gray-500 italic max-w-xs truncate">{move.notes || 'None'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        // REQUISITIONS TAB
        <div className="space-y-4">
          <div className="flex items-center bg-[#16171d] border border-gray-800 px-3.5 py-2.5 rounded-xl gap-2 max-w-md">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search requisitions..."
              value={reqSearch}
              onChange={(e) => setReqSearch(e.target.value)}
              className="w-full bg-transparent outline-none text-xs text-gray-200 placeholder:text-gray-600"
            />
          </div>

          {filteredReqs.length === 0 ? (
            <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
              <FileText className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400 font-semibold text-sm">No purchase requisitions filed</p>
              <p className="text-gray-600 text-xs mt-1">Submit PO buy orders on low-threshold items to restock</p>
            </div>
          ) : (
            <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-800 bg-[#0d0e12]/60 text-gray-500 text-[10px] font-bold uppercase tracking-wider">
                      <th className="p-4">Item Requested</th>
                      <th className="p-4">Qty</th>
                      <th className="p-4">Est. Cost (INR)</th>
                      <th className="p-4">Requester</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/55 text-xs text-gray-300">
                    {filteredReqs.map((req) => (
                      <tr key={req.id} className="hover:bg-gray-800/10">
                        <td className="p-4 space-y-0.5">
                          <span className="font-bold text-gray-200 block">{req.item?.name}</span>
                          <span className="text-[10px] text-gray-500">{req.item?.sku}</span>
                        </td>
                        <td className="p-4 font-bold text-gray-200">{req.quantity}</td>
                        <td className="p-4 font-bold text-gray-400">
                          ₹{((req.item?.unit_price || 0) * req.quantity * 0.7).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 text-gray-400">{req.requested_by?.name || 'Staff'}</td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                            req.status === 'Completed' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                            req.status === 'Approved' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' :
                            req.status === 'Cancelled' ? 'bg-gray-900/60 text-gray-400 border-gray-800' :
                            'bg-blue-950/20 text-blue-400 border-blue-500/10'
                          }`}>
                            {req.status}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex gap-2">
                            {isManagerOrAdmin && req.status === 'Requested' && (
                              <button
                                onClick={() => handleApproveReq(req.id)}
                                className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-semibold cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {isManagerOrAdmin && req.status === 'Approved' && (
                              <button
                                onClick={() => handleCompleteReq(req.id)}
                                className="px-2.5 py-1 bg-green-600 hover:bg-green-500 text-white rounded-lg font-semibold cursor-pointer"
                              >
                                Mark Received
                              </button>
                            )}
                            {req.status === 'Completed' && (
                              <span className="text-gray-500 flex items-center gap-1 italic">
                                <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                                Stock Loaded
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CREATE ITEM MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Boxes className="w-5 h-5 text-purple-400" />
                Register Stock Item
              </h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-500 hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold">SKU Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CAM-IP-5MP"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-300"
                  >
                    <option value="Camera">Camera</option>
                    <option value="NVR">NVR</option>
                    <option value="Storage">Storage</option>
                    <option value="Cable">Cable</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Component Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CP-Plus 5MP IP Camera"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                />
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold text-[10px]">Init Stock</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(Number(e.target.value))}
                    className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold text-[10px]">Threshold</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newThreshold}
                    onChange={(e) => setNewThreshold(Number(e.target.value))}
                    className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold text-[10px]">Cost (CP)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newCostPrice}
                    onChange={(e) => setNewCostPrice(Number(e.target.value))}
                    className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold text-[10px]">Price (UP)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(Number(e.target.value))}
                    className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                  />
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-gray-400 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Register Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADJUST STOCK LEVEL MODAL */}
      {isAdjustModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <History className="w-5 h-5 text-purple-400" />
                Adjust Stock Quantity
              </h3>
              <button onClick={() => {
                setIsAdjustModalOpen(false);
                setSelectedItem(null);
              }} className="text-gray-500 hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Item Name</label>
                <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl text-gray-400 space-y-1">
                  <p className="font-bold text-gray-300">{selectedItem.name}</p>
                  <p className="text-[10px]">SKU: {selectedItem.sku} | Available Stock: {selectedItem.stock_level}</p>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Adjustment Direction</label>
                <div className="grid grid-cols-2 gap-2 bg-[#0d0e12] p-1 border border-gray-800 rounded-xl mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustDirection('in');
                      setAdjustType('Stock In');
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      adjustDirection === 'in'
                        ? 'bg-purple-600 text-white'
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Add Stock (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustDirection('out');
                      setAdjustType('Manual Stock-out');
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      adjustDirection === 'out'
                        ? 'bg-purple-600 text-white'
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Reduce Stock (-)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="e.g. 5"
                    value={adjustQty || ''}
                    onChange={(e) => setAdjustQty(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1.5 uppercase font-bold">Adjustment Type</label>
                  <select
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-300"
                  >
                    <option value="Manual Adjustment">Manual Adjustment</option>
                    <option value="Stock In">Stock In</option>
                    <option value="Project Allocation">Project Allocation</option>
                    <option value="Ticket Repair">Ticket Repair</option>
                    <option value="Write-off">Write-off</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Reason / Notes</label>
                <textarea
                  rows={3}
                  placeholder="Reason for stock level changes..."
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdjustModalOpen(false);
                    setSelectedItem(null);
                  }}
                  className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-gray-400 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || adjustQty === 0}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Confirm Adjust
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE REQUISITION MODAL */}
      {isReqModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-400" />
                Purchase Requisition Request
              </h3>
              <button onClick={() => {
                setIsReqModalOpen(false);
                setSelectedItem(null);
              }} className="text-gray-500 hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReqSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Item Details</label>
                <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl text-gray-400">
                  <p className="font-bold text-gray-300">{selectedItem.name}</p>
                  <p className="text-[10px] mt-0.5">SKU: {selectedItem.sku} | Threshold: {selectedItem.reorder_threshold}</p>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Reorder Quantity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={reqQty}
                  onChange={(e) => setReqQty(Number(e.target.value))}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsReqModalOpen(false);
                    setSelectedItem(null);
                  }}
                  className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-gray-400 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || reqQty <= 0}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Requisition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
