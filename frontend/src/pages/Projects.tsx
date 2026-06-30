import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { ClipboardList, UserCheck, Calendar, Clock, User, Loader2 } from 'lucide-react';

interface Customer {
  company_name: string;
}

interface Order {
  id: number;
  order_number: string;
  customer: Customer;
}

interface UserProfile {
  id: string;
  name: string;
  role?: { name: string };
}

interface ChecklistItem {
  id: number;
  task_name: string;
  is_completed: boolean;
}

interface Project {
  id: number;
  order_id: number;
  assigned_engineer_id?: string;
  status: string;
  scheduled_date?: string;
  order?: Order;
  assigned_engineer?: { name: string };
  checklists: ChecklistItem[];
}

export const Projects: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [engineers, setEngineers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  // Scheduling form states
  const [assignedEngineerId, setAssignedEngineerId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const projRes = await api.get('/projects/');
      setProjects(projRes.data);
    } catch (err) {
      console.error('Failed to load project database', err);
    }

    try {
      const usersRes = await api.get('/users/');
      // Filter users who have technician or engineer roles
      const staffList = usersRes.data.filter((u: UserProfile) => 
        u.role?.name === 'Service Engineer' || u.role?.name === 'Technician'
      );
      setEngineers(staffList);
    } catch (err) {
      console.warn('Failed to load engineers list (likely permissions boundary)', err);
      setEngineers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openScheduleModal = (proj: Project) => {
    setSelectedProject(proj);
    setAssignedEngineerId(proj.assigned_engineer_id || '');
    if (proj.assigned_engineer_id) {
      const eng = engineers.find(e => e.id === proj.assigned_engineer_id);
      setSearchQuery(eng ? eng.name : '');
    } else {
      setSearchQuery('');
    }
    if (proj.scheduled_date) {
      // Format to datetime-local compatible string
      const d = new Date(proj.scheduled_date);
      const offset = d.getTimezoneOffset() * 60000;
      const localISOTime = (new Date(d.getTime() - offset)).toISOString().slice(0, 16);
      setScheduledDate(localISOTime);
    } else {
      setScheduledDate('');
    }
    setIsModalOpen(true);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setIsSaving(true);
    try {
      await api.put(`/projects/${selectedProject.id}/schedule/`, {
        assigned_engineer_id: assignedEngineerId,
        scheduled_date: new Date(scheduledDate).toISOString()
      });
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Failed to schedule project', err);
      alert('Error updating schedule details.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-100">Project Executions Board</h2>
        <p className="text-sm text-gray-400">Dispatch installers, manage checklists, and supervise handovers</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading installation tasks...</span>
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
          <ClipboardList className="w-12 h-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400 font-semibold text-sm">No active installation projects found</p>
          <p className="text-gray-600 text-xs mt-1">Confirmed orders will auto-populate here to schedule dispatches</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((proj) => {
            const completedCount = proj.checklists.filter((c) => c.is_completed).length;
            const totalCount = proj.checklists.length;
            const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
            
            return (
              <div
                key={proj.id}
                className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 hover:border-purple-500/20 transition-all flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Status header */}
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-purple-400 tracking-wider">
                      {proj.order?.order_number || 'STANDALONE PROJECT'}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                      proj.status === 'Completed' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                      proj.status === 'In Progress' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                      'bg-blue-950/20 text-blue-400 border-blue-500/10'
                    }`}>
                      {proj.status}
                    </span>
                  </div>

                  {/* Company client name */}
                  <div>
                    <h4 className="text-base font-bold text-gray-200">{proj.order?.customer.company_name || 'Individual client'}</h4>
                    {proj.scheduled_date ? (
                      <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-1">
                        <Clock className="w-3.5 h-3.5" />
                        Scheduled: {new Date(proj.scheduled_date).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    ) : (
                      <p className="text-xs text-red-400/80 mt-1 italic font-semibold">Scheduling Needed</p>
                    )}
                  </div>

                  {/* Staff engineer assignment */}
                  <div className="text-xs text-gray-400 flex items-center gap-2 bg-[#0d0e12]/60 border border-gray-800/80 p-2.5 rounded-xl">
                    <User className="w-4 h-4 text-purple-400 shrink-0" />
                    <div>
                      <span className="text-gray-600 block text-[9px] font-bold uppercase">Assigned installer</span>
                      <span className="text-gray-300 font-semibold">{proj.assigned_engineer?.name || 'Unassigned'}</span>
                    </div>
                  </div>

                  {/* Progress checklist bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-gray-500">
                      <span>CCTV Deployment checklist</span>
                      <span className="text-purple-400">{completedCount}/{totalCount} Done</span>
                    </div>
                    <div className="w-full bg-[#0d0e12] rounded-full h-2 overflow-hidden border border-gray-800">
                      <div
                        className="bg-gradient-to-r from-purple-600 to-blue-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions */}
                {proj.status !== 'Completed' && (
                  <div className="flex justify-end gap-2 border-t border-gray-800 mt-4 pt-3">
                    <button
                      onClick={() => openScheduleModal(proj)}
                      className="w-full py-2 bg-purple-950/20 hover:bg-purple-600 text-purple-400 hover:text-white border border-purple-500/10 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex justify-center items-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" />
                      Dispatch & Schedule
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Dispatch scheduler Modal */}
      {isModalOpen && selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-purple-400" />
              Dispatch Engineer
            </h3>

            <form onSubmit={handleScheduleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Project Link</label>
                <div className="p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl text-sm font-semibold text-gray-400">
                  {selectedProject.order?.order_number} - {selectedProject.order?.customer.company_name}
                </div>
              </div>

              <div className="relative animate-none" ref={dropdownRef}>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Assign Engineer / Installer</label>
                <input
                  type="text"
                  required
                  placeholder="Type to search staff/engineer..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsDropdownOpen(true);
                    const matched = engineers.find(eng => eng.name.toLowerCase() === e.target.value.toLowerCase());
                    if (matched) {
                      setAssignedEngineerId(matched.id);
                    } else {
                      setAssignedEngineerId('');
                    }
                  }}
                  onFocus={() => setIsDropdownOpen(true)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300 placeholder:text-gray-600"
                />
                
                {/* Enforces selection validation */}
                <input
                  type="text"
                  className="sr-only"
                  tabIndex={-1}
                  required
                  value={assignedEngineerId}
                  onChange={() => {}}
                />

                {isDropdownOpen && (
                  <div className="absolute z-10 w-full mt-1 bg-[#16171d] border border-gray-800 rounded-xl max-h-48 overflow-y-auto shadow-2xl">
                    {engineers.filter(eng => 
                      eng.name.toLowerCase().includes(searchQuery.toLowerCase())
                    ).length === 0 ? (
                      <div className="p-2.5 text-xs text-gray-500 text-center">No staff members found</div>
                    ) : (
                      engineers
                        .filter(eng => eng.name.toLowerCase().includes(searchQuery.toLowerCase()))
                        .map((eng) => (
                          <div
                            key={eng.id}
                            onClick={() => {
                              setAssignedEngineerId(eng.id);
                              setSearchQuery(eng.name);
                              setIsDropdownOpen(false);
                            }}
                            className={`p-2.5 text-sm cursor-pointer hover:bg-purple-600 hover:text-white transition-colors ${
                              assignedEngineerId === eng.id ? 'bg-purple-950/40 text-purple-300' : 'text-gray-300'
                            }`}
                          >
                            {eng.name} ({eng.role?.name || 'Staff'})
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Deployment Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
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
                      Scheduling dispatch...
                    </>
                  ) : (
                    'Schedule dispatch'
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
