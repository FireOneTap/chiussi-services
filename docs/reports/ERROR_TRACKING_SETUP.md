# 🚨 Error Tracking & Monitoring Setup (Sentry)

**Date:** January 31, 2026  
**Priority:** MEDIUM  
**Effort:** 1-2 hours  
**ROI:** Production error monitoring, performance tracking

---

## 📋 OVERVIEW

Setup comprehensive error tracking and monitoring using Sentry to catch production issues before users do.

**Benefits:**
- Automatic error capture
- Performance monitoring
- User session tracking
- Alert configuration
- Error analytics

---

## 🚀 QUICK START

### Step 1: Create Sentry Account
```bash
# Visit https://sentry.io
# Sign up or login
# Create new project → Next.js
```

### Step 2: Get DSN (Data Source Name)
```
Your DSN will look like:
https://[key]@[id].ingest.sentry.io/[project-id]

Save this - you'll need it for configuration
```

### Step 3: Install Dependencies
```bash
npm install @sentry/nextjs
```

### Step 4: Initialize Sentry
See full implementation guide below.

---

## 💻 FULL IMPLEMENTATION

### 1. Install Sentry

```bash
npm install @sentry/nextjs
```

**What gets installed:**
- @sentry/nextjs (main package)
- @sentry/react (React integration)
- @sentry/tracing (performance monitoring)

---

### 2. Create `sentry.client.config.js`

```javascript
import * as Sentry from "@sentry/nextjs";

const ENVIRONMENT = process.env.NEXT_PUBLIC_ENVIRONMENT || 'development';
const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn: SENTRY_DSN,
  
  // Environment
  environment: ENVIRONMENT,
  
  // Enable tracing for performance monitoring
  tracesSampleRate: ENVIRONMENT === 'production' ? 0.1 : 1.0,
  
  // Enable debug in development
  debug: ENVIRONMENT === 'development',
  
  // Ignore certain errors
  ignoreErrors: [
    // Browser extensions
    'top.GLOBALS',
    // Random plugins/extensions
    'chrome-extension://',
    'moz-extension://',
    // Ignore specific error messages
    'NetworkError',
    'Network request failed'
  ],
  
  // Deny URLs for cross-origin errors
  denyUrls: [
    // Random plugins/extensions
    /extensions\//i,
    /^chrome:\/\//i,
  ],
  
  // Release version
  release: process.env.NEXT_PUBLIC_APP_VERSION,
  
  // Performance monitoring
  integrations: [
    new Sentry.Replay({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
  
  // Session replay
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});

export default Sentry;
```

---

### 3. Create `sentry.server.config.js`

```javascript
import * as Sentry from "@sentry/nextjs";

const ENVIRONMENT = process.env.ENVIRONMENT || 'development';
const SENTRY_DSN = process.env.SENTRY_DSN;

Sentry.init({
  dsn: SENTRY_DSN,
  
  // Environment
  environment: ENVIRONMENT,
  
  // Performance tracing
  tracesSampleRate: ENVIRONMENT === 'production' ? 0.1 : 1.0,
  
  // Debug mode
  debug: ENVIRONMENT === 'development',
  
  // Ignore patterns
  ignoreErrors: [
    'NetworkError',
    'TimeoutError',
  ],
  
  // Release version
  release: process.env.APP_VERSION,
});

export default Sentry;
```

---

### 4. Update `next.config.js`

```javascript
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig = {
  // ... existing config
};

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://github.com/getsentry/sentry-webpack-plugin#options

  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // An array of strings and/or source map upload options above:
  // The paths with these suffixes will be uploaded to Sentry as release artifacts
  filesWithContentType: [],
  
  // Automatically tree-shake Sentry logger statements to reduce bundle size
  autoInstrumentServerFunctions: true,
  autoInstrumentMiddleware: true,
});
```

---

### 5. Setup Error Boundary

Create `app/error.tsx`:

```typescript
'use client';

import * as Sentry from "@sentry/nextjs";
import Error from "next/error";
import { useEffect } from "react";

export default function GlobalErrorComponent({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    // Log the error to Sentry
    Sentry.captureException(error);
  }, [error]);

  return (
    <html>
      <body>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: '#f5f5f5'
        }}>
          <h1>Something went wrong</h1>
          <p style={{color: '#666'}}>An unexpected error occurred. Our team has been notified.</p>
          <button 
            onClick={() => window.location.reload()}
            style={{
              marginTop: '20px',
              padding: '10px 20px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
```

---

### 6. Capture Errors in API Routes

`app/api/tickets/route.js`:

