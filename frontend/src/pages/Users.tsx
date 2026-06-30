import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { UserCheck, Plus, Search, User, Key, Mail, ShieldAlert, Edit3, Loader2, Trash2 } from 'lucide-react';

interface Role {
  id: number;
  name: string;
  description?: string;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  role: Role;
  created_at: string;
}

export const Users: React.FC = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  // Form states (Create)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<number>(1);

  // Form states (Edit)
  const [editName, setEditName] = useState('');
  const [editRoleId, setEditRoleId] = useState<number>(1);
  const [editIsActive, setEditIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchUsersAndRoles = async () => {
    setIsLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.get('/users/'),
        api.get('/users/roles/')
      ]);
      setUsers(usersRes.data);
      setRoles(rolesRes.data);
      if (rolesRes.data.length > 0) {
        setRoleId(rolesRes.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load user records', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsersAndRoles();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name,
        email,
        password,
        role_id: roleId,
        is_active: true
      };
      await api.post('/users/', payload);
      setIsCreateModalOpen(false);
      // Reset
      setName('');
      setEmail('');
      setPassword('');
      fetchUsersAndRoles();
    } catch (err) {
      console.error('Failed to register user', err);
      alert('Error creating user account. Verify admin permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditClick = (user: UserProfile) => {
    setSelectedUser(user);
    setEditName(user.name);
    setEditRoleId(user.role.id);
    setEditIsActive(user.is_active);
    setIsEditModalOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setIsSaving(true);
    try {
      await api.put(`/users/${selectedUser.id}/`, null, {
        params: {
          name: editName,
          role_id: editRoleId,
          is_active: editIsActive
        }
      });
      setIsEditModalOpen(false);
      fetchUsersAndRoles();
    } catch (err) {
      console.error('Failed to update user', err);
      alert('Error updating user. Verify permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = async (userId: string) => {
    if (window.confirm("Are you sure you want to permanently remove this employee account?")) {
      try {
        await api.delete(`/users/${userId}/`);
        fetchUsersAndRoles();
      } catch (err) {
        console.error("Failed to delete user", err);
        alert("Error removing user. Verify admin permissions.");
      }
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Employee & User Directory</h1>
          <p className="text-sm text-gray-500 mt-1">Register system staff, configure roles, and assign departments</p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white font-medium rounded-xl flex items-center gap-2 shadow-lg shadow-purple-500/10 cursor-pointer text-sm transition-all transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Add Employee
        </button>
      </div>

      {/* Search Filter */}
      <div className="flex gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-500" />
          <input
            type="text"
            placeholder="Search employees by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#16171d] border border-gray-800 rounded-xl focus:border-purple-500 focus:ring-1 focus:ring-purple-500/20 text-sm outline-none text-gray-200"
          />
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center text-purple-500 gap-3">
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-sm text-gray-500">Loading user directory...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <UserCheck className="w-12 h-12 text-gray-700 mx-auto mb-3" />
            <p className="font-semibold text-gray-400">No employees registered</p>
            <p className="text-xs text-gray-600 mt-1">Register new team members to populate lists.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="bg-[#0d0e12]/60 border-b border-gray-800 text-xs font-semibold text-gray-400 uppercase">
                <tr>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Role & Access</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Joined On</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {filteredUsers.map((emp) => (
                  <tr key={emp.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-purple-900/30 border border-purple-500/20 text-purple-400 font-bold flex items-center justify-center text-sm uppercase">
                          {emp.name.slice(0, 2)}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-200">{emp.name}</div>
                          <div className="text-xs text-gray-500 mt-0.5">{emp.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-950/20 text-purple-400 border border-purple-500/10">
                        {emp.role.name}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        emp.is_active ? 'text-green-400' : 'text-gray-500'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${emp.is_active ? 'bg-green-400' : 'bg-gray-600'}`}></span>
                        {emp.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="p-4 text-xs text-gray-500">
                      {new Date(emp.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 flex gap-2">
                      <button
                        onClick={() => handleEditClick(emp)}
                        className="p-1.5 bg-gray-800 hover:bg-purple-900/40 text-gray-400 hover:text-purple-400 border border-gray-700 rounded-lg cursor-pointer transition-all"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(emp.id)}
                        className="p-1.5 bg-gray-800 hover:bg-red-950/40 text-gray-400 hover:text-red-400 border border-gray-700 rounded-lg cursor-pointer transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Creation Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl animate-fade-in text-gray-200">
            <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent flex items-center gap-2">
              <User className="w-5 h-5 text-purple-400" />
              Register User Account
            </h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="email"
                    required
                    placeholder="john@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Password</label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Enterprise Role</label>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(Number(e.target.value))}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800 mt-6">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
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
                    'Register Account'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#16171d] border border-gray-800 rounded-2xl p-6 shadow-2xl animate-fade-in text-gray-200">
            <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-purple-400" />
              Configure User Profile
            </h3>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Role Assignment</label>
                <select
                  value={editRoleId}
                  onChange={(e) => setEditRoleId(Number(e.target.value))}
                  className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between p-3 bg-[#0d0e12] border border-gray-800 rounded-xl">
                <span className="text-sm font-semibold text-gray-300">Authorize active system login</span>
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="w-5 h-5 rounded border-gray-850 bg-[#0d0e12] text-purple-600 focus:ring-purple-500/20"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800 mt-6">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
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
                    'Save Profile'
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
