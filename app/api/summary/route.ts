import {NextResponse} from 'next/server';
import {supabaseAdmin, isAdminSupabaseConfigured} from '@/lib/supabaseAdmin';
import {ACTIVE_PICNIC_ID, PICNIC_LIST} from '@/lib/publicConfig';

function verifySummaryPassword(request: Request): boolean {
    const password = request.headers.get('x-summary-password');
    const expectedPassword = process.env.SUMMARY_PASSWORD || process.env.ADMIN_PASSWORD;
    return !!expectedPassword && password === expectedPassword;
}

interface RawPerson {
    name?: string;
    ageGroup?: string;
    gender?: string;
    cancelled?: boolean;
}

interface RawRegistration {
    id: string;
    picnic_id?: string | null;
    created_at: string;
    people?: RawPerson[] | null;
    amount?: number | null;
    pickup_point?: string | null;
    residential_area?: string | null;
    status?: string | null;
}

export async function GET(request: Request) {
    try {
        if (!verifySummaryPassword(request)) {
            return NextResponse.json({error: 'Unauthorized: Invalid password'}, {status: 401});
        }

        if (!isAdminSupabaseConfigured || !supabaseAdmin) {
            return NextResponse.json({error: 'Supabase database is not configured.'}, {status: 500});
        }

        const {searchParams} = new URL(request.url);
        const requestedPicnicId = searchParams.get('picnicId')?.trim() || ACTIVE_PICNIC_ID;

        let query = supabaseAdmin
            .from('registrations')
            .select('id, picnic_id, created_at, people, amount, pickup_point, residential_area, status')
            .order('created_at', {ascending: false});

        if (requestedPicnicId !== 'all') {
            query = query.eq('picnic_id', requestedPicnicId);
        }

        const [submissionsResult, picnicIdsResult] = await Promise.all([
            query,
            supabaseAdmin.from('registrations').select('picnic_id'),
        ]);

        if (submissionsResult.error) {
            console.error('Summary fetch error:', submissionsResult.error);
            return NextResponse.json(
                {error: `Database error: ${submissionsResult.error.message}`},
                {status: 500}
            );
        }

        const picnicIdSet = new Set<string>(PICNIC_LIST.map(p => p.id));
        if (picnicIdsResult.data) {
            for (const row of picnicIdsResult.data) {
                if (row.picnic_id) {
                    picnicIdSet.add(row.picnic_id);
                }
            }
        }
        const availablePicnicIds = Array.from(picnicIdSet).sort((a, b) => b.localeCompare(a));

        // Sanitize payload strictly for read-only display (omit phone numbers & screenshot URLs)
        const submissions = ((submissionsResult.data || []) as RawRegistration[]).map((row) => ({
            id: row.id,
            picnic_id: row.picnic_id || ACTIVE_PICNIC_ID,
            created_at: row.created_at,
            amount: Number(row.amount) || 0,
            pickup_point: row.pickup_point || 'Self',
            residential_area: row.residential_area || null,
            status: row.status || 'pending',
            people: Array.isArray(row.people)
                ? row.people.map((p) => ({
                    name: typeof p?.name === 'string' ? p.name : '',
                    ageGroup: typeof p?.ageGroup === 'string' ? p.ageGroup : '',
                    gender: typeof p?.gender === 'string' ? p.gender : '',
                    ...(p?.cancelled === true ? {cancelled: true} : {}),
                }))
                : [],
        }));

        return NextResponse.json({
            submissions,
            picnicId: requestedPicnicId,
            availablePicnicIds,
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'An unexpected error occurred on the server.';
        return NextResponse.json({error: message}, {status: 500});
    }
}
