import { NextResponse } from 'next/server';
import { getSchools } from '@/lib/db';

export async function GET() {
  try {
    const schools = await getSchools();
    return NextResponse.json(schools);
  } catch (error: any) {
    console.error('API Error fetching schools:', error);
    return NextResponse.json(
      { error: 'Failed to fetch schools' },
      { status: 500 }
    );
  }
}
export const dynamic = 'force-dynamic';
