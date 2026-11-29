# Chiussi Services - Remaining Optional Work

**Status:** Current implementation is production-ready. Below are enhancements that can be added when desired.

---

## 🔄 WORK ITEMS (OPTIONAL - For Future Sessions)

### 1. End-to-End Testing with Playwright 
**Priority:** Medium | **Effort:** 2-3 hours | **Benefit:** High

**What to implement:**
```bash
npm install -D @playwright/test
```

**Test scenarios to cover:**
- User flow: Homepage → Tickets form → Submit → Success message
- Admin flow: Login → Dashboard access → View appointments
- Form validation: Invalid inputs show proper errors
- Dark mode toggle on all pages
- Mobile responsiveness checks

**File to create:**
- `e2e/user-flows.spec.ts` - Main user journey tests
- `e2e/admin-flows.spec.ts` - Admin panel tests
- `playwright.config.ts` - Playwright configuration

**Commands:**
```bash
npm run test:e2e          # Run E2E tests
npm run test:e2e:ui       # Run with UI
npm run test:e2e:debug    # Debug mode
```

---

### 2. FullCalendar v6 Deprecation Resolution
**Priority:** Low | **Effort:** 1 hour | **Benefit:** Medium (maintenance)

**Current Issue:**
- Package uses deprecated `@fullcalendar/interaction`
- FullCalendar v7 released with breaking changes

**Options:**
1. Stick with v6 (current approach - stable, supported)
2. Migrate to v7 (latest - breaking changes needed)

**If upgrading to v7:**
```bash
npm update @fullcalendar/react @fullcalendar/daygrid @fullcalendar/timegrid
# Remove @fullcalendar/interaction and use standard click handlers
```

**File to update:**
- `components/AdminCalendar.tsx` - Update plugin imports & event handling

---

### 3. Integration Tests with Supabase Mocking
**Priority:** Medium | **Effort:** 1.5-2 hours | **Benefit:** High (confidence)

**What to implement:**
- Mock Supabase client in integration tests
- Test form submission → database interaction
- Test error handling for database failures
- Test validation flow end-to-end

**Library to add:**
```bash
npm install -D @vitest/spy
```

**File to enhance:**
- `__tests__/integration/form-submission.test.tsx` - Add actual implementations

**Example:**
```typescript
import { vi } from 'vitest'
import { supabase } from '@/lib/supabase'

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}))
```

---

### 4. Prettier Code Formatting
**Priority:** Low | **Effort:** 30 minutes | **Benefit:** Low (optional polish)

**Installation:**
```bash
npm install -D prettier eslint-config-prettier eslint-plugin-prettier
```

**Create `.prettierrc.json`:**
```json
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 100,
  "arrowParens": "always"
}
```

**Add to `package.json`:**
```json
"format": "prettier --write ."
```

---

### 5. GitHub Actions CI/CD Pipeline
**Priority:** Medium | **Effort:** 1 hour | **Benefit:** High (automation)

**Create `.github/workflows/ci.yml`:**
```yaml
name: CI

on: [push, pull_request]

jobs:
  test-and-lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run lint
      - run: npm run test
      - run: npm run build
```

**Benefits:**
- Automatic testing on every push
- Prevents broken code from being committed
- CI/CD ready for deployment

---

### 6. Test Coverage Reports
**Priority:** Low | **Effort:** 30 minutes | **Benefit:** Medium (visibility)

**Current setup:** Already configured in `vitest.config.ts`

**Generate coverage:**
```bash
npm run test:coverage
```

**View HTML report:**
```bash
# Creates coverage/ directory
# Open coverage/index.html in browser
```

**Next steps:**
- Add coverage threshold requirements
- Display coverage badge in README
- Set up coverage reports in CI/CD

---

### 7. Storybook Component Documentation
**Priority:** Low | **Effort:** 2 hours | **Benefit:** Medium (documentation)

**Installation:**
```bash
npx storybook@latest init
```

**Components to document:**
- `InputGroup` component
- `AdminCalendar` component
- Form elements with different states

**Benefits:**
- Visual component documentation
- Easy component testing
- Better developer onboarding

---

### 8. Database Optimization
**Priority:** Low | **Effort:** 1.5 hours | **Benefit:** Medium (performance)

**What to do:**
- Add indexes to Supabase tables:
  - `tickets.status` (often filtered)
  - `tickets.created_at` (often ordered)
  - `appointments.start_time` (calendar queries)
  
- Create database views for common queries:
  - View for "pending tickets by city"
  - View for "week's appointments"

**SQL to execute in Supabase:**
```sql
-- Add indexes
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_created ON tickets(created_at);
CREATE INDEX idx_appointments_start ON appointments(start_time);

-- Create view for pending tickets
CREATE VIEW pending_by_city AS
  SELECT city, COUNT(*) as count
  FROM tickets
  WHERE status = 'nouveau'
  GROUP BY city;
```

---

### 9. Monitoring & Error Tracking
**Priority:** Low | **Effort:** 1-2 hours | **Benefit:** High (production safety)

**Options:**
- Sentry (recommended for Next.js)
- LogRocket
- Datadog

**Installation example (Sentry):**
```bash
npm install @sentry/nextjs
```

**Benefits:**
- Error tracking in production
- Performance monitoring
- User session replay
- Alerts for critical errors

---

### 10. Progressive Web App (PWA)
**Priority:** Low | **Effort:** 1-2 hours | **Benefit:** Low (nice-to-have)

**What to add:**
- Web manifest file
- Service worker for offline support
- Installation prompts on mobile

**Library:**
```bash
npm install next-pwa
```

**Benefits:**
- App-like experience
- Offline functionality
- Install on home screen
- Faster loading on repeat visits

---

## 📊 PRIORITIZED RECOMMENDATION

**For immediate improvements (next session):**

1. **E2E Tests with Playwright** ⭐⭐⭐
   - Highest ROI
   - Catches integration bugs
   - Good for deployment confidence

2. **Supabase Integration Tests** ⭐⭐⭐
   - Validates database interactions
   - Prevents data corruption issues

3. **CI/CD GitHub Actions** ⭐⭐
   - Automates quality checks
   - Enables team collaboration
   - Professional workflow

**Nice-to-haves (polish):**
- Prettier formatting
- Storybook documentation
- Database optimization

---

## 🔍 VALIDATION CHECKLIST BEFORE EACH TASK

Before starting any optional task, verify:
```bash
# 1. All tests still pass
npm test

# 2. No linting errors
npm run lint

# 3. Build succeeds
npm run build

# 4. No TypeScript errors
# (build will catch them)
```

---

## 📝 NOTES

- All code follows existing patterns in the project
- Maintain TypeScript strict mode
- Keep ESLint passing
- Add tests for new features
- Document changes in code comments

---

**Current Status:** ✅ Production Ready
**Optional Work:** Can be prioritized as needed

All critical functionality is complete and tested. These items are enhancements that improve the project over time but are not required for launch.
