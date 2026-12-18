'use client';

import React, {useState, useEffect, useMemo, useRef, useCallback} from 'react';
import {
    ArrowClockwise20Regular,
    ArrowExit20Regular,
    ArrowSort20Regular,
    ArrowSortDown20Regular,
    ArrowSortUp20Regular,
    CheckmarkCircle16Filled,
    CheckmarkCircle20Filled,
    Clock16Filled,
    Clock20Filled,
    DataBarVertical20Regular,
    Dismiss16Regular,
    Home20Regular,
    Location20Regular,
    Money24Regular,
    People20Regular,
    People24Regular,
    Search20Regular,
    ShieldCheckmark20Regular,
    VehicleBus20Regular,
    Warning16Filled,
} from '@fluentui/react-icons';
import SummaryLogin from './components/SummaryLogin';
import {
    ACTIVE_PICNIC_ID,
    getAgeGroupLabel,
    getAttendeeFare,
    getBusConfig,
    getEffectiveBusAssignment,
    getPicnicConfig,
    isChildAgeGroup,
    isSelfPickup,
} from '@/lib/publicConfig';
import {normalizeResidentialArea} from '@/lib/textUtils';

interface SummaryPerson {
    name: string;
    ageGroup?: string;
    gender?: string;
    cancelled?: boolean;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
}

interface SummarySubmission {
    id: string;
    picnic_id?: string;
    created_at: string;
    people: SummaryPerson[];
    amount: number;
    pickup_point?: string;
    residential_area?: string | null;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
    status: string;
}

type AttendeeStatusFilter = 'all' | 'verified' | 'pending';
type SortColumn = 'name' | 'category' | 'gender' | 'pickupPoint' | 'assignedBus' | 'residentialArea' | 'status';
type SortDirection = 'asc' | 'desc';

function classifyGender(gender?: string): 'male' | 'female' | 'unknown' {
    const g = (gender || '').trim().toLowerCase();
    if (g === 'male' || g === 'm' || g === 'boy' || g === 'b' || g === 'gents' || g === 'gent') {
        return 'male';
    }
    if (g === 'female' || g === 'f' || g === 'girl' || g === 'g' || g === 'ladies' || g === 'lady') {
        return 'female';
    }
    return 'unknown';
}

