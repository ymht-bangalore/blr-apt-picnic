import {NextResponse} from 'next/server';

function getSummaryPassword(): string | undefined {
    return process.env.SUMMARY_PASSWORD || process.env.ADMIN_PASSWORD;
}

export async function POST(request: Request) {
    try {
        const {password} = await request.json();
        const expectedPassword = getSummaryPassword();

        if (!expectedPassword) {
            return NextResponse.json(
                {error: 'Summary password is not configured on the server. Please set SUMMARY_PASSWORD in .env.local.'},
                {status: 500}
            );
        }

        if (typeof password === 'string' && password === expectedPassword) {
            return NextResponse.json({success: true});
        }

        return NextResponse.json(
            {success: false, error: 'Invalid password. Please try again.'},
            {status: 401}
        );
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'An unexpected error occurred on the server.';
        return NextResponse.json({error: message}, {status: 500});
    }
}
