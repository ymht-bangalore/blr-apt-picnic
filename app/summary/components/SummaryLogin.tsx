'use client';

import React, {useState} from 'react';
import {
    LockShield24Regular,
    Eye24Regular,
    EyeOff24Regular,
    Warning16Filled,
} from '@fluentui/react-icons';

interface SummaryLoginProps {
    onLoginSuccess: (password: string) => void;
    initialError?: string;
}

export default function SummaryLogin({onLoginSuccess, initialError = ''}: SummaryLoginProps) {
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState(initialError);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!password.trim()) {
            setError('Please enter the password.');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch('/api/summary/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({password}),
            });

            const data = await response.json();

            if (response.ok && data.success) {
                onLoginSuccess(password);
            } else {
                setError(data.error || 'Invalid password. Please try again.');
            }
        } catch {
            setError('Connection error. Please try again later.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 picnic-gradient-bg">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-stone-900/5 border border-stone-200/80 p-8 sm:p-10 animate-scale-up">
                <div className="flex flex-col items-center text-center mb-8">
                    <div className="w-16 h-16 bg-primary-light text-primary rounded-2xl flex items-center justify-center mb-4 border border-primary/15 shadow-2xs">
                        <LockShield24Regular className="w-8 h-8"/>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-stone-100 text-stone-600 border border-stone-200/80 mb-2">
                        Read-Only Report
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                        Picnic Summary
                    </h1>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-2">
                        <label
                            htmlFor="summary-password"
                            className="block text-sm font-semibold text-stone-700"
                        >
                            Enter Password
                        </label>
                        <div className="relative">
                            <input
                                id="summary-password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                autoComplete="current-password"
                                disabled={loading}
                                className="w-full pl-4 pr-12 py-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-stone-900 placeholder-stone-400 focus:bg-white focus:ring-4 focus:ring-primary/15 focus:border-primary transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(prev => !prev)}
                                disabled={loading}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                title={showPassword ? 'Hide password' : 'Show password'}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 transition-colors p-1.5 rounded-xl cursor-pointer"
                            >
                                {showPassword ? (
                                    <EyeOff24Regular className="w-5 h-5"/>
                                ) : (
                                    <Eye24Regular className="w-5 h-5"/>
                                )}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="p-3.5 bg-rose-50 border border-rose-200/80 text-rose-800 text-xs font-semibold rounded-2xl flex items-start gap-2"
                        >
                            <Warning16Filled className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"/>
                            <span>{error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className={`w-full py-3.5 px-6 bg-primary text-white font-bold rounded-2xl shadow-md shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer ${
                            loading
                                ? 'opacity-70 cursor-not-allowed'
                                : 'hover:bg-primary-hover active:scale-[0.98]'
                        }`}
                    >
                        {loading ? (
                            <>
                                <svg
                                    className="animate-spin h-5 w-5 text-white"
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                    />
                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                    />
                                </svg>
                                Verifying...
                            </>
                        ) : (
                            'View Summary'
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
