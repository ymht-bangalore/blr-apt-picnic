import {AgeGroupValue, getBusConfig, getEffectiveBusAssignment, isSelfPickup, publicConfig} from './publicConfig';

export interface RawMahatma {
    name: string;
    mobile: string;
    ageGroup?: AgeGroupValue | string;
    gender?: string;
    cancelled?: boolean;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
    attended?: boolean;
    attended_at?: string | null;
}

export interface SubmissionRecord {
    id: string;
    picnic_id?: string;
    created_at: string;
    people: RawMahatma[];
    amount: number;
    pickup_point?: string;
    assigned_bus?: string | null;
    boarding_stop?: string | null;
    screenshot_url: string;
    status: string;
}

export interface CoordinatorMahatma {
    uniqueKey: string; // `${registrationId}-${personIndex}`
    registrationId: string;
    personIndex: number;
    name: string;
    mobile: string;
    primaryMobile: string;
    primaryRegistrantName: string;
    ageGroup?: string;
    gender?: string;
    pickupPointName: string;
    pickupPointSlug: string;
    originalPickupPoint?: string;
    assignedBus?: string | null;
    boardingStop?: string | null;
    attended: boolean;
    attendedAt?: string | null;
    registrationStatus: string;
    createdAt: string;
}

export interface PickupPointStat {
    id: string;
    name: string;
    isFull?: boolean;
    stops?: string[];
    stopCounts?: Record<string, number>;
    totalRegistered: number;
    totalAttended: number;
    totalMobiles: number;
    mahatmas: CoordinatorMahatma[];
}

export interface StopColorTheme {
    badge: string;
    icon: string;
    dot: string;
    activeChip: string;
}

const STOP_COLOR_THEMES: StopColorTheme[] = [
    {
        badge: 'bg-sky-50 text-sky-700 border-sky-200/80',
        icon: 'text-sky-500',
        dot: 'bg-sky-500',
        activeChip: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    },
    {
        badge: 'bg-violet-50 text-violet-700 border-violet-200/80',
        icon: 'text-violet-500',
        dot: 'bg-violet-500',
        activeChip: 'bg-violet-600 text-white border-violet-600 shadow-xs',
    },
    {
        badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
        icon: 'text-amber-500',
        dot: 'bg-amber-500',
        activeChip: 'bg-amber-600 text-white border-amber-600 shadow-xs',
    },
    {
        badge: 'bg-rose-50 text-rose-700 border-rose-200/80',
        icon: 'text-rose-500',
        dot: 'bg-rose-500',
        activeChip: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    },
    {
        badge: 'bg-teal-50 text-teal-700 border-teal-200/80',
        icon: 'text-teal-500',
        dot: 'bg-teal-500',
        activeChip: 'bg-teal-600 text-white border-teal-600 shadow-xs',
    },
    {
        badge: 'bg-orange-50 text-orange-800 border-orange-200/80',
        icon: 'text-orange-500',
        dot: 'bg-orange-500',
        activeChip: 'bg-orange-600 text-white border-orange-600 shadow-xs',
    },
];

/**
 * Returns a consistent, distinct color theme for a boarding stop within its bus route.
 */
export function getStopColorTheme(stopName?: string | null, busStops?: string[]): StopColorTheme {
    const clean = (stopName || '').trim();
    if (!clean) return STOP_COLOR_THEMES[0];

    if (busStops && busStops.length > 0) {
        const idx = busStops.findIndex(s => s.toLowerCase() === clean.toLowerCase());
        if (idx >= 0) {
            return STOP_COLOR_THEMES[idx % STOP_COLOR_THEMES.length];
        }
    }

    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
        hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
    }
    return STOP_COLOR_THEMES[hash % STOP_COLOR_THEMES.length];
}

/**
 * Normalizes a bus or pickup point name into a clean URL-friendly slug.
 */
