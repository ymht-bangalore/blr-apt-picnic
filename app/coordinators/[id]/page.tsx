'use client';

import React, {useState, useEffect, use} from 'react';
import {useParams} from 'next/navigation';
import MahatmaAttendanceCard from '../components/MahatmaAttendanceCard';
import {
    fetchCoordinatorSubmissions,
    processPickupPointStats,
    getPickupPointName,
    getStopColorTheme,
    CoordinatorMahatma,
    PickupPointStat,
    SubmissionRecord
} from '@/lib/coordinatorDb';
import {
    Location24Filled,
    Search24Regular,
    Filter24Regular,
    ArrowClockwise24Regular,
    CheckmarkCircle24Filled,
    Person24Filled,
    Call24Regular,
    Alert24Filled
} from '@fluentui/react-icons';

export default function PickupPointPage() {
    const params = useParams();
    const pickupId = (params?.id as string) || '';

    const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [currentStat, setCurrentStat] = useState<PickupPointStat | null>(null);

    // Search and filter state
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'boarded' | 'pending'>('all');
    const [stopFilter, setStopFilter] = useState<string>('all');

    const pickupName = getPickupPointName(pickupId);

    const loadData = async () => {
        setLoading(true);
        setError('');
        const res = await fetchCoordinatorSubmissions();
        if (res.error) {
            setError(res.error);
        } else {
            setSubmissions(res.submissions);
            const processed = processPickupPointStats(res.submissions, false);
            const stat = processed[pickupId];
            if (stat) {
                setCurrentStat(stat);
            } else {
                // Fallback stat if no records yet
                setCurrentStat({
                    id: pickupId,
                    name: pickupName,
                    totalRegistered: 0,
                    totalAttended: 0,
                    totalMobiles: 0,
                    mahatmas: [],
                });
            }
        }
        setLoading(false);
    };

    useEffect(() => {
        if (pickupId) {
            loadData();
        }
    }, [pickupId]);

    const handleAttendanceChange = (uniqueKey: string, newAttended: boolean) => {
        if (!currentStat) return;

        setCurrentStat(prev => {
            if (!prev) return prev;
            const updatedMahatmas = prev.mahatmas.map(m => {
                if (m.uniqueKey === uniqueKey) {
                    return {...m, attended: newAttended};
                }
                return m;
            });

            const newAttendedCount = updatedMahatmas.filter(m => m.attended).length;

            return {
                ...prev,
                totalAttended: newAttendedCount,
                mahatmas: updatedMahatmas,
            };
        });
    };

    // Filter mahatmas based on search query, stop filter, and status filter, keeping only verified & always sorted
    const mahatmas = currentStat?.mahatmas || [];
    const availableStops = currentStat?.stops || [];
    const hasStopFilters = availableStops.length > 0 || mahatmas.some(m => Boolean(m.boardingStop));
    const hasUnsetStop = mahatmas.some(m => !m.boardingStop);

    const filteredMahatmas = mahatmas
        .filter(m => {
            // Keep only verified status & ignore rest
            if (m.registrationStatus !== 'verified') return false;

            // Boarding stop filter
            if (stopFilter !== 'all') {
                if (stopFilter === '__unset__' && m.boardingStop) return false;
                if (stopFilter !== '__unset__' && m.boardingStop !== stopFilter) return false;
            }

            // Status filter
            if (statusFilter === 'boarded' && !m.attended) return false;
            if (statusFilter === 'pending' && m.attended) return false;

            // Search query filter
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const nameMatch = m.name.toLowerCase().includes(q);
                const mobileMatch = m.mobile.includes(q) || m.primaryMobile.includes(q);
                const registrantMatch = m.primaryRegistrantName.toLowerCase().includes(q);
                const stopMatch = (m.boardingStop || '').toLowerCase().includes(q);
                return nameMatch || mobileMatch || registrantMatch || stopMatch;
            }

            return true;
        })
        .sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));

    const totalRegistered = currentStat?.totalRegistered || 0;
    const totalAttended = currentStat?.totalAttended || 0;
    const percentage = totalRegistered > 0 ? Math.round((totalAttended / totalRegistered) * 100) : 0;
    const isFullyBoarded = totalRegistered > 0 && totalAttended === totalRegistered;

    return (
        <main className="min-h-screen bg-stone-50 text-stone-900 px-4 py-6 sm:px-6 sm:py-10 max-w-4xl mx-auto">
            {/* Pickup Point Title & Metric Banner */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-stone-200 mb-4 relative overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-start gap-4">
                        <div
                            className="w-14 h-14 rounded-2xl bg-amber-500/10 text-primary flex items-center justify-center font-bold shrink-0 mt-0.5">
                            <Location24Filled className="w-7 h-7 text-primary"/>
                        </div>

                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                {/*<span*/}
                                {/*    className="px-3 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-bold uppercase tracking-wider">*/}
                                {/*    Bus Boarding Point*/}
                                {/*</span>*/}
                                {isFullyBoarded && (
                                    <span
                                        className="px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider flex items-center gap-1 border border-emerald-300">
                                        <CheckmarkCircle24Filled className="w-3.5 h-3.5"/> All Boarded
                                    </span>
                                )}
                            </div>

                            <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
                                {pickupName}
                            </h1>
                            {/*<p className="text-sm text-stone-600 font-medium mt-0.5">*/}
                            {/*    Track boarding attendance & call passenger leads*/}
                            {/*</p>*/}
                        </div>
                    </div>

                    {/* Sync Button */}
                    {/*<button*/}
                    {/*    type="button"*/}
                    {/*    onClick={loadData}*/}
                    {/*    disabled={loading}*/}
                    {/*    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 cursor-pointer shrink-0"*/}
                    {/*>*/}
                    {/*    <ArrowClockwise24Regular className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}/>*/}
                    {/*    <span>{loading ? 'Refreshing...' : 'Refresh List'}</span>*/}
                    {/*</button>*/}
                </div>

                {/* Progress Bar & Stats Grid */}
                <div className="mt-6 pt-3 border-t border-stone-150 space-y-4">
                    {/*<div className="space-y-1.5">*/}
                    {/*    <div className="flex justify-between text-xs font-extrabold text-stone-600">*/}
                    {/*        <span>Boarding Progress</span>*/}
                    {/*        <span>{totalAttended} of {totalRegistered} ({percentage}%)</span>*/}
                    {/*    </div>*/}
                    {/*    <div className="w-full bg-stone-150 h-3.5 rounded-full overflow-hidden p-0.5">*/}
                    {/*        <div*/}
                    {/*            className={`h-full rounded-full transition-all duration-500 ${*/}
                    {/*                isFullyBoarded ? 'bg-emerald-500' : 'bg-primary'*/}
                    {/*            }`}*/}
                    {/*            style={{width: `${percentage}%`}}*/}
                    {/*        />*/}
                    {/*    </div>*/}
                    {/*</div>*/}

                    <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="bg-stone-50 p-3 rounded-2xl border border-stone-150">
                            <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Total</p>
                            <p className="text-xl font-black text-stone-900 mt-0.5">{totalRegistered}</p>
                        </div>
                        <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-200">
                            <p className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Boarded</p>
                            <p className="text-xl font-black text-emerald-900 mt-0.5">{totalAttended}</p>
                        </div>
                        {/*<div className="bg-amber-50 p-3 rounded-2xl border border-amber-200">*/}
                        {/*    <p className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">Pending</p>*/}
                        {/*    <p className="text-xl font-black text-amber-900 mt-0.5">*/}
                        {/*        {Math.max(0, totalRegistered - totalAttended)}*/}
                        {/*    </p>*/}
                        {/*</div>*/}
                    </div>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div
                className="bg-white rounded-2xl p-4 shadow-sm border border-stone-200 mb-4 flex flex-col gap-3">
                {/* Search Box */}
                <div className="relative w-full sm:w-80">
                    <Search24Regular className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4"/>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={hasStopFilters ? 'Search name, mobile, or stop...' : 'Search name or mobile...'}
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-stone-50 border border-stone-200 text-sm font-semibold placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                </div>

                {/* Boarding Stop Filter Chips */}
                {hasStopFilters && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setStopFilter('all')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                                stopFilter === 'all'
                                    ? 'bg-stone-900 text-white shadow-xs'
                                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                            }`}
                        >
                            All ({mahatmas.length})
                        </button>
                        {availableStops.map((stop) => {
                            const count = currentStat?.stopCounts?.[stop] || 0;
                            const stopTheme = getStopColorTheme(stop, availableStops);
                            const isSelected = stopFilter === stop;
                            return (
                                <button
                                    key={stop}
                                    type="button"
                                    onClick={() => setStopFilter(stop)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                                        isSelected
                                            ? stopTheme.activeChip
                                            : `${stopTheme.badge} hover:opacity-85`
                                    }`}
                                >
                                    <span
                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                            isSelected ? 'bg-white' : stopTheme.dot
                                        }`}
                                    />
                                    <span>{stop} ({count})</span>
                                </button>
                            );
                        })}
                        {hasUnsetStop && (
                            <button
                                type="button"
                                onClick={() => setStopFilter('__unset__')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                    stopFilter === '__unset__'
                                        ? 'bg-amber-600 text-white shadow-xs'
                                        : 'bg-amber-50 text-amber-800 border border-amber-200/70 hover:bg-amber-100'
                                }`}
                            >
                                Stop TBD ({currentStat?.stopCounts?.['__unset__'] || 0})
                            </button>
                        )}
                    </div>
                )}

                {/* Status Filter Chips */}
                {/*<div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">*/}
                {/*    <button*/}
                {/*        type="button"*/}
                {/*        onClick={() => setStatusFilter('all')}*/}
                {/*        className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${*/}
                {/*            statusFilter === 'all'*/}
                {/*                ? 'bg-stone-900 text-white shadow-xs'*/}
                {/*                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'*/}
                {/*        }`}*/}
                {/*    >*/}
                {/*        All ({mahatmas.length})*/}
                {/*    </button>*/}
                {/*    <button*/}
                {/*        type="button"*/}
                {/*        onClick={() => setStatusFilter('boarded')}*/}
                {/*        className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${*/}
                {/*            statusFilter === 'boarded'*/}
                {/*                ? 'bg-emerald-600 text-white shadow-xs'*/}
                {/*                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'*/}
                {/*        }`}*/}
                {/*    >*/}
                {/*        Boarded ({totalAttended})*/}
                {/*    </button>*/}
                {/*    <button*/}
                {/*        type="button"*/}
                {/*        onClick={() => setStatusFilter('pending')}*/}
                {/*        className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${*/}
                {/*            statusFilter === 'pending'*/}
                {/*                ? 'bg-amber-600 text-white shadow-xs'*/}
                {/*                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'*/}
                {/*        }`}*/}
                {/*    >*/}
                {/*        Pending ({Math.max(0, totalRegistered - totalAttended)})*/}
                {/*    </button>*/}
                {/*</div>*/}
            </div>

            {/* Loading State */}
            {loading && (
                <div className="p-12 text-center bg-white rounded-3xl border border-stone-200">
                    <div
                        className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"/>
                    <p className="text-sm font-bold text-stone-600">Loading mahatma manifest for {pickupName}...</p>
                </div>
            )}

            {/* Error State */}
            {error && !loading && (
                <div className="p-6 bg-red-50 rounded-3xl border border-red-200 text-red-800 flex items-start gap-3">
                    <Alert24Filled className="w-5 h-5 shrink-0 text-red-600 mt-0.5"/>
                    <div>
                        <h4 className="font-bold text-sm">Error loading manifest</h4>
                        <p className="text-xs mt-0.5">{error}</p>
                        <button
                            type="button"
                            onClick={loadData}
                            className="mt-3 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                        >
                            Retry
                        </button>
                    </div>
                </div>
            )}

            {/* Mahatmas Manifest List */}
            {!loading && !error && (
                filteredMahatmas.length > 0 ? (
                    <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs divide-y divide-stone-100 overflow-hidden">
                        {filteredMahatmas.map((m) => (
                            <MahatmaAttendanceCard
                                key={m.uniqueKey}
                                mahatma={m}
                                onAttendanceChange={handleAttendanceChange}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="p-12 text-center bg-white rounded-3xl border border-stone-200 space-y-2">
                        <p className="text-base font-bold text-stone-700">
                            {mahatmas.length === 0
                                ? `No mahatmas registered for ${pickupName} yet.`
                                : 'No mahatmas match your current filters.'}
                        </p>
                        {(searchQuery || statusFilter !== 'all' || stopFilter !== 'all') && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setStatusFilter('all');
                                    setStopFilter('all');
                                }}
                                className="text-xs font-extrabold text-primary hover:underline"
                            >
                                Reset filters
                            </button>
                        )}
                    </div>
                )
            )}
        </main>
    );
}
