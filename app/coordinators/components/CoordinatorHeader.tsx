'use client';

import React from 'react';
import {publicConfig} from '@/lib/publicConfig';
import {
    VehicleBus24Regular,
    Clock24Regular,
    ArrowClockwise24Regular,
    ShieldCheckmark24Filled
} from '@fluentui/react-icons';

interface CoordinatorHeaderProps {
    totalRegistered?: number;
    totalAttended?: number;
    onRefresh?: () => void;
    isLoading?: boolean;
}

export default function CoordinatorHeader({
                                              totalRegistered = 0,
                                              totalAttended = 0,
                                              onRefresh,
                                              isLoading = false,
                                          }: CoordinatorHeaderProps) {
    const overallPercentage = totalRegistered > 0 ? Math.round((totalAttended / totalRegistered) * 100) : 0;

    return (
        <header className="bg-white rounded-3xl shadow-sm border border-stone-200 overflow-hidden mb-8">
            {/* Top Accent Strip */}
            <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-primary to-emerald-600"/>

            <div className="p-6 sm:p-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    {/* Left Brand / Title Info */}
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-light text-primary text-xs font-extrabold uppercase tracking-wider">
                                <ShieldCheckmark24Filled className="w-4 h-4"/>
                                Coordinator Portal
                            </span>
                            <span
                                className="inline-flex items-center px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-extrabold uppercase tracking-wider border border-stone-200">
                                {publicConfig.label}
                            </span>
                        </div>

                        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-stone-900 tracking-tight">
                            {publicConfig.title}
                        </h1>
                        <p className="text-stone-600 font-medium text-sm sm:text-base mt-1">
                            Boarding Attendance & Route Management Hub
                        </p>
                    </div>

                    {/* Quick Action Navigation Links */}
                    {onRefresh && (
                        <button
                            type="button"
                            onClick={onRefresh}
                            disabled={isLoading}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white hover:bg-primary-hover text-sm font-bold shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 cursor-pointer"
                            title="Refresh Attendance Data"
                        >
                            <ArrowClockwise24Regular className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`}/>
                            <span>{isLoading ? 'Syncing...' : 'Sync Data'}</span>
                        </button>
                    )}
                </div>

                {/* Overall Attendance Summary Bar */}
                <div className="mt-6 pt-6 border-t border-stone-150 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div
                        className="bg-stone-50/80 rounded-2xl p-4 border border-stone-200/80 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Total Bus
                                Mahatmas</p>
                            <p className="text-2xl font-black text-stone-900 mt-0.5">{totalRegistered}</p>
                        </div>
                        <div
                            className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                            <VehicleBus24Regular/>
                        </div>
                    </div>

                    <div
                        className="bg-emerald-50/70 rounded-2xl p-4 border border-emerald-200/80 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Boarded /
                                Present</p>
                            <p className="text-2xl font-black text-emerald-900 mt-0.5">{totalAttended}</p>
                        </div>
                        <div
                            className="w-10 h-10 rounded-xl bg-emerald-200 text-emerald-900 flex items-center justify-center font-bold text-sm">
                            {overallPercentage}%
                        </div>
                    </div>

                    <div
                        className="bg-stone-50/80 rounded-2xl p-4 border border-stone-200/80 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Remaining to
                                Board</p>
                            <p className="text-2xl font-black text-stone-900 mt-0.5">
                                {Math.max(0, totalRegistered - totalAttended)}
                            </p>
                        </div>
                        <div
                            className="w-10 h-10 rounded-xl bg-stone-200 text-stone-700 flex items-center justify-center font-bold">
                            <Clock24Regular/>
                        </div>
                    </div>
                </div>
            </div>
        </header>
    );
}
