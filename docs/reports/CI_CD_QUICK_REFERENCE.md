# CI/CD Quick Reference Card

**Print this page or bookmark for easy access during development**

---

## 🚀 QUICK START

### First-Time Setup
```bash
# 1. Clone repository
git clone <repo-url>
cd chiussi-services

# 2. Install dependencies
npm install

# 3. Create environment file
# Add to .env.local:
# NEXT_PUBLIC_SUPABASE_URL=your-url
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your-key

# 4. Start development
npm run dev
# Visit http://localhost:3000
```

### Before Every Push
```bash
# 1. Format code
npm run lint:fix

# 2. Run tests
npm test

# 3. Check build
npm run build

# 4. Run E2E tests (optional)
npm run test:e2e

# 5. Commit and push
git add .
git commit -m "feat: your feature"
git push origin feature-branch
```

---

## 📋 GitHub Actions Workflow

### What Gets Checked Automatically
```
✅ Code linting (ESLint)
✅ TypeScript strict mode
✅ 26 unit tests
✅ Production build
✅ 25 E2E tests (5 browsers)
✅ Security vulnerabilities
✅ Accessibility compliance
```

### Status Checks Order
```
1. Lint & TypeScript (30 seconds)
2. Unit Tests (45 seconds) — Parallel
3. Build (90 seconds) — Parallel
   ↓
4. E2E Tests (3-4 min) — After build
5. Security & Accessibility (35 seconds) — Parallel
   ↓
6. Final Status Check (5 seconds)
```

---

## 🔐 GITHUB SETUP (One-Time)

### Add Secrets
1. Go to GitHub repo Settings
2. Click "Secrets and variables" → "Actions"
3. Add these secrets:
   ```
   NEXT_PUBLIC_SUPABASE_URL
   NEXT_PUBLIC_SUPABASE_ANON_KEY
   ```

### Enable Branch Protection
1. Go to Settings → Branches
2. Add rule for `main` branch
3. Require these status checks:
   - lint
   - unit-tests
   - build
   - e2e-tests
   - status

---

## 🎯 WORKFLOW TRIGGERS

| Event | Triggers | Jobs |
|-------|----------|------|
| **Push to main** | Yes ✅ | All 8 jobs |
| **Push to develop** | Yes ✅ | All 8 jobs |
| **Feature branch push** | Yes ✅ | All 8 jobs |
| **Pull request** | Yes ✅ | All 8 jobs (except deploy) |
| **Manual trigger** | No ❌ | Use actions/workflow_dispatch |

---

## 📊 PIPELINE COMMANDS

### View Pipeline Status
```bash
# GitHub Actions tab
github.com/your-org/repo/actions
```

### Download Test Results
```
Actions → Latest Run
  → Artifacts
    → playwright-report/
      → Extract → Open index.html
```

### Re-run Failed Jobs
```
Actions → Failed Run
  → "Re-run failed jobs" button
```

### View Job Logs
```
Actions → Run Details
  → Click job name
    → View full logs
```

---

## ✅ SUCCESS INDICATORS

### Green Check (✅)
- Lint passed
- Tests passed
- Build succeeded
- No security issues
- **→ Safe to merge!**

### Red X (❌)
- Lint failed → Run `npm run lint:fix`
- Tests failed → Run `npm test` locally
- Build failed → Check `npm run build`
- E2E failed → Run `npm run test:e2e:debug`
- **→ Fix before merging**

---

## 🐛 COMMON ISSUES & FIXES

### "Lint Failed"
```bash
# Fix automatically
npm run lint:fix
git add .
git commit -m "fix: lint issues"
git push
```

### "Tests Failed"
```bash
# Run locally to debug
npm test
# Or specific test file
npm test -- validation.test.ts
```

### "Build Failed"
```bash
# Check build locally
npm run build
# Check TypeScript
npx tsc --noEmit
```

### "E2E Tests Failed"
```bash
# Run E2E tests with UI
npm run test:e2e:ui

# Or debug mode
npm run test:e2e:debug

# Check specific test
npm run test:e2e -- -g "test name"
```

### "Secrets Not Found"
```
Check GitHub Settings → Secrets
Verify secret names match workflow file
⚠️ Don't commit .env.local to git!
```

---

## 📈 PIPELINE PERFORMANCE

| Stage | Time | Parallel | Status |
|-------|------|----------|--------|
| Setup | 15s | - | ⚡ |
| Lint | 30s | ✓ | ⚡ |
| Tests | 45s | ✓ | ⚡ |
| Build | 90s | ✓ | ⚡ |
| E2E | 3m | ✗ | 🔄 |
| Security | 20s | ✓ | ⚡ |
| Total | ~6m | - | ✅ |

