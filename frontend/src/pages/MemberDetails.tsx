import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, RefreshCw, MessageSquare, CreditCard,
  Phone, Mail, MapPin, Calendar, Clock,
  Receipt, Plus, Trash2, CheckCircle, Edit3, AlertTriangle
} from 'lucide-react';
import { Member, ReceiptData } from '../types';
import { api } from '../services/api';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ProfilePhotoPicker } from '../components/common/ProfilePhotoPicker';
import { MonthlyPresenceCard } from '../components/members/MonthlyPresenceCard';

interface MemberDetailsProps {
  memberId: number;
  onBack: () => void;
  onRenew: (memberId: number) => void;
  onTakePayment: (memberId: number) => void;
  onOpenWhatsApp: (memberId: number) => void;
  onViewReceipt: (receiptData: ReceiptData) => void;
  onDeleteSuccess?: (memberName: string, memberIdStr: string) => void;
}

export const MemberDetails: React.FC<MemberDetailsProps> = ({
  memberId,
  onBack,
  onRenew,
  onTakePayment,
  onOpenWhatsApp,
  onViewReceipt,
  onDeleteSuccess,
}) => {
  const [member, setMember] = useState<Member | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'memberships' | 'payments'
  >('overview');

  // Edit & Delete Modals
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState<string | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState<boolean>(false);

  const [editForm, setEditForm] = useState<{
    full_name: string;
    phone: string;
    email: string;
    dob: string;
    joining_date: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER';
    address: string;
    emergency_contact_name: string;
    emergency_contact_phone: string;
    aadhar_number: string;
    notes: string;
  }>({
    full_name: '',
    phone: '',
    email: '',
    dob: '',
    joining_date: '',
    gender: 'MALE',
    address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    aadhar_number: '',
    notes: '',
  });

  const handleOpenEdit = () => {
    if (!member) return;
    setEditForm({
      full_name: member.full_name || '',
      phone: member.phone || '',
      email: member.email || '',
      dob: member.dob || '',
      joining_date: member.joining_date || '',
      gender: (member.gender as 'MALE' | 'FEMALE' | 'OTHER') || 'MALE',
      address: member.address || '',
      emergency_contact_name: member.emergency_contact_name || '',
      emergency_contact_phone: member.emergency_contact_phone || '',
      aadhar_number: member.aadhar_number || '',
      notes: member.notes || '',
    });
    setEditPhotoFile(null);
    setEditPhotoPreview(member.photo || null);
    setPhotoRemoved(false);
    setEditError(null);
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    if (!editForm.full_name.trim() || !editForm.phone.trim() || !editForm.gender || !editForm.address.trim()) {
      setEditError('Please fill in all compulsory fields (Full Name, Phone, Gender, Address).');
      return;
    }

    if (editForm.emergency_contact_phone.trim() && editForm.emergency_contact_phone.trim().length < 10) {
      setEditError('Please enter a valid 10-digit emergency contact phone number.');
      return;
    }

    const rawAadhar = editForm.aadhar_number.replace(/\s/g, '');
    if (rawAadhar && rawAadhar.length !== 12) {
      setEditError('Please enter a valid 12-digit Aadhaar number, or leave it blank.');
      return;
    }

    setIsUpdating(true);
    setEditError(null);
    try {
      const updatePayload: Record<string, any> = {
        full_name: editForm.full_name.trim(),
        phone: editForm.phone.trim(),
        email: editForm.email.trim() || undefined,
        dob: editForm.dob || null,
        joining_date: editForm.joining_date,
        gender: editForm.gender,
        address: editForm.address.trim(),
        aadhar_number: editForm.aadhar_number.trim(),
        emergency_contact_name: editForm.emergency_contact_name.trim() || 'Emergency Contact',
        emergency_contact_phone: editForm.emergency_contact_phone.trim(),
        notes: editForm.notes.trim(),
      };

      let submitData: Partial<Member> | FormData = updatePayload;
      if (editPhotoFile) {
        const multipart = new FormData();
        Object.entries(updatePayload).forEach(([k, v]) => {
          if (v !== undefined && v !== null) {
            multipart.append(k, String(v));
          }
        });
        multipart.append('photo', editPhotoFile);
        submitData = multipart;
      } else if (photoRemoved) {
        updatePayload.photo = null;
      }

      const updated = await api.updateMember(member.id, submitData);
      setMember((prev) => {
        if (!prev) return updated;
        return {
          ...prev,
          ...updated,
          current_plan: updated.current_plan || prev.current_plan,
          membership_status: updated.membership_status || prev.membership_status,
          days_remaining: updated.days_remaining ?? prev.days_remaining,
          memberships: (updated.memberships && updated.memberships.length > 0) ? updated.memberships : prev.memberships,
          payments: (updated.payments && updated.payments.length > 0) ? updated.payments : prev.payments,
        };
      });
      setIsEditModalOpen(false);
      setToast({
        message: `Member "${updated.full_name}" was successfully updated!`,
        type: 'success',
      });
      setTimeout(() => setToast(null), 4000);
      fetchMember();
    } catch (err: any) {
      setEditError(err.response?.data?.detail || 'Failed to update member information.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!member) return;
    setIsDeleting(true);
    try {
      const memberName = member.full_name;
      const memberCode = member.member_id;
      await api.deleteMember(member.id);
      setIsDeleteModalOpen(false);
      if (onDeleteSuccess) {
        onDeleteSuccess(memberName, memberCode);
      } else {
        onBack();
      }
    } catch (err: any) {
      setToast({
        message: err.response?.data?.detail || 'Failed to delete member.',
        type: 'error',
      });
      setTimeout(() => setToast(null), 4000);
      setIsDeleting(false);
    }
  };

  const fetchMember = async () => {
    setIsLoading(true);
    try {
      const res = await api.getMember(memberId);
      setMember(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMember();
  }, [memberId]);

  if (isLoading || !member) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 text-slate-400">
        <RefreshCw className="w-8 h-8 text-orange-500 animate-spin" />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Loading Member Profile...
        </span>
      </div>
    );
  }

  const activeMembership = member.memberships?.find((m: any) => m.status === 'ACTIVE' || m.status === 'EXPIRING_SOON') || member.memberships?.[0];
  const currentPlan = member.current_plan || activeMembership?.plan_name || 'None';
  const pendingDue = Number(member.pending_amount ?? member.total_pending ?? activeMembership?.pending_amount ?? 0) || 0;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-sm transition-colors self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Members</span>
        </button>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {pendingDue > 0 && (
            <button
              onClick={() => onTakePayment(member.id)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all shadow-sm"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Collect ₹{pendingDue.toLocaleString('en-IN')} Due</span>
            </button>
          )}

          <button
            onClick={() => onOpenWhatsApp(member.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
            <span>WhatsApp</span>
          </button>

          <button
            onClick={handleOpenEdit}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-sm border border-slate-200"
            title="Edit Member Information"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-600" />
            <span>Edit Profile</span>
          </button>

          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all shadow-sm"
            title="Delete Member"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>Delete</span>
          </button>

          <button
            onClick={() => onRenew(member.id)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Renew Plan</span>
          </button>
        </div>
      </div>

      {/* Member Profile Header Card */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-6">
            {member.photo ? (
              <img
                src={member.photo}
                alt={member.full_name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl object-cover border-2 border-orange-300 shadow-md flex-shrink-0 bg-white"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white font-black text-2xl sm:text-3xl font-heading flex items-center justify-center shadow-md shadow-orange-500/20 flex-shrink-0">
                {member.first_name?.charAt(0) || 'M'}
              </div>
            )}

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-heading tracking-tight">
                  {member.full_name}
                </h1>
                <StatusBadge status={member.membership_status} size="sm" />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
                <span className="font-mono text-orange-600 font-bold bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200">
                  {member.member_id}
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="w-3 h-3 text-slate-400" />
                  +91 {member.phone}
                </span>
                {member.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3 text-slate-400" />
                    {member.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:border-l sm:border-slate-100 sm:pl-6 text-xs">
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Current Plan</span>
              <span className="font-bold text-slate-900 text-sm block mt-0.5">
                {currentPlan}
              </span>
              <span className="text-[10px] text-slate-500 block">
                {member.days_remaining > 0
                  ? `${member.days_remaining} Days Left`
                  : currentPlan !== 'None'
                    ? 'Active'
                    : 'No Active Plan'}
              </span>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Pending Due</span>
              <span
                className={`font-black text-sm block mt-0.5 ${pendingDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
              >
                ₹{pendingDue.toLocaleString('en-IN')}
              </span>
              {pendingDue > 0 ? (
                <button
                  onClick={() => onTakePayment(member.id)}
                  className="text-[10px] font-bold text-rose-600 underline block"
                >
                  Clear Dues →
                </button>
              ) : (
                <span className="text-[10px] text-emerald-600 font-bold block">Paid in Full</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Profile Tabs Bar */}
      <div className="flex border-b border-slate-200 text-xs font-bold gap-1 overflow-x-auto pb-1">
        {[
          { id: 'overview', label: 'Personal & Gym Details' },
          { id: 'memberships', label: `Memberships History (${member.memberships?.length || 0})` },
          { id: 'payments', label: `Receipts & Payments (${member.payments?.length || 0})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition-all ${activeTab === t.id
              ? 'bg-orange-500 text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-panel p-6 rounded-3xl space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">
                Personal Information
              </h3>
              <div className="space-y-3 text-xs text-slate-600">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Date of Birth:</span>
                  <span className="font-semibold text-slate-800">{member.dob || 'Not provided'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Gender:</span>
                  <span className="font-semibold text-slate-800">{member.gender}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Residential Address:</span>
                  <span className="font-semibold text-slate-800">{member.address || 'Sinnar'}</span>
                </div>
                {member.aadhar_number && (
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span>Aadhaar Number:</span>
                    <span className="font-semibold text-slate-800 font-mono">{member.aadhar_number}</span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Emergency Contact:</span>
                  <span className="font-semibold text-slate-800">
                    {member.emergency_contact_name || '—'}{' '}
                    {member.emergency_contact_phone && `(+91 ${member.emergency_contact_phone})`}
                  </span>
                </div>
              </div>
            </div>

            <div className="glass-panel p-6 rounded-3xl space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">
                Gym Subscription Details
              </h3>
              <div className="space-y-3 text-xs text-slate-600">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Joining Date:</span>
                  <span className="font-semibold text-slate-800">
                    {(() => {
                      const jd = member.joining_date;
                      if (!jd) return '—';
                      const d = new Date(jd.includes('T') ? jd : `${jd}T00:00:00`);
                      return isNaN(d.getTime()) ? jd : d.toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      });
                    })()}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Current Plan:</span>
                  <span className="font-semibold text-orange-600">{currentPlan}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Lead Source:</span>
                  <span className="font-semibold text-slate-800">{member.source}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Month-Wise Member Presence Timeline */}
          <MonthlyPresenceCard member={member} />
        </div>
      )}

      {/* Tab 2: Memberships History */}
      {activeTab === 'memberships' && (
        <div className="glass-panel rounded-2xl overflow-hidden border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                <th className="py-3 px-4">Plan Name</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">End Date</th>
                <th className="py-3 px-4">Final Fee</th>
                <th className="py-3 px-4">Paid</th>
                <th className="py-3 px-4">Pending Due</th>
                <th className="py-3 px-4">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {member.memberships?.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900">{m.plan_name}</td>
                  <td className="py-3 px-4 text-slate-600">
                    {new Date(m.start_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    {new Date(m.end_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    ₹{Number(m.final_amount).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 font-bold text-emerald-600">
                    ₹{Number(m.paid_amount).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 font-bold text-rose-600">
                    {Number(m.pending_amount) > 0 ? (
                      `₹${Number(m.pending_amount).toLocaleString('en-IN')}`
                    ) : (
                      <span className="text-emerald-600">✓ Settled</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${m.is_renewal
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                    >
                      {m.is_renewal ? 'Renewal' : 'Initial Enrollment'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Payments & Receipts */}
      {activeTab === 'payments' && (
        <div className="glass-panel rounded-2xl overflow-hidden border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Cashier</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {member.payments?.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-orange-600">{p.receipt_number}</td>
                  <td className="py-3 px-4 text-slate-600">
                    {new Date(p.payment_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{p.payment_method}</td>
                  <td className="py-3 px-4 font-black text-emerald-600">
                    ₹{Number(p.amount).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-slate-500">{p.received_by_name || 'Admin'}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={async () => {
                        const receiptData = await api.getReceipt(p.id);
                        onViewReceipt(receiptData);
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1"
                    >
                      <Receipt className="w-3.5 h-3.5 text-orange-600" />
                      <span>Print Receipt</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Member Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Member Information"
        subtitle={`Member ID: ${member.member_id}`}
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
          {editError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{editError}</span>
            </div>
          )}

          <ProfilePhotoPicker
            previewUrl={editPhotoPreview}
            onChange={(file, preview) => {
              setEditPhotoFile(file);
              setEditPhotoPreview(preview);
              setPhotoRemoved(!file && !preview);
            }}
            onError={(msg) => setEditError(msg)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={editForm.full_name}
                onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                maxLength={10}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Email Address <span className="text-slate-400 font-normal text-xs">(Optional)</span>
              </label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                placeholder="e.g. sachin.j@gmail.com"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Admission / Joining Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={editForm.joining_date}
                onChange={(e) => setEditForm({ ...editForm, joining_date: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Date of Birth <span className="text-slate-400 font-normal text-xs">(Optional)</span>
              </label>
              <input
                type="date"
                value={editForm.dob}
                onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Gender <span className="text-rose-600">*</span>
              </label>
              <select
                value={editForm.gender}
                onChange={(e) => setEditForm({ ...editForm, gender: e.target.value as 'MALE' | 'FEMALE' | 'OTHER' })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">
                Residential Address <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Emergency Contact Phone <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="tel"
                value={editForm.emergency_contact_phone}
                onChange={(e) => setEditForm({ ...editForm, emergency_contact_phone: e.target.value })}
                placeholder="9822000000"
                maxLength={10}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Emergency Contact Name / Relation
              </label>
              <input
                type="text"
                value={editForm.emergency_contact_name}
                onChange={(e) => setEditForm({ ...editForm, emergency_contact_name: e.target.value })}
                placeholder="Father / Spouse"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">
                Aadhaar Card No. <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={editForm.aadhar_number}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^\d]/g, '').slice(0, 12);
                  const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
                  setEditForm({ ...editForm, aadhar_number: formatted });
                }}
                placeholder="1234 5678 9012"
                maxLength={14}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">Notes / Remarks</label>
              <textarea
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                rows={2}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {isUpdating ? 'Saving Changes...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Member Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Member Profile"
        subtitle={`Member: ${member.full_name} (${member.member_id})`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs text-slate-700">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
            <div className="flex items-center gap-2 font-bold text-sm text-rose-900">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>Are you sure you want to delete this member?</span>
            </div>
            <p className="text-[11px] text-rose-700 pl-7">
              This will remove <strong>{member.full_name}</strong> ({member.member_id}) from the active registry. All historical payments will remain preserved in audit logs.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(false)}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-md shadow-rose-500/20 disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Yes, Delete Member'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold ${toast.type === 'success'
            ? 'bg-slate-900 text-white border-slate-700'
            : 'bg-rose-600 text-white border-rose-700'
            }`}>
            {toast.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-300 flex-shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
};