```javascript
import * as Sentry from '@sentry/nextjs';

export async function POST(request) {
  try {
    const data = await request.json();
    
    // Validate and process
    // ...
    
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
    });
  } catch (error) {
    // Capture in Sentry
    Sentry.captureException(error, {
      tags: {
        endpoint: '/api/tickets',
        method: 'POST',
      },
      extra: {
        timestamp: new Date().toISOString(),
      },
    });

    // Return error response
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500 }
    );
  }
}
```

---

### 7. Manual Error Capture

```javascript
import * as Sentry from '@sentry/nextjs';

// Capture an exception
try {
  riskyOperation();
} catch (error) {
  Sentry.captureException(error);
}

// Capture a message
Sentry.captureMessage('Something interesting happened', 'info');

// With tags and context
Sentry.captureException(error, {
  tags: {
    section: 'user-auth',
    action: 'login',
  },
  extra: {
    userId: user.id,
    email: user.email,
  },
});
```

---

## 🔧 ENVIRONMENT VARIABLES

### Required for Production

```bash
# .env.production

# Sentry DSN (public, safe to expose)
NEXT_PUBLIC_SENTRY_DSN=https://[key]@[id].ingest.sentry.io/[project-id]

# Sentry environment
NEXT_PUBLIC_ENVIRONMENT=production

# Sentry server-side (keep private)
SENTRY_DSN=https://[key]@[id].ingest.sentry.io/[project-id]
SENTRY_ORG=your-org
SENTRY_PROJECT=your-project
SENTRY_AUTH_TOKEN=your-auth-token  # Generate from https://sentry.io/settings/auth-tokens/
```

### For Source Maps (Optional)

```bash
# Sentry source map upload
SENTRY_ORG=your-organization
SENTRY_PROJECT=your-project
SENTRY_AUTH_TOKEN=your-auth-token
```

---

## 📊 CONFIGURATION OPTIONS

### Sampling Rates
```javascript
// Capture 100% of errors in development
// Capture 10% of transactions in production
tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

// Always capture sessions with errors
replaysOnErrorSampleRate: 1.0,

// Capture 10% of normal sessions
replaysSessionSampleRate: 0.1,
```

### Release Tracking
```javascript
// Enable release tracking
release: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',

// Associate errors with releases
// Helps track which version introduced the bug
```

### Performance Monitoring
```javascript
// Enable Sentry Performance
integrations: [
  new Sentry.Replay({
    maskAllText: true,           // Privacy: mask sensitive text
    blockAllMedia: true,          // Privacy: block media
  }),
  new Sentry.BrowserTracing(),   // Browser performance
],
```

---

## 🎯 ALERT CONFIGURATION

### Setup in Sentry Dashboard

1. **Go to:** Alerts → Create Alert Rule
2. **Configure Triggers:**
   ```
   When: [A new issue is created]
   For: [The entire organization]
   Then: [Send notification]
   To: [Email/Slack/PagerDuty]
   ```

### Alert Examples

**High-Priority Alerts:**
- New error types (unknown errors)
- High error rate (>5% of transactions)
- Specific error patterns

**Medium-Priority Alerts:**
- Recurring errors (seen >10 times)
- Performance degradation
- Specific API endpoint failures

**Low-Priority Alerts:**
- Browser compatibility issues
- Network timeouts
- Analytics events

---

## 🔐 SECURITY & PRIVACY

### Data Sanitization
```javascript
// Mask sensitive data
beforeSend(event, hint) {
  // Remove passwords
  if (event.request) {
    event.request.cookies = undefined;
    event.request.headers['Authorization'] = undefined;
  }
  
  // Remove PII from messages
  if (event.message) {
    event.message = event.message.replace(/[0-9]{3}-[0-9]{2}-[0-9]{4}/, 'XXX-XX-XXXX');
  }
  
  return event;
},
```

### Privacy Settings
```javascript
// In Sentry dashboard:
// 1. Settings → Data Scrubbing
// 2. Enable scrubbing for:
//    - Email addresses
//    - Phone numbers
//    - IP addresses
//    - Credit card numbers

// 3. Enable PII stripping in session replays
```

---

## 📈 MONITORING DASHBOARD

### Key Metrics to Track

| Metric | Normal | Alert | Action |
|--------|--------|-------|--------|
| **Error Rate** | <1% | >5% | Investigate |
| **New Issues** | <10/day | >20/day | Review |
| **Performance** | <500ms | >1s | Optimize |
| **Failed Logins** | <2% | >10% | Check auth |
| **API Errors** | <1% | >5% | Check endpoints |

### What to Monitor
```
1. Error Trends - Is error rate increasing?
2. User Impact - How many users affected?
3. Performance - Are requests slow?
4. Releases - When did errors start?
5. Environments - Which environment failing?
```

---

## 🔄 INTEGRATION WITH CI/CD

