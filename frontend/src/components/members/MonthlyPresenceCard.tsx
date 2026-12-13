import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  MinusCircle,
  CalendarCheck,
} from 'lucide-react';
import { Member } from '../../types';
import {
  buildMemberYearPresence,
  getAvailablePresenceYears,
  MonthPresenceItem,
} from '../../utils/memberPresence';

interface MonthlyPresenceCardProps {
  member: Member;
}

const STATUS_STYLE: Record<
  MonthPresenceItem['status'],
  {
    card: string;
    badge: string;
    label: string;
    subtextColor: string;
  }
> = {
  PRESENT: {
    card: 'bg-emerald-50/70 border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    label: 'Present',
    subtextColor: 'text-emerald-700',
  },
  ABSENT: {
    card: 'bg-rose-50/70 border-rose-200',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    label: 'Absent',
    subtextColor: 'text-rose-700',
  },
  COVERED: {
    card: 'bg-sky-50/70 border-sky-200',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    label: 'Active Plan',
    subtextColor: 'text-sky-700',
  },
  NOT_JOINED: {
    card: 'bg-slate-50/70 border-slate-200/80',
    badge: 'bg-slate-100 text-slate-500 border-slate-200',
    label: 'Not Joined',
    subtextColor: 'text-slate-400',
  },
  UPCOMING: {
    card: 'bg-slate-50/50 border-slate-200/70',
    badge: 'bg-slate-100 text-slate-500 border-slate-200',
    label: 'Upcoming',
    subtextColor: 'text-slate-400',
  },
};

export const MonthlyPresenceCard: React.FC<MonthlyPresenceCardProps> = ({ member }) => {
  const memberships = useMemo(() => member.memberships || [], [member.memberships]);
  const availableYears = useMemo(
    () => getAvailablePresenceYears(memberships, member.joining_date),
    [memberships, member.joining_date]
  );

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(
    availableYears.includes(currentYear) ? currentYear : availableYears[0]
  );

  const activeYear = availableYears.includes(selectedYear)
    ? selectedYear
    : availableYears[0];

  const summary = useMemo(
    () => buildMemberYearPresence(memberships, member.joining_date, activeYear),
    [memberships, member.joining_date, activeYear]
  );

  const renderStatusIcon = (status: MonthPresenceItem['status']) => {
    switch (status) {
      case 'PRESENT':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />;
      case 'ABSENT':
        return <XCircle className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />;
      case 'COVERED':
        return <CalendarCheck className="w-3.5 h-3.5 text-sky-600 flex-shrink-0" />;
      case 'NOT_JOINED':
        return <MinusCircle className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />;
      case 'UPCOMING':
        return <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />;
    }
  };

  return (
    <div className="glass-panel p-5 sm:p-6 rounded-3xl space-y-5 border border-slate-200 shadow-sm">
      {/* Header & Year Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center flex-shrink-0 mt-0.5">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Month-Wise Presence ({activeYear})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Tracks active and gap months across the member&apos;s subscription timeline
            </p>
          </div>
        </div>

        {/* Year Switcher + Summary Counts */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {summary.presentCount} Present
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" />
            {summary.absentCount} Absent
          </span>
          {summary.coveredCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
              <CalendarCheck className="w-3.5 h-3.5" />
              {summary.coveredCount} Ahead
            </span>
          )}

          {availableYears.length > 1 && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 ml-1">
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    yr === activeYear
                      ? 'bg-white text-orange-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 12-Month Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {summary.months.map((item) => {
          const style = STATUS_STYLE[item.status];
          return (
            <div
              key={`${item.year}-${item.monthIndex}`}
              className={`p-3 rounded-2xl border transition-all flex flex-col justify-between min-h-[104px] ${
                style.card
              } ${item.isCurrentMonth ? 'ring-2 ring-orange-400/80 shadow-xs' : ''}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-black text-slate-900 font-heading">
                  {item.monthShort} {String(item.year).slice(-2)}
                </span>
                {item.isCurrentMonth && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-orange-500 text-white uppercase tracking-wide">
                    Now
                  </span>
                )}
              </div>

              <div className="my-2">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${style.badge}`}
                >
                  {renderStatusIcon(item.status)}
                  <span>{style.label}</span>
                </span>
              </div>

              <div className={`text-[10px] font-medium leading-tight ${style.subtextColor}`}>
                {item.status === 'PRESENT' || item.status === 'COVERED' ? (
                  <>
                    <span className="block font-semibold truncate" title={item.planNames.join(', ')}>
                      {item.planNames[0]}
                    </span>
                    <span className="block opacity-80 mt-0.5">
                      {item.rangeLabel} ({item.activeDays}d)
                    </span>
                  </>
                ) : item.status === 'ABSENT' ? (
                  <span>No active plan</span>
                ) : item.status === 'NOT_JOINED' ? (
                  <span>Before joining</span>
                ) : (
                  <span>Future month</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
