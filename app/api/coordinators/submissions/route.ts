import {NextResponse} from 'next/server';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {supabase} from '@/lib/supabase';
import {ACTIVE_PICNIC_ID} from '@/lib/publicConfig';

export async function GET() {
    try {
        const client = supabaseAdmin || supabase;
        if (!client) {
            return NextResponse.json({error: 'Supabase database is not configured.'}, {status: 500});
        }

        const {data, error} = await client
            .from('registrations')
            .select('*')
            .eq('picnic_id', ACTIVE_PICNIC_ID)
            .order('created_at', {ascending: false});

        if (error) {
            console.error('Coordinator fetch error:', error);
            return NextResponse.json({error: `Database error: ${error.message}`}, {status: 500});
        }

        return NextResponse.json({submissions: data || [], picnicId: ACTIVE_PICNIC_ID});
    } catch (e: any) {
        return NextResponse.json(
            {error: e.message || 'An unexpected error occurred.'},
            {status: 500}
        );
    }
}