### GitHub Actions Integration
```yaml
# In .github/workflows/ci.yml
- name: Create Release in Sentry
  run: |
    curl https://sentry.io/api/0/organizations/${{ env.SENTRY_ORG }}/releases/ \
      -X POST \
      -H 'Authorization: Bearer ${{ secrets.SENTRY_AUTH_TOKEN }}' \
      -d '{"version":"${{ github.sha }}"}'
  env:
    SENTRY_ORG: your-organization
```

### Deployment Tracking
```javascript
// After deployment
Sentry.captureMessage('New version deployed', 'info', {
  tags: {
    version: process.env.NEXT_PUBLIC_APP_VERSION,
    environment: 'production',
    deployment: 'success',
  },
});
```

---

## 🧪 TESTING SENTRY

### Trigger Test Error
```javascript
// Add temporary button to test
<button onClick={() => Sentry.captureException(new Error('Test error'))}>
  Test Sentry
</button>
```

### Verify Setup
1. Click test button
2. Wait 1-2 minutes
3. Check Sentry dashboard
4. Error should appear in Issues

---

## 📊 SENTRY FEATURES

### Session Replay
```
Automatically captures:
- User interactions
- Console logs
- Network requests
- DOM changes
- Performance metrics

Privacy: Video-like replay of user session
```

### Performance Monitoring
```
Tracks:
- Page load times
- Transaction timings
- Database queries
- API requests
- Custom measurements
```

### Release Tracking
```
Helps identify:
- Which release introduced bug
- Regression patterns
- Performance changes
- Feature impact
```

---

## 💡 BEST PRACTICES

### ✅ DO:
- Capture errors in production
- Set meaningful tags for filtering
- Include user context (safe info only)
- Monitor performance metrics
- Set up alerts for critical issues
- Review errors regularly

### ❌ DON'T:
- Capture sensitive data (passwords, tokens)
- Log PII without sanitization
- Ignore recurring errors
- Set sampling rate to 0% (disable monitoring)
- Use Sentry for analytics (use separate tool)

---

## 🚀 DEPLOYMENT CHECKLIST

Before deploying to production:

- [ ] Sentry account created
- [ ] DSN obtained and stored in env vars
- [ ] @sentry/nextjs installed
- [ ] Client and server configs created
- [ ] Error boundary implemented
- [ ] API route error handling added
- [ ] Environment variables set
- [ ] Source maps configured
- [ ] Alerts configured
- [ ] Team access granted
- [ ] Privacy settings reviewed
- [ ] Test error captured

---

## 📞 COMMON ISSUES

### "DSN not configured"
```
Solution: Add NEXT_PUBLIC_SENTRY_DSN to environment
Check: .env.local has the variable
Verify: next.config.js has Sentry integration
```

### "Source maps not found"
```
Solution: Generate auth token from Sentry
Add SENTRY_AUTH_TOKEN to build environment
Enable automatic source map upload in next.config.js
```

### "No errors appearing"
```
Solution: 
1. Click test button to verify
2. Check environment variable
3. Verify Sentry project exists
4. Check project settings in Sentry
```

### "Too much data sent"
```
Solution:
1. Increase tracesSampleRate (send less data)
2. Set up beforeSend filter
3. Enable data scrubbing
4. Reduce replay sample rate
```

---

## 📚 REFERENCE

### Useful Links
- [Sentry Documentation](https://docs.sentry.io)
- [Next.js Integration](https://docs.sentry.io/platforms/javascript/guides/nextjs/)
- [Performance Monitoring](https://docs.sentry.io/product/performance/)
- [Session Replay](https://docs.sentry.io/product/session-replay/)

### Commands
```bash
# Test Sentry setup
npm install @sentry/cli -g
sentry-cli --version

# Upload source maps manually
sentry-cli releases files upload-sourcemaps ./out

# Create a release
sentry-cli releases create -p your-project your-release-version
```

---

## 🎯 NEXT STEPS

### Immediate (This Week)
1. Create Sentry account
2. Get DSN
3. Install @sentry/nextjs
4. Configure client and server
5. Deploy to production

### Short-term (Next 2 Weeks)
1. Set up alerts
2. Configure data scrubbing
3. Review errors from production
4. Create runbooks for common errors

### Long-term (Ongoing)
1. Monitor error trends
2. Fix critical issues
3. Optimize performance
4. Review alerts monthly

---

## ✨ BENEFITS

After setup, you'll have:
✅ Automatic error detection in production
✅ Real-time error alerts
✅ User session replays
✅ Performance monitoring
✅ Release tracking
✅ Error analytics
✅ Team collaboration

---

**Status:** 📋 **READY FOR SETUP**

**Next:** Follow steps 1-7 to implement Sentry error tracking.

---

*For support, visit Sentry Discord or check documentation.*
