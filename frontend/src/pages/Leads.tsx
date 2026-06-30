import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Users, Plus, Search, DollarSign, Clock, FileText, Loader2 } from 'lucide-react';

interface Lead {
  id: number;
  title: string;
  expected_revenue: number;
  priority: string;
  status: string;
  description?: string;
  created_at: string;
  source: { id: number; name: string };
  owner: { id: string; name: string; email: string };
  customer?: { id: string; company_name: string; email: string; mobile: string };
  notes: { id: number; note: string; created_at: string; user: { name: string } }[];
}

interface Source {
  id: number;
  name: string;
}

interface Customer {
  id: string;
  company_name: string;
}

export const Leads: React.FC = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [newNote, setNewNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLogging, setIsLogging] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [sourceId, setSourceId] = useState<number>(1);
  const [customerId, setCustomerId] = useState<string>('');
  const [priority, setPriority] = useState('Medium');
  const [expectedRev, setExpectedRev] = useState(0.0);
  const [description, setDescription] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [leadsRes, sourcesRes, custsRes] = await Promise.all([
        api.get('/leads/'),
        api.get('/leads/sources/'),
        api.get('/customers/')
      ]);
      setLeads(leadsRes.data);
      setSources(sourcesRes.data);
      setCustomers(custsRes.data);
      if (sourcesRes.data.length > 0) setSourceId(sourcesRes.data[0].id);
    } catch (err) {
      console.error('Failed to load CRM leads', err);
    }

    try {
      const usersRes = await api.get('/users/');
      setUsers(usersRes.data);
    } catch (err) {
      console.warn('Silent boundary check: user list not readable by this role.', err);
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        title,
        source_id: sourceId,
        customer_id: customerId || null,
        priority,
        expected_revenue: Number(expectedRev),
        description: description || undefined
      };
      await api.post('/leads/', payload);
      setIsModalOpen(false);
      // Reset
      setTitle('');
      setDescription('');
      setExpectedRev(0.0);
      fetchData();
    } catch (err) {
      console.error('Failed to create lead', err);
      alert('Error creating lead. Please verify backend state.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !newNote.trim()) return;
    setIsLogging(true);
    try {
      const response = await api.post(`/leads/${selectedLead.id}/notes`, { note: newNote });
      // Update local state
      const updatedNotes = [...selectedLead.notes, {
        id: response.data.id,
        note: newNote,
        created_at: new Date().toISOString(),
        user: { name: 'You' }
      }];
      setSelectedLead({ ...selectedLead, notes: updatedNotes });
      setNewNote('');
      fetchData(); // Reload master list
    } catch (err) {
      console.error('Failed to add note', err);
    } finally {
      setIsLogging(false);
    }
  };

  const handleUpdateStatus = async (leadId: number, nextStatus: string) => {
    setUpdatingStatus(nextStatus);
    try {
      await api.put(`/leads/${leadId}`, { status: nextStatus });
      await fetchData();
      
      // Re-fetch fresh lead details including new system audit note logs
      const leadRes = await api.get(`/leads/${leadId}`);
      setSelectedLead(leadRes.data);
    } catch (err) {
      console.error('Failed to update lead status', err);
    } finally {
      setUpdatingStatus(null);
    }
  };

  const filteredLeads = leads.filter(l => 
    l.title.toLowerCase().includes(search.toLowerCase()) ||
    (l.customer?.company_name.toLowerCase() || '').includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Lead Tracker</h1>
          <p className="text-sm text-gray-500 mt-1">Acquire, assign, and qualify sales opportunities</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white font-medium rounded-xl flex items-center gap-2 shadow-lg shadow-purple-500/10 cursor-pointer text-sm transition-all transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Create Lead
        </button>
      </div>

      {/* Search Filter */}
      <div className="flex gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-500" />
          <input
            type="text"
            placeholder="Search leads by title or account name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#16171d] border border-gray-800 rounded-xl focus:border-purple-500 focus:ring-1 focus:ring-purple-500/20 text-sm outline-none text-gray-200"
          />
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leads Table */}
        <div className="lg:col-span-2 bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex flex-col items-center justify-center text-purple-500 gap-3">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm text-gray-500">Loading leads pipeline...</span>
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <Users className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="font-semibold text-gray-400">No leads in pipeline</p>
              <p className="text-xs text-gray-600 mt-1">Start tracking campaigns by adding a sales lead.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="bg-[#0d0e12]/60 border-b border-gray-800 text-xs font-semibold text-gray-400 uppercase">
                  <tr>
                    <th className="p-4">Lead Opportunity</th>
                    <th className="p-4">Expected Value</th>
                    <th className="p-4">Priority & Status</th>
                    <th className="p-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-gray-800/30 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-gray-200">{lead.title}</div>
                        <div className="text-xs text-purple-400 mt-1 font-medium">{lead.customer?.company_name || 'Individual Lead'}</div>
                        <div className="text-[10px] text-gray-500 mt-0.5 uppercase tracking-wider">Source: {lead.source?.name || 'Unknown'}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-emerald-400 flex items-center text-sm">
                          <DollarSign className="w-4 h-4" />
                          {Number(lead.expected_revenue).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(lead.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col gap-1.5">
                          <span className={`w-fit px-2 py-0.5 rounded text-[10px] font-bold border ${
                            lead.priority === 'Critical' ? 'bg-red-950/20 text-red-400 border-red-500/10' :
                            lead.priority === 'High' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                            'bg-blue-950/20 text-blue-400 border-blue-500/10'
                          }`}>
                            {lead.priority}
                          </span>
                          <span className="text-xs text-gray-400 font-semibold">{lead.status}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => setSelectedLead(lead)}
                          className="px-3 py-1.5 bg-gray-800 hover:bg-purple-900/40 text-gray-300 hover:text-purple-400 border border-gray-700 hover:border-purple-500/20 rounded-xl text-xs cursor-pointer font-medium transition-all"
                        >
                          View Logs
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Lead Activity Log Feed */}
        <div className="bg-[#16171d] border border-gray-800 rounded-2xl p-6 h-fit">
          <h3 className="text-lg font-bold text-gray-200 mb-4 pb-2 border-b border-gray-800 flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-400" />
            Lead Activity Feed
          </h3>
          {selectedLead ? (
            <div className="space-y-5">
              <div>
                <h4 className="text-lg font-bold text-white leading-tight">{selectedLead.title}</h4>
                <p className="text-xs text-purple-400 mt-1 font-medium">{selectedLead.customer?.company_name}</p>
              </div>

              {/* Status Update Quick Controls */}
              <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl">
                <span className="text-[10px] font-bold text-gray-500 uppercase block mb-2">Advance Lead Status</span>
                <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                  <button
                    onClick={() => handleUpdateStatus(selectedLead.id, 'Site Survey')}
                    disabled={updatingStatus !== null}
                    className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                      selectedLead.status === 'Site Survey'
                        ? 'bg-purple-600 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-purple-900/40 hover:text-purple-400 border border-transparent'
                    }`}
                  >
                    {updatingStatus === 'Site Survey' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Survey Needed
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedLead.id, 'Proposal Sent')}
                    disabled={updatingStatus !== null}
                    className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                      selectedLead.status === 'Proposal Sent'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-blue-900/40 hover:text-blue-400 border border-transparent'
                    }`}
                  >
                    {updatingStatus === 'Proposal Sent' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Send Proposal
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedLead.id, 'Won')}
                    disabled={updatingStatus !== null}
                    className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                      selectedLead.status === 'Won'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-950/20 text-emerald-400 hover:bg-emerald-600 hover:text-white border border-emerald-500/10'
                    }`}
                  >
                    {updatingStatus === 'Won' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Mark Won
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedLead.id, 'Lost')}
                    disabled={updatingStatus !== null}
                    className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                      selectedLead.status === 'Lost'
                        ? 'bg-red-600 text-white'
                        : 'bg-red-950/20 text-red-400 hover:bg-red-600 hover:text-white border border-red-500/10'
                    }`}
                  >
                    {updatingStatus === 'Lost' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Mark Lost
                  </button>
                </div>
              </div>

              {/* Sales Executive Assignment */}
              <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl">
                <span className="text-[10px] font-bold text-gray-500 uppercase block mb-2">Assign Sales Executive</span>
                <select
                  value={selectedLead.owner?.id || ''}
                  onChange={async (e) => {
                    const val = e.target.value;
                    if (!val) return;
                    try {
                      await api.put(`/leads/${selectedLead.id}`, { owner_id: val });
                      await fetchData();
                      // Re-fetch detail
                      const leadRes = await api.get(`/leads/${selectedLead.id}`);
                      setSelectedLead(leadRes.data);
                    } catch (err) {
                      console.error('Failed to assign lead', err);
                    }
                  }}
                  className="w-full p-2 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none text-gray-200"
                >
                  {users
                    .filter(u => u.role?.name === 'Sales Executive' || u.role?.name === 'Admin' || u.role?.name === 'Manager')
                    .map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role?.name})</option>
                    ))}
                </select>
              </div>

              {/* Description */}
              {selectedLead.description && (
                <div className="text-sm text-gray-400">
                  <span className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Requirement Notes</span>
                  {selectedLead.description}
                </div>
              )}

              {/* Timeline notes list */}
              <div className="pt-4 border-t border-gray-800">
                <span className="text-[10px] font-bold text-gray-500 uppercase block mb-3">Interaction Logs</span>
                <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                  {selectedLead.notes.length === 0 ? (
                    <div className="text-center py-4 text-xs text-gray-600">No interaction logs logged yet.</div>
                  ) : (
                    selectedLead.notes.map((note) => (
                      <div key={note.id} className="p-2.5 bg-[#0d0e12] border border-gray-800 rounded-lg text-xs">
                        <div className="flex justify-between items-center text-[10px] text-gray-500 mb-1.5">
                          <span className="font-semibold text-purple-400">{note.user.name}</span>
                          <span>{new Date(note.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="text-gray-300">{note.note}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Add Note form */}
              <form onSubmit={handleAddNote} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Log client call details..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="flex-1 px-3 py-2 bg-[#0d0e12] border border-gray-800 rounded-xl text-xs outline-none text-gray-200 focus:border-purple-500"
                />
                 <button
                  type="submit"
                  disabled={isLogging}
                  className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 min-w-[50px]"
                >
                  {isLogging ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Logging...
                    </>
                  ) : (
                    'Log'
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-600">
              <Users className="w-10 h-10 text-gray-800 mx-auto mb-2" />
              <span className="text-xs">Select a lead opportunity to log actions, update pipe stages, or view notes history.</span>
            </div>
          )}
        </div>
      </div>

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#16171d] border border-gray-800 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl animate-fade-in text-gray-200">
            <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">Create Lead Opportunity</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Opportunity Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 16 POE IP Camera System Installation"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">
                    Associated Account {customers.length === 0 && <span className="text-purple-400 font-normal lowercase">(create in customers page first)</span>}
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="">-- No Account --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.company_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Lead Source</label>
                  <select
                    value={sourceId}
                    onChange={(e) => setSourceId(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Sales Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="Low">Low Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="High">High Priority</option>
                    <option value="Critical">Critical Priority</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Expected Value</label>
                  <input
                    type="number"
                    value={expectedRev}
                    onChange={(e) => setExpectedRev(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Project Scope / Description</label>
                <textarea
                  placeholder="Outline client technical specifications..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm h-24 resize-none"
                />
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
                      Saving...
                    </>
                  ) : (
                    'Add to Pipeline'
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
