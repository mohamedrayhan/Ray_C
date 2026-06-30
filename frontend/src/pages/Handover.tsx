import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { ClipboardCheck, ShieldCheck, PenTool, CheckCircle, Clock, Loader2, Trash2 } from 'lucide-react';

interface Customer {
  company_name: string;
}

interface Order {
  id: number;
  order_number: string;
  customer: Customer;
}

interface ChecklistItem {
  id: number;
  task_name: string;
  is_completed: boolean;
  completed_at?: string;
}

interface Project {
  id: number;
  order_id: number;
  assigned_engineer_id?: string;
  status: string;
  scheduled_date?: string;
  order?: Order;
  checklists: ChecklistItem[];
}

export const Handover: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isToggling, setIsToggling] = useState<number | null>(null);

  // Signoff form states
  const [customerRep, setCustomerRep] = useState('');
  const [remarks, setRemarks] = useState('');
  const [rating, setRating] = useState(5);
  const [warrantyDuration, setWarrantyDuration] = useState(12);

  // Custom checklist & search states
  const [projectQuery, setProjectQuery] = useState('');
  const [newTaskName, setNewTaskName] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/projects/');
      // Load active/assigned projects
      setProjects(response.data);
      if (selectedProject) {
        const updatedProj = response.data.find((p: Project) => p.id === selectedProject.id);
        setSelectedProject(updatedProj || null);
      }
    } catch (err) {
      console.error('Failed to load projects', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleToggleCheck = async (projId: number, itemId: number) => {
    setIsToggling(itemId);
    try {
      const res = await api.post(`/projects/${projId}/checklist/${itemId}/toggle/`);
      const updatedProj = res.data;
      setProjects((prev) => prev.map((p) => (p.id === projId ? updatedProj : p)));
      if (selectedProject && selectedProject.id === projId) {
        setSelectedProject(updatedProj);
      }
    } catch (err) {
      console.error('Failed to toggle checklist task', err);
    } finally {
      setIsToggling(null);
    }
  };

  const handleAddCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newTaskName.trim()) return;
    setIsAddingTask(true);
    try {
      const res = await api.post(`/projects/${selectedProject.id}/checklist/`, {
        task_name: newTaskName
      });
      const updatedProj = res.data;
      setSelectedProject(updatedProj);
      setNewTaskName('');
      setProjects((prev) => prev.map((p) => (p.id === selectedProject.id ? updatedProj : p)));
    } catch (err) {
      console.error('Failed to add custom checklist item', err);
      alert('Error adding custom task.');
    } finally {
      setIsAddingTask(false);
    }
  };

  const handleDeleteTask = async (projId: number, itemId: number) => {
    if (!window.confirm('Are you sure you want to remove this checklist task?')) return;
    try {
      const res = await api.delete(`/projects/${projId}/checklist/${itemId}/`);
      const updatedProj = res.data;
      setSelectedProject(updatedProj);
      setProjects((prev) => prev.map((p) => (p.id === projId ? updatedProj : p)));
    } catch (err) {
      console.error('Failed to delete checklist item', err);
      alert('Error removing task.');
    }
  };

  // Canvas Drawing Handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = '#a855f7'; // Purple line
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';

    const coords = getEventCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const coords = getEventCoords(e, canvas);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const getEventCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const handleSignoffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Check if checklist completed
    const pendingTasks = selectedProject.checklists.filter(c => !c.is_completed).length;
    if (pendingTasks > 0) {
      alert(`Warning: There are still ${pendingTasks} pending tasks in the installation checklist.`);
    }

    const signatureData = canvas.toDataURL(); // Get Base64 PNG representation
    setIsSaving(true);

    try {
      await api.post(`/projects/${selectedProject.id}/signoff/`, {
        customer_representative_name: customerRep,
        remarks: remarks || undefined,
        satisfaction_rating: rating,
        customer_signature_data: signatureData,
        warranty_duration_months: warrantyDuration
      });
      alert('Handover Sign-off certificate submitted successfully! Project completed.');
      setCustomerRep('');
      setRemarks('');
      setRating(5);
      setWarrantyDuration(12);
      clearCanvas();
      setSelectedProject(null);
      fetchData();
    } catch (err) {
      console.error('Failed to submit handover sign-off', err);
      alert('Error submitting handover certificate.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-100">Handover & Sign-offs</h2>
        <p className="text-sm text-gray-400">Complete task checklists, capture client signatures, and close projects</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-purple-500">
          <Loader2 className="w-10 h-10 animate-spin" />
          <span className="text-xs text-gray-500 mt-2">Loading engineer workspace...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Projects List */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-200">Installation Queue</h3>
            </div>
            
            <input
              type="text"
              placeholder="Search by order or client name..."
              value={projectQuery}
              onChange={(e) => setProjectQuery(e.target.value)}
              className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-xs text-gray-300 placeholder:text-gray-600"
            />

            {projects.length === 0 ? (
              <div className="text-center py-12 bg-[#16171d] border border-gray-800 rounded-2xl">
                <ClipboardCheck className="w-10 h-10 text-gray-700 mx-auto mb-2" />
                <p className="text-gray-400 font-semibold text-xs">No project dispatches mapped</p>
              </div>
            ) : projects.filter(p => 
              p.order?.order_number.toLowerCase().includes(projectQuery.toLowerCase()) ||
              p.order?.customer.company_name.toLowerCase().includes(projectQuery.toLowerCase())
            ).length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-xs">
                No matching projects found
              </div>
            ) : (
              <div className="space-y-3">
                {projects
                  .filter(p => 
                    p.order?.order_number.toLowerCase().includes(projectQuery.toLowerCase()) ||
                    p.order?.customer.company_name.toLowerCase().includes(projectQuery.toLowerCase())
                  )
                  .map((proj) => (
                    <div
                      key={proj.id}
                      onClick={() => setSelectedProject(proj)}
                      className={`p-4 border rounded-xl cursor-pointer transition-all ${
                        selectedProject?.id === proj.id
                          ? 'bg-purple-950/15 border-purple-500/40 text-purple-200'
                          : 'bg-[#16171d] border-gray-800 text-gray-300 hover:border-gray-700'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="font-bold text-xs uppercase tracking-wider">
                          {proj.order?.order_number || 'STANDALONE'}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                          proj.status === 'Completed' ? 'bg-green-950/20 text-green-400 border-green-500/10' :
                          proj.status === 'In Progress' ? 'bg-amber-950/20 text-amber-400 border-amber-500/10' :
                          'bg-blue-950/20 text-blue-400 border-blue-500/10'
                        }`}>
                          {proj.status}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold mt-2 text-white">{proj.order?.customer.company_name}</h4>
                      {proj.scheduled_date && (
                        <p className="text-[10px] text-gray-500 flex items-center gap-1 mt-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(proj.scheduled_date).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Checklist & Sign-off workspace */}
          <div className="xl:col-span-2 space-y-6">
            {selectedProject ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Checklist column */}
                <div className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 space-y-4">
                  <h3 className="text-base font-bold text-gray-200 border-b border-gray-800 pb-3 flex items-center gap-2">
                    <ClipboardCheck className="w-5 h-5 text-purple-400" />
                    Installation Checklist
                  </h3>

                  <div className="space-y-2">
                    {selectedProject.checklists.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => selectedProject.status !== 'Completed' && handleToggleCheck(selectedProject.id, item.id)}
                        className={`flex items-center justify-between p-3 border rounded-xl transition-all select-none ${
                          selectedProject.status === 'Completed' ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          item.is_completed
                            ? 'bg-purple-950/10 border-purple-500/30 text-purple-300'
                            : 'bg-[#0d0e12] border-gray-800 text-gray-400 hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 overflow-hidden mr-2">
                          <span className="text-xs font-medium truncate">{item.task_name}</span>
                        </div>
                        <div className="flex items-center shrink-0">
                          {isToggling === item.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-purple-500" />
                          ) : item.is_completed ? (
                            <CheckCircle className="w-4.5 h-4.5 text-purple-400 fill-purple-950/40" />
                          ) : (
                            <div className="w-4.5 h-4.5 rounded-full border border-gray-700" />
                          )}
                          {selectedProject.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteTask(selectedProject.id, item.id);
                              }}
                              className="text-gray-500 hover:text-red-400 p-1 rounded transition-colors ml-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedProject.status !== 'Completed' && (
                    <form onSubmit={handleAddCustomTask} className="flex gap-2 border-t border-gray-800/60 pt-3.5">
                      <input
                        type="text"
                        placeholder="Add custom task..."
                        value={newTaskName}
                        onChange={(e) => setNewTaskName(e.target.value)}
                        className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-xs text-gray-200 placeholder:text-gray-600"
                        required
                      />
                      <button
                        type="submit"
                        disabled={isAddingTask}
                        className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {isAddingTask ? 'Adding...' : '+ Add'}
                      </button>
                    </form>
                  )}
                </div>

                {/* Handover Signoff column */}
                <div className="bg-[#16171d] border border-gray-800 rounded-2xl p-5 space-y-4">
                  <h3 className="text-base font-bold text-gray-200 border-b border-gray-800 pb-3 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-purple-400" />
                    Handover Certificate
                  </h3>

                  {selectedProject.status === 'Completed' ? (
                    <div className="text-center py-10 text-gray-500 space-y-2">
                      <ShieldCheck className="w-12 h-12 text-purple-400 mx-auto fill-purple-950/20" />
                      <p className="text-sm font-semibold">Certificate Already Signed</p>
                      <p className="text-xs">Project is fully executed and client signature is recorded.</p>
                    </div>
                  ) : (
                    <form onSubmit={handleSignoffSubmit} className="space-y-4">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1.5 uppercase">Customer Representative Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Mr. John Doe (IT Manager)"
                          value={customerRep}
                          onChange={(e) => setCustomerRep(e.target.value)}
                          className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-xs text-gray-200"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 mb-1.5 uppercase">Customer Satisfaction Rating</label>
                          <select
                            value={rating}
                            onChange={(e) => setRating(Number(e.target.value))}
                            className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-xs text-gray-300"
                          >
                            <option value="5">5/5 - Highly Satisfied</option>
                            <option value="4">4/5 - Satisfied</option>
                            <option value="3">3/5 - Average</option>
                            <option value="2">2/5 - Dissatisfied</option>
                            <option value="1">1/5 - Unsatisfied</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 mb-1.5 uppercase">Completion Remarks</label>
                          <input
                            type="text"
                            placeholder="e.g. System tested ok"
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                            className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-xs text-gray-200"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 mb-1.5 uppercase">Warranty Period (Months)</label>
                        <select
                          value={warrantyDuration}
                          onChange={(e) => setWarrantyDuration(Number(e.target.value))}
                          className="w-full p-2 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-xs text-gray-300"
                        >
                          <option value="3">3 Months</option>
                          <option value="6">6 Months</option>
                          <option value="12">12 Months (1 Year)</option>
                          <option value="24">24 Months (2 Years)</option>
                          <option value="36">36 Months (3 Years)</option>
                          <option value="60">60 Months (5 Years)</option>
                        </select>
                      </div>

                      {/* Signature Board canvas */}
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="block text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1">
                            <PenTool className="w-3.5 h-3.5 text-purple-400" />
                            Digital Signature Pad
                          </label>
                          <button
                            type="button"
                            onClick={clearCanvas}
                            className="text-[9px] font-bold text-purple-400 hover:text-purple-300 uppercase cursor-pointer"
                          >
                            Clear pad
                          </button>
                        </div>
                        <canvas
                          ref={canvasRef}
                          width={320}
                          height={120}
                          onMouseDown={startDrawing}
                          onMouseMove={draw}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          onTouchStart={startDrawing}
                          onTouchMove={draw}
                          onTouchEnd={stopDrawing}
                          className="w-full bg-[#0d0e12] border border-gray-800 rounded-xl cursor-crosshair h-28 touch-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSaving}
                        className="w-full py-2.5 mt-2 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-lg shadow-purple-500/10 flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Saving Signoff...
                          </>
                        ) : (
                          'Submit Handover'
                        )}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 bg-[#16171d] border border-gray-800 rounded-2xl flex flex-col justify-center items-center text-gray-600 text-center p-6">
                <ClipboardCheck className="w-10 h-10 text-gray-800 mb-2" />
                <span className="text-xs">Select an active installation project from the queue to start checking off tasks, draw signatures, and close projects.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
