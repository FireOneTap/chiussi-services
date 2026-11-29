# 🔧 AUDIT CORRECTIONS - PLAN D'IMPLÉMENTATION

## Phase Critique (2-3 heures)

### 1. Corriger CSP (Content Security Policy)

**Fichier:** `next.config.js`

**Problème Actuel:**
```javascript
'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.jsdelivr.net unpkg.com; ..."
```

**Correction:**
```javascript
// next.config.js
const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: process.env.NODE_ENV === 'production'
      ? "default-src 'self'; " +
        "script-src 'self' https://cdn.jsdelivr.net/npm/lucide-react@latest/dist/umd/lucide.min.js; " +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +  // Tailwind needs inline
        "img-src 'self' data: https:; " +
        "font-src 'self' https://fonts.gstatic.com; " +
        "connect-src 'self' https://api.supabase.co https://www.google.com/recaptcha/ https://recaptcha.net/; " +
        "frame-src https://www.google.com/recaptcha/ https://recaptcha.net/; " +
        "frame-ancestors 'none'; " +
        "upgrade-insecure-requests; " +
        "block-all-mixed-content"
      : "default-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'"
  }
];
```

**Rationale:**
- Production: Strict, pas d'inline scripts
- Development: Permissif pour hot reload Next.js
- Permet Tailwind (CSS inline) car pas d'user input
- Permet reCAPTCHA iframes
- `frame-ancestors 'none'` = pas d'embedding dans iframes

**Testing:**
```bash
curl -I https://chiussi-services.vercel.app/
# Vérifier: Content-Security-Policy header
```

---

### 2. Fixer Middleware RBAC (Explicit Rejection)

**Fichier:** `middleware.ts`

**Problème:**
```typescript
if (pathname.startsWith('/api/admin') && isAuthenticated) {
  const session = getSessionFromToken(accessToken!)
  if (session) {
    // Si hasPermission retourne false: pas de return = BYPASS
    const hasAdminAccess = hasPermission(session.user.role, 'view:admin')
    if (!hasAdminAccess) {
      return NextResponse.json(...)
    }
  }
}
// session = null ou hasPermission = false = pas de return = BYPASS
```

**Correction:**
```typescript
// middleware.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { verifyTokenExpiry, getSessionFromToken } from '@/lib/session'
import { hasPermission } from '@/lib/rbac'

export function middleware(request: NextRequest) {
  const protectedRoutes = ['/dashboard', '/api/admin']
  const pathname = request.nextUrl.pathname
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))

  // 1. Check authentication
  const accessToken = request.cookies.get('sb-access-token')?.value
  const isAuthenticated = accessToken && verifyTokenExpiry(accessToken)

  // 2. Redirect unauthenticated users
  if (isProtectedRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // 3. Redirect authenticated users from login page
  if (pathname === '/login' && isAuthenticated) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  // 4. CRITICAL: API admin routes - EXPLICIT REJECTION
  if (pathname.startsWith('/api/admin')) {
    // À ce stade, isAuthenticated = true (grâce à check #2)
    const session = getSessionFromToken(accessToken!)
    
    // Si session invalide OU sans permission: REJETER EXPLICITEMENT
    if (!session || !hasPermission(session.user.role, 'view:admin')) {
      return NextResponse.json(
        { error: 'Permission refusée', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }
  }

  // 5. Check token expiry on protected routes
  if (isProtectedRoute && accessToken && !verifyTokenExpiry(accessToken)) {
    const response = NextResponse.redirect(new URL('/login', request.url))
    response.cookies.delete('sb-access-token')
    response.cookies.delete('sb-refresh-token')
    return response
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/login/:path*',
    '/api/admin/:path*'
  ]
}
```

**Key Changes:**
- ✅ Explicit `!session || !hasPermission()` check
- ✅ ALWAYS return 403 if no permission
- ✅ No fallthrough possible

---

