'use client';

import React, {useState} from 'react';
import {CoordinatorMahatma, getStopColorTheme, saveAttendanceToSupabase} from '@/lib/coordinatorDb';
import {getBusConfig, getChildShortLabel, publicConfig} from '@/lib/publicConfig';
import {
    Call16Filled,
    Checkmark16Filled,
    Location12Filled,
    Warning24Regular,
    ArrowClockwise24Regular
} from '@fluentui/react-icons';

interface MahatmaAttendanceCardProps {
    mahatma: CoordinatorMahatma;
    onAttendanceChange?: (uniqueKey: string, newAttended: boolean) => void;
}

export default function MahatmaAttendanceCard({
    mahatma,
    onAttendanceChange,
}: MahatmaAttendanceCardProps) {
    const [isAttended, setIsAttended] = useState<boolean>(mahatma.attended);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [saveError, setSaveError] = useState<string>('');

    const phoneToCall = mahatma.mobile || mahatma.primaryMobile || '';
    const isPrimaryContact = Boolean(mahatma.mobile);
    const childBadgeLabel = getChildShortLabel(mahatma.ageGroup, publicConfig);
    const busStops = getBusConfig(mahatma.assignedBus || mahatma.pickupPointSlug, publicConfig)?.stops;
    const stopTheme = getStopColorTheme(mahatma.boardingStop, busStops);

    const handleToggleAttendance = async () => {
        if (isSaving) return;
        const nextState = !isAttended;
        setIsAttended(nextState); // Optimistic UI update
        setIsSaving(true);
        setSaveError('');

        const res = await saveAttendanceToSupabase(
            mahatma.registrationId,
            mahatma.personIndex,
            nextState
        );

        setIsSaving(false);
        if (res.success) {
            if (onAttendanceChange) {
                onAttendanceChange(mahatma.uniqueKey, nextState);
            }
        } else {
            // Revert state on error
            setIsAttended(!nextState);
            setSaveError(res.error || 'Failed to update attendance');
        }
    };

    return (
        <div
            className={`px-3.5 py-3 sm:px-5 sm:py-3.5 transition-colors duration-150 ${
                isAttended
                    ? 'bg-emerald-50/40'
                    : 'bg-white hover:bg-stone-50/60'
            }`}
        >
            <div className="flex items-center justify-between gap-3">
                {/* Left & Middle: Tappable Attendance Row */}
                <button
                    type="button"
                    role="checkbox"
                    aria-checked={isAttended}
                    aria-label={`Toggle attendance for ${mahatma.name}`}
                    disabled={isSaving}
                    onClick={handleToggleAttendance}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer focus:outline-none group"
                >
                    {/* Checkbox */}
                    <span
                        className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center transition-all duration-150 ${
                            isAttended
                                ? 'bg-emerald-600 border-2 border-emerald-600 text-white shadow-2xs'
                                : 'bg-white border-2 border-stone-300 group-hover:border-emerald-500 text-transparent'
                        }`}
                    >
                        {isSaving ? (
                            <ArrowClockwise24Regular
                                className={`w-4 h-4 animate-spin ${isAttended ? 'text-white' : 'text-stone-400'}`}
                            />
                        ) : (
                            <Checkmark16Filled className="w-4 h-4"/>
                        )}
                    </span>

                    {/* Consistent 2-Line Content */}
                    <div className="min-w-0 flex-1">
                        {/* Line 1: Name + Optional Child Badge */}
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span
                                className={`text-[15px] sm:text-base font-bold leading-snug truncate ${
                                    isAttended
                                        ? 'text-stone-400 line-through decoration-stone-400'
                                        : 'text-stone-900'
                                }`}
                            >
                                {mahatma.name}
                            </span>

                            {childBadgeLabel && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200/70 text-[10px] font-bold leading-none">
                                    {childBadgeLabel}
                                </span>
                            )}
                        </div>

                        {/* Line 2: Stop Chip + Phone Number */}
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mt-1">
                            {mahatma.boardingStop && (
                                <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold leading-none border ${
                                        isAttended
                                            ? 'bg-stone-100/80 text-stone-500 border-stone-200/70'
                                            : stopTheme.badge
                                    }`}
                                >
                                    <Location12Filled
                                        className={`w-3 h-3 shrink-0 ${
                                            isAttended ? 'text-stone-400' : stopTheme.icon
                                        }`}
                                    />
                                    <span className="truncate max-w-36">{mahatma.boardingStop}</span>
                                </span>
                            )}

                            {phoneToCall ? (
                                <span className="text-xs font-mono tabular-nums font-medium text-stone-500 truncate">
                                    {phoneToCall}
                                    {!isPrimaryContact && (
                                        <span className="font-sans text-[11px] text-stone-400 ml-1">
                                            ({mahatma.primaryRegistrantName})
                                        </span>
                                    )}
                                </span>
                            ) : (
                                <span className="text-[11px] italic text-stone-400">No mobile</span>
                            )}
                        </div>
                    </div>
                </button>

                {/* Right: Refined Call Action */}
                <div className="shrink-0">
                    {phoneToCall ? (
                        <a
                            href={`tel:${phoneToCall}`}
                            className={`w-10 h-10 sm:w-auto sm:h-9 sm:px-3 rounded-xl inline-flex items-center justify-center gap-1.5 border text-xs font-bold transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                                isAttended
                                    ? 'bg-white border-stone-200 text-stone-400 hover:text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50'
                                    : 'bg-emerald-50 border-emerald-200/80 text-emerald-700 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white'
                            }`}
                            aria-label={`Call ${mahatma.name} at ${phoneToCall}`}
                            title={`Call ${mahatma.name} (${phoneToCall})`}
                        >
                            <Call16Filled className="w-4 h-4 shrink-0"/>
                            <span className="hidden sm:inline">Call</span>
                        </a>
                    ) : (
                        <span
                            className="w-10 h-10 sm:w-auto sm:h-9 sm:px-3 rounded-xl inline-flex items-center justify-center bg-stone-50 border border-stone-150 text-stone-300 text-xs font-semibold select-none"
                            title="No mobile number available"
                        >
                            <Call16Filled className="w-4 h-4 shrink-0"/>
                        </span>
                    )}
                </div>
            </div>

            {/* Save Error Alert */}
            {saveError && (
                <div className="mt-2 pl-10 text-xs font-bold text-red-600 flex items-center gap-1">
                    <Warning24Regular className="w-4 h-4 shrink-0"/>
                    <span>{saveError}</span>
                </div>
            )}
        </div>
    );
}
