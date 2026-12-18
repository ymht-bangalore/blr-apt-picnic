'use client';

import React from 'react';
import {
    DocumentFolder24Regular,
    People24Regular,
    Money24Regular,
    Clock24Regular,
    Clock16Regular,
    CheckmarkCircle16Regular,
    DismissCircle16Regular,
    Prohibited16Regular
} from '@fluentui/react-icons';
import {getAttendeeFare, getPicnicConfig} from '@/lib/publicConfig';

interface Submission {
    id: string;
    picnic_id?: string;
    created_at: string;
    people: Array<{ name: string; mobile: string; ageGroup?: string; cancelled?: boolean }>;
    amount: number;
    pickup_point?: string;
    screenshot_url: string;
    status: string;
}

interface AdminStatsProps {
    submissions: Submission[];
}

export default function AdminStats({submissions}: AdminStatsProps) {
    const totalSubmissions = submissions.length;

    const totalAttendees = submissions.reduce(
        (acc, curr) => acc + (curr.people?.length || 0),
        0
    );

    const verifiedSubmissions = submissions.filter(s => s.status === 'verified');
    const pendingSubmissions = submissions.filter(s => s.status === 'pending');
    const rejectedSubmissions = submissions.filter(s => s.status === 'rejected');

    let verifiedAttendees = 0;
    let pendingAttendees = 0;
    let rejectedAttendees = 0;
    let cancelledAttendees = 0;
    let totalCancelledRevenue = 0;

    submissions.forEach(sub => {
        const people = sub.people || [];
        if (sub.status === 'verified') {
            const subPicnicConfig = getPicnicConfig(sub.picnic_id);
            people.forEach(person => {
                if (person.cancelled) {
                    cancelledAttendees++;
                    totalCancelledRevenue += getAttendeeFare(person.ageGroup, sub.pickup_point, subPicnicConfig);
                } else {
                    verifiedAttendees++;
                }
            });
        } else if (sub.status === 'rejected') {
            rejectedAttendees += people.length;
        } else {
            people.forEach(person => {
                if (person.cancelled) {
                    cancelledAttendees++;
                } else {
                    pendingAttendees++;
                }
            });
        }
    });

    // Verified registrations are non-refundable, so full verified amount counts toward collected revenue
    const totalCollectedRevenue = verifiedSubmissions.reduce(
        (acc, curr) => acc + curr.amount,
        0
    );

    const totalPendingRevenue = pendingSubmissions.reduce(
        (acc, curr) => acc + curr.amount,
        0
    );

    const renderStatusDetails = (pending: number, verified: number, rejected: number, cancelled: number = 0) => (
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            {pending > 0 && (
                <span
                    title="Pending verification"
                    className="flex items-center gap-1 text-[11px] text-amber-600 bg-amber-50/60 px-1.5 py-0.5 rounded-lg font-bold border border-amber-100/60">
                    <Clock16Regular className="w-3.5 h-3.5 shrink-0"/>
                    {pending}
                </span>
            )}

            {verified > 0 && (
                <span
                    title="Verified"
                    className="flex items-center gap-1 text-[11px] text-emerald-600 bg-emerald-50/60 px-1.5 py-0.5 rounded-lg font-bold border border-emerald-100/60">
                    <CheckmarkCircle16Regular className="w-3.5 h-3.5 shrink-0"/>
                    {verified}
                </span>
            )}

            {rejected > 0 && (
                <span
                    title="Rejected (payment not verified)"
                    className="flex items-center gap-1 text-[11px] text-gray-600 bg-gray-100/80 px-1.5 py-0.5 rounded-lg font-bold border border-gray-200/80">
                    <DismissCircle16Regular className="w-3.5 h-3.5 shrink-0"/>
                    {rejected}
                </span>
            )}

            {cancelled > 0 && (
                <span
                    title="Cancelled attendees (verified earlier, not attending)"
                    className="flex items-center gap-1 text-[11px] text-rose-600 bg-rose-50/60 px-1.5 py-0.5 rounded-lg font-bold border border-rose-100/60">
                    <Prohibited16Regular className="w-3.5 h-3.5 shrink-0"/>
                    {cancelled}
                </span>
            )}
        </div>
    );

    const stats = [
        {
            title: 'Total Submissions',
            value: totalSubmissions,
            detail: renderStatusDetails(pendingSubmissions.length, verifiedSubmissions.length, rejectedSubmissions.length),
            icon: DocumentFolder24Regular,
            iconColor: 'text-blue-600',
            bgColor: 'bg-blue-50 border-blue-100',
        },
        {
            title: 'Total Attendees',
            value: totalAttendees,
            detail: renderStatusDetails(pendingAttendees, verifiedAttendees, rejectedAttendees, cancelledAttendees),
            icon: People24Regular,
            iconColor: 'text-amber-600',
            bgColor: 'bg-amber-50 border-amber-100',
        },
        {
            title: 'Revenue Collected',
            value: `₹${totalCollectedRevenue.toLocaleString('en-IN')}`,
            detail: (
                <div className="space-y-0.5 mt-1 text-[11px] text-stone-500 font-bold">
                    <div className="flex items-center gap-1">
                        <Clock16Regular className="w-3.5 h-3.5 text-amber-500 shrink-0"/>
                        <span>+ ₹{totalPendingRevenue.toLocaleString('en-IN')} pending verification</span>
                    </div>
                    {totalCancelledRevenue > 0 && (
                        <div className="flex items-center gap-1">
                            <Prohibited16Regular className="w-3.5 h-3.5 text-rose-500 shrink-0"/>
                            <span>Includes ₹{totalCancelledRevenue.toLocaleString('en-IN')} cancelled</span>
                        </div>
                    )}
                </div>
            ),
            icon: Money24Regular,
            iconColor: 'text-emerald-600',
            bgColor: 'bg-emerald-50 border-emerald-100',
        },
        {
            title: 'Pending Approvals',
            value: pendingSubmissions.length,
            detail: 'Awaiting verification',
            icon: Clock24Regular,
            iconColor: 'text-rose-600',
            bgColor: 'bg-rose-50 border-rose-100',
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.map((stat, idx) => {
                const IconComponent = stat.icon;
                return (
                    <div
                        key={idx}
                        className="p-6 rounded-3xl border border-stone-150 bg-white shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-sm font-semibold text-stone-500">{stat.title}</span>
                            <div
                                className={`p-2.5 rounded-2xl ${stat.bgColor.split(' ')[0]} ${stat.iconColor} border ${stat.bgColor.split(' ')[1]}`}>
                                <IconComponent className="w-6 h-6 shrink-0"/>
                            </div>
                        </div>
                        <div>
                            <h3 className="text-3xl font-extrabold text-stone-900 tracking-tight">
                                {stat.value}
                            </h3>
                            <div className="text-xs text-stone-500 mt-1 font-medium">{stat.detail}</div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