### 3. Implémenter Rate Limit Failsafe

**Fichier:** `lib/rateLimit.ts`

**Problème:**
```typescript
try {
  const ratelimit = new Ratelimit({...})
  return { success: await ratelimit.limit(key) }
} catch (error) {
  return { success: false }  // ❌ Rejette TOUT si Redis down
}
```

**Correction:**
```typescript
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

/**
 * In-memory fallback rate limiter
 * Used when Redis is unavailable
 */
class InMemoryRateLimiter {
  private limits = new Map<string, { count: number; resetTime: number }>();
  private readonly maxSize = 10000;  // Prevent memory leak

  check(key: string, limit: number, windowMs: number): { success: boolean; remaining: number } {
    const now = Date.now();
    let entry = this.limits.get(key);

    if (!entry || entry.resetTime < now) {
      // Window expired or new key
      entry = { count: 1, resetTime: now + windowMs };
      this.limits.set(key, entry);
      return { success: true, remaining: limit - 1 };
    }

    if (entry.count >= limit) {
      return { success: false, remaining: 0 };
    }

    entry.count++;
    return { success: true, remaining: limit - entry.count };
  }

  // Cleanup old entries to prevent memory leak
  cleanup() {
    if (this.limits.size > this.maxSize) {
      const now = Date.now();
      let removed = 0;
      for (const [key, entry] of this.limits.entries()) {
        if (entry.resetTime < now) {
          this.limits.delete(key);
          removed++;
          if (removed >= this.maxSize / 2) break;
        }
      }
    }
  }
}

const memoryLimiter = new InMemoryRateLimiter();
let redisHealthy = process.env.UPSTASH_REDIS_REST_URL ? true : false;
let lastHealthCheck = Date.now();
const HEALTH_CHECK_INTERVAL = 60000; // 1 minute

// Rate limiting pour tickets
export async function checkTicketRateLimit(ip: string): Promise<{
  success: boolean
  limit: number
  remaining: number
  resetTime: number
  fallback?: boolean
}> {
  try {
    // Health check Redis périodiquement
    const now = Date.now();
    if (redisHealthy && now - lastHealthCheck > HEALTH_CHECK_INTERVAL) {
      lastHealthCheck = now;
      // Ping Redis pour vérifier sa disponibilité
      try {
        const redis = Redis.fromEnv();
        await redis.ping();
      } catch (e) {
        console.warn('⚠️ Redis health check failed, switching to fallback');
        redisHealthy = false;
      }
    }

    // Utiliser Redis si healthy
    if (redisHealthy && process.env.UPSTASH_REDIS_REST_URL) {
      try {
        const ratelimit = new Ratelimit({
          redis: Redis.fromEnv(),
          limiter: Ratelimit.slidingWindow(5, '1 h'),
          analytics: true,
        });

        const { success, limit, remaining, reset } = await ratelimit.limit(`ticket:${ip}`);
        return { success, limit, remaining, resetTime: reset };
      } catch (error) {
        console.error('⚠️ Redis error, falling back to memory limiter:', error);
        redisHealthy = false; // Mark Redis as unhealthy
      }
    }

    // Fallback: In-memory limiter
    const result = memoryLimiter.check(`ticket:${ip}`, 5, 3600 * 1000);
    memoryLimiter.cleanup();
    
    return {
      success: result.success,
      limit: 5,
      remaining: result.remaining,
      resetTime: Date.now() + 3600 * 1000,
      fallback: true
    };
  } catch (error) {
    console.error('Rate limit check error:', error);
    // ABSOLUTE FALLBACK: Allow but log
    return {
      success: true,  // ✅ Permissive fallback (better UX)
      limit: 5,
      remaining: 5,
      resetTime: Date.now() + 3600 * 1000,
      fallback: true
    };
  }
}

// Same for login rate limit
export async function checkLoginRateLimit(ip: string): Promise<{
  success: boolean
  limit: number
  remaining: number
  resetTime: number
  fallback?: boolean
}> {
  try {
    if (redisHealthy && process.env.UPSTASH_REDIS_REST_URL) {
      try {
        const ratelimit = new Ratelimit({
          redis: Redis.fromEnv(),
          limiter: Ratelimit.slidingWindow(5, '15 m'),
          analytics: true,
        });

        const { success, limit, remaining, reset } = await ratelimit.limit(`login:${ip}`);
        return { success, limit, remaining, resetTime: reset };
      } catch (error) {
        console.error('⚠️ Redis error in login limit:', error);
        redisHealthy = false;
      }
    }

    const result = memoryLimiter.check(`login:${ip}`, 5, 15 * 60 * 1000);
    return {
      success: result.success,
      limit: 5,
      remaining: result.remaining,
      resetTime: Date.now() + 15 * 60 * 1000,
      fallback: true
    };
  } catch (error) {
    console.error('Login rate limit error:', error);
    return {
      success: true,  // ✅ Permissive
      limit: 5,
      remaining: 5,
      resetTime: Date.now() + 15 * 60 * 1000,
      fallback: true
    };
  }
}
```

