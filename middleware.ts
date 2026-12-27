import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname.startsWith('/api/debug') || pathname.startsWith('/api/test')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  // UX redirect only. Every data API verifies the token and role independently.
  if (pathname === '/app' && !request.cookies.get('sb-access-token')?.value && !request.cookies.get('sb-refresh-token')?.value) {
    return NextResponse.redirect(new URL('/login?next=/app', request.url))
  }
  if (['/dashboard', '/users', '/planning', '/statistiques'].some(path => pathname === path || pathname.startsWith(`${path}/`)) &&
      !request.cookies.get('sb-access-token')?.value && !request.cookies.get('sb-refresh-token')?.value) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  return NextResponse.next()
}
export const config = { matcher: ['/app', '/dashboard/:path*', '/users/:path*', '/planning/:path*', '/statistiques/:path*', '/api/debug/:path*', '/api/test/:path*'] }
