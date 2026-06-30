import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Calendar, Clock, Plus, CalendarDays, Loader2, List, ArrowLeft, ArrowRight } from 'lucide-react';

interface Lead {
  id: number;
  title: string;
}

interface Customer {
  id: string;
  company_name: string;
}

interface StaffUser {
  id: string;
  name: string;
  role?: { name: string };
}

interface Appointment {
  id: number;
  lead_id?: number;
  customer_id?: string;
  title: string;
  scheduled_at: string;
  purpose: string;
  status: string;
  notes?: string;
  lead?: Lead;
  customer?: Customer;
  created_by?: { name: string };
  assigned_engineer_id?: string;
  assigned_engineer?: StaffUser;
}

export const Appointments: React.FC = () => {
  const { user } = useAuth();
  const currentRole = typeof user?.role === 'string' ? user.role : user?.role?.name || 'Admin';

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [engineers, setEngineers] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [filter, setFilter] = useState('All'); // All, Scheduled, Completed, Cancelled
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Calendar states
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  // Form states
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [purpose, setPurpose] = useState('Intro Call');
  const [leadId, setLeadId] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [assignedTechId, setAssignedTechId] = useState<string>('');
  const [notes, setNotes] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const apptsRes = await api.get('/appointments/');
      setAppointments(apptsRes.data);
    } catch (err) {
      console.error('Failed to load appointments', err);
      setAppointments([]);
    }

    try {
      const leadsRes = await api.get('/leads/');
      setLeads(leadsRes.data);
    } catch (err) {
      console.warn('Silent boundary check: leads list not readable by this role.', err);
      setLeads([]);
    }

    try {
      const custsRes = await api.get('/customers/');
      setCustomers(custsRes.data);
    } catch (err) {
      console.warn('Silent boundary check: customers list not readable by this role.', err);
      setCustomers([]);
    }

    try {
      const usersRes = await api.get('/users/');
      const techList = usersRes.data.filter((u: any) =>
        u.role?.name === 'Service Engineer' || u.role?.name === 'Technician'
      );
      setEngineers(techList);
    } catch (err) {
      console.warn('Silent boundary check: user list not readable by this role.', err);
      setEngineers([]);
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
        scheduled_at: new Date(scheduledAt).toISOString(),
        purpose,
        lead_id: leadId ? Number(leadId) : undefined,
        customer_id: customerId || undefined,
        assigned_engineer_id: assignedTechId || undefined,
        notes: notes || undefined
      };
      await api.post('/appointments/', payload);
      setIsModalOpen(false);
      // Reset Form
      setTitle('');
      setScheduledAt('');
      setPurpose('Intro Call');
      setLeadId('');
      setCustomerId('');
      setAssignedTechId('');
      setNotes('');
      fetchData();
    } catch (err) {
      console.error('Failed to create appointment', err);
      alert('Error scheduling appointment.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (apptId: number, nextStatus: string) => {
    setUpdatingId(apptId);
    try {
      await api.put(`/appointments/${apptId}/`, { status: nextStatus });
      await fetchData();
    } catch (err) {
      console.error('Failed to update status', err);
      alert('Error updating appointment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Filter appointments based on user role permissions (Field staff only see their own assigned tasks)
  const roleFilteredAppts = appointments.filter((appt) => {
    if (currentRole === 'Admin' || currentRole === 'Manager' || currentRole === 'Sales Executive') {
      return true;
    }
    if (!appt.assigned_engineer_id || !user?.id) return false;
    return String(appt.assigned_engineer_id).toLowerCase() === String(user.id).toLowerCase();
  });

  const filteredAppts = roleFilteredAppts.filter((appt) => {
    if (filter === 'All') return true;
    return appt.status.toLowerCase() === filter.toLowerCase();
  });

  // Calendar logic helpers
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const startDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();

  const handlePrevMonth = () => {
    setSelectedDay(null);
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDay(null);
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const handleDayClick = (day: number) => {
    setSelectedDay(day === selectedDay ? null : day);
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-100">Schedule & Appointments</h2>
          <p className="text-sm text-gray-400">Track client meetings, site inspections, and follow-ups</p>
        </div>
        <div className="flex items-center gap-3">
          {/* View Mode Toggle */}
          <div className="flex bg-[#16171d] border border-gray-800 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                viewMode === 'list'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`p-2 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                viewMode === 'calendar'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Calendar
            </button>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-lg shadow-purple-500/10"
          >
            <Plus className="w-4 h-4" />
            Schedule Appointment
          </button>
        </div>
      </div>

      {/* Tabs */}
      {viewMode === 'list' && (
        <div className="flex border-b border-gray-800 gap-4">
          {['All', 'Scheduled', 'Completed', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer ${
                filter === tab
                  ? 'border-purple-500 text-purple-400'
                  : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      )}

      {/* Loading state */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading schedule...</span>
        </div>
      ) : viewMode === 'calendar' ? (
        /* Calendar view grid */
        <div className="space-y-4">
          {/* Month selector */}
          <div className="flex items-center justify-between bg-[#16171d] border border-gray-800 rounded-2xl p-4">
            <button
              onClick={handlePrevMonth}
              className="p-2 bg-[#0d0e12] hover:bg-gray-800 border border-gray-800 text-gray-400 hover:text-gray-200 rounded-xl cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-bold text-gray-200 tracking-tight">
              {monthNames[currentMonth]} {currentYear}
            </h3>
            <button
              onClick={handleNextMonth}
              className="p-2 bg-[#0d0e12] hover:bg-gray-800 border border-gray-800 text-gray-400 hover:text-gray-200 rounded-xl cursor-pointer transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Calendar Table Grid */}
          <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden shadow-xl p-4">
            <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {/* Empty offset cells */}
              {Array.from({ length: startDayOfWeek }).map((_, i) => (
                <div key={`offset-${i}`} className="aspect-square bg-gray-900/10 border border-transparent rounded-xl"></div>
              ))}

              {/* Day cells */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dayAppts = roleFilteredAppts.filter((appt) => {
                  if (!appt.scheduled_at) return false;
                  const dateStr = appt.scheduled_at.replace(' ', 'T');
                  const utcDate = dateStr.endsWith('Z') ? dateStr : dateStr + 'Z';
                  const dateObj = new Date(utcDate);
                  if (isNaN(dateObj.getTime())) return false;
                  return (
                    dateObj.getFullYear() === currentYear &&
                    dateObj.getMonth() === currentMonth &&
                    dateObj.getDate() === day
                  );
                });

                return (
                  <div
                    key={`day-${day}`}
                    onClick={() => handleDayClick(day)}
                    className={`aspect-square bg-[#0d0e12]/60 hover:bg-[#1f2029]/40 border rounded-xl p-1.5 sm:p-2 flex flex-col justify-between cursor-pointer transition-all group overflow-hidden ${
                      selectedDay === day ? 'border-purple-500 ring-1 ring-purple-500' : 'border-gray-800/80 hover:border-purple-500/20'
                    }`}
                  >
                    <span className={`text-[10px] sm:text-xs font-bold group-hover:text-gray-300 ${
                      selectedDay === day ? 'text-purple-400' : 'text-gray-500'
                    }`}>{day}</span>
                    
                    {/* Desktop Text Labels */}
                    <div className="hidden md:flex flex-1 flex-col gap-1 mt-1 overflow-y-auto scrollbar-none">
                      {dayAppts.slice(0, 3).map((appt) => (
                        <div
                          key={appt.id}
                          title={`${appt.title} (${appt.purpose})`}
                          className={`px-1 py-0.5 rounded text-[8px] font-bold truncate leading-none ${
                            appt.purpose === 'Site Survey' ? 'bg-purple-950/40 text-purple-400 border border-purple-500/10' :
                            appt.purpose === 'Negotiation' ? 'bg-amber-950/40 text-amber-400 border border-amber-500/10' :
                            'bg-blue-950/40 text-blue-400 border border-blue-500/10'
                          }`}
                        >
                          {appt.title}
                        </div>
                      ))}
                      {dayAppts.length > 3 && (
                        <div className="text-[7px] text-gray-500 text-center font-bold">
                          +{dayAppts.length - 3} more
                        </div>
                      )}
                    </div>

                    {/* Mobile Indicator Dots */}
                    <div className="flex gap-1 justify-center mt-auto md:hidden overflow-hidden max-w-full pb-0.5">
                      {dayAppts.slice(0, 3).map((appt) => (
                        <span
                          key={appt.id}
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            appt.purpose === 'Site Survey' ? 'bg-purple-500' :
                            appt.purpose === 'Negotiation' ? 'bg-amber-500' :
                            'bg-blue-500'
                          }`}
                        />
                      ))}
                      {dayAppts.length > 3 && (
                        <span className="w-1 h-1 bg-gray-500 rounded-full shrink-0 self-center" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Agenda Panel (Mobile-optimized appointment list) */}
          {selectedDay !== null && (
            <div className="mt-5 p-4 bg-[#16171d] border border-gray-800 rounded-2xl space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-purple-400" />
                  Agenda: {monthNames[currentMonth]} {selectedDay}, {currentYear}
                </h4>
                <button
                  onClick={() => {
                    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}T09:00`;
                    setScheduledAt(dateStr);
                    setIsModalOpen(true);
                  }}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-lg shadow-purple-900/20"
                >
                  + Add Appointment
                </button>
              </div>

              {roleFilteredAppts.filter(appt => {
                if (!appt.scheduled_at) return false;
                const dateStr = appt.scheduled_at.replace(' ', 'T');
                const utcDate = dateStr.endsWith('Z') ? dateStr : dateStr + 'Z';
                const dateObj = new Date(utcDate);
                return (
                  dateObj.getFullYear() === currentYear &&
                  dateObj.getMonth() === currentMonth &&
                  dateObj.getDate() === selectedDay
                );
              }).length === 0 ? (
                <p className="text-xs text-gray-500 italic py-2">No appointments scheduled for this day.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {roleFilteredAppts.filter(appt => {
                    if (!appt.scheduled_at) return false;
                    const dateStr = appt.scheduled_at.replace(' ', 'T');
                    const utcDate = dateStr.endsWith('Z') ? dateStr : dateStr + 'Z';
                    const dateObj = new Date(utcDate);
                    return (
                      dateObj.getFullYear() === currentYear &&
                      dateObj.getMonth() === currentMonth &&
                      dateObj.getDate() === selectedDay
                    );
                  }).map(appt => {
                    const localDate = new Date(appt.scheduled_at.replace(' ', 'T'));
                    const formattedTime = localDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    return (
                      <div key={appt.id} className="p-3 bg-[#0d0e12]/60 border border-gray-800/80 rounded-xl flex items-center justify-between text-xs gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-gray-200 truncate">{appt.title}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wide shrink-0 ${
                              appt.purpose === 'Site Survey' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' :
                              appt.purpose === 'Negotiation' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                              'bg-blue-950/20 text-blue-400 border-blue-500/10'
                            }`}>
                              {appt.purpose}
                            </span>
                          </div>
                          {appt.notes && <p className="text-[10px] text-gray-500 italic max-h-12 overflow-y-auto">"{appt.notes}"</p>}
                          <p className="text-[10px] text-gray-600">Status: <span className="text-gray-400">{appt.status}</span> | Tech: <span className="text-purple-400">{appt.assigned_engineer?.name || 'Pending'}</span></p>
                        </div>
                        <span className="text-purple-400 font-bold shrink-0 bg-purple-950/20 border border-purple-500/10 px-2 py-1 rounded-lg">{formattedTime}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : filteredAppts.length === 0 ? (
        <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
          <CalendarDays className="w-12 h-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400 font-semibold text-sm">No appointments scheduled</p>
          <p className="text-gray-600 text-xs mt-1">Schedule surveys or negotiations to populate this list</p>
        </div>
      ) : (
        /* List view grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredAppts.map((appt) => {
            const utcDate = appt.scheduled_at.endsWith('Z') ? appt.scheduled_at : appt.scheduled_at + 'Z';
            const formattedDate = new Date(utcDate).toLocaleString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            });
            
            return (
              <div
                key={appt.id}
                className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 hover:border-purple-500/20 transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                      appt.purpose === 'Site Survey' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' :
                      appt.purpose === 'Negotiation' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                      'bg-blue-950/20 text-blue-400 border-blue-500/10'
                    }`}>
                      {appt.purpose}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      appt.status === 'Completed' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                      appt.status === 'Cancelled' ? 'bg-red-950/20 text-red-400 border-red-500/10' :
                      'bg-blue-950/20 text-blue-400 border-blue-500/10'
                    }`}>
                      {appt.status}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-gray-200">{appt.title}</h4>
                    <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formattedDate}
                    </p>
                  </div>

                  <div className="text-xs text-gray-400 space-y-1">
                    {appt.lead && (
                      <div>
                        <span className="text-gray-600">Lead:</span> {appt.lead.title}
                      </div>
                    )}
                    {appt.customer && (
                      <div>
                        <span className="text-gray-600">Company:</span> {appt.customer.company_name}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-600">Assigned Tech:</span> 
                      <span className="font-semibold text-purple-400">{appt.assigned_engineer?.name || 'Auto Assigned / Pending'}</span>
                    </div>
                    {appt.notes && (
                      <p className="p-2.5 bg-[#0d0e12] border border-gray-800 rounded-lg text-gray-400 mt-2 italic">
                        "{appt.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Reassign Tech Dropdown (For Admin/Manager) */}
                {(currentRole === 'Admin' || currentRole === 'Manager') && (
                  <div className="mt-3 pt-2 border-t border-gray-800/40 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[10px] text-gray-500 font-bold uppercase">Reassign Tech:</span>
                    <select
                      value={appt.assigned_engineer_id || ''}
                      onChange={async (e) => {
                        const newTechId = e.target.value;
                        try {
                          await api.put(`/appointments/${appt.id}/`, { assigned_engineer_id: newTechId || null });
                          await fetchData();
                        } catch (err) {
                          console.error('Failed to reassign appointment', err);
                        }
                      }}
                      className="bg-[#0d0e12] border border-gray-800 rounded-lg p-1 text-[11px] text-gray-300 outline-none max-w-[150px]"
                    >
                      <option value="">-- Unassigned --</option>
                      {engineers.map(e => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {appt.status === 'Scheduled' && (
                  <div className="flex justify-end gap-2 border-t border-gray-800 mt-4 pt-3">
                    <button
                      disabled={updatingId !== null}
                      onClick={() => handleStatusChange(appt.id, 'Cancelled')}
                      className="px-2.5 py-1.5 bg-red-950/20 text-red-400 border border-red-500/10 hover:bg-red-600 hover:text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {updatingId === appt.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                      Cancel
                    </button>
                    <button
                      disabled={updatingId !== null}
                      onClick={() => handleStatusChange(appt.id, 'Completed')}
                      className="px-2.5 py-1.5 bg-green-950/20 text-green-400 border border-green-500/10 hover:bg-green-600 hover:text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {updatingId === appt.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                      Complete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-purple-400" />
              Schedule Appointment
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Title / Subject</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kickoff survey inspection"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Purpose</label>
                  <select
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="Intro Call">Intro Call</option>
                    <option value="Site Survey">Site Survey</option>
                    <option value="Proposal Review">Proposal Review</option>
                    <option value="Negotiation">Negotiation</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Scheduled At</label>
                  <input
                    type="datetime-local"
                    required
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Linked Lead (Optional)</label>
                  <select
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="">-- None --</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Linked Account (Optional)</label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="">-- None --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.company_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {engineers.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Assign Technician (Optional)</label>
                  <select
                    value={assignedTechId}
                    onChange={(e) => setAssignedTechId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="">-- Auto Assign --</option>
                    {engineers.map((e) => (
                      <option key={e.id} value={e.id}>{e.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Meeting Notes</label>
                <textarea
                  placeholder="Outline client parameters or call notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm h-20 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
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
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-sm font-semibold cursor-pointer shadow-lg shadow-purple-500/10 flex items-center gap-2"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Add Event'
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
