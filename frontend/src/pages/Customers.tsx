import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Building2, User, Phone, Mail, Plus, Search, MapPin, Eye, FileSpreadsheet, Loader2 } from 'lucide-react';

interface Contact {
  name: string;
  designation?: string;
  email: string;
  mobile: string;
}

interface Customer {
  id: string;
  company_name: string;
  gstin?: string;
  address: string;
  email: string;
  mobile: string;
  alternate_mobile?: string;
  latitude?: number;
  longitude?: number;
  customer_type: string;
  contacts: Contact[];
}

export const Customers: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCust, setSelectedCust] = useState<Customer | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [custType, setCustType] = useState('Retail');
  const [contacts, setContacts] = useState<Contact[]>([{ name: '', designation: '', email: '', mobile: '' }]);

  const fetchCustomers = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/customers/');
      setCustomers(response.data);
    } catch (err) {
      console.error('Failed to fetch customers', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleAddContact = () => {
    setContacts([...contacts, { name: '', designation: '', email: '', mobile: '' }]);
  };

  const handleContactChange = (index: number, field: keyof Contact, value: string) => {
    const updated = [...contacts];
    updated[index] = { ...updated[index], [field]: value };
    setContacts(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        company_name: companyName,
        gstin: gstin || undefined,
        address,
        email,
        mobile,
        customer_type: custType,
        contacts: contacts.filter(c => c.name && c.email)
      };
      await api.post('/customers/', payload);
      setIsModalOpen(false);
      // Reset form
      setCompanyName('');
      setGstin('');
      setAddress('');
      setEmail('');
      setMobile('');
      setContacts([{ name: '', designation: '', email: '', mobile: '' }]);
      fetchCustomers();
    } catch (err) {
      console.error('Failed to create customer', err);
      alert('Error creating customer. Please check input parameters.');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.company_name.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase()) ||
    c.mobile.includes(search)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Customer Database</h1>
          <p className="text-sm text-gray-500 mt-1">Manage accounts, contact persons, and location details</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-500 hover:to-blue-400 text-white font-medium rounded-xl flex items-center gap-2 shadow-lg shadow-purple-500/10 cursor-pointer text-sm transition-all transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {/* Filters & search */}
      <div className="flex gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-500" />
          <input
            type="text"
            placeholder="Search by company name, email, or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#16171d] border border-gray-800 rounded-xl focus:border-purple-500 focus:ring-1 focus:ring-purple-500/20 text-sm outline-none text-gray-200"
          />
        </div>
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer list table */}
        <div className="lg:col-span-2 bg-[#16171d] border border-gray-800 rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex flex-col items-center justify-center text-purple-500 gap-3">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm text-gray-500">Loading accounts...</span>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <Building2 className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="font-semibold text-gray-400">No customers found</p>
              <p className="text-xs text-gray-600 mt-1">Get started by creating a customer account.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="bg-[#0d0e12]/60 border-b border-gray-800 text-xs font-semibold text-gray-400 uppercase">
                  <tr>
                    <th className="p-4">Company</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Contact</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {filteredCustomers.map((cust) => (
                    <tr key={cust.id} className="hover:bg-gray-800/30 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-gray-200">{cust.company_name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{cust.gstin ? `GST: ${cust.gstin}` : 'No GST Registration'}</div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          cust.customer_type === 'Corporate' ? 'bg-purple-950/20 text-purple-400 border-purple-500/10' : 'bg-blue-950/20 text-blue-400 border-blue-500/10'
                        }`}>
                          {cust.customer_type}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5 text-gray-300">
                          <Phone className="w-3.5 h-3.5 text-gray-500" />
                          <span>{cust.mobile}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                          <Mail className="w-3.5 h-3.5 text-gray-500" />
                          <span>{cust.email}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => setSelectedCust(cust)}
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

        {/* Selected Customer Details panel */}
        <div className="bg-[#16171d] border border-gray-800 rounded-2xl p-6 h-fit">
          <h3 className="text-lg font-bold text-gray-200 mb-4 pb-2 border-b border-gray-800 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-purple-400" />
            Account Details
          </h3>
          {selectedCust ? (
            <div className="space-y-5">
              <div>
                <h4 className="text-xl font-bold text-white">{selectedCust.company_name}</h4>
                <p className="text-xs text-purple-400 font-semibold mt-1 uppercase tracking-wider">{selectedCust.customer_type} Customer</p>
              </div>

              <div className="space-y-2 text-sm text-gray-300">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4.5 h-4.5 text-gray-500 flex-shrink-0 mt-0.5" />
                  <span>{selectedCust.address}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4.5 h-4.5 text-gray-500" />
                  <span>{selectedCust.mobile}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4.5 h-4.5 text-gray-500" />
                  <span>{selectedCust.email}</span>
                </div>
              </div>

              {selectedCust.contacts.length > 0 && (
                <div className="pt-4 border-t border-gray-800/80">
                  <h5 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Key Contact Persons</h5>
                  <div className="space-y-3">
                    {selectedCust.contacts.map((contact, idx) => (
                      <div key={idx} className="p-3 bg-[#0d0e12] border border-gray-800 rounded-xl">
                        <div className="font-semibold text-gray-200 text-sm flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-purple-400" />
                          {contact.name}
                        </div>
                        <div className="text-xs text-gray-500 mt-1 capitalize">{contact.designation || 'Representative'}</div>
                        <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-gray-800/60 text-xs text-gray-400">
                          <div>📞 {contact.mobile}</div>
                          <div className="truncate">✉️ {contact.email}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-600">
              <Building2 className="w-10 h-10 text-gray-800 mx-auto mb-2" />
              <span className="text-xs">Select a customer from the database list to inspect profile details.</span>
            </div>
          )}
        </div>
      </div>

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-[#16171d] border border-gray-800 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl animate-fade-in text-gray-200">
            <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">Add Customer Account</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Company Name</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Mobile Number</label>
                  <input
                    type="text"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Registered Address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase">Customer Type</label>
                  <select
                    value={custType}
                    onChange={(e) => setCustType(e.target.value)}
                    className="w-full p-2.5 bg-[#0d0e12] border border-gray-800 rounded-xl focus:border-purple-500 outline-none text-sm text-gray-300"
                  >
                    <option value="Retail">Retail Client</option>
                    <option value="Corporate">Corporate Client</option>
                    <option value="Government">Government / Public Sector</option>
                  </select>
                </div>
              </div>

              {/* Contacts section */}
              <div className="pt-4 border-t border-gray-800">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="text-sm font-bold text-purple-400 uppercase">Contact Persons</h4>
                  <button
                    type="button"
                    onClick={handleAddContact}
                    className="px-2 py-1 bg-purple-950/40 border border-purple-500/20 text-purple-300 hover:text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    + Add Person
                  </button>
                </div>
                <div className="space-y-3">
                  {contacts.map((contact, idx) => (
                    <div key={idx} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 bg-[#0d0e12] border border-gray-800 rounded-xl">
                      <input
                        type="text"
                        placeholder="Full Name"
                        value={contact.name}
                        onChange={(e) => handleContactChange(idx, 'name', e.target.value)}
                        className="p-2 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Designation"
                        value={contact.designation}
                        onChange={(e) => handleContactChange(idx, 'designation', e.target.value)}
                        className="p-2 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none"
                      />
                      <input
                        type="email"
                        placeholder="Email"
                        value={contact.email}
                        onChange={(e) => handleContactChange(idx, 'email', e.target.value)}
                        className="p-2 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Mobile"
                        value={contact.mobile}
                        onChange={(e) => handleContactChange(idx, 'mobile', e.target.value)}
                        className="p-2 bg-[#16171d] border border-gray-800 rounded-lg text-xs outline-none"
                      />
                    </div>
                  ))}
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
                      Saving...
                    </>
                  ) : (
                    'Save Account'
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
