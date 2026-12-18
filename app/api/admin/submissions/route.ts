import {NextResponse} from 'next/server';
import {supabaseAdmin, isAdminSupabaseConfigured} from '@/lib/supabaseAdmin';
import {ACTIVE_PICNIC_ID, PICNIC_LIST, isSelfPickup} from '@/lib/publicConfig';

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
        const {id, status, people, assigned_bus, boarding_stop} = body ?? {};

        if (
            !id ||
            (status === undefined &&
                people === undefined &&
                assigned_bus === undefined &&
                boarding_stop === undefined)
        ) {
            return NextResponse.json(
                {error: 'Missing required parameters: id and at least one field to update'},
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
                const rawPersonBus = typeof rest.assigned_bus === 'string' ? rest.assigned_bus.trim() : '';
                if (rawPersonBus) {
                    rest.assigned_bus = rawPersonBus;
                    const rawPersonStop = typeof rest.boarding_stop === 'string' ? rest.boarding_stop.trim() : '';
                    if (rawPersonStop && !isSelfPickup(rawPersonBus)) {
                        rest.boarding_stop = rawPersonStop;
                    } else {
                        delete rest.boarding_stop;
                    }
                } else {
                    delete rest.assigned_bus;
                    delete rest.boarding_stop;
                }
                return rest;
            });
        }

        if (assigned_bus !== undefined) {
            if (assigned_bus !== null && typeof assigned_bus !== 'string') {
                return NextResponse.json({error: 'Invalid assigned_bus parameter'}, {status: 400});
            }
            const cleanBus = typeof assigned_bus === 'string' ? assigned_bus.trim() : '';
            updatePayload.assigned_bus = cleanBus || null;
            if (!cleanBus && boarding_stop === undefined) {
                updatePayload.boarding_stop = null;
            }
        }

        if (boarding_stop !== undefined) {
            if (boarding_stop !== null && typeof boarding_stop !== 'string') {
                return NextResponse.json({error: 'Invalid boarding_stop parameter'}, {status: 400});
            }
            const cleanStop = typeof boarding_stop === 'string' ? boarding_stop.trim() : '';
            updatePayload.boarding_stop = updatePayload.assigned_bus === null ? null : (cleanStop || null);
        }

        if (isAdminSupabaseConfigured && supabaseAdmin) {
            const {data, error} = await supabaseAdmin
                .from('registrations')
                .update(updatePayload)
                .eq('id', id)
                .select();

            if (error) {
                console.error('Database update error:', error);
                const isMissingBusColumn =
                    (error.code === 'PGRST204' || error.code === '42703') &&
                    (error.message?.includes('assigned_bus') || error.message?.includes('boarding_stop'));
                if (isMissingBusColumn) {
                    return NextResponse.json(
                        {
                            error:
                                "Database is missing 'assigned_bus'/'boarding_stop' columns. Please run supabase_migration_bus_assignment.sql in Supabase SQL Editor.",
                        },
                        {status: 500}
                    );
                }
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
