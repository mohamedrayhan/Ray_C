import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { FileText, Plus, Trash2, ShieldAlert, CheckCircle2, Receipt, Printer, Loader2 } from 'lucide-react';

interface Lead {
  id: number;
  title: string;
}

interface Customer {
  id: string;
  company_name: string;
  address?: string;
  gstin?: string;
}

interface ProposalItem {
  id?: number;
  product_name: string;
  description?: string;
  quantity: number;
  unit_price: number;
  cost_price: number;
  tax_rate: number;
  discount_rate: number;
  total?: number;
}

interface Proposal {
  id: number;
  lead_id?: number;
  customer_id?: string;
  created_by_id: string;
  proposal_number: string;
  version: number;
  status: string;
  total_amount: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  created_at: string;
  lead?: Lead;
  customer?: Customer;
  created_by?: { name: string };
  items: ProposalItem[];
}

export const Proposals: React.FC = () => {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);
  const [isConverting, setIsConverting] = useState(false);

  // Inventory selector states
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [openDropdownIdx, setOpenDropdownIdx] = useState<number | null>(null);

  // Form states
  const [leadId, setLeadId] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [discountAmt, setDiscountAmt] = useState(0);
  const [items, setItems] = useState<ProposalItem[]>([
    { product_name: '', description: '', quantity: 1, unit_price: 0, cost_price: 0, tax_rate: 18, discount_rate: 0 }
  ]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [propsRes, leadsRes, custsRes, invRes] = await Promise.all([
        api.get('/proposals/'),
        api.get('/leads/'),
        api.get('/customers/'),
        api.get('/inventory/')
      ]);
      setProposals(propsRes.data);
      setLeads(leadsRes.data);
      setCustomers(custsRes.data);
      setInventoryItems(invRes.data);
    } catch (err) {
      console.error('Failed to load proposals', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('.inventory-dropdown-container')) {
        setOpenDropdownIdx(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAddItem = () => {
    setItems([...items, { product_name: '', description: '', quantity: 1, unit_price: 0, cost_price: 0, tax_rate: 18, discount_rate: 0 }]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleItemChange = (idx: number, field: keyof ProposalItem, value: any) => {
    setItems(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
  };

  const handleSelectInventoryItem = (idx: number, inv: any) => {
    setItems(prev => {
      const updated = [...prev];
      updated[idx] = {
        ...updated[idx],
        product_name: inv.name,
        unit_price: inv.unit_price,
        cost_price: inv.cost_price
      };
      return updated;
    });
    setOpenDropdownIdx(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        lead_id: leadId ? Number(leadId) : undefined,
        customer_id: customerId || undefined,
        discount_amount: Number(discountAmt),
        items: items.filter(it => it.product_name && it.unit_price > 0)
      };
      await api.post('/proposals/', payload);
      setIsModalOpen(false);
      // Reset
      setLeadId('');
      setCustomerId('');
      setDiscountAmt(0);
      setItems([{ product_name: '', description: '', quantity: 1, unit_price: 0, cost_price: 0, tax_rate: 18, discount_rate: 0 }]);
      fetchData();
    } catch (err) {
      console.error('Failed to create proposal', err);
      alert('Error creating proposal quote.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConvertToOrder = async (proposal: Proposal) => {
    if (!proposal.customer_id) {
      alert('Must associate proposal with a Customer account first to generate Order.');
      return;
    }
    if (window.confirm(`Convert Proposal ${proposal.proposal_number} into a confirmed Active Order?`)) {
      setIsConverting(true);
      try {
        await api.post('/orders/', {
          proposal_id: proposal.id,
          lead_id: proposal.lead_id,
          customer_id: proposal.customer_id
        });
        alert('Order generated successfully! Lead set to Won.');
        fetchData();
        setSelectedProposal(null);
      } catch (err) {
        console.error('Order generation failed', err);
        alert('Error converting proposal to order.');
      } finally {
        setIsConverting(false);
      }
    }
  };

  // Live calculations for header preview in modal
  const calcSubtotal = () => {
    return items.reduce((acc, it) => {
      const sub = it.quantity * it.unit_price;
      const disc = sub * (it.discount_rate / 100);
      return acc + (sub - disc);
    }, 0);
  };

  const calcTax = () => {
    return items.reduce((acc, it) => {
      const sub = it.quantity * it.unit_price;
      const disc = sub * (it.discount_rate / 100);
      const discounted = sub - disc;
      return acc + (discounted * (it.tax_rate / 100));
    }, 0);
  };

  const calcGrandTotal = () => {
    return calcSubtotal() + calcTax() - discountAmt;
  };

  // Profit Margin Check (internal audit tool)
  const getMarginWarning = () => {
    let hasWarning = false;
    items.forEach((it) => {
      if (it.unit_price > 0 && it.cost_price > 0) {
        const profit = it.unit_price - it.cost_price;
        const margin = (profit / it.unit_price) * 100;
        if (margin < 10) hasWarning = true; // Warn if margin is under 10%
      }
    });
    return hasWarning;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-100">Proposal Builder</h2>
          <p className="text-sm text-gray-400">Generate, customize, and revise client quotes & pricing contracts</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-lg shadow-purple-500/10"
        >
          <Plus className="w-4 h-4" />
          Create Proposal
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500 print:hidden">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading proposal sheets...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* List registry */}
          <div className="xl:col-span-2 space-y-4 print:hidden">
            <h3 className="text-lg font-bold text-gray-200">Quotations Registry</h3>
            {proposals.length === 0 ? (
              <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
                <FileText className="w-12 h-12 text-gray-700 mx-auto mb-3" />
                <p className="text-gray-400 font-semibold text-sm">No proposals drafted yet</p>
                <p className="text-gray-600 text-xs mt-1">Select Create Proposal to draft product quotes</p>
              </div>
            ) : (
              <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm text-gray-300">
                  <thead className="bg-[#0d0e12]/60 border-b border-gray-800 text-xs font-semibold text-gray-400 uppercase">
                    <tr>
                      <th className="p-4">Serial Number</th>
                      <th className="p-4">Client / Company</th>
                      <th className="p-4">Grand Total</th>
                      <th className="p-4">Status & Rev</th>
                      <th className="p-4">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/60">
                    {proposals.map((pr) => (
                      <tr key={pr.id} className="hover:bg-gray-800/30 transition-colors">
                        <td className="p-4 font-semibold text-gray-200">
                          {pr.proposal_number}
                        </td>
                        <td className="p-4 text-xs">
                          <div>{pr.customer?.company_name || 'Individual Lead'}</div>
                          <div className="text-gray-500 mt-0.5">{pr.lead?.title || 'Standalone proposal'}</div>
                        </td>
                        <td className="p-4 font-bold text-emerald-400">
                          INR {Number(pr.grand_total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-4 text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                              pr.status === 'Accepted' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                              pr.status === 'Revised' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' :
                              pr.status === 'Rejected' ? 'bg-red-950/20 text-red-400 border-red-500/10' :
                              'bg-blue-950/20 text-blue-400 border-blue-500/10'
                            }`}>
                              {pr.status}
                            </span>
                            <span className="text-gray-500">v{pr.version}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => setSelectedProposal(pr)}
                            className="p-1.5 bg-gray-800 hover:bg-purple-900/40 text-gray-400 hover:text-purple-400 border border-gray-700 rounded-lg cursor-pointer transition-all"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Proposal Preview Detail Card */}
          <div className="bg-[#16171d] border border-gray-800 rounded-2xl p-6 h-fit space-y-6 print:w-full print:bg-white print:text-black print:border-none print:p-0">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3 print:hidden">
              <h3 className="text-lg font-bold text-gray-200 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-purple-400" />
                Quotation Preview
              </h3>
              {selectedProposal && (
                <button
                  onClick={handlePrint}
                  className="p-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-gray-200 border border-gray-700 rounded-lg cursor-pointer transition-all"
                  title="Print Proposal"
                >
                  <Printer className="w-4 h-4" />
                </button>
              )}
            </div>

            {selectedProposal ? (
              <div className="space-y-6 text-sm text-gray-300 print:text-black">
                {/* Invoice Header */}
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-xl font-bold text-white print:text-black">RAY-C SECURITY SOLUTIONS</h2>
                    <p className="text-xs text-gray-500">CCTV & Access Control Integrators</p>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-purple-400 print:text-black uppercase tracking-wider">{selectedProposal.proposal_number}</div>
                    <div className="text-gray-500">Version {selectedProposal.version}</div>
                    <div className="text-gray-500">{new Date(selectedProposal.created_at).toLocaleDateString()}</div>
                  </div>
                </div>

                {/* Bill To */}
                <div className="border-t border-b border-gray-800/60 py-3 grid grid-cols-2 gap-4 text-xs print:border-black/20">
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Client Billing Address</span>
                    <span className="font-semibold text-gray-200 print:text-black">{selectedProposal.customer?.company_name || 'Individual Lead'}</span>
                    <p className="text-gray-400 mt-1">{selectedProposal.customer?.address || 'Not Registered'}</p>
                    <p className="text-gray-500 mt-0.5">GSTIN: {selectedProposal.customer?.gstin || 'None'}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Linked Opportunity</span>
                    <span className="font-semibold text-gray-200 print:text-black">{selectedProposal.lead?.title || 'Direct Quote'}</span>
                  </div>
                </div>

                {/* Items list */}
                <div className="space-y-3">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">Product Quotation List</span>
                  <div className="divide-y divide-gray-800/40 space-y-2.5 print:divide-black/10">
                    {selectedProposal.items.map((it) => (
                      <div key={it.id} className="pt-2 text-xs flex justify-between">
                        <div>
                          <div className="font-semibold text-gray-200 print:text-black">{it.product_name}</div>
                          {it.description && <div className="text-[10px] text-gray-500">{it.description}</div>}
                          <div className="text-[10px] text-gray-400 mt-0.5">
                            {it.quantity} x INR {Number(it.unit_price).toLocaleString()} ({it.tax_rate}% GST)
                          </div>
                        </div>
                        <div className="font-bold text-gray-300 print:text-black text-right self-center">
                          INR {Number(it.total).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals Summary */}
                <div className="border-t border-gray-800 pt-3 text-xs space-y-1.5 print:border-black/20">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Subtotal (before tax)</span>
                    <span>INR {Number(selectedProposal.total_amount).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">CGST/SGST Tax (18% equivalent)</span>
                    <span>INR {Number(selectedProposal.tax_amount).toLocaleString()}</span>
                  </div>
                  {selectedProposal.discount_amount > 0 && (
                    <div className="flex justify-between text-red-400">
                      <span>Applied Rebate Discount</span>
                      <span>- INR {Number(selectedProposal.discount_amount).toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-emerald-400 print:text-black pt-2 border-t border-gray-800/40 print:border-black/10">
                    <span>Grand Total</span>
                    <span>INR {Number(selectedProposal.grand_total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>

                {/* Actions */}
                {selectedProposal.status !== 'Accepted' && (
                  <div className="flex gap-3 border-t border-gray-800 pt-4 print:hidden">
                    <button
                      onClick={() => handleConvertToOrder(selectedProposal)}
                      disabled={isConverting}
                      className="w-full flex justify-center items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-lg shadow-emerald-500/10 disabled:opacity-50"
                    >
                      {isConverting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Converting...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Convert to Won Order
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-600 print:hidden">
                <Receipt className="w-10 h-10 text-gray-800 mx-auto mb-2" />
                <span className="text-xs">Select a proposal sheet from the registry table to inspect pricing, tax structures, margins, and print bills.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-3xl bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 overflow-y-auto max-h-[90vh]">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-purple-400" />
              Draft Sales Proposal
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Linked Lead</label>
                  <select
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="">-- Direct Proposal --</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Linked Customer</label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="">-- Direct Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.company_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Line Items List */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-gray-400 uppercase">Proposal Line Items</span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-2.5 py-1 bg-purple-950/40 text-purple-400 border border-purple-500/10 hover:bg-purple-600 hover:text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Add Product / Line
                  </button>
                </div>

                <div className="space-y-3 pr-1">
                  {items.map((item, idx) => (
                    <div key={idx} className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                      <div className="md:col-span-2 inventory-dropdown-container relative">
                        <label className="block text-[10px] text-gray-500 mb-1">Product Model / Name</label>
                        <input
                          type="text"
                          required
                          placeholder="Search inventory item..."
                          value={item.product_name}
                          onChange={(e) => {
                            handleItemChange(idx, 'product_name', e.target.value);
                            setOpenDropdownIdx(idx);
                            // Auto-fill price if exact match
                            const matched = inventoryItems.find(inv => inv.name.toLowerCase() === e.target.value.toLowerCase());
                            if (matched) {
                              handleSelectInventoryItem(idx, matched);
                            }
                          }}
                          onFocus={() => setOpenDropdownIdx(idx)}
                          className="w-full p-1.5 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none text-gray-200"
                        />
                        
                        {openDropdownIdx === idx && (
                          <div className="absolute z-10 w-full mt-1 bg-[#16171d] border border-gray-800 rounded-lg max-h-36 overflow-y-auto shadow-2xl">
                            {inventoryItems.filter(inv =>
                              inv.name.toLowerCase().includes(item.product_name.toLowerCase()) ||
                              inv.sku.toLowerCase().includes(item.product_name.toLowerCase())
                            ).length === 0 ? (
                              <div className="p-2 text-[10px] text-gray-500 text-center">No items found</div>
                            ) : (
                              inventoryItems
                                .filter(inv =>
                                  inv.name.toLowerCase().includes(item.product_name.toLowerCase()) ||
                                  inv.sku.toLowerCase().includes(item.product_name.toLowerCase())
                                )
                                .map((inv) => (
                                  <div
                                    key={inv.id}
                                    onMouseDown={() => {
                                      handleSelectInventoryItem(idx, inv);
                                    }}
                                    className="p-2 text-[11px] text-gray-300 hover:bg-purple-600 hover:text-white cursor-pointer transition-colors"
                                  >
                                    {inv.name} ({inv.sku}) - INR {inv.unit_price}
                                  </div>
                                ))
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-1">Qty</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={item.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', Number(e.target.value))}
                          className="w-full p-1.5 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none text-gray-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-1">Unit Price (INR)</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={item.unit_price}
                          onChange={(e) => handleItemChange(idx, 'unit_price', Number(e.target.value))}
                          className="w-full p-1.5 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none text-gray-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-500 mb-1">Cost Price (INR)</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={item.cost_price}
                          onChange={(e) => handleItemChange(idx, 'cost_price', Number(e.target.value))}
                          className="w-full p-1.5 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none text-gray-200"
                        />
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <div className="w-full">
                          <label className="block text-[10px] text-gray-500 mb-1">Tax rate (%)</label>
                          <input
                            type="number"
                            value={item.tax_rate}
                            onChange={(e) => handleItemChange(idx, 'tax_rate', Number(e.target.value))}
                            className="w-full p-1.5 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none text-gray-200"
                          />
                        </div>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1.5 bg-red-950/20 text-red-400 border border-red-500/10 hover:bg-red-600 hover:text-white rounded-lg cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Profit Margin Alert Warning */}
              {getMarginWarning() && (
                <div className="p-3 bg-amber-950/20 border border-amber-500/20 text-amber-400 rounded-xl text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Margin Warning: One or more line items have profit margins below 10% compared to cost price.</span>
                </div>
              )}

              {/* Footer Total Summary Preview */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-[#0d0e12] border border-gray-800 rounded-xl text-xs">
                <div>
                  <span className="text-gray-500 uppercase block text-[10px] font-bold">Subtotal</span>
                  INR {calcSubtotal().toLocaleString()}
                </div>
                <div>
                  <span className="text-gray-500 uppercase block text-[10px] font-bold">Tax Total (GST)</span>
                  INR {calcTax().toLocaleString()}
                </div>
                <div>
                  <label className="block text-[10px] text-gray-500 mb-0.5 font-bold uppercase">Flat Rebate/Discount</label>
                  <input
                    type="number"
                    value={discountAmt}
                    onChange={(e) => setDiscountAmt(Number(e.target.value))}
                    className="p-1 bg-[#16171d] border border-gray-800 rounded text-xs outline-none text-gray-200 w-24"
                  />
                </div>
                <div>
                  <span className="text-emerald-400 uppercase block text-[10px] font-bold">Grand Total</span>
                  <span className="font-bold text-emerald-400">INR {calcGrandTotal().toLocaleString()}</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-sm font-semibold cursor-pointer shadow-lg shadow-purple-500/10 flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating Quote...
                    </>
                  ) : (
                    'Confirm Proposal'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
