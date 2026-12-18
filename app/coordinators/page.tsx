'use client';

import React, {useState, useEffect, useTransition} from 'react';
import CoordinatorHeader from './components/CoordinatorHeader';
import PickupCard from './components/PickupCard';
import {
    countUnassignedBusAttendees,
    fetchCoordinatorSubmissions,
    processPickupPointStats,
    SubmissionRecord,
    PickupPointStat
} from '@/lib/coordinatorDb';
import {publicConfig} from '@/lib/publicConfig';
import {
    Alert24Filled,
    Search24Regular
} from '@fluentui/react-icons';

export default function CoordinatorHubPage() {
    const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [statsMap, setStatsMap] = useState<Record<string, PickupPointStat>>({});
    const [searchQuery, setSearchQuery] = useState<string>('');

    const [isPending, startTransition] = useTransition();

    const loadData = async () => {
        setLoading(true);
        setError('');
        const res = await fetchCoordinatorSubmissions();
        if (res.error) {
            setError(res.error);
        } else {
            setSubmissions(res.submissions);
            const processed = processPickupPointStats(res.submissions, true); // Exclude self
            setStatsMap(processed);
        }
        setLoading(false);
    };

    useEffect(() => {
        loadData();
    }, []);

    const hasConfiguredBuses = Boolean(publicConfig.buses?.length);
    const unassignedBusAttendees = countUnassignedBusAttendees(submissions);

    // Compute overall metrics across all bus pickup points
    const pickupStatsList = Object.values(statsMap);
    const totalBusRegistered = pickupStatsList.reduce((acc, s) => acc + s.totalRegistered, 0);
    const totalBusAttended = pickupStatsList.reduce((acc, s) => acc + s.totalAttended, 0);

    // Filter pickup cards if search query provided
    const filteredPickupCards = pickupStatsList.filter(stat => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase().trim();
        return (
            stat.name.toLowerCase().includes(q) ||
            (stat.stops || []).some(stop => stop.toLowerCase().includes(q)) ||
            stat.mahatmas.some(
                m =>
                    m.name.toLowerCase().includes(q) ||
                    m.mobile.includes(q) ||
                    (m.boardingStop || '').toLowerCase().includes(q)
            )
        );
    });

    return (
        <main className="min-h-screen bg-stone-50 text-stone-900 px-4 py-6 sm:px-6 sm:py-10 max-w-6xl mx-auto">
            {/* Header Hub */}
            <CoordinatorHeader
                totalRegistered={totalBusRegistered}
                totalAttended={totalBusAttended}
                onRefresh={loadData}
                isLoading={loading}
            />

            {/* Pickup Points List Header & Search */}
            <section className="mb-10">
                <div
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-stone-200">
                    <div>
                        <h2 className="text-2xl font-black text-stone-900 tracking-tight">
                            {hasConfiguredBuses ? 'Buses (Attendance)' : 'Pickup Points (Bus Attendance)'}
                        </h2>
                        <p className="text-sm text-stone-600 font-medium mt-0.5">
                            {hasConfiguredBuses
                                ? 'Select a bus to view assigned passengers by boarding stop and mark attendance.'
                                : 'Select a pickup location to view passenger manifest and mark attendance.'}
                        </p>
                    </div>

                    {/* Search Bar for Pickup Points / Mahatmas */}
                    <div className="relative w-full sm:w-72">
                        <Search24Regular
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4"/>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={hasConfiguredBuses ? 'Search bus, stop, or mahatma...' : 'Search point or mahatma...'}
                            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-stone-200 text-sm font-semibold placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                {/* Loading State */}
                {loading && (
                    <div className="p-12 text-center bg-white rounded-3xl border border-stone-200">
                        <div
                            className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"/>
                        <p className="text-sm font-bold text-stone-600">Loading pickup points & registrations...</p>
                    </div>
                )}

                {/* Error State */}
                {error && !loading && (
                    <div
                        className="p-6 bg-red-50 rounded-3xl border border-red-200 text-red-800 flex items-start gap-3">
                        <Alert24Filled className="w-5 h-5 shrink-0 text-red-600 mt-0.5"/>
                        <div>
                            <h4 className="font-bold text-sm">Failed to load data</h4>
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

                {/* Unassigned Bus Passengers Notice */}
                {!loading && !error && hasConfiguredBuses && unassignedBusAttendees > 0 && (
                    <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-xs font-semibold flex items-center gap-2">
                        <Alert24Filled className="w-4 h-4 text-amber-600 shrink-0"/>
                        <span>
                            <strong>{unassignedBusAttendees}</strong> verified bus passenger{unassignedBusAttendees === 1 ? '' : 's'} not yet assigned to a bus in the Admin dashboard.
                        </span>
                    </div>
                )}

                {/* Grid of Pickup Point Cards (Excludes Self) */}
                {!loading && !error && (
                    <>
                        {filteredPickupCards.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filteredPickupCards.map((stat) => (
                                    <PickupCard key={stat.id} stat={stat}/>
                                ))}
                            </div>
                        ) : (
                            <div className="p-12 text-center bg-white rounded-3xl border border-stone-200">
                                <p className="text-base font-bold text-stone-700">No pickup points found matching
                                    "{searchQuery}"</p>
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="mt-3 text-xs font-extrabold text-primary hover:underline"
                                >
                                    Clear search filter
                                </button>
                            </div>
                        )}
                    </>
                )}
            </section>

            {/* Footer */}
            <footer
                className="mt-16 pt-8 border-t border-stone-200 text-center text-xs text-stone-500 font-semibold space-y-1">
                <p>Jai Satchitanand! Bengaluru Mahatma Picnic Coordinator Hub</p>
                <p className="text-stone-400">Updates saved directly to Supabase.</p>
            </footer>
        </main>
    );
}
