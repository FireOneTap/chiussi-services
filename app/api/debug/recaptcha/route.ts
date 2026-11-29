import { NextResponse } from 'next/server'
// Legacy diagnostics and CAPTCHA proxies are no longer public application endpoints.
export function GET() { return NextResponse.json({ error: 'Not found' }, { status: 404 }) }
export function POST() { return NextResponse.json({ error: 'Not found' }, { status: 404 }) }
