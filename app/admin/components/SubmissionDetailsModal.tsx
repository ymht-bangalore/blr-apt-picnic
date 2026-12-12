'use client';

import React, {useState, useEffect, useRef} from 'react';
import {
    Dismiss20Regular,
    Calendar16Regular,
    Image20Regular,
    ImageOff20Regular,
    CheckmarkCircle16Filled,
    DismissCircle16Filled,
    Clock16Filled,
    Warning16Filled,
    Call16Filled,
    Print20Regular,
    Location20Regular,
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
}

interface Submission {
    id: string;
    picnic_id?: string;
    created_at: string;
    people: Mahatma[];
    amount: number;
    pickup_point?: string;
    residential_area?: string | null;
    screenshot_url: string;
    status: string;
}

interface SubmissionDetailsModalProps {
    submission: Submission;
    onClose: () => void;
    onUpdateStatus: (id: string, newStatus: string) => Promise<void>;
    onUpdatePeople: (id: string, updatedPeople: Mahatma[]) => Promise<void>;
    onViewScreenshot: (imageUrl: string, personName: string) => void;
}

type StatusKey = 'verified' | 'pending' | 'cancelled';
type GenderKey = 'm' | 'f' | '';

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
        accentBar: string;
        badgeClass: string;
        activeSegmentClass: string;
        inactiveHoverClass: string;
    }
> = {
    verified: {
        label: 'Verified',
        actionLabel: 'Verify',
        accentBar: 'bg-emerald-500',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        activeSegmentClass: 'bg-emerald-600 text-white shadow-sm shadow-emerald-900/15',
        inactiveHoverClass: 'hover:bg-emerald-50/90 hover:text-emerald-800',
    },
    pending: {
        label: 'Pending',
        actionLabel: 'Pending',
        accentBar: 'bg-amber-400',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
        activeSegmentClass: 'bg-amber-500 text-white shadow-sm shadow-amber-900/15',
        inactiveHoverClass: 'hover:bg-amber-50/90 hover:text-amber-800',
    },
    cancelled: {
        label: 'Cancelled',
        actionLabel: 'Cancel',
        accentBar: 'bg-rose-500',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
        activeSegmentClass: 'bg-rose-600 text-white shadow-sm shadow-rose-900/15',
        inactiveHoverClass: 'hover:bg-rose-50/90 hover:text-rose-800',
    },
};

function normalizeStatus(status: string): StatusKey {
    if (status === 'verified' || status === 'cancelled') return status;
    return 'pending';
}

