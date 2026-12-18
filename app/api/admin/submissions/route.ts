import {NextResponse} from 'next/server';
import {supabaseAdmin, isAdminSupabaseConfigured} from '@/lib/supabaseAdmin';
import {ACTIVE_PICNIC_ID, PICNIC_LIST} from '@/lib/publicConfig';

const VALID_STATUSES = new Set(['pending', 'verified', 'rejected']);

// Common password check helper
function verifyPassword(request: Request): boolean {
    const password = request.headers.get('x-admin-password');
    const adminPassword = process.env.ADMIN_PASSWORD;
    return !!adminPassword && password === adminPassword;
}

export async function GET(request: Request) {
    try {
        if (!verifyPassword(request)) {
            return NextResponse.json({error: 'Unauthorized: Invalid password'}, {status: 401});
        }

        if (isAdminSupabaseConfigured && supabaseAdmin) {
            const {searchParams} = new URL(request.url);
            const requestedPicnicId = searchParams.get('picnicId')?.trim() || ACTIVE_PICNIC_ID;

            let query = supabaseAdmin
                .from('registrations')
                .select('*')
                .order('created_at', {ascending: false});

            if (requestedPicnicId !== 'all') {
                query = query.eq('picnic_id', requestedPicnicId);
            }

            const [submissionsResult, picnicIdsResult] = await Promise.all([
                query,
                supabaseAdmin.from('registrations').select('picnic_id'),
            ]);

            if (submissionsResult.error) {
                console.error('Database fetch error:', submissionsResult.error);
                return NextResponse.json({error: `Database error: ${submissionsResult.error.message}`}, {status: 500});
            }

            // Combine configured picnics with any picnic_ids discovered in the database
            const picnicIdSet = new Set<string>(PICNIC_LIST.map(p => p.id));
            if (picnicIdsResult.data) {
                for (const row of picnicIdsResult.data) {
                    if (row.picnic_id) {
                        picnicIdSet.add(row.picnic_id);
                    }
                }
            }
            const availablePicnicIds = Array.from(picnicIdSet).sort((a, b) => b.localeCompare(a));

            return NextResponse.json({
                submissions: submissionsResult.data || [],
                picnicId: requestedPicnicId,
                availablePicnicIds,
            });
        }

        return NextResponse.json({error: 'Supabase database is not configured.'}, {status: 500});
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'An unexpected error occurred on the server.';
        return NextResponse.json(
            {error: message},
            {status: 500}
        );
    }
}

export async function PATCH(request: Request) {
    try {
        if (!verifyPassword(request)) {
            return NextResponse.json({error: 'Unauthorized: Invalid password'}, {status: 401});
        }

        const body = await request.json();
        const {id, status, people} = body ?? {};

        if (!id || (status === undefined && people === undefined)) {
            return NextResponse.json(
                {error: 'Missing required parameters: id and at least one of status or people'},
                {status: 400}
            );
        }

        const updatePayload: Record<string, unknown> = {};

        if (status !== undefined) {
            const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
            if (!VALID_STATUSES.has(normalizedStatus)) {
                return NextResponse.json(
                    {error: 'Invalid status parameter: must be pending, verified, or rejected'},
                    {status: 400}
                );
            }
            updatePayload.status = normalizedStatus;
        }

        if (people !== undefined) {
            if (!Array.isArray(people)) {
                return NextResponse.json({error: 'Invalid people parameter: must be an array'}, {status: 400});
            }
            updatePayload.people = people.map((person: Record<string, unknown>) => {
                const rest = {...person};
                const rawGender = typeof rest.gender === 'string' ? rest.gender.trim().toLowerCase() : '';
                if (rawGender === 'm' || rawGender === 'male') {
                    rest.gender = 'm';
                } else if (rawGender === 'f' || rawGender === 'female') {
                    rest.gender = 'f';
                } else {
                    delete rest.gender;
                }
                if (rest.cancelled === true) {
                    rest.cancelled = true;
                } else {
                    delete rest.cancelled;
                }
                return rest;
            });
        }

        if (isAdminSupabaseConfigured && supabaseAdmin) {
            const {data, error} = await supabaseAdmin
                .from('registrations')
                .update(updatePayload)
                .eq('id', id)
                .select();

            if (error) {
                console.error('Database update error:', error);
                return NextResponse.json({error: `Database error: ${error.message}`}, {status: 500});
            }

            return NextResponse.json({success: true, data});
        }

        return NextResponse.json({error: 'Supabase database is not configured.'}, {status: 500});
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'An unexpected error occurred on the server.';
        return NextResponse.json(
            {error: message},
            {status: 500}
        );
    }
}