---

## 🎓 BEST PRACTICES

### Before Pushing
- [ ] Run `npm run lint:fix`
- [ ] Run `npm test` (all pass)
- [ ] Run `npm run build` (succeeds)
- [ ] Run `npm run test:e2e` locally (optional)

### Commit Messages
```bash
feat: Add new feature
fix: Fix a bug
test: Add or update tests
refactor: Refactor code
docs: Update documentation
ci: Update CI/CD config
```

### Pull Requests
1. Push feature branch
2. Wait for GitHub Actions ✅
3. Create pull request
4. Request code review
5. Merge when approved

### Branch Strategy
```
main (production)
  ├── develop (staging)
  │    ├── feature/user-auth
  │    ├── feature/new-form
  │    └── bugfix/validation
  └── hotfix/urgent
```

---

## 📞 HELP COMMANDS

```bash
# View all scripts
npm run
# Output:
# dev, build, start, test, test:ui
# test:coverage, test:e2e, test:e2e:ui
# test:e2e:debug, lint, lint:fix

# Check code
npm run lint

# Fix code
npm run lint:fix

# Run tests
npm test

# Run E2E
npm run test:e2e

# Build check
npm run build

# Start locally
npm run dev
```

---

## 🔗 IMPORTANT LINKS

| Resource | URL |
|----------|-----|
| **Actions Dashboard** | github.com/[org]/[repo]/actions |
| **Workflow File** | .github/workflows/ci.yml |
| **Secrets Config** | Settings → Secrets and variables |
| **Branch Rules** | Settings → Branches |
| **Documentation** | [CI_CD_SETUP.md](CI_CD_SETUP.md) |
| **Secrets Guide** | [GITHUB_ACTIONS_SECRETS.md](GITHUB_ACTIONS_SECRETS.md) |

---

## ⏱️ TYPICAL WORKFLOW

### Time to Merge
```
1. Make changes (varies)
2. Run linting (5 min)
3. Push to GitHub (1 min)
4. GitHub Actions runs (6-7 min)
5. Code review (varies)
6. Merge (1 min)
─────────────────
Total: 10-20 min + review time
```

---

## 🆘 EMERGENCY CONTACTS

### Pipeline Broken?
1. Check GitHub Actions logs
2. Look at Job output
3. Review [CI_CD_SETUP.md](CI_CD_SETUP.md) troubleshooting

### Secrets Issue?
1. Go to GitHub Settings → Secrets
2. Verify secrets exist
3. Check spelling matches workflow file
4. See [GITHUB_ACTIONS_SECRETS.md](GITHUB_ACTIONS_SECRETS.md)

### Build Won't Work?
1. `npm install`
2. `npm run lint:fix`
3. `npm test`
4. `npm run build`
5. Check for errors and fix

---

## 📊 PIPELINE STAGES AT A GLANCE

```
┌─────────────────────────────────┐
│   Push to GitHub / Open PR      │
└────────────┬────────────────────┘
             │
    ┌────────┴────────┐
    │                 │
 [Lint]         [Unit Tests]
 (30s)            (45s)
    │                 │
    └────────┬────────┘
             │
           [Build]
           (90s)
             │
         [E2E Tests]
         (3-4 min)
             │
    ┌────────┴────────┐
    │                 │
 [Security]    [Accessibility]
   (20s)          (15s)
    │                 │
    └────────┬────────┘
             │
        [Status Check]
           (5s)
             │
    ┌────────┴────────┐
    │                 │
  ✅ Pass        ❌ Fail
  Merge         Review &
  Ready         Fix
```

---

## 💾 REMEMBER

| Action | Command |
|--------|---------|
| **Install** | `npm install` |
| **Format** | `npm run lint:fix` |
| **Test** | `npm test` |
| **Build** | `npm run build` |
| **E2E** | `npm run test:e2e` |
| **Start** | `npm run dev` |
| **Push** | `git push origin branch` |

---

## ✨ YOU'RE ALL SET!

Your project now has:
- ✅ Automated code quality checks
- ✅ Continuous testing (unit + E2E)
- ✅ Build verification
- ✅ Security scanning
- ✅ Automated deployment (optional)

**Just add secrets and start pushing code!** 🚀

---

*Last updated: January 31, 2026*  
*For more details, see [CI_CD_SETUP.md](CI_CD_SETUP.md)*
