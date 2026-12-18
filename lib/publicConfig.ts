// Public Picnic Configurations
// Editable parameters for active and past picnics (event dates, routes, fare, age groups, and notices).

export type AgeGroupValue = 'less-8' | 'more-8' | 'less-5' | 'more-5' | '';

export interface AgeGroupOption {
    value: Exclude<AgeGroupValue, ''>;
    label: string;
    shortLabel: string;
    adminStatLabel: string;
    isChild: boolean;
}

export interface PicnicPricing {
    adultFare: number;     // Bus fare for adult age group (₹)
    childFare: number;     // Bus fare for child age group (₹)
    selfAdultFare: number; // Self transport fare for adult age group (₹)
    selfChildFare: number; // Self transport fare for child age group (₹)
}

export interface PickupPointOption {
    id: string;
    name: string;
    isFull?: boolean; // Optional: set true for a specific point to close only that individual pickup point
}

export interface BusConfig {
    id: string;      // URL-friendly slug, e.g. 'yeshvantpur', 'hegde-nagar', 'akshay-nagar'
    name: string;    // Display name, e.g. 'Yeshvantpur', 'Hegde Nagar', 'Akshay Nagar'
    stops: string[]; // Ordered boarding stops for this bus
}

export interface NoticeConfig {
    badge: string;
    title: string;
    message: string;
    subMessage: string;
}

export interface PicnicConfig {
    id: string; // Year-month slug, e.g. '2026-07', '2026-12'
    label: string; // Human-readable label shown in Admin selector & Coordinator portal
    title: string;
    subtitle: string;
    badgeText: string;
    picnicDate: string;
    departureTime: string;
    returnTime: string;
    picnicFare: number; // Base adult fare in ₹ per person
    pricing: PicnicPricing;
    ageGroups: [AgeGroupOption, AgeGroupOption]; // [childOption, adultOption]
    registrationClosed: boolean;
    closedNotice: NoticeConfig;
    busRegistrationClosed: boolean;
    busNotice: NoticeConfig;
    requireResidentialArea?: boolean;
    pickupPointNote?: string;
    pickupPoints: PickupPointOption[];
    buses?: BusConfig[];
}

const DEFAULT_CLOSED_NOTICE: NoticeConfig = {
    badge: "Registrations Closed",
    title: "Picnic Registrations Are Now Closed",
    message: "Jai Satchitanand! Registrations for the Bengaluru Picnic with Aptaputra Bhaio are now officially closed. Thank you to all mahatmas for your overwhelming response!",
    subMessage: "If you have already registered and are not yet added to the WhatsApp group, please contact 9008374455 (Bhavesh Patel)."
};

const DEFAULT_BUS_NOTICE: NoticeConfig = {
    badge: "Bus Registrations Full",
    title: "All Buses Are Full – Self Transportation Only",
    message: "Jai Satchitanand! All bus pickup points are now fully booked, and we are no longer taking bus registrations. If you would like to join the picnic with Aptaputra Bhaio, please plan your transportation independently.",
    subMessage: "You can still complete your picnic registration below by selecting 'Self' as your travel option."
};

