'use client';

import React from 'react';
import {Location24Regular, Home20Regular, Dismiss16Regular, Info20Regular} from '@fluentui/react-icons';
import {publicConfig} from '@/lib/publicConfig';
import {capitalizeEachWord} from '@/lib/textUtils';

interface PickupPointSelectorProps {
    value: string;
    onChange: (value: string) => void;
    error?: string;
    residentialArea?: string;
    onResidentialAreaChange?: (value: string) => void;
    onResidentialAreaBlur?: () => void;
    residentialAreaError?: string;
}

export default function PickupPointSelector({
    value,
    onChange,
    error,
    residentialArea = '',
    onResidentialAreaChange,
    onResidentialAreaBlur,
    residentialAreaError
}: PickupPointSelectorProps) {
    const options = publicConfig.pickupPoints;

    const handleResidentialAreaInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!onResidentialAreaChange) return;
        const input = e.target;
        const selectionStart = input.selectionStart;
        const selectionEnd = input.selectionEnd;
        const formattedValue = capitalizeEachWord(input.value);
        onResidentialAreaChange(formattedValue);

        if (selectionStart !== null && selectionEnd !== null && formattedValue !== input.value) {
            requestAnimationFrame(() => {
                input.setSelectionRange(selectionStart, selectionEnd);
            });
        }
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-150 p-6 sm:p-8 mb-6">
            <div className="border-b border-stone-100 pb-4 mb-6">
                <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
                    <Location24Regular className="text-primary shrink-0"/>
                    {publicConfig.busRegistrationClosed ? 'Select Transportation Option' : 'Select Pickup Point'} <span
                    className="text-red-500 font-bold">*</span>
                </h2>
                <p className="text-sm text-stone-600 mt-1">
                    {publicConfig.busRegistrationClosed
                        ? 'Bus pickup seats are full. Please select "Self" to arrange your own transportation.'
                        : 'Choose your preferred boarding point or self transportation.'}
                </p>
            </div>

            {/* Standard Radio Group */}
            <div
                role="radiogroup"
                aria-label="Pickup Point"
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
                {options.map((opt) => {
                    const isSelected = value === opt.name;
                    const isDisabled = Boolean(opt.isFull || (publicConfig.busRegistrationClosed && opt.id !== 'self'));

                    return (
                        <label
                            key={opt.id}
                            className={`flex items-center justify-between gap-3 p-4 rounded-xl border transition-all duration-150 ${
                                isDisabled
                                    ? 'bg-stone-100/80 border-stone-200 text-stone-400 cursor-not-allowed opacity-75'
                                    : isSelected
                                        ? 'bg-primary-light/40 border-primary/40 text-primary cursor-pointer hover:border-primary/60'
                                        : `bg-white border-stone-200 text-stone-700 cursor-pointer hover:bg-stone-50/50 hover:border-stone-300 ${
                                            error ? 'border-red-400' : ''
                                        }`
                            }`}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <input
                                    type="radio"
                                    id={`pickup-${opt.id}`}
                                    name="pickup-point"
                                    value={opt.name}
                                    checked={isSelected}
                                    disabled={isDisabled}
                                    onChange={() => !isDisabled && onChange(opt.name)}
                                    className={`w-4 h-4 border-stone-300 shrink-0 ${
                                        isDisabled
                                            ? 'cursor-not-allowed accent-stone-400 opacity-50'
                                            : 'text-primary focus:ring-primary accent-primary cursor-pointer'
                                    }`}
                                />
                                <span className={`text-sm font-bold block select-none truncate ${
                                    isDisabled
                                        ? 'text-stone-400 line-through decoration-stone-300'
                                        : isSelected
                                            ? 'text-primary'
                                            : 'text-stone-850'
                                }`}>
                                    {opt.name}
                                </span>
                            </div>

                            {isDisabled && (
                                <span
                                    className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider bg-stone-200/80 text-stone-500 px-2 py-0.5 rounded-md border border-stone-300/50">
                                    Full
                                </span>
                            )}
                            {publicConfig.busRegistrationClosed && !isDisabled && opt.id === 'self' && (
                                <span
                                    className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200">
                                    Available
                                </span>
                            )}
                        </label>
                    );
                })}
            </div>

            {error && (
                <p className="mt-3 text-xs font-semibold text-red-600 flex items-center gap-1">
                    <span>⚠️</span> {error}
                </p>
            )}

            {/* Residential Area Input (configured per picnic) */}
            {publicConfig.requireResidentialArea && (
                <div className="mt-6 pt-6 border-t border-stone-100">
                    <label htmlFor="residential-area"
                           className="block text-md font-semibold text-stone-800 mb-1.5">
                        Your Residential Area <span className="text-red-500 font-bold">*</span>
                    </label>
                    <div className="relative">
                        <div
                            className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-500">
                            <Home20Regular/>
                        </div>
                        <input
                            type="text"
                            id="residential-area"
                            name="residential-area"
                            value={residentialArea}
                            onChange={handleResidentialAreaInputChange}
                            onBlur={onResidentialAreaBlur}
                            placeholder="e.g. HSR Layout, BTM 2nd Stage, Whitefield"
                            className={`w-full pl-10 pr-10 py-2.5 rounded-lg border bg-white text-stone-900 placeholder-stone-500 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all ${
                                residentialAreaError ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-stone-300'
                            }`}
                            required
                        />
                        {residentialArea && onResidentialAreaChange && (
                            <button
                                type="button"
                                onClick={() => onResidentialAreaChange('')}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-700 cursor-pointer transition-colors"
                                title="Clear Residential Area"
                            >
                                <Dismiss16Regular/>
                            </button>
                        )}
                    </div>
                    {residentialAreaError && (
                        <p className="mt-1.5 text-xs font-semibold text-red-600 flex items-center gap-1">
                            <span>⚠️</span> {residentialAreaError}
                        </p>
                    )}
                </div>
            )}

            {/* Pickup Point Planning Note */}
            {publicConfig.pickupPointNote && !publicConfig.busRegistrationClosed && (
                <div
                    className="mt-4 flex items-start gap-2.5 px-4 py-3 text-xs rounded-xl border bg-accent-light border-accent/30 text-stone-800 leading-relaxed">
                    <Info20Regular className="shrink-0 w-4.5 h-4.5 mt-0.5 text-accent-hover"/>
                    <div className="flex-1 font-medium">{publicConfig.pickupPointNote}</div>
                </div>
            )}
        </div>
    );
}
