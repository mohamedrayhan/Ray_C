import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6">
      <ShieldAlert className="w-16 h-16 text-purple-500 mb-4 animate-bounce" />
      <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2">404 - Page Not Found</h1>
      <p className="text-gray-500 mb-6 max-w-md">
        The resource you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/dashboard"
        className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-500 text-white font-semibold rounded-xl hover:from-purple-500 hover:to-blue-400 transition-all shadow-lg shadow-purple-500/20"
      >
        Return to Dashboard
      </Link>
    </div>
  );
};
