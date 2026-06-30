import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  Building2,
  PhoneCall,
  ClipboardList,
  FileText,
  Boxes,
  LogOut,
  Wrench,
  UserCheck,
  BadgeCheck,
  Briefcase,
  ClipboardCheck
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
}

export const getRoleType = (role: string): 'Admin' | 'Sales' | 'Service' => {
  const r = role.toLowerCase();
  if (r.includes('admin') || r.includes('manager') || r.includes('account')) {
    return 'Admin';
  }
  if (r.includes('sales') || r.includes('support') || r.includes('dealer')) {
    return 'Sales';
  }
  return 'Service'; // Service Engineer, Installation Engineer, Technician, etc.
};

export const Sidebar: React.FC<SidebarProps> = ({ isOpen }) => {
  const { user, logout } = useAuth();

  const links = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'Sales', 'Service'] },
    { to: '/users', label: 'User Management', icon: UserCheck, roles: ['Admin'] },
    { to: '/customers', label: 'Customers', icon: Building2, roles: ['Admin', 'Sales', 'Service'] },
    { to: '/leads', label: 'Leads', icon: Users, roles: ['Admin', 'Sales', 'Service'] },
    { to: '/appointments', label: 'Appointments', icon: PhoneCall, roles: ['Admin', 'Sales', 'Service'] },
    { to: '/surveys', label: 'Site Surveys', icon: ClipboardList, roles: ['Admin', 'Service'] },
    { to: '/proposals', label: 'Proposals', icon: FileText, roles: ['Admin', 'Sales'] },
    { to: '/orders', label: 'Orders', icon: BadgeCheck, roles: ['Admin', 'Sales', 'Service'] },
    { to: '/projects', label: 'Projects', icon: Briefcase, roles: ['Admin', 'Service'] },
    { to: '/handover', label: 'Handovers', icon: ClipboardCheck, roles: ['Admin', 'Service'] },
    { to: '/inventory', label: 'Inventory', icon: Boxes, roles: ['Admin', 'Service'] },
    { to: '/complaints', label: 'Complaints', icon: Wrench, roles: ['Admin', 'Service'] },
  ];

  const roleName = typeof user?.role === 'string' ? user.role : user?.role?.name || 'Admin';
  const roleType = getRoleType(roleName);

  const filteredLinks = links.filter((link) => {
    return link.roles.includes(roleType);
  });

  return (
    <aside
      className={`fixed top-0 left-0 z-40 w-56 h-screen pt-20 transition-transform ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } bg-[#16171d] border-r border-gray-800 lg:translate-x-0`}
    >
      <div className="h-full px-3 py-4 overflow-y-auto flex flex-col justify-between">
        <ul className="space-y-2 font-medium">
          {filteredLinks.map((link) => {
            const Icon = link.icon;
            return (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    `flex items-center p-3 text-gray-300 rounded-xl hover:bg-gray-800 hover:text-white transition-all group ${
                      isActive ? 'bg-gradient-to-r from-purple-900/40 to-blue-900/40 text-purple-400 border border-purple-500/20' : 'border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-5 h-5 transition duration-75 group-hover:text-purple-400" />
                  <span className="ms-3 text-sm">{link.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>

        {/* User Card & Logout */}
        <div className="pt-4 border-t border-gray-800/80">
          <div className="flex items-center gap-3 p-2 mb-4 bg-[#0d0e12] rounded-xl border border-gray-800">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-purple-500 to-blue-500 flex items-center justify-center font-bold text-white uppercase shadow-md">
              {user?.name?.slice(0, 2) || 'US'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-200 truncate">{user?.name}</p>
              <p className="text-xs text-purple-400 truncate font-medium">
                {roleName}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center p-3 text-red-400 hover:text-red-300 rounded-xl hover:bg-red-950/20 border border-transparent hover:border-red-500/10 transition-all font-medium text-sm cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span className="ms-3">Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
