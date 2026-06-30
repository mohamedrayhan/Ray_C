import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Wrench, 
  ShieldAlert, 
  User, 
  CheckCircle2, 
  UserCheck, 
  Search, 
  Calendar,
  Loader2,
  Cpu,
  PlusCircle,
  FileText,
  X
} from 'lucide-react';

interface Customer {
  id: string;
  company_name: string;
}

interface Project {
  id: number;
  order?: {
    order_number: string;
  };
}

interface UserProfile {
  id: string;
  name: string;
}

interface Complaint {
  id: number;
  customer_id: string;
  project_id?: number;
  assigned_engineer_id?: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  resolution_notes?: string;
  hardware_replaced: boolean;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  assigned_engineer?: UserProfile;
}

interface Warranty {
  id: number;
  order_id: number;
  start_date: string;
  end_date: string;
  status: string;
  notes?: string;
  order?: {
    order_number: string;
    customer: Customer;
  };
}

export const Complaints: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tickets' | 'warranties'>('tickets');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [engineers, setEngineers] = useState<UserProfile[]>([]);
  
  const { user } = useAuth();
  const roleName = typeof user?.role === 'string' ? user.role : user?.role?.name;
  const userRole = roleName || 'Technician';

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search & Filters
  const [ticketSearch, setTicketSearch] = useState('');
  const [warrantySearch, setWarrantySearch] = useState('');

  // Modals / Dropdowns
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Complaint | null>(null);

  // Form: Create Complaint
  const [newCustId, setNewCustId] = useState('');
  const [newProjId, setNewProjId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState('Medium');

  // Form: Assign Engineer
  const [assignedEngId, setAssignedEngId] = useState('');
  const [engSearch, setEngSearch] = useState('');
  const [isEngDropdownOpen, setIsEngDropdownOpen] = useState(false);
  const engDropdownRef = useRef<HTMLDivElement | null>(null);

  // Form: Resolve Ticket
  const [resNotes, setResNotes] = useState('');
  const [hwReplaced, setHwReplaced] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setIsLoading(true);
    try {

      const complaintsRes = await api.get('/complaints/');
      setComplaints(complaintsRes.data);

      try {
        const warrantiesRes = await api.get('/warranties/');
        setWarranties(warrantiesRes.data);
      } catch (e) {
        console.warn('Warranties loading failed (probably insufficient permissions for non-admin/managers).');
      }

      const customersRes = await api.get('/customers/');
      setCustomers(customersRes.data);

      const projectsRes = await api.get('/projects/');
      setProjects(projectsRes.data);

      const usersRes = await api.get('/users/');
      setEngineers(usersRes.data);
    } catch (err) {
      console.error('Failed to load support operations data', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.post('/complaints/', {
        customer_id: newCustId,
        project_id: newProjId ? Number(newProjId) : null,
        title: newTitle,
        description: newDesc,
        priority: newPriority
      });
      alert('Support ticket created successfully!');
      setIsCreateModalOpen(false);
      
      // Reset
      setNewCustId('');
      setNewProjId('');
      setNewTitle('');
      setNewDesc('');
      setNewPriority('Medium');

      // Refresh
      const complaintsRes = await api.get('/complaints/');
      setComplaints(complaintsRes.data);
    } catch (err) {
      console.error('Failed to log support ticket', err);
      alert('Error logging complaint ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !assignedEngId) return;
    setIsSubmitting(true);
    try {
      await api.put(`/complaints/${selectedTicket.id}/assign/`, {
        assigned_engineer_id: assignedEngId
      });
      alert('Maintenance engineer assigned and dispatched successfully!');
      setIsAssignModalOpen(false);
      setAssignedEngId('');
      setEngSearch('');
      setSelectedTicket(null);

      // Refresh
      const complaintsRes = await api.get('/complaints/');
      setComplaints(complaintsRes.data);
    } catch (err) {
      console.error('Failed to dispatch engineer', err);
      alert('Error dispatching support ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setIsSubmitting(true);
    try {
      await api.put(`/complaints/${selectedTicket.id}/resolve/`, {
        resolution_notes: resNotes,
        hardware_replaced: hwReplaced
      });
      alert('Support ticket resolved and recorded successfully!');
      setIsResolveModalOpen(false);
      setResNotes('');
      setHwReplaced(false);
      setSelectedTicket(null);

      // Refresh
      const complaintsRes = await api.get('/complaints/');
      setComplaints(complaintsRes.data);
    } catch (err) {
      console.error('Failed to resolve support ticket', err);
      alert('Error resolving complaint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (engDropdownRef.current && !engDropdownRef.current.contains(event.target as Node)) {
        setIsEngDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isManagerOrAdmin = ['Admin', 'Manager', 'Support Executive'].includes(userRole);

  const filteredComplaints = complaints.filter(ticket => 
    ticket.title.toLowerCase().includes(ticketSearch.toLowerCase()) ||
    ticket.customer?.company_name.toLowerCase().includes(ticketSearch.toLowerCase()) ||
    ticket.priority.toLowerCase().includes(ticketSearch.toLowerCase()) ||
    ticket.status.toLowerCase().includes(ticketSearch.toLowerCase())
  );

  const filteredWarranties = warranties.filter(warr => 
    warr.order?.order_number.toLowerCase().includes(warrantySearch.toLowerCase()) ||
    warr.order?.customer.company_name.toLowerCase().includes(warrantySearch.toLowerCase()) ||
    warr.status.toLowerCase().includes(warrantySearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-100">After-Sales Support</h2>
          <p className="text-sm text-gray-400">Track warranties, customer complaints, service engineer dispatching, and ticket resolution.</p>
        </div>
        {isManagerOrAdmin && (
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-purple-500/10"
          >
            <PlusCircle className="w-4.5 h-4.5" />
            New Complaint Ticket
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-800 gap-6">
        <button
          onClick={() => setActiveTab('tickets')}
          className={`pb-3 text-sm font-bold border-b-2 px-1 cursor-pointer transition-colors ${
            activeTab === 'tickets' 
              ? 'border-purple-500 text-purple-400' 
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Support Tickets ({complaints.length})
        </button>
        {isManagerOrAdmin && (
          <button
            onClick={() => setActiveTab('warranties')}
            className={`pb-3 text-sm font-bold border-b-2 px-1 cursor-pointer transition-colors ${
              activeTab === 'warranties' 
                ? 'border-purple-500 text-purple-400' 
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            System Warranties ({warranties.length})
          </button>
        )}
      </div>

      {/* Loading state */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading after-sales console...</span>
        </div>
      ) : activeTab === 'tickets' ? (
        // TICKET TAB
        <div className="space-y-4">
          <div className="flex items-center bg-[#16171d] border border-gray-800 px-3.5 py-2.5 rounded-xl gap-2 max-w-md">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search support tickets..."
              value={ticketSearch}
              onChange={(e) => setTicketSearch(e.target.value)}
              className="w-full bg-transparent outline-none text-xs text-gray-200 placeholder:text-gray-600"
            />
          </div>

          {filteredComplaints.length === 0 ? (
            <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
              <Wrench className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400 font-semibold text-sm">No support tickets found</p>
              <p className="text-gray-600 text-xs mt-1">Logged complaints will show here to assign field engineers</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredComplaints.map((ticket) => (
                <div 
                  key={ticket.id}
                  className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 hover:border-purple-500/20 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex justify-between items-center">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${
                        ticket.priority === 'Critical' ? 'bg-red-950/20 text-red-400 border-red-500/10' :
                        ticket.priority === 'High' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                        'bg-blue-950/20 text-blue-400 border-blue-500/10'
                      }`}>
                        {ticket.priority} Priority
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${
                        ticket.status === 'Resolved' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                        ticket.status === 'Assigned' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' :
                        ticket.status === 'Closed' ? 'bg-gray-900/60 text-gray-400 border-gray-800' :
                        'bg-blue-950/20 text-blue-400 border-blue-500/10'
                      }`}>
                        {ticket.status}
                      </span>
                    </div>

                    {/* Body */}
                    <div>
                      <h4 className="text-sm font-bold text-gray-200">{ticket.title}</h4>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{ticket.description}</p>
                    </div>

                    {/* Customer */}
                    <div className="border-t border-gray-800/60 pt-3 flex flex-col gap-1.5 text-xs text-gray-400">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Client:</span>
                        <span className="font-semibold text-gray-300">{ticket.customer?.company_name}</span>
                      </div>
                      {ticket.assigned_engineer ? (
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Engineer:</span>
                          <span className="font-semibold text-purple-400 flex items-center gap-1">
                            <User className="w-3.5 h-3.5" />
                            {ticket.assigned_engineer.name}
                          </span>
                        </div>
                      ) : (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Engineer:</span>
                          <span className="text-red-400/80 italic font-medium">Unassigned</span>
                        </div>
                      )}
                    </div>

                    {ticket.status === 'Resolved' && (
                      <div className="bg-[#0d0e12]/60 border border-gray-800/80 p-3 rounded-xl space-y-1.5 text-xs">
                        <div className="flex items-center gap-1.5 text-green-400 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          Ticket Resolved
                        </div>
                        <p className="text-gray-400 line-clamp-2 italic">"{ticket.resolution_notes}"</p>
                        <div className="flex items-center gap-1 text-[10px] text-gray-500">
                          <Cpu className="w-3.5 h-3.5 text-purple-400" />
                          Hardware Replaced: {ticket.hardware_replaced ? 'Yes' : 'No'}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-2 border-t border-gray-800 mt-4 pt-3">
                    {isManagerOrAdmin && ticket.status === 'Open' && (
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setIsAssignModalOpen(true);
                        }}
                        className="w-full py-2 bg-purple-950/20 hover:bg-purple-600 text-purple-400 hover:text-white border border-purple-500/10 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex justify-center items-center gap-1.5"
                      >
                        <UserCheck className="w-4 h-4" />
                        Dispatch Engineer
                      </button>
                    )}
                    {/* Technicians see resolve button if assigned */}
                    {ticket.status === 'Assigned' && (
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setIsResolveModalOpen(true);
                        }}
                        className="w-full py-2 bg-green-950/20 hover:bg-green-600 text-green-400 hover:text-white border border-green-500/10 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex justify-center items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Log Resolution
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        // WARRANTY TAB
        <div className="space-y-4">
          <div className="flex items-center bg-[#16171d] border border-gray-800 px-3.5 py-2.5 rounded-xl gap-2 max-w-md">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search warranties..."
              value={warrantySearch}
              onChange={(e) => setWarrantySearch(e.target.value)}
              className="w-full bg-transparent outline-none text-xs text-gray-200 placeholder:text-gray-600"
            />
          </div>

          {filteredWarranties.length === 0 ? (
            <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
              <FileText className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400 font-semibold text-sm">No warranty logs found</p>
              <p className="text-gray-600 text-xs mt-1">Completing handover certificates will seed system warranties here</p>
            </div>
          ) : (
            <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-800 bg-[#0d0e12]/60 text-gray-500 text-[10px] font-bold uppercase tracking-wider">
                      <th className="p-4">Order / Client</th>
                      <th className="p-4">Warranty Start Date</th>
                      <th className="p-4">Warranty End Date</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/55 text-xs text-gray-300">
                    {filteredWarranties.map((warr) => (
                      <tr key={warr.id} className="hover:bg-gray-800/10">
                        <td className="p-4 space-y-1">
                          <span className="font-bold text-purple-400 block">{warr.order?.order_number}</span>
                          <span className="text-gray-500 font-medium">{warr.order?.customer.company_name}</span>
                        </td>
                        <td className="p-4 text-gray-400">
                          {new Date(warr.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="p-4 text-gray-200 font-semibold">
                          {new Date(warr.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                            warr.status === 'Active' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                            'bg-gray-900/60 text-gray-400 border-gray-800'
                          }`}>
                            {warr.status}
                          </span>
                        </td>
                        <td className="p-4 text-gray-400 italic font-medium max-w-xs truncate">
                          {warr.notes || 'No description'}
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

      {/* CREATE COMPLAINT MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-purple-400" />
                Log Customer Complaint
              </h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-500 hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Select Customer</label>
                <select
                  required
                  value={newCustId}
                  onChange={(e) => setNewCustId(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-300"
                >
                  <option value="">-- Choose Customer --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.company_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Linked Project (Optional)</label>
                <select
                  value={newProjId}
                  onChange={(e) => setNewProjId(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-300"
                >
                  <option value="">-- No linked deployment project --</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.order?.order_number || `Project #${p.id}`}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Complaint Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Channel 4 Video Feed Loss"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Ticket Severity / Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-300"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Problem Description</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the hardware malfunction or support ticket details..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                />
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
                  Create Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISPATCH/ASSIGN MODAL WITH SEARCHABLE COMBOBOX */}
      {isAssignModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Calendar className="w-5 h-5 text-purple-400" />
                Dispatch Engineer
              </h3>
              <button onClick={() => setIsAssignModalOpen(false)} className="text-gray-500 hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Ticket Details</label>
                <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl text-gray-400 space-y-1">
                  <p className="font-bold text-gray-300">{selectedTicket.title}</p>
                  <p className="text-[10px]">{selectedTicket.customer?.company_name}</p>
                </div>
              </div>

              <div className="relative" ref={engDropdownRef}>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Assign Field Engineer</label>
                <input
                  type="text"
                  required
                  placeholder="Type to search staff/engineer..."
                  value={engSearch}
                  onChange={(e) => {
                    setEngSearch(e.target.value);
                    setIsEngDropdownOpen(true);
                    const matched = engineers.find(eng => eng.name.toLowerCase() === e.target.value.toLowerCase());
                    if (matched) {
                      setAssignedEngId(matched.id);
                    } else {
                      setAssignedEngId('');
                    }
                  }}
                  onFocus={() => setIsEngDropdownOpen(true)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-300 placeholder:text-gray-600"
                />

                {/* Validation helper */}
                <input
                  type="text"
                  className="sr-only"
                  required
                  value={assignedEngId}
                  onChange={() => {}}
                />

                {isEngDropdownOpen && (
                  <div className="absolute z-10 w-full mt-1 bg-[#16171d] border border-gray-800 rounded-xl max-h-48 overflow-y-auto shadow-2xl">
                    {engineers.filter(eng => 
                      eng.name.toLowerCase().includes(engSearch.toLowerCase())
                    ).length === 0 ? (
                      <div className="p-2.5 text-xs text-gray-500 text-center">No matching staff found</div>
                    ) : (
                      engineers
                        .filter(eng => eng.name.toLowerCase().includes(engSearch.toLowerCase()))
                        .map((eng) => (
                          <div
                            key={eng.id}
                            onClick={() => {
                              setAssignedEngId(eng.id);
                              setEngSearch(eng.name);
                              setIsEngDropdownOpen(false);
                            }}
                            className={`p-2.5 text-xs cursor-pointer hover:bg-purple-600 hover:text-white transition-colors ${
                              assignedEngId === eng.id ? 'bg-purple-950/40 text-purple-300' : 'text-gray-300'
                            }`}
                          >
                            {eng.name}
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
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
                  Confirm Dispatch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESOLVE COMPLAINT MODAL */}
      {isResolveModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-400" />
                Log Ticket Resolution
              </h3>
              <button onClick={() => setIsResolveModalOpen(false)} className="text-gray-500 hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResolveSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Ticket Details</label>
                <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl text-gray-400">
                  <p className="font-bold text-gray-300">{selectedTicket.title}</p>
                  <p className="text-[10px] text-gray-500 mt-1">{selectedTicket.description}</p>
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1.5 uppercase font-bold">Findings & Action Taken</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Detail the root cause of the issue and corrective actions executed..."
                  value={resNotes}
                  onChange={(e) => setResNotes(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-gray-200"
                />
              </div>

              <div className="flex items-center gap-2 bg-[#0d0e12]/60 border border-gray-800/80 p-3.5 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  id="hwReplaced"
                  checked={hwReplaced}
                  onChange={(e) => setHwReplaced(e.target.checked)}
                  className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 bg-[#0d0e12] border-gray-800"
                />
                <label htmlFor="hwReplaced" className="text-xs text-gray-300 font-semibold select-none cursor-pointer">
                  Hardware Replaced (e.g. Camera, Cable, Power Supply)
                </label>
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setIsResolveModalOpen(false)}
                  className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-gray-400 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-xl font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Resolve & Close Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
