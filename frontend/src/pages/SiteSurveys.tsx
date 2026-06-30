import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ClipboardCheck, Plus, Building2, Eye, Loader2 } from 'lucide-react';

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
}

interface SiteSurvey {
  id: number;
  lead_id?: number;
  customer_id?: string;
  survey_date: string;
  building_type: string;
  floors_count: number;
  camera_count_indoor: number;
  camera_count_outdoor: number;
  nvr_location?: string;
  power_backup_details?: string;
  cable_route_distance: number;
  complexity_level: string;
  notes?: string;
  lead?: Lead;
  customer?: Customer;
  conducted_by_id: string;
  conducted_by?: { id: string; name: string };
}

export const SiteSurveys: React.FC = () => {
  const { user } = useAuth();
  const currentRole = typeof user?.role === 'string' ? user.role : user?.role?.name || 'Admin';

  const [surveys, setSurveys] = useState<SiteSurvey[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [engineers, setEngineers] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSurvey, setSelectedSurvey] = useState<SiteSurvey | null>(null);

  // Form states
  const [leadId, setLeadId] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [buildingType, setBuildingType] = useState('Commercial');
  const [floorsCount, setFloorsCount] = useState(1);
  const [indoorCameras, setIndoorCameras] = useState(0);
  const [outdoorCameras, setOutdoorCameras] = useState(0);
  const [nvrLocation, setNvrLocation] = useState('');
  const [powerBackup, setPowerBackup] = useState('');
  const [cableDistance, setCableDistance] = useState(0);
  const [complexity, setComplexity] = useState('Low');
  const [notes, setNotes] = useState('');
  const [assignedTechId, setAssignedTechId] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const surveysRes = await api.get('/surveys/');
      setSurveys(surveysRes.data);
    } catch (err) {
      console.error('Failed to load surveys', err);
      setSurveys([]);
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
      if (techList.length > 0) {
        setAssignedTechId(techList[0].id);
      }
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
        lead_id: leadId ? Number(leadId) : undefined,
        customer_id: customerId || undefined,
        building_type: buildingType,
        floors_count: Number(floorsCount),
        camera_count_indoor: Number(indoorCameras),
        camera_count_outdoor: Number(outdoorCameras),
        nvr_location: nvrLocation || undefined,
        power_backup_details: powerBackup || undefined,
        cable_route_distance: Number(cableDistance),
        complexity_level: complexity,
        notes: notes || undefined,
        conducted_by_id: assignedTechId
      };
      await api.post('/surveys/', payload);
      setIsModalOpen(false);
      // Reset
      setLeadId('');
      setCustomerId('');
      setBuildingType('Commercial');
      setFloorsCount(1);
      setIndoorCameras(0);
      setOutdoorCameras(0);
      setNvrLocation('');
      setPowerBackup('');
      setCableDistance(0);
      setComplexity('Low');
      setNotes('');
      fetchData();
    } catch (err) {
      console.error('Failed to save survey', err);
      alert('Error saving site survey checklist.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-100">Site Survey Logs</h2>
          <p className="text-sm text-gray-400">Manage checklist parameters, hardware layout needs, and floor details</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-lg shadow-purple-500/10"
        >
          <Plus className="w-4 h-4" />
          Log Site Survey
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading survey database...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Survey list */}
          <div className="xl:col-span-2 space-y-4">
            <h3 className="text-lg font-bold text-gray-200">Completed Surveys Registry</h3>
            {surveys.length === 0 ? (
              <div className="text-center py-16 bg-[#16171d] border border-gray-800 rounded-2xl">
                <ClipboardCheck className="w-12 h-12 text-gray-700 mx-auto mb-3" />
                <p className="text-gray-400 font-semibold text-sm">No site surveys logged yet</p>
                <p className="text-gray-600 text-xs mt-1">Conduct surveys to construct accurate proposals</p>
              </div>
            ) : (
              <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm text-gray-300">
                  <thead className="bg-[#0d0e12]/60 border-b border-gray-800 text-xs font-semibold text-gray-400 uppercase">
                    <tr>
                      <th className="p-4">Lead Opportunity</th>
                      <th className="p-4">Structure Info</th>
                      <th className="p-4">Hardware Needs</th>
                      <th className="p-4">Complexity</th>
                      <th className="p-4">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/60">
                    {surveys.map((sv) => (
                      <tr key={sv.id} className="hover:bg-gray-800/30 transition-colors">
                        <td className="p-4">
                          <div className="font-semibold text-gray-200">{sv.lead?.title || 'Direct Survey'}</div>
                          <div className="text-xs text-purple-400 mt-0.5">{sv.customer?.company_name || 'Individual Client'}</div>
                        </td>
                        <td className="p-4 text-xs">
                          <div>{sv.building_type}</div>
                          <div className="text-gray-500 mt-0.5">{sv.floors_count} Floor(s)</div>
                        </td>
                        <td className="p-4 text-xs font-semibold text-purple-400">
                          {sv.camera_count_indoor + sv.camera_count_outdoor} Camera(s)
                          <div className="text-[10px] text-gray-500 font-normal mt-0.5">({sv.camera_count_indoor} In / {sv.camera_count_outdoor} Out)</div>
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                            sv.complexity_level === 'High' ? 'bg-red-950/20 text-red-400 border-red-500/10' :
                            sv.complexity_level === 'Medium' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                            'bg-blue-950/20 text-blue-400 border-blue-500/10'
                          }`}>
                            {sv.complexity_level}
                          </span>
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => setSelectedSurvey(sv)}
                            className="p-1.5 bg-gray-800 hover:bg-purple-900/40 text-gray-400 hover:text-purple-400 border border-gray-700 rounded-lg cursor-pointer transition-all"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Survey side details */}
          <div className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 h-fit space-y-5">
            <h3 className="text-lg font-bold text-gray-200 border-b border-gray-800 pb-3 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-purple-400" />
              Inspection Details View
            </h3>
            {selectedSurvey ? (
              <div className="space-y-4 text-sm text-gray-300">
                <div>
                  <h4 className="text-base font-bold text-white leading-tight">{selectedSurvey.lead?.title || 'Direct Survey'}</h4>
                  <p className="text-xs text-purple-400 mt-1 font-medium">{selectedSurvey.customer?.company_name}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-[#0d0e12] border border-gray-800 p-3 rounded-xl text-xs">
                  <div>
                    <span className="text-gray-500 uppercase block text-[10px] font-bold">Building Structure</span>
                    {selectedSurvey.building_type} ({selectedSurvey.floors_count} Floors)
                  </div>
                  <div>
                    <span className="text-gray-500 uppercase block text-[10px] font-bold">Cable Run Distance</span>
                    {selectedSurvey.cable_route_distance} meters
                  </div>
                  <div className="mt-2">
                    <span className="text-gray-500 uppercase block text-[10px] font-bold">Hardware Selection</span>
                    {selectedSurvey.camera_count_indoor} Indoor / {selectedSurvey.camera_count_outdoor} Outdoor
                  </div>
                  <div className="mt-2">
                    <span className="text-gray-500 uppercase block text-[10px] font-bold">Complexity Log</span>
                    {selectedSurvey.complexity_level} Complexity
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">NVR Mounting Location</span>
                    <span className="text-xs text-gray-200 font-semibold">{selectedSurvey.nvr_location || 'Not Specified'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Power Backup Details</span>
                    <span className="text-xs text-gray-200 font-semibold">{selectedSurvey.power_backup_details || 'Not Specified'}</span>
                  </div>
                </div>

                {selectedSurvey.notes && (
                  <div className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl text-xs text-gray-400 italic">
                    "{selectedSurvey.notes}"
                  </div>
                )}

                <div className="text-[10px] text-gray-500 border-t border-gray-800 pt-3 flex justify-between">
                  <span>Conducted by: {selectedSurvey.conducted_by?.name || 'Assigned Agent'}</span>
                  <span>Date: {new Date(selectedSurvey.survey_date).toLocaleDateString()}</span>
                </div>

                {/* Reassign Tech Dropdown (For Admin/Manager) */}
                {(currentRole === 'Admin' || currentRole === 'Manager') && (
                  <div className="mt-3 pt-3 border-t border-gray-800 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[10px] text-gray-500 font-bold uppercase">Change Tech:</span>
                    <select
                      value={selectedSurvey.conducted_by_id || ''}
                      onChange={async (e) => {
                        const newTechId = e.target.value;
                        if (!newTechId) return;
                        try {
                          await api.put(`/surveys/${selectedSurvey.id}/`, { conducted_by_id: newTechId });
                          await fetchData();
                          // Re-fetch detail
                          const surveysRes = await api.get('/surveys/');
                          const updated = surveysRes.data.find((s: any) => s.id === selectedSurvey.id);
                          if (updated) setSelectedSurvey(updated);
                        } catch (err) {
                          console.error('Failed to reassign survey', err);
                        }
                      }}
                      className="bg-[#0d0e12] border border-gray-800 rounded-lg p-1 text-[11px] text-gray-300 outline-none"
                    >
                      {engineers.map(e => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-600">
                <ClipboardCheck className="w-10 h-10 text-gray-800 mx-auto mb-2" />
                <span className="text-xs">Select an completed survey to inspect hardware mounting locations, power supplies, and cabling runs.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl text-gray-200 overflow-y-auto max-h-[90vh]">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-purple-400" />
              Log Site Survey Inspection
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Building Structure</label>
                  <select
                    value={buildingType}
                    onChange={(e) => setBuildingType(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Warehouse">Warehouse</option>
                    <option value="Factory">Factory</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Floors Count</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={floorsCount}
                    onChange={(e) => setFloorsCount(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Indoor Cameras Needed</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={indoorCameras}
                    onChange={(e) => setIndoorCameras(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Outdoor Cameras Needed</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={outdoorCameras}
                    onChange={(e) => setOutdoorCameras(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Cabling Distance (Meters)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={cableDistance}
                    onChange={(e) => setCableDistance(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Complexity Level</label>
                  <select
                    value={complexity}
                    onChange={(e) => setComplexity(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="Low">Low Complexity</option>
                    <option value="Medium">Medium Complexity</option>
                    <option value="High">High Complexity</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">NVR Mounting Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Server Room Rack"
                    value={nvrLocation}
                    onChange={(e) => setNvrLocation(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Power Backup Details</label>
                  <input
                    type="text"
                    placeholder="e.g. 1KVA Online UPS"
                    value={powerBackup}
                    onChange={(e) => setPowerBackup(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
              </div>

              {engineers.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Conducting Tech / Engineer</label>
                  <select
                    value={assignedTechId}
                    onChange={(e) => setAssignedTechId(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    {engineers.map((e) => (
                      <option key={e.id} value={e.id}>{e.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Technical Survey Notes</label>
                <textarea
                  placeholder="Outline obstacles, specific cabling routes, or router settings..."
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
                      Logging...
                    </>
                  ) : (
                    'Register Survey'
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
