'use client';

import React from 'react';
import Link from 'next/link';
import {getStopColorTheme, PickupPointStat} from '@/lib/coordinatorDb';
import {
    Location24Filled,
    VehicleBus24Filled,
    CheckmarkCircle24Filled,
    ArrowRight24Regular
} from '@fluentui/react-icons';

interface PickupCardProps {
    stat: PickupPointStat;
}

export default function PickupCard({stat}: PickupCardProps) {
    const percentage = stat.totalRegistered > 0
        ? Math.round((stat.totalAttended / stat.totalRegistered) * 100)
        : 0;

    const isFullyBoarded = stat.totalRegistered > 0 && stat.totalAttended === stat.totalRegistered;
    const isBusRoute = Boolean(stat.stops && stat.stops.length > 0);
    const activeStopEntries = stat.stopCounts
        ? [
            ...(stat.stops || []).map(stop => ({label: stop, count: stat.stopCounts?.[stop] || 0})),
            ...Object.keys(stat.stopCounts)
                .filter(k => k !== '__unset__' && !(stat.stops || []).includes(k))
                .map(stop => ({label: stop, count: stat.stopCounts?.[stop] || 0})),
            ...(stat.stopCounts['__unset__'] ? [{label: 'Stop TBD', count: stat.stopCounts['__unset__']}] : []),
        ].filter(item => item.count > 0)
        : [];

    return (
        <div
            className="group bg-white rounded-3xl p-6 border border-stone-200 hover:border-primary/50 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between relative overflow-hidden">
            {/* Top accent glow on hover */}
            <div
                className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 to-primary opacity-0 group-hover:opacity-100 transition-opacity"/>

            <div>
                {/* Header with Title & Status Badge */}
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-12 h-12 rounded-2xl bg-amber-500/10 text-primary flex items-center justify-center font-bold shrink-0">
                            {isBusRoute ? (
                                <VehicleBus24Filled className="w-6 h-6 text-primary"/>
                            ) : (
                                <Location24Filled className="w-6 h-6 text-primary"/>
                            )}
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-stone-900 group-hover:text-primary transition-colors leading-snug">
                                {stat.name}
                            </h3>
                            <p className="text-xs font-semibold text-stone-500 mt-0.5">
                                {isBusRoute ? 'Bus Route' : 'Bus Boarding Point'}
                            </p>
                        </div>
                    </div>

                    {isFullyBoarded ? (
                        <span
                            className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider flex items-center gap-1 border border-emerald-300">
                            <CheckmarkCircle24Filled className="w-3.5 h-3.5"/> All Boarded
                        </span>
                    ) : (
                        <span
                            className="shrink-0 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold uppercase tracking-wider">
                            {stat.totalAttended} / {stat.totalRegistered}
                        </span>
                    )}
                </div>

                {/* Progress Bar */}
                <div className="my-5 space-y-1.5">
                    <div className="flex justify-between text-xs font-extrabold text-stone-600">
                        <span>Boarding Progress</span>
                        <span>{percentage}%</span>
                    </div>
                    <div className="w-full bg-stone-150 h-3 rounded-full overflow-hidden p-0.5">
                        <div
                            className={`h-full rounded-full transition-all duration-500 ${
                                isFullyBoarded
                                    ? 'bg-emerald-500'
                                    : percentage > 50
                                        ? 'bg-primary'
                                        : 'bg-amber-500'
                            }`}
                            style={{width: `${percentage}%`}}
                        />
                    </div>
                </div>

                {activeStopEntries.length > 0 && (
                    <div className="mb-5 flex flex-wrap gap-1.5">
                        {activeStopEntries.map(item => {
                            const isUnset = item.label === 'Stop TBD';
                            const stopTheme = isUnset ? null : getStopColorTheme(item.label, stat.stops);
                            return (
                                <span
                                    key={item.label}
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                                        stopTheme
                                            ? stopTheme.badge
                                            : 'bg-stone-100 border-stone-200/80 text-stone-600'
                                    }`}
                                >
                                    {stopTheme && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${stopTheme.dot}`}/>}
                                    <span>{item.label}</span>
                                    <span className="font-mono font-extrabold">{item.count}</span>
                                </span>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Action Button */}
            <Link
                href={`/coordinators/${stat.id}`}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-stone-900 hover:bg-primary text-white text-sm font-bold transition-all focus:outline-none focus:ring-2 focus:ring-primary shadow-xs group-hover:shadow-md"
            >
                <span>Track Attendance</span>
                <ArrowRight24Regular className="w-4 h-4 transition-transform group-hover:translate-x-1"/>
            </Link>
        </div>
    );
}
