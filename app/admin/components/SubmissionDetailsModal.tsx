'use client';

import React, {useState, useEffect, useRef} from 'react';
import {
    Dismiss20Regular,
    Calendar16Regular,
    Image20Regular,
    ImageOff20Regular,
    CheckmarkCircle16Filled,
    DismissCircle16Filled,
    Prohibited16Regular,
    Prohibited16Filled,
    Clock16Filled,
    Warning16Filled,
    Call16Filled,
    Print20Regular,
    Location20Regular,
    VehicleBus20Regular,
    VehicleCar20Regular,
    Home20Regular,
    Copy16Regular,
    Checkmark16Regular,
    ArrowSync16Regular,
} from '@fluentui/react-icons';
import {
    AgeGroupValue,
    getAgeGroupLabel,
    getAttendeeFare,
    getBusStops,
    getPicnicConfig,
    formatPicnicLabel,
    isChildAgeGroup,
    isSelfPickup,
} from '@/lib/publicConfig';
import {printReceipt} from '@/lib/receipt';

interface Mahatma {
    name: string;
    mobile: string;
    ageGroup?: AgeGroupValue | string;
    gender?: string;
    cancelled?: boolean;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
}

interface Submission {
    id: string;
    picnic_id?: string;
    created_at: string;
    people: Mahatma[];
    amount: number;
    pickup_point?: string;
    residential_area?: string | null;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
    screenshot_url: string;
    status: string;
}

interface SubmissionDetailsModalProps {
    submission: Submission;
    onClose: () => void;
    onUpdateStatus: (id: string, newStatus: string) => Promise<void>;
    onUpdatePeople: (id: string, updatedPeople: Mahatma[]) => Promise<void>;
    onUpdateBusAssignment: (
        id: string,
        assignedBus: string | null,
        boardingStop: string | null
    ) => Promise<void>;
    onViewScreenshot: (imageUrl: string, personName: string) => void;
}

type StatusKey = 'verified' | 'pending' | 'rejected';
type GenderKey = 'm' | 'f' | '';

interface PersonOverride {
    gender?: GenderKey;
    cancelled?: boolean;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
}

function normalizeGender(gender?: string): GenderKey {
    const g = (gender || '').trim().toLowerCase();
    if (g === 'm' || g === 'male') return 'm';
    if (g === 'f' || g === 'female') return 'f';
    return '';
}

const STATUS_META: Record<
    StatusKey,
    {
        label: string;
        actionLabel: string;
        tooltip: string;
        accentBar: string;
        badgeClass: string;
        activeSegmentClass: string;
        inactiveHoverClass: string;
    }
> = {
    verified: {
        label: 'Verified',
        actionLabel: 'Verify',
        tooltip: 'Payment verified — attendee is confirmed',
        accentBar: 'bg-emerald-500',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        activeSegmentClass: 'bg-emerald-600 text-white shadow-sm shadow-emerald-900/15',
        inactiveHoverClass: 'hover:bg-emerald-50/90 hover:text-emerald-800',
    },
    pending: {
        label: 'Pending',
        actionLabel: 'Pending',
        tooltip: 'Awaiting payment verification',
        accentBar: 'bg-amber-400',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
        activeSegmentClass: 'bg-amber-500 text-white shadow-sm shadow-amber-900/15',
        inactiveHoverClass: 'hover:bg-amber-50/90 hover:text-amber-800',
    },
    rejected: {
        label: 'Rejected',
        actionLabel: 'Reject',
        tooltip: 'Payment not verified — mark registration as rejected',
        accentBar: 'bg-gray-400',
        badgeClass: 'bg-gray-100 text-gray-700 border-gray-200/90',
        activeSegmentClass: 'bg-gray-600 text-white shadow-sm shadow-gray-900/15',
        inactiveHoverClass: 'hover:bg-gray-200/70 hover:text-gray-900',
    },
};

function normalizeStatus(status: string): StatusKey {
    if (status === 'verified' || status === 'rejected') return status;
    return 'pending';
}

function renderStatusIcon(status: StatusKey, className: string) {
    switch (status) {
        case 'verified':
            return <CheckmarkCircle16Filled className={className}/>;
        case 'rejected':
            return <DismissCircle16Filled className={className}/>;
        default:
            return <Clock16Filled className={className}/>;
    }
}