// Registry of all picnics (past & current) keyed by picnic_id (YYYY-MM)
export const PICNICS: Record<string, PicnicConfig> = {
    '2026-07': {
        id: '2026-07',
        label: 'Jul 2026',
        title: "Picnic with Aptaputra Bhaio",
        subtitle: "For all mahatmas of Bengaluru",
        badgeText: "Jai Satchitanand",
        picnicDate: "25th July 2026 (Saturday)",
        departureTime: "6:30 AM (tentative) from respective pickup points",
        returnTime: "Bus leaves picnic spot by 4:00 PM",
        picnicFare: 700,
        pricing: {
            adultFare: 700,
            childFare: 350,
            selfAdultFare: 700,
            selfChildFare: 350,
        },
        ageGroups: [
            {
                value: 'less-8',
                label: 'Age less than 8',
                shortLabel: 'Under 8 yrs',
                adminStatLabel: 'Children (Under 8)',
                isChild: true,
            },
            {
                value: 'more-8',
                label: 'Age 8 and above',
                shortLabel: '8+ yrs',
                adminStatLabel: 'Adults / Mahatmas (8+)',
                isChild: false,
            },
        ],
        registrationClosed: true,
        closedNotice: DEFAULT_CLOSED_NOTICE,
        busRegistrationClosed: true,
        busNotice: DEFAULT_BUS_NOTICE,
        requireResidentialArea: false,
        pickupPoints: [
            {id: 'akshay-nagar', name: 'Akshay Nagar (NRI Layout)', isFull: false},
            {id: 'hedge-nagar', name: 'Hedge Nagar', isFull: false},
            {id: 'iskcon', name: 'Iskcon Rajaji Nagar', isFull: false},
            {id: 'ms-palya', name: 'MS Palya', isFull: false},
            {id: 'mysore-bank', name: 'Mysore Bank (Majestic)', isFull: false},
            {id: 'whitefield', name: 'Whitefield', isFull: false},
            {id: 'self', name: 'Self', isFull: false},
        ],
    },
    '2026-12': {
        id: '2026-12',
        label: 'Dec 2026',
        title: "Picnic with Aptaputra Bhaio",
        subtitle: "For all mahatmas of Bengaluru",
        badgeText: "Jai Satchitanand",
        picnicDate: "19th December 2026 (Saturday)",
        departureTime: "6:30 AM (tentative) from respective pickup points",
        returnTime: "Bus leaves picnic spot by 4:00 PM",
        picnicFare: 800,
        pricing: {
            adultFare: 800,
            childFare: 500,
            selfAdultFare: 500,
            selfChildFare: 500,
        },
        ageGroups: [
            {
                value: 'more-5',
                label: 'Age 5 and above',
                shortLabel: '5+ yrs',
                adminStatLabel: 'Adults / Mahatmas (5+)',
                isChild: false,
            },
            {
                value: 'less-5',
                label: 'Age below 5',
                shortLabel: 'Below 5 yrs',
                adminStatLabel: 'Children (Below 5)',
                isChild: true,
            },
        ],

        // TOGGLE SWITCH FOR ALL REGISTRATIONS:
        // Set to `true` to close all registrations completely & display "Registrations Closed" notice.
        // Set to `false` to open registrations.
        registrationClosed: false,
        closedNotice: DEFAULT_CLOSED_NOTICE,

        // TOGGLE SWITCH FOR BUS REGISTRATIONS:
        // Set to `true` to close all bus pickup points & display "All Buses Full" notice.
        // Set to `false` to open bus pickup registrations again.
        busRegistrationClosed: false,
        busNotice: DEFAULT_BUS_NOTICE,

        requireResidentialArea: true,
        pickupPointNote: "Note: Final pickup points will be decided based on the number of registrations from nearby areas.",

        pickupPoints: [
            // {id: 'majestic', name: 'Majestic (Mysore Bank)', isFull: false},
            {id: 'hegde-nagar', name: 'Hegde Nagar', isFull: true},
            {id: 'yeshvantpur-iskcon', name: 'Yeshvantpur (ISKCON)', isFull: false},
            {id: 'self', name: 'Self', isFull: false},
        ],
        buses: [
            {
                id: 'yeshvantpur',
                name: 'Yeshvantpur',
                stops: [
                    'ISKCON Temple',
                    'Lulu Mall',
                    'Freedom Park',
                    'Passport Office',
                    'Silk Board',
                    'Chandapur',
                ],
            },
            {
                id: 'hegde-nagar',
                name: 'Hegde Nagar',
                stops: ['Hegde Nagar', 'Kothanur'],
            },
            {
                id: 'akshay-nagar',
                name: 'Akshay Nagar',
                stops: [
                    'Akshay Nagar',
                    'Rammoorthy Nagar',
                    'Marathalli',
                    'Mahadevpura'
                ],
            },
            {
                id: 'self',
                name: 'Self',
                stops: [],
            },
        ],
    },
};

// Active picnic used by public registration form and coordinator portal.
// Change this ID when starting a new picnic (must match a key in PICNICS above).
export const ACTIVE_PICNIC_ID: string = '2026-12';

// Sorted newest-first for Admin dropdown display
export const PICNIC_LIST: PicnicConfig[] = Object.values(PICNICS).sort((a, b) =>
    b.id.localeCompare(a.id)
);

/**
 * Returns the configuration for a given picnic_id, falling back to the active picnic.
 */
export function getPicnicConfig(picnicId?: string | null): PicnicConfig {
    if (picnicId && PICNICS[picnicId]) {
        return PICNICS[picnicId];
    }
    return PICNICS[ACTIVE_PICNIC_ID];
}

/**
 * Formats a picnic_id (e.g. '2026-12') into a human-readable label (e.g. 'Dec 2026').
 */