function renderStatusIcon(status: StatusKey, className: string) {
    switch (status) {
        case 'verified':
            return <CheckmarkCircle16Filled className={className}/>;
        case 'cancelled':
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
    onViewScreenshot,
}: SubmissionDetailsModalProps) {
    const [pendingStatus, setPendingStatus] = useState<StatusKey | null>(null);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [error, setError] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const [genderOverrides, setGenderOverrides] = useState<{
        submissionId: string;
        map: Record<number, GenderKey>;
    }>({submissionId: submission.id, map: {}});
    const [savingGender, setSavingGender] = useState(false);
    const [genderSavedFeedback, setGenderSavedFeedback] = useState(false);

    const overridesRef = useRef<{submissionId: string; map: Record<number, GenderKey>}>({
        submissionId: submission.id,
        map: {},
    });
    const genderRequestIdRef = useRef(0);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const genderSavedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const picnicConfig = getPicnicConfig(submission.picnic_id);
    const currentStatus = normalizeStatus(submission.status);
    const currentStatusMeta = STATUS_META[currentStatus];
    const isSelf = isSelfPickup(submission.pickup_point);
    const updating = pendingStatus !== null;

    const activeOverrides = genderOverrides.submissionId === submission.id ? genderOverrides.map : {};
    const localPeople: Mahatma[] = submission.people.map((person, idx) => {
        if (!(idx in activeOverrides)) return person;
        const updated: Mahatma = {...person};
        if (activeOverrides[idx]) {
            updated.gender = activeOverrides[idx];
        } else {
            delete updated.gender;
        }
        return updated;
    });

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
            if (genderSavedTimerRef.current) clearTimeout(genderSavedTimerRef.current);
        };
    }, [onClose]);

    const handleGenderChange = async (personIndex: number, selected: 'm' | 'f') => {
        const baseOverrides =
            overridesRef.current.submissionId === submission.id ? overridesRef.current.map : {};
        const currentPerson = submission.people[personIndex];
        if (!currentPerson) return;

        const currentGender =
            personIndex in baseOverrides
                ? baseOverrides[personIndex]
                : normalizeGender(currentPerson.gender);
        const nextGender: GenderKey = currentGender === selected ? '' : selected;

        const nextOverrides = {
            submissionId: submission.id,
            map: {...baseOverrides, [personIndex]: nextGender},
        };
        overridesRef.current = nextOverrides;
        setGenderOverrides(nextOverrides);

        const nextPeople: Mahatma[] = submission.people.map((person, idx) => {
            const updated: Mahatma = {...person};
            const effectiveGender =
                idx in nextOverrides.map ? nextOverrides.map[idx] : normalizeGender(person.gender);
            if (effectiveGender) {
                updated.gender = effectiveGender;
            } else {
                delete updated.gender;
            }
            return updated;
        });

        setError('');
        setGenderSavedFeedback(false);
        setSavingGender(true);

        const requestId = ++genderRequestIdRef.current;

        try {
            await onUpdatePeople(submission.id, nextPeople);
            if (requestId === genderRequestIdRef.current) {
                overridesRef.current = {submissionId: submission.id, map: {}};
                setGenderOverrides({submissionId: submission.id, map: {}});
                setSavingGender(false);
                setGenderSavedFeedback(true);
                if (genderSavedTimerRef.current) clearTimeout(genderSavedTimerRef.current);
                genderSavedTimerRef.current = setTimeout(() => setGenderSavedFeedback(false), 1800);
            }
        } catch (err: unknown) {
            if (requestId === genderRequestIdRef.current) {
                overridesRef.current = {submissionId: submission.id, map: {}};
                setGenderOverrides({submissionId: submission.id, map: {}});
                setSavingGender(false);
                const message = err instanceof Error ? err.message : 'Failed to save gender. Please try again.';
                setError(message);
            }
        }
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
                            {(['verified', 'pending', 'cancelled'] as StatusKey[]).map((statusKey) => {
                                const meta = STATUS_META[statusKey];
                                const isActive = currentStatus === statusKey;
                                const isLoadingThis = pendingStatus === statusKey;

                                return (
                                    <button
                                        key={statusKey}
                                        type="button"
                                        disabled={updating}
                                        aria-pressed={isActive}
                                        title={`Mark submission as ${meta.label.toLowerCase()}`}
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
                            </div>
                            {savingGender ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                                    <ArrowSync16Regular className="w-3.5 h-3.5 animate-spin"/>
                                    Saving…
                                </span>
                            ) : genderSavedFeedback ? (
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
                                    const fare = getAttendeeFare(person.ageGroup, submission.pickup_point, picnicConfig);
                                    const phoneCopyKey = `phone-${idx}`;
                                    const gender = normalizeGender(person.gender);

                                    return (
                                        <div
                                            key={idx}
                                            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50/70 transition-colors"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div
                                                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 tabular-nums ${
                                                        isPrimary
                                                            ? 'bg-primary-light text-primary border border-primary/15'
                                                            : 'bg-stone-100 text-stone-600'
                                                    }`}
                                                >
                                                    {idx + 1}
                                                </div>

                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-sm font-bold text-stone-900 truncate">
                                                            {person.name}
                                                        </span>
                                                        {isPrimary && (
                                                            <span className="text-[10px] bg-primary-light text-primary font-bold px-1.5 py-0.5 rounded-md border border-primary/15 shrink-0">
                                                                Primary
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
                                            </div>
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
