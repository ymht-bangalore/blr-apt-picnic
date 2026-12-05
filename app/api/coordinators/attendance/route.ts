import {NextResponse} from 'next/server';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {supabase} from '@/lib/supabase';
import {ACTIVE_PICNIC_ID} from '@/lib/publicConfig';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const {registrationId, personIndex, attended} = body;

        if (!registrationId || personIndex === undefined || typeof attended !== 'boolean') {
            return NextResponse.json(
                {error: 'Missing or invalid parameters: registrationId, personIndex, attended'},
                {status: 400}
            );
        }

        const client = supabaseAdmin || supabase;
        if (!client) {
            return NextResponse.json({error: 'Supabase database is not configured.'}, {status: 500});
        }

        // 1. Fetch current registration record (scoped to active picnic)
        const {data: reg, error: fetchError} = await client
            .from('registrations')
            .select('*')
            .eq('id', registrationId)
            .eq('picnic_id', ACTIVE_PICNIC_ID)
            .single();

        if (fetchError || !reg) {
            return NextResponse.json({error: 'Registration not found'}, {status: 404});
        }

        // 2. Parse and update people array
        const people = Array.isArray(reg.people) ? [...reg.people] : [];
        if (personIndex < 0 || personIndex >= people.length) {
            return NextResponse.json({error: 'Invalid person index'}, {status: 400});
        }

        people[personIndex] = {
            ...people[personIndex],
            attended: attended,
            attended_at: attended ? new Date().toISOString() : null,
        };

        // 3. Save back to Supabase (scoped to active picnic)
        const {data: updatedData, error: updateError} = await client
            .from('registrations')
            .update({people})
            .eq('id', registrationId)
            .eq('picnic_id', ACTIVE_PICNIC_ID)
            .select('*')
            .single();

        if (updateError) {
            console.error('Attendance update error:', updateError);
            return NextResponse.json({error: `Update failed: ${updateError.message}`}, {status: 500});
        }

        return NextResponse.json({
            success: true,
            registrationId,
            personIndex,
            attended,
            people: updatedData?.people || people,
        });

    } catch (e: any) {
        return NextResponse.json(
            {error: e.message || 'An unexpected error occurred while saving attendance.'},
            {status: 500}
        );
    }
}

// Allow PATCH as well for flexibility
export async function PATCH(request: Request) {
    return POST(request);
}
