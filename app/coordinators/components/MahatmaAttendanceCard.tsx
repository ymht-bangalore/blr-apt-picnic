'use client';

import React, {useState} from 'react';
import {CoordinatorMahatma, saveAttendanceToSupabase} from '@/lib/coordinatorDb';
import {getChildShortLabel, publicConfig} from '@/lib/publicConfig';
import {
    Call24Filled,
    Checkmark24Filled,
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

    const handleToggleAttendance = async () => {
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
            className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 ${
                isAttended
                    ? 'bg-stone-100/80 border-stone-300 opacity-80 shadow-xs'
                    : 'bg-white border-stone-200 hover:border-stone-300 shadow-xs'
            }`}
        >
            <div className="flex items-center justify-between gap-3">
                {/* Left Side: Checkbox & Name */}
                <div className="flex items-start gap-3.5 min-w-0">
                    {/* Custom Touch-Friendly Accessible Checkbox */}
                    <button
                        type="button"
                        role="checkbox"
                        aria-checked={isAttended}
                        aria-label={`Toggle attendance for ${mahatma.name}`}
                        disabled={isSaving}
                        onClick={handleToggleAttendance}
                        className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer mt-0.5 ${
                            isAttended
                                ? 'bg-stone-700 text-white shadow-sm scale-105'
                                : 'bg-stone-100 hover:bg-stone-200 border-2 border-stone-300 text-transparent'
                        }`}
                    >
                        {isSaving ? (
                            <ArrowClockwise24Regular className="w-4 h-4 animate-spin text-stone-500"/>
                        ) : (
                            <Checkmark24Filled className="w-5 h-5"/>
                        )}
                    </button>

                    {/* Name & Metadata */}
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h4
                                onClick={handleToggleAttendance}
                                className={`text-base sm:text-lg font-bold cursor-pointer select-none truncate ${
                                    isAttended ? 'text-stone-700 line-through decoration-stone-400' : 'text-stone-900'
                                }`}
                            >
                                {mahatma.name}
                            </h4>

                            {mahatma.boardingStop && (
                                <span
                                    className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200/80 text-[11px] font-bold">
                                    📍 {mahatma.boardingStop}
                                </span>
                            )}

                            {childBadgeLabel && (
                                <span
                                    className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 text-[11px] font-extrabold uppercase tracking-wider">
                                    {childBadgeLabel}
                                </span>
                            )}

                            {isAttended && (
                                <span
                                    className="px-2 py-0.5 rounded-md bg-stone-200 text-stone-700 text-[11px] font-extrabold uppercase tracking-wider border border-stone-300/60">
                                    Boarded
                                </span>
                            )}
                        </div>

                        {/* Contact details text */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 mt-1">
                            {phoneToCall ? (
                                <span className="font-semibold text-stone-700">
                                    📞 {phoneToCall} {!isPrimaryContact && `(${mahatma.primaryRegistrantName})`}
                                </span>
                            ) : (
                                <span className="italic text-stone-400">No mobile number</span>
                            )}

                            {/*{mahatma.registrationStatus && (*/}
                            {/*    <span className={`capitalize font-bold ${*/}
                            {/*        mahatma.registrationStatus === 'verified' ? 'text-emerald-700' : 'text-amber-700'*/}
                            {/*    }`}>*/}
                            {/*        • {mahatma.registrationStatus}*/}
                            {/*    </span>*/}
                            {/*)}*/}
                        </div>
                    </div>
                </div>

                {/* Right Side: Call Button */}
                <div className="shrink-0">
                    {phoneToCall ? (
                        <a
                            href={`tel:${phoneToCall}`}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 active:scale-95"
                            title={`Call ${mahatma.name} (${phoneToCall})`}
                        >
                            <Call24Filled className="w-4 h-4"/>
                            <span className="hidden sm:inline">Call</span>
                        </a>
                    ) : (
                        <button
                            type="button"
                            disabled
                            className="px-3 py-2 rounded-xl bg-stone-100 text-stone-400 text-xs font-semibold cursor-not-allowed"
                        >
                            No Phone
                        </button>
                    )}
                </div>
            </div>

            {/* Save Error Alert */}
            {saveError && (
                <div className="mt-2 text-xs font-bold text-red-600 flex items-center gap-1">
                    <Warning24Regular className="w-4 h-4 shrink-0"/>
                    <span>{saveError}</span>
                </div>
            )}
        </div>
    );
}