**Key Changes:**
- ✅ In-memory fallback when Redis down
- ✅ Health check Redis periodically
- ✅ Graceful degradation (don't block users)
- ✅ Fallback flag for monitoring
- ✅ Memory cleanup to prevent leaks

---

## Phase Important (1-2 jours)

### 4. Nettoyer Arborescence Root

**Action:** Déplacer tous les .md vers /docs

```bash
# Créer structure
mkdir -p docs/{audit,guides,reports}

# Déplacer
git mv COMPREHENSIVE_AUDIT_JANUARY_2026.md docs/audit/
git mv AUDIT_EXECUTIVE_SUMMARY_CRITICAL.md docs/audit/
git mv PHASE*.md docs/guides/
git mv SESSION*.md docs/reports/
git mv IMPLEMENTATION*.md docs/reports/
# ... tous les autres .md

# Garder à la racine:
- README.md (seul fichier)
- package.json
- tsconfig.json
- next.config.js
- middleware.ts
- .env.example
- .gitignore
```

---

### 5. Unifier Composants (Supprimer Header.js)

**Qui utilise components/shared/Header.js ?**
```bash
grep -r "components/shared/Header" app/
grep -r "from.*Header" --include="*.js" --include="*.tsx" app/
```

**Fusion:**
```typescript
// components/Header.tsx (garde le bon)
// Vérifier qu'il a les bonnes props
export function Header() {
  // ... code existant
}

// Migrer toutes les importations:
// - app/layout.js: "from '@/components/Header'"
// - components/shared/Header.js: SUPPRIMER
```

---

### 6. Migrer Tout le JS en TSX

```bash
# Pages
mv app/page.js app/page.tsx
mv app/(admin)/login/page.js app/(admin)/login/page.tsx
mv app/tickets/page.js app/tickets/page.tsx
mv app/mentions/page.js app/mentions/page.tsx

# Ajouter typage complet
# Vérifier: npm run build (0 errors)
```

---

## Livrables du Plan

Après implémentation:
1. CSP strict (XSS protection)
2. Middleware explicit rejection (no bypass)
3. Rate limit failover (availability)
4. Clean root directory
5. Unified TypeScript
6. 0 warnings in build

---

## Validation

```bash
# Build
npm run build  # Must pass

# Lint
npm run lint   # 0 errors, 0 warnings

# Tests
npm run test -- --run  # Must pass

# Check headers
curl -I https://app.vercel.app/
```

---

## Timeline Estimée

- CSP fix: **30 min**
- Middleware fix: **20 min**
- Rate limit: **1.5 hours**
- Cleanup root: **1 hour**
- Unify TypeScript: **2 hours**

**Total: ~5 hours** (1 working day)

