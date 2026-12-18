'use client';

import React from 'react';
import {Home20Regular} from '@fluentui/react-icons';
import {normalizeResidentialArea} from '@/lib/textUtils';

interface Mahatma {
    name: string;
    mobile: string;
    ageGroup?: string;
    cancelled?: boolean;
}

interface Submission {
    id: string;
    created_at: string;
    people: Mahatma[];
    amount: number;
    screenshot_url: string;
    status: string;
    pickup_point?: string;
    residential_area?: string | null;
}

interface ResidentialAreaStatsProps {
    submissions: Submission[];
}

interface AreaBucket {
    key: string;
    label: string;
    count: number;
    labelVotes: Record<string, number>;
    isUnspecified?: boolean;
}

export default function ResidentialAreaStats({submissions}: ResidentialAreaStatsProps) {
    // 1. Filter verified submissions
    const verifiedSubmissions = submissions.filter(s => s.status === 'verified');

    // 2. Group verified attendee counts by residential area (case-insensitive)
    const buckets: Record<string, AreaBucket> = {};
    let unspecifiedCount = 0;

    verifiedSubmissions.forEach(sub => {
        const attendeeCount = (sub.people || []).filter(p => !p.cancelled).length;
        if (attendeeCount === 0) return;
        const normalized = normalizeResidentialArea(sub.residential_area || '');

        if (!normalized) {
            unspecifiedCount += attendeeCount;
            return;
        }

        const key = normalized.toLowerCase();
        if (!buckets[key]) {
            buckets[key] = {
                key,
                label: normalized,
                count: 0,
                labelVotes: {},
            };
        }

        buckets[key].count += attendeeCount;
        buckets[key].labelVotes[normalized] = (buckets[key].labelVotes[normalized] || 0) + attendeeCount;
    });

    // Pick the most frequent casing for each area and sort by count desc, then alphabetically
    const sortedAreas = Object.values(buckets)
        .map(bucket => {
            const bestLabel = Object.entries(bucket.labelVotes).sort((a, b) => b[1] - a[1])[0]?.[0] || bucket.label;
            return {
                key: bucket.key,
                label: bestLabel,
                count: bucket.count,
                isUnspecified: false,
            };
        })
        .sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            return a.label.localeCompare(b.label, undefined, {sensitivity: 'base'});
        });

    if (unspecifiedCount > 0) {
        sortedAreas.push({
            key: '__unspecified__',
            label: 'Unspecified',
            count: unspecifiedCount,
            isUnspecified: true,
        });
    }

    const totalVerifiedAttendees = sortedAreas.reduce((sum, item) => sum + item.count, 0);

    return (
        <div className="bg-white rounded-2xl border border-stone-150 p-4 shadow-sm animate-scale-up">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-stone-100 pb-2 mb-2">
                <div className="flex items-center gap-2">
                    <Home20Regular className="text-primary w-5 h-5 shrink-0"/>
                    <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                        Residential Area Distribution
                    </h2>
                </div>
                <span
                    className="bg-emerald-50 border border-emerald-100 text-emerald-700 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                    Total: {totalVerifiedAttendees}
                </span>
            </div>

            {/* Simple Tabular Layout */}
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-stone-100">
                        <th className="py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Residential Area
                        </th>
                        <th className="py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 text-right">
                            Verified Count
                        </th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-50">
                    {sortedAreas.length === 0 ? (
                        <tr>
                            <td colSpan={2} className="py-4 text-xs text-stone-400 text-center font-medium">
                                No verified registrations yet.
                            </td>
                        </tr>
                    ) : (
                        sortedAreas.map((area) => (
                            <tr key={area.key} className="hover:bg-stone-50/50 transition-colors">
                                <td className={`py-2 text-xs font-bold ${
                                    area.isUnspecified ? 'text-stone-400 italic' : 'text-stone-700'
                                }`}>
                                    {area.label}
                                </td>
                                <td className={`py-2 text-xs font-bold text-right font-mono ${
                                    area.isUnspecified ? 'text-stone-500' : 'text-stone-900'
                                }`}>
                                    {area.count}
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
