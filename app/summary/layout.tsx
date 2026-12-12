import type {Metadata} from 'next';

export const metadata: Metadata = {
    title: 'Picnic Summary (Read-Only)',
    description: 'Password-protected read-only overview of picnic registrations, collections, and attendee breakdowns.',
};

export default function SummaryLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return <>{children}</>;
}