export function formatPicnicLabel(picnicId: string): string {
    if (PICNICS[picnicId]) {
        return PICNICS[picnicId].label;
    }
    const match = /^(\d{4})-(\d{2})$/.exec(picnicId);
    if (match) {
        const year = Number(match[1]);
        const monthIndex = Number(match[2]) - 1;
        if (monthIndex >= 0 && monthIndex <= 11) {
            const date = new Date(Date.UTC(year, monthIndex, 1));
            return date.toLocaleDateString('en-US', {month: 'short', year: 'numeric', timeZone: 'UTC'});
        }
    }
    return picnicId;
}

// Default export object representing the currently active picnic (preserves existing component imports)
export const publicConfig: PicnicConfig = getPicnicConfig(ACTIVE_PICNIC_ID);

/**
 * Checks whether the selected pickup point represents self transportation.
 */
export function isSelfPickup(pickupPoint?: string | null): boolean {
    return (pickupPoint || '').trim().toLowerCase() === 'self';
}

/**
 * Checks whether an age group value represents a child category across picnics.
 */
export function isChildAgeGroup(ageGroup?: string | null): boolean {
    return ageGroup === 'less-5' || ageGroup === 'less-8';
}

/**
 * Returns the default adult age group value for the given picnic config.
 */
export function getDefaultAdultAgeGroup(config: PicnicConfig = publicConfig): Exclude<AgeGroupValue, ''> {
    return config.ageGroups.find(g => !g.isChild)?.value || 'more-5';
}

/**
 * Calculates the fare (₹) for a single attendee based on age group, travel mode, and picnic config.
 */
export function getAttendeeFare(
    ageGroup?: string | null,
    pickupPoint?: string | null,
    config: PicnicConfig = publicConfig
): number {
    const isSelf = isSelfPickup(pickupPoint);
    const isChild = isChildAgeGroup(ageGroup);
    if (isSelf) {
        return isChild ? config.pricing.selfChildFare : config.pricing.selfAdultFare;
    }
    return isChild ? config.pricing.childFare : config.pricing.adultFare;
}

/**
 * Returns the human-readable age group label for a given attendee and picnic config.
 */
export function getAgeGroupLabel(
    ageGroup?: string | null,
    config: PicnicConfig = publicConfig
): string {
    const exactMatch = config.ageGroups.find(g => g.value === ageGroup);
    if (exactMatch) {
        return exactMatch.label;
    }
    const isChild = isChildAgeGroup(ageGroup);
    const fallback = config.ageGroups.find(g => g.isChild === isChild);
    return fallback ? fallback.label : (isChild ? 'Child' : 'Adult');
}

/**
 * Returns a short badge label (e.g. 'Below 5 yrs') if the attendee is in a child age group, or null.
 */
export function getChildShortLabel(
    ageGroup?: string | null,
    config: PicnicConfig = publicConfig
): string | null {
    if (!isChildAgeGroup(ageGroup)) return null;
    const exactMatch = config.ageGroups.find(g => g.value === ageGroup);
    if (exactMatch) return exactMatch.shortLabel;
    return config.ageGroups.find(g => g.isChild)?.shortLabel || 'Child';
}

/**
 * Returns the bus config matching a bus name or id for a given picnic, if configured.
 */
export function getBusConfig(
    busNameOrId?: string | null,
    config: PicnicConfig = publicConfig
): BusConfig | undefined {
    const clean = (busNameOrId || '').trim().toLowerCase();
    if (!clean || !config.buses?.length) return undefined;
    return config.buses.find(
        b => b.id.toLowerCase() === clean || b.name.toLowerCase() === clean
    );
}

/**
 * Returns the ordered boarding stops for a given bus name or id.
 */
export function getBusStops(
    busNameOrId?: string | null,
    config: PicnicConfig = publicConfig
): string[] {
    return getBusConfig(busNameOrId, config)?.stops || [];
}

/**
 * Resolves the effective bus and boarding stop for an individual attendee,
 * preferring per-attendee override if set and falling back to the registration-level assignment.
 */
export function getEffectiveBusAssignment(
    person: { assigned_bus?: string | null; boarding_stop?: string | null } | null | undefined,
    submission: { assigned_bus?: string | null; boarding_stop?: string | null }
): { bus: string | null; stop: string | null; isOverride: boolean } {
    const personBus = (person?.assigned_bus || '').trim();
    if (personBus) {
        const personStop = isSelfPickup(personBus) ? null : ((person?.boarding_stop || '').trim() || null);
        return {bus: personBus, stop: personStop, isOverride: true};
    }
    const subBus = (submission.assigned_bus || '').trim();
    if (subBus) {
        const subStop = isSelfPickup(subBus) ? null : ((submission.boarding_stop || '').trim() || null);
        return {bus: subBus, stop: subStop, isOverride: false};
    }
    return {bus: null, stop: null, isOverride: false};
}
