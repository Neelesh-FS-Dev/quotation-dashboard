import { NextResponse } from 'next/server';
import { resetStore } from '@/lib/mockData';

export const dynamic = 'force-dynamic';

export async function DELETE() {
  resetStore();
  return NextResponse.json({ success: true });
}