export default function ReadOnlySummaryPage() {
    const [password, setPassword] = useState<string | null>(null);
    const [isCheckingSession, setIsCheckingSession] = useState(true);
    const [loginError, setLoginError] = useState('');

    const [submissions, setSubmissions] = useState<SummarySubmission[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Attendee directory filters & column sorting
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<AttendeeStatusFilter>('all');
    const [sortColumn, setSortColumn] = useState<SortColumn>('name');
    const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

    const loadRequestIdRef = useRef(0);
    const picnicConfig = useMemo(() => getPicnicConfig(ACTIVE_PICNIC_ID), []);

    const fetchSummaryData = useCallback(async (summaryPassword: string) => {
        const requestId = ++loadRequestIdRef.current;
        setLoading(true);
        setError('');

        try {
            const response = await fetch(`/api/summary?picnicId=${encodeURIComponent(ACTIVE_PICNIC_ID)}`, {
                method: 'GET',
                headers: {
                    'x-summary-password': summaryPassword,
                },
            });

            if (requestId !== loadRequestIdRef.current) return;

            if (response.status === 401) {
                sessionStorage.removeItem('summary_password');
                setPassword(null);
                setSubmissions([]);
                setLoginError('Session expired. Please enter the password again.');
                return;
            }

            const data = await response.json();
            if (requestId !== loadRequestIdRef.current) return;

            if (!response.ok) {
                setError(data.error || 'Failed to fetch summary data.');
                return;
            }

            setPassword(summaryPassword);
            setLoginError('');
            setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
        } catch {
            if (requestId === loadRequestIdRef.current) {
                setError('Network error occurred. Please try refreshing.');
            }
        } finally {
            if (requestId === loadRequestIdRef.current) {
                setLoading(false);
                setIsCheckingSession(false);
            }
        }
    }, []);

    useEffect(() => {
        let active = true;
        const init = async () => {
            const saved = sessionStorage.getItem('summary_password');
            if (saved) {
                await fetchSummaryData(saved);
            } else if (active) {
                setIsCheckingSession(false);
            }
        };
        void init();
        return () => {
            active = false;
        };
    }, [fetchSummaryData]);

    const handleLoginSuccess = (validPassword: string) => {
        sessionStorage.setItem('summary_password', validPassword);
        setPassword(validPassword);
        setLoginError('');
        void fetchSummaryData(validPassword);
    };

    const handleLogout = () => {
        sessionStorage.removeItem('summary_password');
        setPassword(null);
        setSubmissions([]);
        setError('');
    };

    const handleColumnSort = (column: SortColumn) => {
        if (sortColumn === column) {
            setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortColumn(column);
            setSortDirection('asc');
        }
    };

    const renderSortIcon = (column: SortColumn) => {
        if (sortColumn !== column) {
            return <ArrowSort20Regular className="w-3.5 h-3.5 text-stone-300 group-hover:text-stone-500 transition-colors shrink-0"/>;
        }
        return sortDirection === 'asc' ? (
            <ArrowSortUp20Regular className="w-3.5 h-3.5 text-primary shrink-0"/>
        ) : (
            <ArrowSortDown20Regular className="w-3.5 h-3.5 text-primary shrink-0"/>
        );
    };

    // Core KPI Metrics
    const metrics = useMemo(() => {
        let verifiedAttendees = 0;
        let pendingAttendees = 0;
        let cancelledAttendees = 0;
        let moneyReceived = 0;
        let moneyCancelled = 0;
        let moneyPending = 0;

        for (const sub of submissions) {
            const people = sub.people || [];
            if (sub.status === 'verified') {
                moneyReceived += sub.amount || 0;
                for (const person of people) {
                    if (person.cancelled) {
                        cancelledAttendees++;
                        moneyCancelled += getAttendeeFare(person.ageGroup, sub.pickup_point, picnicConfig);
                    } else {
                        verifiedAttendees++;
                    }
                }
            } else if (sub.status === 'pending') {
                moneyPending += sub.amount || 0;
                for (const person of people) {
                    if (person.cancelled) {
                        cancelledAttendees++;
                    } else {
                        pendingAttendees++;
                    }
                }
            }
        }

        return {
            verifiedAttendees,
            pendingAttendees,
            cancelledAttendees,
            moneyReceived,
            moneyCancelled,
            moneyPending,
        };
    }, [submissions, picnicConfig]);

    // 1. Pickup Point Breakdown
    const pickupBreakdown = useMemo(() => {
        const verifiedCounts: Record<string, number> = {};
        const pendingCounts: Record<string, number> = {};

        for (const sub of submissions) {
            if (sub.status !== 'verified' && sub.status !== 'pending') continue;
            const count = (sub.people || []).filter(p => !p.cancelled).length;
            if (count === 0) continue;
            const point = sub.pickup_point || 'Self';
            if (sub.status === 'verified') {
                verifiedCounts[point] = (verifiedCounts[point] || 0) + count;
            } else {
                pendingCounts[point] = (pendingCounts[point] || 0) + count;
            }
        }

        const configuredNames = new Set(picnicConfig.pickupPoints.map(p => p.name));
        const extraNames = new Set<string>([
            ...Object.keys(verifiedCounts),
            ...Object.keys(pendingCounts),
        ]);
        const extraPoints = Array.from(extraNames)
            .filter(name => !configuredNames.has(name))
            .sort((a, b) => a.localeCompare(b))
            .map(name => ({id: name, name}));

        const rows = [...picnicConfig.pickupPoints, ...extraPoints].map(opt => ({
            id: opt.id,
            name: opt.name,
            verified: verifiedCounts[opt.name] || 0,
            pending: pendingCounts[opt.name] || 0,
        }));
        const totalVerified = rows.reduce((sum, r) => sum + r.verified, 0);
        return {rows, totalVerified};
    }, [submissions, picnicConfig]);

    // 2. Gender Breakdown
    const genderBreakdown = useMemo(() => {
        const counts = {
            male: {verified: 0, pending: 0},
            female: {verified: 0, pending: 0},
            unknown: {verified: 0, pending: 0},
        };

        for (const sub of submissions) {
            if (sub.status !== 'verified' && sub.status !== 'pending') continue;
            const bucket = sub.status === 'verified' ? 'verified' : 'pending';
            for (const person of sub.people || []) {
                if (person.cancelled) continue;
                const key = classifyGender(person.gender);
                counts[key][bucket]++;
            }
        }

        const rows = [
            {
                key: 'male',
                label: 'Male',
                verified: counts.male.verified,
                pending: counts.male.pending,
                dotClass: 'bg-sky-500',
                barClass: 'bg-sky-500',
                muted: false,
            },
            {
                key: 'female',
                label: 'Female',
                verified: counts.female.verified,
                pending: counts.female.pending,
                dotClass: 'bg-rose-500',
                barClass: 'bg-rose-500',
                muted: false,
            },
            ...(counts.unknown.verified > 0 || counts.unknown.pending > 0
                ? [
                    {
                        key: 'unknown',
                        label: 'Unmarked',
                        verified: counts.unknown.verified,
                        pending: counts.unknown.pending,
                        dotClass: 'bg-stone-400',
                        barClass: 'bg-stone-400',
                        muted: true,
                    },
                ]
                : []),
        ];
        const totalVerified = rows.reduce((sum, r) => sum + r.verified, 0);
        return {rows, totalVerified};
    }, [submissions]);

    // 3. Kids & Adults Breakdown
    const ageBreakdown = useMemo(() => {
        const counts = {
            adult: {verified: 0, pending: 0},
            child: {verified: 0, pending: 0},
        };

        for (const sub of submissions) {
            if (sub.status !== 'verified' && sub.status !== 'pending') continue;
            const bucket = sub.status === 'verified' ? 'verified' : 'pending';
            for (const person of sub.people || []) {
                if (person.cancelled) continue;
                if (isChildAgeGroup(person.ageGroup)) {
                    counts.child[bucket]++;
                } else {
                    counts.adult[bucket]++;
                }
            }
        }

        const childOption = picnicConfig.ageGroups.find(g => g.isChild);
        const adultOption = picnicConfig.ageGroups.find(g => !g.isChild);

        const rows = [
            {
                key: 'adult',
                label: adultOption?.adminStatLabel || 'Adults',
                verified: counts.adult.verified,
                pending: counts.adult.pending,
                dotClass: 'bg-accent',
                barClass: 'bg-accent',
            },
            {
                key: 'child',
                label: childOption?.adminStatLabel || 'Kids',
                verified: counts.child.verified,
                pending: counts.child.pending,
                dotClass: 'bg-violet-500',
                barClass: 'bg-violet-500',
            },
        ];
        const totalVerified = rows.reduce((sum, r) => sum + r.verified, 0);
        return {rows, totalVerified};
    }, [submissions, picnicConfig]);

    // 4. Residential Area Breakdown
    const residentialRows = useMemo(() => {
        interface AreaBucket {
            key: string;
            label: string;
            verified: number;
            pending: number;
            labelVotes: Record<string, number>;
        }

        const buckets: Record<string, AreaBucket> = {};
        let unspecifiedVerified = 0;
        let unspecifiedPending = 0;

        for (const sub of submissions) {
            if (sub.status !== 'verified' && sub.status !== 'pending') continue;
            const count = (sub.people || []).filter(p => !p.cancelled).length;
            if (count === 0) continue;
            const normalized = normalizeResidentialArea(sub.residential_area || '');

            if (!normalized) {
                if (sub.status === 'verified') unspecifiedVerified += count;
                else unspecifiedPending += count;
                continue;
            }

            const key = normalized.toLowerCase();
            if (!buckets[key]) {
                buckets[key] = {
                    key,
                    label: normalized,
                    verified: 0,
                    pending: 0,
                    labelVotes: {},
                };
            }

            if (sub.status === 'verified') {
                buckets[key].verified += count;
            } else {
                buckets[key].pending += count;
            }
            buckets[key].labelVotes[normalized] = (buckets[key].labelVotes[normalized] || 0) + count;
        }

        const rows = Object.values(buckets)
            .map(bucket => {
                const bestLabel =
                    Object.entries(bucket.labelVotes).sort((a, b) => b[1] - a[1])[0]?.[0] || bucket.label;
                return {
                    key: bucket.key,
                    label: bestLabel,
                    verified: bucket.verified,
                    pending: bucket.pending,
                    isUnspecified: false,
                };
            })
            .sort((a, b) => {
                if (b.verified !== a.verified) return b.verified - a.verified;
                if (b.pending !== a.pending) return b.pending - a.pending;
                return a.label.localeCompare(b.label, undefined, {sensitivity: 'base'});
            });

        if (unspecifiedVerified > 0 || unspecifiedPending > 0) {
            rows.push({
                key: '__unspecified__',
                label: 'Unspecified',
                verified: unspecifiedVerified,
                pending: unspecifiedPending,
                isUnspecified: true,
            });
        }

        return rows;
    }, [submissions]);

    // 4b. Bus & Boarding Stop Breakdown (when buses are configured)
    const busBreakdown = useMemo(() => {
        const allOptions = picnicConfig.buses || [];
        const busRoutes = allOptions.filter(b => !isSelfPickup(b.id) && !isSelfPickup(b.name));
        if (busRoutes.length === 0) return null;

        const busTotals: Record<string, {count: number; stops: Record<string, number>; noStop: number}> = {};
        for (const bus of busRoutes) {
            busTotals[bus.name] = {count: 0, stops: {}, noStop: 0};
        }

        let selfAssigned = 0;
        let unassigned = 0;

        for (const sub of submissions) {
            if (sub.status !== 'verified') continue;
            for (const person of sub.people || []) {
                if (person.cancelled) continue;
                const effective = getEffectiveBusAssignment(person, sub);
                const busCfg = getBusConfig(effective.bus, picnicConfig);
                if (busCfg && (isSelfPickup(busCfg.id) || isSelfPickup(busCfg.name))) {
                    selfAssigned++;
                } else if (busCfg && busTotals[busCfg.name]) {
                    const bucket = busTotals[busCfg.name];
                    bucket.count++;
                    if (effective.stop) {
                        bucket.stops[effective.stop] = (bucket.stops[effective.stop] || 0) + 1;
                    } else {
                        bucket.noStop++;
                    }
                } else {
                    unassigned++;
                }
            }
        }

        const totalBusAssigned = Object.values(busTotals).reduce((sum, b) => sum + b.count, 0);
        return {buses: busRoutes, busTotals, totalBusAssigned, selfAssigned, unassigned};
    }, [submissions, picnicConfig]);

    // 5. Flat list of active (approved & pending) attendees for directory
    const activeAttendees = useMemo(() => {
        const list: Array<{
            key: string;
            name: string;
            gender: 'male' | 'female' | 'unknown';
            isChild: boolean;
            ageLabel: string;
            pickupPoint: string;
            assignedBus: string;
            boardingStop: string;
            residentialArea: string;
            status: 'verified' | 'pending';
        }> = [];

        for (const sub of submissions) {
            if (sub.status !== 'verified' && sub.status !== 'pending') continue;
            const subStatus: 'verified' | 'pending' = sub.status === 'verified' ? 'verified' : 'pending';
            const pickupPoint = sub.pickup_point || 'Self';
            const residentialArea = normalizeResidentialArea(sub.residential_area || '');

            (sub.people || []).forEach((person, idx) => {
                if (person.cancelled) return;
                const effective = getEffectiveBusAssignment(person, sub);
                list.push({
                    key: `${sub.id}-${idx}`,
                    name: person.name || 'Unnamed Attendee',
                    gender: classifyGender(person.gender),
                    isChild: isChildAgeGroup(person.ageGroup),
                    ageLabel: getAgeGroupLabel(person.ageGroup, picnicConfig),
                    pickupPoint,
                    assignedBus: effective.bus || '',
                    boardingStop: effective.stop || '',
                    residentialArea,
                    status: subStatus,
                });
            });
        }

        return list;
    }, [submissions, picnicConfig]);

    const filteredAttendees = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        const filtered = activeAttendees.filter(att => {
            if (statusFilter === 'verified' && att.status !== 'verified') return false;
            if (statusFilter === 'pending' && att.status !== 'pending') return false;

            if (!q) return true;
            return (
                att.name.toLowerCase().includes(q) ||
                att.pickupPoint.toLowerCase().includes(q) ||
                att.assignedBus.toLowerCase().includes(q) ||
                att.boardingStop.toLowerCase().includes(q) ||
                att.residentialArea.toLowerCase().includes(q)
            );
        });

        const genderRank: Record<'male' | 'female' | 'unknown', number> = {
            male: 0,
            female: 1,
            unknown: 2,
        };

        return [...filtered].sort((a, b) => {
            let cmp = 0;
            switch (sortColumn) {
                case 'name':
                    cmp = a.name.localeCompare(b.name, undefined, {sensitivity: 'base'});
                    break;
                case 'category':
                    cmp = a.ageLabel.localeCompare(b.ageLabel, undefined, {sensitivity: 'base'});
                    break;
                case 'gender':
                    cmp = genderRank[a.gender] - genderRank[b.gender];
                    break;
                case 'pickupPoint':
                    cmp = a.pickupPoint.localeCompare(b.pickupPoint, undefined, {sensitivity: 'base'});
                    break;
                case 'assignedBus': {
                    const aVal = a.assignedBus ? `${a.assignedBus} ${a.boardingStop}`.trim() : '';
                    const bVal = b.assignedBus ? `${b.assignedBus} ${b.boardingStop}`.trim() : '';
                    if (!aVal && !bVal) cmp = 0;
                    else if (!aVal) cmp = 1;
                    else if (!bVal) cmp = -1;
                    else cmp = aVal.localeCompare(bVal, undefined, {sensitivity: 'base'});
                    break;
                }
                case 'residentialArea':
                    if (!a.residentialArea && !b.residentialArea) cmp = 0;
                    else if (!a.residentialArea) cmp = 1;
                    else if (!b.residentialArea) cmp = -1;
                    else cmp = a.residentialArea.localeCompare(b.residentialArea, undefined, {sensitivity: 'base'});
                    break;
                case 'status':
                    cmp = a.status.localeCompare(b.status);
                    break;
            }
            if (cmp === 0) {
                cmp = a.name.localeCompare(b.name, undefined, {sensitivity: 'base'});
            }
            return sortDirection === 'asc' ? cmp : -cmp;
        });
    }, [activeAttendees, searchQuery, statusFilter, sortColumn, sortDirection]);

    if (isCheckingSession) {
        return (
            <div className="min-h-screen flex items-center justify-center picnic-gradient-bg">
                <div className="flex flex-col items-center gap-3 text-stone-500">
                    <ArrowClockwise20Regular className="w-6 h-6 animate-spin text-primary"/>
                    <span className="text-xs font-semibold">Loading summary…</span>
                </div>
            </div>
        );
    }

    if (!password) {
        return <SummaryLogin onLoginSuccess={handleLoginSuccess} initialError={loginError}/>;
    }

    const activeTotalAttendees = metrics.verifiedAttendees + metrics.pendingAttendees;

    return (
        <div className="min-h-screen bg-[#fdfbf7] pb-16">
            {/* Top Bar */}
            <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-stone-200/80">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-primary-light border border-primary/15 text-primary flex items-center justify-center shrink-0">
                            <DataBarVertical20Regular className="w-5 h-5"/>
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                                    Picnic Summary
                                </h1>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-600 border border-stone-200/80">
                                    <ShieldCheckmark20Regular className="w-3.5 h-3.5 text-stone-500"/>
                                    Read-Only
                                </span>
                            </div>
                            <p className="text-xs text-stone-500 truncate mt-0.5">
                                {picnicConfig.label} · {picnicConfig.picnicDate}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => void fetchSummaryData(password)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-700 transition-colors cursor-pointer disabled:opacity-50"
                            title="Refresh data"
                        >
                            <ArrowClockwise20Regular className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : 'text-stone-500'}`}/>
                            Refresh
                        </button>

                        <button
                            type="button"
                            onClick={handleLogout}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-stone-200 rounded-xl text-xs font-bold text-stone-600 transition-colors cursor-pointer"
                            title="Logout"
                        >
                            <ArrowExit20Regular className="w-4 h-4"/>
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
                {/* Error Alert */}
                {error && (
                    <div
                        role="alert"
                        className="p-4 bg-rose-50 border border-rose-200/80 text-rose-800 text-xs font-semibold rounded-2xl flex items-center justify-between gap-3"
                    >
                        <div className="flex items-center gap-2">
                            <Warning16Filled className="w-4 h-4 text-rose-600 shrink-0"/>
                            <span>{error}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setError('')}
                            className="text-rose-500 hover:text-rose-700 cursor-pointer"
                            aria-label="Dismiss error"
                        >
                            <Dismiss16Regular className="w-4 h-4"/>
                        </button>
                    </div>
                )}

                {/* 1. Primary KPI Cards: Approved & Pending Count + Money Received & Pending */}
                <section aria-label="Overview statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Approved Count */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                                Approved Attendees
                            </span>
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
                                <CheckmarkCircle20Filled className="w-5 h-5"/>
                            </div>
                        </div>
                        <div className="mt-3">
                            <p className="text-3xl font-black text-stone-900 font-mono tabular-nums tracking-tight">
                                {metrics.verifiedAttendees.toLocaleString('en-IN')}
                            </p>
                            {metrics.cancelledAttendees > 0 && (
                                <p className="text-xs text-rose-600 font-semibold mt-1">
                                    {metrics.cancelledAttendees} cancelled
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Pending Verification Count */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                                Pending Verification Attendees
                            </span>
                            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
                                <Clock20Filled className="w-5 h-5"/>
                            </div>
                        </div>
                        <div className="mt-3">
                            <p className="text-3xl font-black text-stone-900 font-mono tabular-nums tracking-tight">
                                {metrics.pendingAttendees.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Money Received */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                                Money Received
                            </span>
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
                                <Money24Regular className="w-5 h-5"/>
                            </div>
                        </div>
                        <div className="mt-3">
                            <p className="text-3xl font-black text-emerald-700 font-mono tabular-nums tracking-tight">
                                ₹{metrics.moneyReceived.toLocaleString('en-IN')}
                            </p>
                            <p className="text-xs text-stone-500 font-medium mt-1">
                                {metrics.moneyCancelled > 0
                                    ? `Includes ₹${metrics.moneyCancelled.toLocaleString('en-IN')} from cancelled`
                                    : 'Verified & approved payments'}
                            </p>
                        </div>
                    </div>

                    {/* Pending Verification Money */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                                Pending Verification
                            </span>
                            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
                                <Money24Regular className="w-5 h-5"/>
                            </div>
                        </div>
                        <div className="mt-3">
                            <p className="text-3xl font-black text-amber-700 font-mono tabular-nums tracking-tight">
                                ₹{metrics.moneyPending.toLocaleString('en-IN')}
                            </p>
                            <p className="text-xs text-stone-500 font-medium mt-1">
                                Awaiting payment confirmation
                            </p>
                        </div>
                    </div>
                </section>

                {/* 1b. Bus & Boarding Stop Breakdown (when buses are configured) */}
                {busBreakdown && (
                    <section
                        aria-label="Bus and boarding stop breakdown"
                        className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
                            <div className="flex items-center gap-2">
                                <VehicleBus20Regular className="w-5 h-5 text-primary shrink-0"/>
                                <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                                    Bus &amp; Boarding Stop Count
                                </h2>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                                    On Buses: {busBreakdown.totalBusAssigned}
                                </span>
                                {busBreakdown.selfAssigned > 0 && (
                                    <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-200/80">
                                        Self: {busBreakdown.selfAssigned}
                                    </span>
                                )}
                                {busBreakdown.unassigned > 0 && (
                                    <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200/70">
                                        Unassigned: {busBreakdown.unassigned}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                            {busBreakdown.buses.map((bus) => {
                                const stat = busBreakdown.busTotals[bus.name];
                                const extraStops = Object.keys(stat.stops).filter(s => !bus.stops.includes(s));
                                const orderedStops = [...bus.stops, ...extraStops];

                                return (
                                    <div
                                        key={bus.id}
                                        className="rounded-xl border border-stone-200/70 bg-stone-50/40 p-3.5"
                                    >
                                        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-stone-200/70">
                                            <span className="text-xs font-extrabold text-stone-900">{bus.name}</span>
                                            <span className="text-xs font-black font-mono text-primary bg-primary-light border border-primary/15 px-2 py-0.5 rounded-md tabular-nums">
                                                {stat.count}
                                            </span>
                                        </div>
                                        <div className="space-y-1">
                                            {orderedStops.map((stop) => {
                                                const count = stat.stops[stop] || 0;
                                                return (
                                                    <div key={stop} className="flex items-center justify-between text-xs gap-2">
                                                        <span className={count > 0 ? 'font-semibold text-stone-700' : 'text-stone-400'}>
                                                            {stop}
                                                        </span>
                                                        <span className={`font-mono tabular-nums ${count > 0 ? 'font-bold text-stone-900' : 'text-stone-300'}`}>
                                                            {count}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                            {stat.noStop > 0 && (
                                                <div className="flex items-center justify-between text-xs gap-2 pt-1 border-t border-stone-200/60">
                                                    <span className="italic text-amber-700 font-semibold">Stop not set</span>
                                                    <span className="font-mono font-bold text-amber-700 tabular-nums">
                                                        {stat.noStop}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 2. Breakdown Tables (Pickup Point, Gender, Kids & Adults, Residential Area) */}
                <section aria-label="Attendee breakdowns" className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Pickup Point Distribution */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col">
                        <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                            <Location20Regular className="w-5 h-5 text-primary shrink-0"/>
                            <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                                Pickup Point Count
                            </h2>
                        </div>

                        <div className="mt-2 overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                <tr className="border-b border-stone-100">
                                    <th className="py-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                                        Pickup Point
                                    </th>
                                    <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-emerald-600 text-right w-24">
                                        Approved
                                    </th>
                                    <th className="py-2 pl-3 text-[11px] font-bold uppercase tracking-wider text-amber-600 text-right w-24">
                                        Pending
                                    </th>
                                </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                {pickupBreakdown.rows.map(row => {
                                    const barWidth =
                                        pickupBreakdown.totalVerified > 0
                                            ? Math.round((row.verified / pickupBreakdown.totalVerified) * 100)
                                            : 0;
                                    return (
                                        <tr key={row.id} className="hover:bg-stone-50/60 transition-colors">
                                            <td className="py-2.5 pr-3">
                                                <div className="text-xs font-bold text-stone-700">{row.name}</div>
                                                <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden mt-1.5">
                                                    <div
                                                        className="h-full bg-primary/80 rounded-full transition-all duration-300"
                                                        style={{width: `${barWidth}%`}}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs font-extrabold text-stone-900 text-right font-mono tabular-nums align-top">
                                                {row.verified}
                                            </td>
                                            <td
                                                className={`py-2.5 pl-3 text-xs font-bold text-right font-mono tabular-nums align-top ${
                                                    row.pending > 0 ? 'text-amber-700' : 'text-stone-300'
                                                }`}
                                            >
                                                {row.pending}
                                            </td>
                                        </tr>
                                    );
                                })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Gender-Wise Count */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col">
                        <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                            <People20Regular className="w-5 h-5 text-primary shrink-0"/>
                            <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                                Gender-Wise Count
                            </h2>
                        </div>

                        <div className="mt-2 overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                <tr className="border-b border-stone-100">
                                    <th className="py-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                                        Gender
                                    </th>
                                    <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-emerald-600 text-right w-24">
                                        Approved
                                    </th>
                                    <th className="py-2 pl-3 text-[11px] font-bold uppercase tracking-wider text-amber-600 text-right w-24">
                                        Pending
                                    </th>
                                </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                {genderBreakdown.rows.map(item => {
                                    const barWidth =
                                        genderBreakdown.totalVerified > 0
                                            ? Math.round((item.verified / genderBreakdown.totalVerified) * 100)
                                            : 0;
                                    return (
                                        <tr key={item.key} className="hover:bg-stone-50/60 transition-colors">
                                            <td className="py-2.5 pr-3">
                                                <span
                                                    className={`inline-flex items-center gap-2 text-xs font-bold ${
                                                        item.muted ? 'text-stone-400 italic' : 'text-stone-700'
                                                    }`}
                                                >
                                                    <span className={`w-2 h-2 rounded-full ${item.dotClass}`}/>
                                                    {item.label}
                                                </span>
                                                <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden mt-1.5">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                                                        style={{width: `${barWidth}%`}}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs font-extrabold text-stone-900 text-right font-mono tabular-nums align-top">
                                                {item.verified}
                                            </td>
                                            <td
                                                className={`py-2.5 pl-3 text-xs font-bold text-right font-mono tabular-nums align-top ${
                                                    item.pending > 0 ? 'text-amber-700' : 'text-stone-300'
                                                }`}
                                            >
                                                {item.pending}
                                            </td>
                                        </tr>
                                    );
                                })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Kids & Adults Count */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col">
                        <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                            <People24Regular className="w-5 h-5 text-primary shrink-0"/>
                            <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                                Kids &amp; Adults Count
                            </h2>
                        </div>

                        <div className="mt-2 overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                <tr className="border-b border-stone-100">
                                    <th className="py-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                                        Age Group
                                    </th>
                                    <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-emerald-600 text-right w-24">
                                        Approved
                                    </th>
                                    <th className="py-2 pl-3 text-[11px] font-bold uppercase tracking-wider text-amber-600 text-right w-24">
                                        Pending
                                    </th>
                                </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                {ageBreakdown.rows.map(item => {
                                    const barWidth =
                                        ageBreakdown.totalVerified > 0
                                            ? Math.round((item.verified / ageBreakdown.totalVerified) * 100)
                                            : 0;
                                    return (
                                        <tr key={item.key} className="hover:bg-stone-50/60 transition-colors">
                                            <td className="py-2.5 pr-3">
                                                <span className="inline-flex items-center gap-2 text-xs font-bold text-stone-700">
                                                    <span className={`w-2 h-2 rounded-full ${item.dotClass}`}/>
                                                    {item.label}
                                                </span>
                                                <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden mt-1.5">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                                                        style={{width: `${barWidth}%`}}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs font-extrabold text-stone-900 text-right font-mono tabular-nums align-top">
                                                {item.verified}
                                            </td>
                                            <td
                                                className={`py-2.5 pl-3 text-xs font-bold text-right font-mono tabular-nums align-top ${
                                                    item.pending > 0 ? 'text-amber-700' : 'text-stone-300'
                                                }`}
                                            >
                                                {item.pending}
                                            </td>
                                        </tr>
                                    );
                                })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Residential Area Count */}
                    <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs flex flex-col">
                        <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                            <Home20Regular className="w-5 h-5 text-primary shrink-0"/>
                            <h2 className="text-sm font-extrabold text-stone-900 tracking-tight">
                                Residential Area Count
                            </h2>
                        </div>

                        <div className="mt-2 overflow-x-auto md:max-h-64 md:overflow-y-auto md:pr-1">
                            {residentialRows.length === 0 ? (
                                <p className="py-6 text-center text-xs text-stone-400 font-medium">
                                    No residential area data available yet.
                                </p>
                            ) : (
                                <table className="w-full text-left border-collapse">
                                    <thead className="md:sticky md:top-0 bg-white">
                                    <tr className="border-b border-stone-100">
                                        <th className="py-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                                            Residential Area
                                        </th>
                                        <th className="py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-emerald-600 text-right w-24">
                                            Approved
                                        </th>
                                        <th className="py-2 pl-3 text-[11px] font-bold uppercase tracking-wider text-amber-600 text-right w-24">
                                            Pending
                                        </th>
                                    </tr>
                                    </thead>
                                    <tbody className="divide-y divide-stone-100">
                                    {residentialRows.map(area => (
                                        <tr key={area.key} className="hover:bg-stone-50/60 transition-colors">
                                            <td
                                                className={`py-2.5 text-xs font-bold ${
                                                    area.isUnspecified ? 'text-stone-400 italic' : 'text-stone-700'
                                                }`}
                                            >
                                                {area.label}
                                            </td>
                                            <td
                                                className={`py-2.5 px-3 text-xs font-extrabold text-right font-mono tabular-nums ${
                                                    area.isUnspecified ? 'text-stone-500' : 'text-stone-900'
                                                }`}
                                            >
                                                {area.verified}
                                            </td>
                                            <td
                                                className={`py-2.5 pl-3 text-xs font-bold text-right font-mono tabular-nums ${
                                                    area.pending > 0 ? 'text-amber-700' : 'text-stone-300'
                                                }`}
                                            >
                                                {area.pending}
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </section>

                {/* 3. Read-Only List of All Attendees Name */}
                <section
                    aria-label="All attendees list"
                    className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs overflow-hidden"
                >
                    <div className="p-5 border-b border-stone-100 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <h2 className="text-base font-extrabold text-stone-900 tracking-tight">
                                All Attendees
                            </h2>

                            {/* Search */}
                            <div className="relative w-full sm:w-72">
                                <Search20Regular className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"/>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={busBreakdown ? 'Search name, bus, stop, pickup, area...' : 'Search name, pickup, area...'}
                                    className="w-full pl-9 pr-8 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-800 placeholder-stone-400 focus:bg-white focus:border-primary focus:outline-none"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Clear search"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                                    >
                                        <Dismiss16Regular className="w-3.5 h-3.5"/>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Status Filter Tabs */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {[
                                {key: 'all' as const, label: 'All', count: activeTotalAttendees},
                                {key: 'verified' as const, label: 'Approved', count: metrics.verifiedAttendees},
                                {key: 'pending' as const, label: 'Pending', count: metrics.pendingAttendees},
                            ].map(tab => {
                                const isActive = statusFilter === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setStatusFilter(tab.key)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                            isActive
                                                ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span
                                            className={`px-1.5 py-0.2 rounded text-[11px] font-mono tabular-nums ${
                                                isActive ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'
                                            }`}
                                        >
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Attendee Table */}
                    {loading && submissions.length === 0 ? (
                        <div className="py-12 flex flex-col items-center gap-2 text-stone-400">
                            <ArrowClockwise20Regular className="w-5 h-5 animate-spin text-primary"/>
                            <span className="text-xs font-semibold">Fetching attendees…</span>
                        </div>
                    ) : filteredAttendees.length === 0 ? (
                        <div className="py-12 text-center text-xs text-stone-400 font-medium">
                            No attendees match the current filter.
                        </div>
                    ) : (
                        <div className="overflow-x-auto md:max-h-[70vh] md:overflow-y-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="md:sticky md:top-0 z-10 bg-stone-50 shadow-[inset_0_-1px_0_0_#e7e5e4]">
                                <tr>
                                    <th className="py-3 pl-5 pr-2 text-[11px] font-bold uppercase tracking-wider text-stone-400 w-12 bg-stone-50">
                                        #
                                    </th>
                                    <th
                                        aria-sort={sortColumn === 'name' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        className="py-3 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleColumnSort('name')}
                                            className="group inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider"
                                        >
                                            Attendee Name
                                            {renderSortIcon('name')}
                                        </button>
                                    </th>
                                    <th
                                        aria-sort={sortColumn === 'category' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        className="py-3 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleColumnSort('category')}
                                            className="group inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider"
                                        >
                                            Category
                                            {renderSortIcon('category')}
                                        </button>
                                    </th>
                                    <th
                                        aria-sort={sortColumn === 'gender' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        className="py-3 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleColumnSort('gender')}
                                            className="group inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider"
                                        >
                                            Gender
                                            {renderSortIcon('gender')}
                                        </button>
                                    </th>
                                    <th
                                        aria-sort={sortColumn === 'pickupPoint' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        className="py-3 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleColumnSort('pickupPoint')}
                                            className="group inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider"
                                        >
                                            Pickup Point
                                            {renderSortIcon('pickupPoint')}
                                        </button>
                                    </th>
                                    {busBreakdown && (
                                        <th
                                            aria-sort={sortColumn === 'assignedBus' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                            className="py-3 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-50"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => handleColumnSort('assignedBus')}
                                                className="group inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider"
                                            >
                                                Bus &amp; Stop
                                                {renderSortIcon('assignedBus')}
                                            </button>
                                        </th>
                                    )}
                                    <th
                                        aria-sort={sortColumn === 'residentialArea' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        className="py-3 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleColumnSort('residentialArea')}
                                            className="group inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider"
                                        >
                                            Residential Area
                                            {renderSortIcon('residentialArea')}
                                        </button>
                                    </th>
                                    <th
                                        aria-sort={sortColumn === 'status' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                        className="py-3 pl-3 pr-5 text-[11px] font-bold uppercase tracking-wider text-stone-500 text-right bg-stone-50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleColumnSort('status')}
                                            className="group inline-flex items-center justify-end gap-1 hover:text-stone-900 transition-colors cursor-pointer uppercase tracking-wider ml-auto"
                                        >
                                            Status
                                            {renderSortIcon('status')}
                                        </button>
                                    </th>
                                </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                {filteredAttendees.map((att, idx) => (
                                    <tr key={att.key} className="hover:bg-stone-50/60 transition-colors">
                                        <td className="py-3 pl-5 pr-2 text-xs font-mono text-stone-400 tabular-nums">
                                            {idx + 1}
                                        </td>
                                        <td className="py-3 px-3 text-sm font-bold text-stone-900">
                                            {att.name}
                                        </td>
                                        <td className="py-3 px-3">
                                            <span
                                                className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                                                    att.isChild
                                                        ? 'bg-violet-50 text-violet-700 border-violet-200/70'
                                                        : 'bg-stone-100/80 text-stone-600 border-stone-200/60'
                                                }`}
                                            >
                                                {att.ageLabel}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3">
                                            {att.gender === 'male' ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-sky-50 text-sky-700 border border-sky-200/80 text-[11px] font-extrabold">
                                                    M
                                                </span>
                                            ) : att.gender === 'female' ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-extrabold">
                                                    F
                                                </span>
                                            ) : (
                                                <span className="text-xs text-stone-300 font-mono">—</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-3 text-xs font-semibold text-stone-700 whitespace-nowrap">
                                            {att.pickupPoint}
                                        </td>
                                        {busBreakdown && (
                                            <td className="py-3 px-3 text-xs whitespace-nowrap">
                                                {att.assignedBus ? (
                                                    isSelfPickup(att.assignedBus) ? (
                                                        <span className="inline-flex px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200/80 text-[11px] font-bold">
                                                            Self
                                                        </span>
                                                    ) : (
                                                        <div className="flex flex-col">
                                                            <span className="font-bold text-sky-800">{att.assignedBus}</span>
                                                            {att.boardingStop && (
                                                                <span className="text-[11px] text-stone-500 font-medium">
                                                                    {att.boardingStop}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )
                                                ) : (
                                                    <span className="text-stone-300 font-mono">—</span>
                                                )}
                                            </td>
                                        )}
                                        <td className="py-3 px-3 text-xs font-medium text-stone-600">
                                            {att.residentialArea || (
                                                <span className="text-stone-300">—</span>
                                            )}
                                        </td>
                                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                            {att.status === 'verified' ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                    <CheckmarkCircle16Filled className="w-3.5 h-3.5"/>
                                                    Approved
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
                                                    <Clock16Filled className="w-3.5 h-3.5"/>
                                                    Pending
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="px-5 py-3 border-t border-stone-100 bg-stone-50/40 text-center text-xs text-stone-400">
                        Showing {filteredAttendees.length} of {activeTotalAttendees} attendees
                    </div>
                </section>
            </main>
        </div>
    );
}
