'use client';

import React from 'react';
import {VehicleBus20Regular} from '@fluentui/react-icons';
import {getBusConfig, getEffectiveBusAssignment, getPicnicConfig, isSelfPickup} from '@/lib/publicConfig';

interface Mahatma {
    name: string;
    mobile: string;
    cancelled?: boolean;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
}

interface Submission {
    id: string;
    people: Mahatma[];
    pickup_point?: string;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
    status: string;
}

interface BusAssignmentStatsProps {
    submissions: Submission[];
    picnicId?: string;
}

export default function BusAssignmentStats({submissions, picnicId}: BusAssignmentStatsProps) {
    const picnicConfig = getPicnicConfig(picnicId);
    const allOptions = picnicConfig.buses || [];
    const busRoutes = allOptions.filter(b => !isSelfPickup(b.id) && !isSelfPickup(b.name));

    if (busRoutes.length === 0) {
        return null;
    }

    const verifiedSubmissions = submissions.filter(s => s.status === 'verified');

    const busTotals: Record<string, {active: number; cancelled: number; stops: Record<string, number>; noStop: number}> = {};
    for (const bus of busRoutes) {
        busTotals[bus.name] = {active: 0, cancelled: 0, stops: {}, noStop: 0};
    }

    let selfAssignedActive = 0;
    let selfAssignedCancelled = 0;
    let unassignedActive = 0;

    for (const sub of verifiedSubmissions) {
        for (const person of sub.people || []) {
            const isCancelled = Boolean(person.cancelled);
            const effective = getEffectiveBusAssignment(person, sub);
            const busConfig = getBusConfig(effective.bus, picnicConfig);

            if (busConfig && (isSelfPickup(busConfig.id) || isSelfPickup(busConfig.name))) {
                if (isCancelled) {
                    selfAssignedCancelled++;
                } else {
                    selfAssignedActive++;
                }
            } else if (busConfig && busTotals[busConfig.name]) {
                const bucket = busTotals[busConfig.name];
                if (isCancelled) {
                    bucket.cancelled++;
                } else {
                    bucket.active++;
                    if (effective.stop) {
                        bucket.stops[effective.stop] = (bucket.stops[effective.stop] || 0) + 1;
                    } else {
                        bucket.noStop++;
                    }
                }
            } else if (!isCancelled) {
                unassignedActive++;
            }
        }
    }

    const totalBusAssignedActive = Object.values(busTotals).reduce((sum, b) => sum + b.active, 0);

    return (
        <div className="bg-white rounded-2xl border border-stone-150 p-4 shadow-sm animate-scale-up">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-2 mb-3">
                <div className="flex items-center gap-2">
                    <VehicleBus20Regular className="text-primary w-5 h-5 shrink-0"/>
                    <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                        Bus &amp; Boarding Stop Assignment
                    </h2>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className="bg-emerald-50 border border-emerald-100 text-emerald-700 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider">
                        On Buses: {totalBusAssignedActive}
                    </span>
                    {selfAssignedActive > 0 && (
                        <span
                            title={
                                selfAssignedCancelled > 0
                                    ? `Self transport (${selfAssignedCancelled} cancelled)`
                                    : 'Assigned as Self transport'
                            }
                            className="bg-stone-100 border border-stone-200 text-stone-700 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider"
                        >
                            Self: {selfAssignedActive}
                        </span>
                    )}
                    {unassignedActive > 0 && (
                        <span
                            title="Verified attendees not yet assigned to a bus or Self"
                            className="bg-amber-50 border border-amber-200/70 text-amber-800 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider"
                        >
                            Unassigned: {unassignedActive}
                        </span>
                    )}
                </div>
            </div>

            {/* Per-bus cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {busRoutes.map((bus) => {
                    const stat = busTotals[bus.name];
                    const extraStops = Object.keys(stat.stops).filter(s => !bus.stops.includes(s));
                    const orderedStops = [...bus.stops, ...extraStops];

                    return (
                        <div
                            key={bus.id}
                            className="rounded-xl border border-stone-150 bg-stone-50/40 p-3 flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-stone-200/70">
                                    <span className="text-xs font-extrabold text-stone-900">
                                        {bus.name}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        {stat.cancelled > 0 && (
                                            <span
                                                title={`${stat.cancelled} cancelled attendee(s) assigned here`}
                                                className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200/70 px-1.5 py-0.5 rounded"
                                            >
                                                {stat.cancelled} cancelled
                                            </span>
                                        )}
                                        <span className="text-xs font-black font-mono text-primary bg-primary-light border border-primary/15 px-2 py-0.5 rounded-md tabular-nums">
                                            {stat.active}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    {orderedStops.map((stop) => {
                                        const count = stat.stops[stop] || 0;
                                        return (
                                            <div
                                                key={stop}
                                                className="flex items-center justify-between text-[11px] gap-2"
                                            >
                                                <span className={count > 0 ? 'font-semibold text-stone-700' : 'text-stone-400'}>
                                                    {stop}
                                                </span>
                                                <span
                                                    className={`font-mono tabular-nums ${
                                                        count > 0 ? 'font-bold text-stone-900' : 'text-stone-300'
                                                    }`}
                                                >
                                                    {count}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    {stat.noStop > 0 && (
                                        <div className="flex items-center justify-between text-[11px] gap-2 pt-1 border-t border-stone-200/60">
                                            <span className="italic text-amber-700 font-semibold">Stop not set</span>
                                            <span className="font-mono font-bold text-amber-700 tabular-nums">
                                                {stat.noStop}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