export function getPickupPointSlug(nameOrId: string): string {
    if (!nameOrId) return 'unknown';
    const clean = nameOrId.toLowerCase().trim();

    // Check configured buses first
    const matchedBus = getBusConfig(clean, publicConfig);
    if (matchedBus) return matchedBus.id;

    // Check matching against defined pickup points
    const matched = publicConfig.pickupPoints.find(
        p => p.id === clean || p.name.toLowerCase() === clean || clean.includes(p.id) || p.name.toLowerCase().includes(clean)
    );
    if (matched) return matched.id;

    // Direct slugification fallback
    return clean
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/**
 * Normalizes a bus or pickup point slug/id back into its proper display name.
 */
export function getPickupPointName(slugOrName: string): string {
    if (!slugOrName) return 'Unknown Bus';
    const clean = slugOrName.toLowerCase().trim();

    const matchedBus = getBusConfig(clean, publicConfig);
    if (matchedBus) return matchedBus.name;

    const matched = publicConfig.pickupPoints.find(
        p => p.id === clean || p.name.toLowerCase() === clean
    );
    if (matched) return matched.name;

    // Capitalize slug if not in standard list
    return slugOrName
        .split('-')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}

/**
 * Fetches all submissions for coordinator view.
 */
export async function fetchCoordinatorSubmissions(): Promise<{
    submissions: SubmissionRecord[];
    error?: string;
}> {
    try {
        const response = await fetch('/api/coordinators/submissions', {
            method: 'GET',
            cache: 'no-store',
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            return {submissions: [], error: errData.error || 'Failed to fetch coordinator submissions.'};
        }

        const data = await response.json();
        return {submissions: data.submissions || []};
    } catch (err: any) {
        return {submissions: [], error: err.message || 'Network error fetching submissions.'};
    }
}

/**
 * Saves attendance status for a single Mahatma to Supabase.
 */
export async function saveAttendanceToSupabase(
    registrationId: string,
    personIndex: number,
    attended: boolean
): Promise<{ success: boolean; error?: string; people?: RawMahatma[] }> {
    try {
        const response = await fetch('/api/coordinators/attendance', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({registrationId, personIndex, attended}),
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
            return {success: false, error: data.error || 'Failed to save attendance.'};
        }

        return {success: true, people: data.people};
    } catch (err: any) {
        return {success: false, error: err.message || 'Network error saving attendance.'};
    }
}

/**
 * Counts verified active non-Self attendees who have not yet been assigned to a bus or Self.
 */
export function countUnassignedBusAttendees(submissions: SubmissionRecord[]): number {
    if (!publicConfig.buses?.length) return 0;

    let count = 0;
    for (const sub of submissions) {
        if (sub.status !== 'verified') continue;
        if (isSelfPickup(sub.pickup_point)) continue;
        for (const person of sub.people || []) {
            if (person.cancelled) continue;
            const effective = getEffectiveBusAssignment(person, sub);
            if (!effective.bus) {
                count++;
            }
        }
    }
    return count;
}

/**
 * Transforms raw submissions array into grouped bus / pickup point statistics & mahatma lists.
 * When buses are configured on the active picnic, groups strictly by admin-assigned bus.
 * Otherwise falls back to registrant pickup points.
 */
export function processPickupPointStats(
    submissions: SubmissionRecord[],
    excludeSelf: boolean = true
): Record<string, PickupPointStat> {
    const statsMap: Record<string, PickupPointStat> = {};
    const configuredBuses = publicConfig.buses || [];
    const useAssignedBuses = configuredBuses.length > 0;

    // 1. Initialize with configured buses (or predefined pickup points for picnics without buses)
    if (useAssignedBuses) {
        configuredBuses.forEach(bus => {
            if (excludeSelf && (isSelfPickup(bus.id) || isSelfPickup(bus.name))) return;
            statsMap[bus.id] = {
                id: bus.id,
                name: bus.name,
                stops: bus.stops,
                stopCounts: {},
                totalRegistered: 0,
                totalAttended: 0,
                totalMobiles: 0,
                mahatmas: [],
            };
        });
    } else {
        publicConfig.pickupPoints.forEach(point => {
            if (excludeSelf && point.id === 'self') return;

            statsMap[point.id] = {
                id: point.id,
                name: point.name,
                isFull: point.isFull,
                totalRegistered: 0,
                totalAttended: 0,
                totalMobiles: 0,
                mahatmas: [],
            };
        });
    }

    // 2. Process all submissions and flatten active people into mahatma cards
    submissions.forEach(sub => {
        // Keep ONLY verified registrations & ignore all rest (pending, rejected, etc.)
        if (sub.status !== 'verified') {
            return;
        }

        const hasActiveAttendees = Array.isArray(sub.people) && sub.people.some(p => !p.cancelled);
        if (!hasActiveAttendees) {
            return;
        }

        const primaryPerson = sub.people && sub.people[0];
        const primaryMobile = primaryPerson?.mobile || '';
        const primaryName = primaryPerson?.name || 'Primary Attendee';

        if (Array.isArray(sub.people)) {
            sub.people.forEach((person, idx) => {
                if (person.cancelled) return;

                let slug: string;
                let groupName: string;
                let effectiveBus: string | null = null;
                let effectiveStop: string | null = null;

                if (useAssignedBuses) {
                    const effective = getEffectiveBusAssignment(person, sub);
                    if (!effective.bus) {
                        return;
                    }
                    if (excludeSelf && isSelfPickup(effective.bus)) {
                        return;
                    }
                    const matchedBus = getBusConfig(effective.bus, publicConfig);
                    slug = matchedBus ? matchedBus.id : getPickupPointSlug(effective.bus);
                    groupName = matchedBus ? matchedBus.name : effective.bus;
                    effectiveBus = groupName;
                    effectiveStop = effective.stop;
                } else {
                    const rawPointName = sub.pickup_point || 'Self';
                    slug = getPickupPointSlug(rawPointName);

                    if (excludeSelf && (slug === 'self' || rawPointName.toLowerCase() === 'self')) {
                        return;
                    }
                    groupName = getPickupPointName(rawPointName);
                }

                if (!statsMap[slug]) {
                    statsMap[slug] = {
                        id: slug,
                        name: groupName,
                        stopCounts: useAssignedBuses ? {} : undefined,
                        totalRegistered: 0,
                        totalAttended: 0,
                        totalMobiles: 0,
                        mahatmas: [],
                    };
                }

                const isAttended = Boolean(person.attended);
                const hasMobile = Boolean(person.mobile && person.mobile.trim());

                const mahatmaCard: CoordinatorMahatma = {
                    uniqueKey: `${sub.id}-${idx}`,
                    registrationId: sub.id,
                    personIndex: idx,
                    name: person.name,
                    mobile: person.mobile || '',
                    primaryMobile: primaryMobile,
                    primaryRegistrantName: primaryName,
                    ageGroup: person.ageGroup,
                    gender: person.gender,
                    pickupPointName: statsMap[slug].name,
                    pickupPointSlug: slug,
                    originalPickupPoint: sub.pickup_point || 'Self',
                    assignedBus: effectiveBus,
                    boardingStop: effectiveStop,
                    attended: isAttended,
                    attendedAt: person.attended_at,
                    registrationStatus: sub.status,
                    createdAt: sub.created_at,
                };

                statsMap[slug].mahatmas.push(mahatmaCard);
                statsMap[slug].totalRegistered += 1;
                if (isAttended) statsMap[slug].totalAttended += 1;
                if (hasMobile || primaryMobile) statsMap[slug].totalMobiles += 1;
                if (statsMap[slug].stopCounts) {
                    const stopKey = effectiveStop || '__unset__';
                    statsMap[slug].stopCounts![stopKey] = (statsMap[slug].stopCounts![stopKey] || 0) + 1;
                }
            });
        }
    });

    // 3. Always maintain mahatmas array sorted alphabetically by name
    Object.values(statsMap).forEach(stat => {
        stat.mahatmas.sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    });

    return statsMap;
}