export default function SubmissionDetailsModal({
    submission,
    onClose,
    onUpdateStatus,
    onUpdatePeople,
    onUpdateBusAssignment,
    onViewScreenshot,
}: SubmissionDetailsModalProps) {
    const [pendingStatus, setPendingStatus] = useState<StatusKey | null>(null);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [error, setError] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const [savingBus, setSavingBus] = useState(false);
    const [busSavedFeedback, setBusSavedFeedback] = useState(false);
    const busRequestIdRef = useRef(0);
    const busSavedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [peopleOverrides, setPeopleOverrides] = useState<{
        submissionId: string;
        map: Record<number, PersonOverride>;
    }>({submissionId: submission.id, map: {}});
    const [savingPeople, setSavingPeople] = useState(false);
    const [peopleSavedFeedback, setPeopleSavedFeedback] = useState(false);

    const overridesRef = useRef<{submissionId: string; map: Record<number, PersonOverride>}>({
        submissionId: submission.id,
        map: {},
    });
    const peopleRequestIdRef = useRef(0);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const peopleSavedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const picnicConfig = getPicnicConfig(submission.picnic_id);
    const currentStatus = normalizeStatus(submission.status);
    const currentStatusMeta = STATUS_META[currentStatus];
    const isSelf = isSelfPickup(submission.pickup_point);
    const updating = pendingStatus !== null;

    const activeOverrides = peopleOverrides.submissionId === submission.id ? peopleOverrides.map : {};
    const localPeople: Mahatma[] = submission.people.map((person, idx) => {
        const override = activeOverrides[idx];
        if (!override) return person;
        const updated: Mahatma = {...person};
        if ('gender' in override) {
            if (override.gender) {
                updated.gender = override.gender;
            } else {
                delete updated.gender;
            }
        }
        if ('cancelled' in override) {
            if (override.cancelled) {
                updated.cancelled = true;
            } else {
                delete updated.cancelled;
            }
        }
        if ('assigned_bus' in override) {
            if (override.assigned_bus) {
                updated.assigned_bus = override.assigned_bus;
            } else {
                delete updated.assigned_bus;
                delete updated.boarding_stop;
            }
        }
        if ('boarding_stop' in override) {
            if (override.boarding_stop && updated.assigned_bus && !isSelfPickup(updated.assigned_bus)) {
                updated.boarding_stop = override.boarding_stop;
            } else {
                delete updated.boarding_stop;
            }
        }
        return updated;
    });
    const cancelledCount = localPeople.filter(p => Boolean(p.cancelled)).length;

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
            if (peopleSavedTimerRef.current) clearTimeout(peopleSavedTimerRef.current);
            if (busSavedTimerRef.current) clearTimeout(busSavedTimerRef.current);
        };
    }, [onClose]);

    const configuredBuses = picnicConfig.buses || [];
    const selectedBus = submission.assigned_bus || '';
    const selectedStop = submission.boarding_stop || '';
    const availableStops = getBusStops(selectedBus, picnicConfig);
    const showBusAssignment =
        configuredBuses.length > 0 &&
        (currentStatus === 'verified' || Boolean(selectedBus) || Boolean(selectedStop));

    const handleBusChange = async (nextBus: string, nextStop: string | null) => {
        const cleanBus = nextBus.trim() || null;
        const cleanStop = cleanBus ? ((nextStop ?? '').trim() || null) : null;

        setError('');
        setBusSavedFeedback(false);
        setSavingBus(true);

        const requestId = ++busRequestIdRef.current;

        try {
            await onUpdateBusAssignment(submission.id, cleanBus, cleanStop);
            if (requestId === busRequestIdRef.current) {
                setSavingBus(false);
                setBusSavedFeedback(true);
                if (busSavedTimerRef.current) clearTimeout(busSavedTimerRef.current);
                busSavedTimerRef.current = setTimeout(() => setBusSavedFeedback(false), 1800);
            }
        } catch (err: unknown) {
            if (requestId === busRequestIdRef.current) {
                setSavingBus(false);
                const message = err instanceof Error ? err.message : 'Failed to update bus assignment.';
                setError(message);
            }
        }
    };

    const applyPersonUpdate = async (
        personIndex: number,
        patch: PersonOverride,
        fallbackErrorMessage: string
    ) => {
        const baseOverrides =
            overridesRef.current.submissionId === submission.id ? overridesRef.current.map : {};
        const currentPerson = submission.people[personIndex];
        if (!currentPerson) return;

        const nextOverrides = {
            submissionId: submission.id,
            map: {
                ...baseOverrides,
                [personIndex]: {
                    ...(baseOverrides[personIndex] || {}),
                    ...patch,
                },
            },
        };
        overridesRef.current = nextOverrides;
        setPeopleOverrides(nextOverrides);

        const nextPeople: Mahatma[] = submission.people.map((person, idx) => {
            const updated: Mahatma = {...person};
            const override = nextOverrides.map[idx];
            const effectiveGender =
                override && 'gender' in override ? override.gender : normalizeGender(person.gender);
            if (effectiveGender) {
                updated.gender = effectiveGender;
            } else {
                delete updated.gender;
            }

            const effectiveCancelled =
                override && 'cancelled' in override ? Boolean(override.cancelled) : Boolean(person.cancelled);
            if (effectiveCancelled) {
                updated.cancelled = true;
            } else {
                delete updated.cancelled;
            }

            const effectiveBus =
                override && 'assigned_bus' in override
                    ? (override.assigned_bus || '').trim()
                    : (person.assigned_bus || '').trim();
            if (effectiveBus) {
                updated.assigned_bus = effectiveBus;
                const effectiveStop =
                    override && 'boarding_stop' in override
                        ? (override.boarding_stop || '').trim()
                        : (person.boarding_stop || '').trim();
                if (effectiveStop && !isSelfPickup(effectiveBus)) {
                    updated.boarding_stop = effectiveStop;
                } else {
                    delete updated.boarding_stop;
                }
            } else {
                delete updated.assigned_bus;
                delete updated.boarding_stop;
            }
            return updated;
        });

        setError('');
        setPeopleSavedFeedback(false);
        setSavingPeople(true);

        const requestId = ++peopleRequestIdRef.current;

        try {
            await onUpdatePeople(submission.id, nextPeople);
            if (requestId === peopleRequestIdRef.current) {
                overridesRef.current = {submissionId: submission.id, map: {}};
                setPeopleOverrides({submissionId: submission.id, map: {}});
                setSavingPeople(false);
                setPeopleSavedFeedback(true);
                if (peopleSavedTimerRef.current) clearTimeout(peopleSavedTimerRef.current);
                peopleSavedTimerRef.current = setTimeout(() => setPeopleSavedFeedback(false), 1800);
            }
        } catch (err: unknown) {
            if (requestId === peopleRequestIdRef.current) {
                overridesRef.current = {submissionId: submission.id, map: {}};
                setPeopleOverrides({submissionId: submission.id, map: {}});
                setSavingPeople(false);
                const message = err instanceof Error ? err.message : fallbackErrorMessage;
                setError(message);
            }
        }
    };

    const handleGenderChange = async (personIndex: number, selected: 'm' | 'f') => {
        const baseOverrides =
            overridesRef.current.submissionId === submission.id ? overridesRef.current.map : {};
        const currentPerson = submission.people[personIndex];
        if (!currentPerson) return;

        const existingOverride = baseOverrides[personIndex];
        const currentGender =
            existingOverride && 'gender' in existingOverride
                ? (existingOverride.gender ?? '')
                : normalizeGender(currentPerson.gender);
        const nextGender: GenderKey = currentGender === selected ? '' : selected;

        await applyPersonUpdate(
            personIndex,
            {gender: nextGender},
            'Failed to save gender. Please try again.'
        );
    };

    const handleToggleCancelled = async (personIndex: number) => {
        const baseOverrides =
            overridesRef.current.submissionId === submission.id ? overridesRef.current.map : {};
        const currentPerson = submission.people[personIndex];
        if (!currentPerson) return;

        const existingOverride = baseOverrides[personIndex];
        const isCurrentlyCancelled =
            existingOverride && 'cancelled' in existingOverride
                ? Boolean(existingOverride.cancelled)
                : Boolean(currentPerson.cancelled);

        await applyPersonUpdate(
            personIndex,
            {cancelled: !isCurrentlyCancelled},
            'Failed to update attendee cancellation status. Please try again.'
        );
    };

    const handlePersonBusChange = async (
        personIndex: number,
        nextBus: string,
        nextStop: string | null
    ) => {
        const cleanBus = nextBus.trim() || null;
        const cleanStop =
            cleanBus && !isSelfPickup(cleanBus) ? ((nextStop ?? '').trim() || null) : null;

        await applyPersonUpdate(
            personIndex,
            {assigned_bus: cleanBus, boarding_stop: cleanStop},
            'Failed to update attendee bus assignment. Please try again.'
        );
    };

    const handleCopy = async (text: string, key: string) => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = text;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            setCopiedKey(key);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
        } catch {
            // Silently ignore clipboard failures in restricted contexts
        }
    };

    const handleStatusChange = async (newStatus: StatusKey) => {
        if (newStatus === currentStatus || updating) return;
        setPendingStatus(newStatus);
        setError('');
        setSavedFeedback(false);
        try {
            await onUpdateStatus(submission.id, newStatus);
            setSavedFeedback(true);
            if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
            savedTimerRef.current = setTimeout(() => setSavedFeedback(false), 2200);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to update status. Please try again.';
            setError(message);
        } finally {
            setPendingStatus(null);
        }
    };

    const formattedDate = new Date(submission.created_at).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });

    const shortId = submission.id.length > 8 ? submission.id.slice(0, 8) : submission.id;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="submission-modal-title"
            className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-stone-950/55 backdrop-blur-xs animate-fade-in"
        >
            <div className="absolute inset-0" onClick={onClose} aria-hidden="true"/>

            <div className="relative bg-white rounded-3xl overflow-hidden shadow-2xl shadow-stone-950/20 max-w-lg w-full max-h-[90vh] flex flex-col z-10 border border-stone-200/90 animate-scale-up">
                {/* Top Status Accent Strip */}
                <div className={`h-1 w-full shrink-0 transition-colors duration-300 ${currentStatusMeta.accentBar}`}/>

                {/* Sticky Header */}
                <div className="shrink-0 px-5 sm:px-6 pt-5 pb-4 border-b border-stone-100 bg-white">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3
                                    id="submission-modal-title"
                                    className="font-extrabold text-stone-900 text-lg tracking-tight"
                                >
                                    Submission Details
                                </h3>
                                {submission.picnic_id && (
                                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200/80">
                                        {formatPicnicLabel(submission.picnic_id)}
                                    </span>
                                )}
                            </div>

                            {/* Compact Meta Row: Status + Timestamp + Copyable ID */}
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 mt-2 text-xs text-stone-500">
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${currentStatusMeta.badgeClass}`}
                                >
                                    {renderStatusIcon(currentStatus, 'w-3.5 h-3.5 shrink-0')}
                                    {currentStatusMeta.label}
                                </span>

                                <span className="inline-flex items-center gap-1 text-stone-500 font-medium">
                                    <Calendar16Regular className="w-3.5 h-3.5 text-stone-400 shrink-0"/>
                                    {formattedDate}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => handleCopy(submission.id, 'submission-id')}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono text-[11px] text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
                                    title={`Copy full ID: ${submission.id}`}
                                >
                                    <span>#{shortId}</span>
                                    {copiedKey === 'submission-id' ? (
                                        <Checkmark16Regular className="w-3.5 h-3.5 text-emerald-600 shrink-0"/>
                                    ) : (
                                        <Copy16Regular className="w-3.5 h-3.5 text-stone-400 shrink-0"/>
                                    )}
                                </button>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close submission details"
                            title="Close (Esc)"
                            className="p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-800 rounded-xl transition-colors cursor-pointer shrink-0 -mr-1 -mt-0.5"
                        >
                            <Dismiss20Regular className="w-5 h-5"/>
                        </button>
                    </div>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
                    {/* Error Alert */}
                    {error && (
                        <div
                            role="alert"
                            className="flex items-start justify-between gap-2.5 p-3.5 bg-rose-50 border border-rose-200/80 text-rose-800 text-xs font-semibold rounded-2xl"
                        >
                            <div className="flex items-start gap-2">
                                <Warning16Filled className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"/>
                                <span>{error}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setError('')}
                                aria-label="Dismiss error"
                                className="text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
                            >
                                <Dismiss20Regular className="w-4 h-4"/>
                            </button>
                        </div>
                    )}

                    {/* Travel & Location Card */}
                    <div
                        className={`bg-[#FDF7F0]/90 border border-accent/20 rounded-2xl p-4 grid gap-4 ${
                            submission.residential_area ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                        }`}
                    >
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-white border border-accent/20 shadow-2xs flex items-center justify-center text-primary shrink-0">
                                {isSelf ? (
                                    <VehicleCar20Regular className="w-5 h-5"/>
                                ) : (
                                    <Location20Regular className="w-5 h-5"/>
                                )}
                            </div>
                            <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                                    {isSelf ? 'Travel Mode' : 'Boarding Point'}
                                </span>
                                <p className="text-sm sm:text-[15px] font-bold text-stone-900 leading-snug mt-0.5 break-words">
                                    {submission.pickup_point || 'Self'}
                                </p>
                            </div>
                        </div>

                        {submission.residential_area && (
                            <div className="flex items-start gap-3 min-w-0 sm:border-l sm:border-accent/20 sm:pl-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-accent/15">
                                <div className="w-9 h-9 rounded-xl bg-white border border-accent/20 shadow-2xs flex items-center justify-center text-accent-hover shrink-0">
                                    <Home20Regular className="w-5 h-5"/>
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                                        Residential Area
                                    </span>
                                    <p className="text-sm sm:text-[15px] font-bold text-stone-900 leading-snug mt-0.5 break-words">
                                        {submission.residential_area}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Verification Status Segmented Control */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <h4 className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                                Verification Status
                            </h4>
                            {updating ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                                    <ArrowSync16Regular className="w-3.5 h-3.5 animate-spin"/>
                                    Updating…
                                </span>
                            ) : savedFeedback ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                    <Checkmark16Regular className="w-3.5 h-3.5"/>
                                    Updated
                                </span>
                            ) : null}
                        </div>

                        <div
                            role="group"
                            aria-label="Update verification status"
                            className="grid grid-cols-3 gap-1 p-1 bg-stone-100/90 border border-stone-200/70 rounded-2xl"
                        >
                            {(['verified', 'pending', 'rejected'] as StatusKey[]).map((statusKey) => {
                                const meta = STATUS_META[statusKey];
                                const isActive = currentStatus === statusKey;
                                const isLoadingThis = pendingStatus === statusKey;

                                return (
                                    <button
                                        key={statusKey}
                                        type="button"
                                        disabled={updating}
                                        aria-pressed={isActive}
                                        title={meta.tooltip}
                                        onClick={() => handleStatusChange(statusKey)}
                                        className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-bold rounded-xl transition-all duration-150 ${
                                            isActive
                                                ? `${meta.activeSegmentClass} cursor-default`
                                                : `text-stone-600 ${meta.inactiveHoverClass} cursor-pointer`
                                        } ${updating && !isLoadingThis ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    >
                                        {isLoadingThis ? (
                                            <ArrowSync16Regular className="w-4 h-4 shrink-0 animate-spin"/>
                                        ) : (
                                            renderStatusIcon(
                                                statusKey,
                                                `w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'opacity-70'}`
                                            )
                                        )}
                                        <span className="truncate">{meta.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Bus & Boarding Stop Assignment (for approved registrations, even if cancelled) */}
                    {showBusAssignment && (
                        <div className="space-y-2.5 rounded-2xl border border-stone-200/80 bg-stone-50/60 p-4">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                    <VehicleBus20Regular className="w-4 h-4 text-primary shrink-0"/>
                                    <h4 className="text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                        Bus &amp; Boarding Stop
                                    </h4>
                                </div>
                                <div className="flex items-center gap-2">
                                    {savingBus ? (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                                            <ArrowSync16Regular className="w-3.5 h-3.5 animate-spin"/>
                                            Saving…
                                        </span>
                                    ) : busSavedFeedback ? (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                            <Checkmark16Regular className="w-3.5 h-3.5"/>
                                            Saved
                                        </span>
                                    ) : (selectedBus || selectedStop) && currentStatus === 'verified' ? (
                                        <button
                                            type="button"
                                            onClick={() => handleBusChange('', null)}
                                            className="text-[11px] font-bold text-stone-400 hover:text-stone-700 cursor-pointer"
                                        >
                                            Clear
                                        </button>
                                    ) : null}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                    <label
                                        htmlFor="modal-assigned-bus"
                                        className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1"
                                    >
                                        Assigned Bus
                                    </label>
                                    <select
                                        id="modal-assigned-bus"
                                        value={selectedBus}
                                        disabled={savingBus || currentStatus !== 'verified'}
                                        onChange={(e) => {
                                            const nextBus = e.target.value;
                                            const nextStops = getBusStops(nextBus, picnicConfig);
                                            const keepStop = nextStops.includes(selectedStop) ? selectedStop : null;
                                            void handleBusChange(nextBus, keepStop);
                                        }}
                                        className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 cursor-pointer"
                                    >
                                        <option value="">Unassigned</option>
                                        {configuredBuses.map((bus) => (
                                            <option key={bus.id} value={bus.name}>
                                                {bus.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label
                                        htmlFor="modal-boarding-stop"
                                        className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1"
                                    >
                                        Boarding Stop
                                    </label>
                                    <select
                                        id="modal-boarding-stop"
                                        value={selectedStop}
                                        disabled={savingBus || currentStatus !== 'verified' || !selectedBus || availableStops.length === 0}
                                        onChange={(e) => void handleBusChange(selectedBus, e.target.value || null)}
                                        className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 disabled:bg-stone-100 cursor-pointer"
                                    >
                                        <option value="">
                                            {!selectedBus
                                                ? 'Select bus first'
                                                : availableStops.length === 0
                                                    ? 'No stop (Self)'
                                                    : 'Select stop…'}
                                        </option>
                                        {availableStops.map((stop) => (
                                            <option key={stop} value={stop}>
                                                {stop}
                                            </option>
                                        ))}
                                        {selectedStop && !availableStops.includes(selectedStop) && (
                                            <option value={selectedStop}>{selectedStop}</option>
                                        )}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Registered Attendees */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <h4 className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                                    Attendees
                                </h4>
                                <span className="px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[11px] font-bold tabular-nums">
                                    {localPeople.length}
                                </span>
                                {cancelledCount > 0 && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200/80 text-[11px] font-bold tabular-nums">
                                        <Prohibited16Filled className="w-3 h-3 shrink-0"/>
                                        {cancelledCount} cancelled
                                    </span>
                                )}
                            </div>
                            {savingPeople ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                                    <ArrowSync16Regular className="w-3.5 h-3.5 animate-spin"/>
                                    Saving…
                                </span>
                            ) : peopleSavedFeedback ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                    <Checkmark16Regular className="w-3.5 h-3.5"/>
                                    Saved
                                </span>
                            ) : null}
                        </div>

                        {localPeople.length === 0 ? (
                            <div className="rounded-2xl border border-stone-200/80 bg-stone-50/50 p-6 text-center text-xs text-stone-500">
                                No attendees listed in this submission.
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-stone-200/80 bg-white divide-y divide-stone-100 overflow-hidden">
                                {localPeople.map((person, idx) => {
                                    const isPrimary = idx === 0;
                                    const isChild = isChildAgeGroup(person.ageGroup);
                                    const isCancelled = Boolean(person.cancelled);
                                    const canToggleCancel = currentStatus === 'verified' || isCancelled;
                                    const personBus = (person.assigned_bus || '').trim();
                                    const personStop = (person.boarding_stop || '').trim();
                                    const personStops = getBusStops(personBus, picnicConfig);
                                    const showPersonBusOverride =
                                        configuredBuses.length > 0 &&
                                        (currentStatus === 'verified' || Boolean(personBus));
                                    const entryDefaultLabel = selectedBus
                                        ? `Same as entry (${selectedBus}${selectedStop ? ` · ${selectedStop}` : ''})`
                                        : 'Same as entry (Unassigned)';
                                    const fare = getAttendeeFare(person.ageGroup, submission.pickup_point, picnicConfig);
                                    const phoneCopyKey = `phone-${idx}`;
                                    const gender = normalizeGender(person.gender);

                                    return (
                                        <div
                                            key={idx}
                                            className={`px-4 py-3 space-y-2.5 transition-colors ${
                                                isCancelled ? 'bg-red-50/40 hover:bg-red-50/60' : 'hover:bg-stone-50/70'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div
                                                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 tabular-nums ${
                                                        isCancelled
                                                            ? 'bg-red-50 text-red-600 border border-red-200'
                                                            : isPrimary
                                                                ? 'bg-primary-light text-primary border border-primary/15'
                                                                : 'bg-stone-100 text-stone-600'
                                                    }`}
                                                >
                                                    {idx + 1}
                                                </div>

                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span
                                                            className={`text-sm font-bold truncate ${
                                                                isCancelled ? 'line-through text-stone-400' : 'text-stone-900'
                                                            }`}
                                                        >
                                                            {person.name}
                                                        </span>
                                                        {isPrimary && (
                                                            <span className="text-[10px] bg-primary-light text-primary font-bold px-1.5 py-0.5 rounded-md border border-primary/15 shrink-0">
                                                                Primary
                                                            </span>
                                                        )}
                                                        {isCancelled && (
                                                            <span className="inline-flex items-center gap-0.5 text-[10px] bg-red-50 text-red-700 font-bold px-1.5 py-0.5 rounded-md border border-red-200/80 shrink-0">
                                                                <Prohibited16Filled className="w-3 h-3 shrink-0"/>
                                                                Cancelled
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-stone-500">
                                                        {person.mobile ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleCopy(person.mobile, phoneCopyKey)}
                                                                className="inline-flex items-center gap-1 font-mono tabular-nums text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
                                                                title={`Copy ${person.mobile}`}
                                                            >
                                                                <span>{person.mobile}</span>
                                                                {copiedKey === phoneCopyKey ? (
                                                                    <Checkmark16Regular className="w-3 h-3 text-emerald-600"/>
                                                                ) : (
                                                                    <Copy16Regular className="w-3 h-3 text-stone-300"/>
                                                                )}
                                                            </button>
                                                        ) : (
                                                            <span className="text-stone-400">No phone</span>
                                                        )}

                                                        <span className="text-stone-300 select-none">·</span>

                                                        <span
                                                            className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                                                                isChild
                                                                    ? 'bg-violet-50 text-violet-700 border-violet-200/70'
                                                                    : 'bg-stone-100/80 text-stone-600 border-stone-200/60'
                                                            }`}
                                                        >
                                                            {getAgeGroupLabel(person.ageGroup, picnicConfig)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0">
                                                {/* Admin-only Gender Selector (M / F) */}
                                                <div
                                                    role="group"
                                                    aria-label={`Gender for ${person.name}`}
                                                    className="inline-flex items-center p-0.5 rounded-xl bg-stone-100/90 border border-stone-200/80"
                                                >
                                                    <button
                                                        type="button"
                                                        aria-pressed={gender === 'm'}
                                                        onClick={() => handleGenderChange(idx, 'm')}
                                                        title={gender === 'm' ? 'Clear Male' : 'Mark as Male'}
                                                        className={`w-7 h-7 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                                                            gender === 'm'
                                                                ? 'bg-sky-600 text-white shadow-2xs'
                                                                : 'text-stone-500 hover:text-stone-900 hover:bg-white/80'
                                                        }`}
                                                    >
                                                        M
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-pressed={gender === 'f'}
                                                        onClick={() => handleGenderChange(idx, 'f')}
                                                        title={gender === 'f' ? 'Clear Female' : 'Mark as Female'}
                                                        className={`w-7 h-7 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                                                            gender === 'f'
                                                                ? 'bg-rose-500 text-white shadow-2xs'
                                                                : 'text-stone-500 hover:text-stone-900 hover:bg-white/80'
                                                        }`}
                                                    >
                                                        F
                                                    </button>
                                                </div>

                                                <span className="hidden sm:inline text-xs font-mono font-semibold text-stone-500 tabular-nums min-w-10 text-right">
                                                    ₹{fare.toLocaleString('en-IN')}
                                                </span>

                                                {person.mobile && (
                                                    <a
                                                        href={`tel:+91${person.mobile}`}
                                                        className="w-9 h-9 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                                                        aria-label={`Call ${person.name} at ${person.mobile}`}
                                                        title={`Call ${person.name} (${person.mobile})`}
                                                    >
                                                        <Call16Filled className="w-4 h-4 shrink-0"/>
                                                    </a>
                                                )}

                                                {canToggleCancel && (
                                                    <button
                                                        type="button"
                                                        aria-pressed={isCancelled}
                                                        onClick={() => handleToggleCancelled(idx)}
                                                        title={
                                                            isCancelled
                                                                ? `Restore ${person.name} (undo cancellation)`
                                                                : `Mark ${person.name} as cancelled (not coming, non-refundable)`
                                                        }
                                                        className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                                                            isCancelled
                                                                ? 'bg-red-600 hover:bg-red-700 border-red-600 text-white shadow-2xs'
                                                                : 'bg-white hover:bg-red-50 border-stone-200 hover:border-red-200 text-stone-400 hover:text-red-600'
                                                        }`}
                                                        aria-label={
                                                            isCancelled
                                                                ? `Restore ${person.name}`
                                                                : `Cancel ${person.name}`
                                                        }
                                                    >
                                                        {isCancelled ? (
                                                            <Prohibited16Filled className="w-4 h-4 shrink-0"/>
                                                        ) : (
                                                            <Prohibited16Regular className="w-4 h-4 shrink-0"/>
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                            </div>

                                            {/* Per-attendee Bus & Stop Override */}
                                            {showPersonBusOverride && (
                                                <div className="pl-11 flex flex-wrap items-center gap-2">
                                                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-400 shrink-0">
                                                        <VehicleBus20Regular className="w-3.5 h-3.5 text-stone-400"/>
                                                        <span>Bus:</span>
                                                    </div>
                                                    <select
                                                        aria-label={`Bus override for ${person.name}`}
                                                        value={personBus}
                                                        disabled={currentStatus !== 'verified'}
                                                        onChange={(e) => {
                                                            const nextBus = e.target.value;
                                                            const nextStops = getBusStops(nextBus, picnicConfig);
                                                            const keepStop = nextStops.includes(personStop) ? personStop : null;
                                                            void handlePersonBusChange(idx, nextBus, keepStop);
                                                        }}
                                                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer disabled:opacity-50 max-w-full ${
                                                            personBus
                                                                ? isSelfPickup(personBus)
                                                                    ? 'bg-stone-100 border-stone-300 text-stone-800'
                                                                    : 'bg-sky-50 border-sky-200 text-sky-900'
                                                                : 'bg-white border-stone-200 text-stone-500'
                                                        }`}
                                                    >
                                                        <option value="">{entryDefaultLabel}</option>
                                                        {configuredBuses.map((bus) => (
                                                            <option key={bus.id} value={bus.name}>
                                                                {bus.name}
                                                            </option>
                                                        ))}
                                                    </select>

                                                    {personBus && personStops.length > 0 && (
                                                        <select
                                                            aria-label={`Boarding stop override for ${person.name}`}
                                                            value={personStop}
                                                            disabled={currentStatus !== 'verified'}
                                                            onChange={(e) =>
                                                                void handlePersonBusChange(idx, personBus, e.target.value || null)
                                                            }
                                                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer disabled:opacity-50 ${
                                                                personStop
                                                                    ? 'bg-white border-stone-200 text-stone-800'
                                                                    : 'bg-amber-50/70 border-amber-200 text-amber-800'
                                                            }`}
                                                        >
                                                            <option value="">Select stop…</option>
                                                            {personStops.map((stop) => (
                                                                <option key={stop} value={stop}>
                                                                    {stop}
                                                                </option>
                                                            ))}
                                                            {personStop && !personStops.includes(personStop) && (
                                                                <option value={personStop}>{personStop}</option>
                                                            )}
                                                        </select>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Sticky Footer: Payment Summary & Actions */}
                <div className="shrink-0 px-5 sm:px-6 py-4 border-t border-stone-200/70 bg-stone-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                            Total Amount Paid
                        </span>
                        <span className="text-2xl font-black text-stone-950 font-mono tracking-tight tabular-nums leading-tight">
                            ₹{submission.amount.toLocaleString('en-IN')}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => printReceipt(submission)}
                            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 hover:text-stone-900 text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer active:scale-[0.98]"
                            title="Print registration receipt or save as PDF"
                        >
                            <Print20Regular className="w-4 h-4 shrink-0 text-stone-500"/>
                            Print Receipt
                        </button>

                        {submission.screenshot_url ? (
                            <button
                                type="button"
                                onClick={() =>
                                    onViewScreenshot(submission.screenshot_url, submission.people[0]?.name || 'Mahatma')
                                }
                                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-xl shadow-sm shadow-primary/20 transition-all cursor-pointer active:scale-[0.98]"
                            >
                                <Image20Regular className="w-4 h-4 shrink-0"/>
                                View Screenshot
                            </button>
                        ) : (
                            <span
                                title="Payment screenshot has not been uploaded yet"
                                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-amber-50/70 border border-dashed border-amber-300 text-amber-800 text-xs font-semibold rounded-xl select-none cursor-default"
                            >
                                <ImageOff20Regular className="w-4 h-4 shrink-0 text-amber-600"/>
                                Pending Upload
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
