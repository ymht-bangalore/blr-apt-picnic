import {publicConfig, PickupPointOption} from './publicConfig';

export interface RawMahatma {
    name: string;
    mobile: string;
    ageGroup?: 'less-8' | 'more-8' | '';
    gender?: string;
    attended?: boolean;
    attended_at?: string | null;
}

export interface SubmissionRecord {
    id: string;
    created_at: string;
    people: RawMahatma[];
    amount: number;
    pickup_point?: string;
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
    attended: boolean;
    attendedAt?: string | null;
    registrationStatus: string;
    createdAt: string;
}

export interface PickupPointStat {
    id: string;
    name: string;
    isFull?: boolean;
    totalRegistered: number;
    totalAttended: number;
    totalMobiles: number;
    mahatmas: CoordinatorMahatma[];
}

/**
 * Normalizes a pickup point name into a clean URL-friendly slug.
 */
export function getPickupPointSlug(nameOrId: string): string {
    if (!nameOrId) return 'unknown';
    const clean = nameOrId.toLowerCase().trim();

    // Iskcon mahatmas board from Mysore Bank (Majestic)
    if (clean.includes('iskcon')) {
        return 'mysore-bank';
    }

    // Check matching against defined config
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
 * Normalizes a pickup point slug/id back into its proper display name.
 */
export function getPickupPointName(slugOrName: string): string {
    if (!slugOrName) return 'Unknown Pickup Point';
    const clean = slugOrName.toLowerCase().trim();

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
 * Transforms raw submissions array into grouped pickup point statistics & mahatma lists.
 * Excludes 'self' pickup points when requesting bus statistics if specified.
 */
export function processPickupPointStats(
    submissions: SubmissionRecord[],
    excludeSelf: boolean = true
): Record<string, PickupPointStat> {
    const statsMap: Record<string, PickupPointStat> = {};

    // 1. Initialize with predefined pickup points from config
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

    // 2. Process all submissions and flatten people into mahatma cards
    submissions.forEach(sub => {
        // Keep ONLY verified registrations & ignore all rest (pending, cancelled, etc.)
        if (sub.status !== 'verified') {
            return;
        }

        const rawPointName = sub.pickup_point || 'Self';
        const slug = getPickupPointSlug(rawPointName);

        if (excludeSelf && (slug === 'self' || rawPointName.toLowerCase() === 'self')) {
            return;
        }

        if (!statsMap[slug]) {
            statsMap[slug] = {
                id: slug,
                name: getPickupPointName(rawPointName),
                totalRegistered: 0,
                totalAttended: 0,
                totalMobiles: 0,
                mahatmas: [],
            };
        }

        const primaryPerson = sub.people && sub.people[0];
        const primaryMobile = primaryPerson?.mobile || '';
        const primaryName = primaryPerson?.name || 'Primary Attendee';

        if (Array.isArray(sub.people)) {
            sub.people.forEach((person, idx) => {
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
                    originalPickupPoint: rawPointName,
                    attended: isAttended,
                    attendedAt: person.attended_at,
                    registrationStatus: sub.status,
                    createdAt: sub.created_at,
                };

                statsMap[slug].mahatmas.push(mahatmaCard);
                statsMap[slug].totalRegistered += 1;
                if (isAttended) statsMap[slug].totalAttended += 1;
                if (hasMobile || primaryMobile) statsMap[slug].totalMobiles += 1;
            });
        }
    });

    // 3. Always maintain mahatmas array sorted alphabetically by name
    Object.values(statsMap).forEach(stat => {
        stat.mahatmas.sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    });

    // Iskcon route is merged into Mysore Bank for coordinators, remove standalone iskcon card
    delete statsMap['iskcon'];

    return statsMap;
}
