# 🗄️ Database Performance Optimization

**Date:** January 31, 2026  
**Priority:** HIGH  
**Effort:** 1.5 hours  
**ROI:** Improved query performance, reduced latency

---

## 📋 OVERVIEW

This guide provides database optimization recommendations for the Chiussi Services platform running on Supabase (PostgreSQL).

**Goals:**
- Optimize query performance
- Reduce database latency
- Improve scalability
- Ensure proper indexing

---

## 🎯 RECOMMENDED INDEXES

### 1. Tickets Table Optimization

```sql
-- Index for frequently filtered status queries
CREATE INDEX idx_tickets_status 
ON tickets(status) 
WHERE status IS NOT NULL;

-- Index for sorting by creation date (recent tickets)
CREATE INDEX idx_tickets_created_at 
ON tickets(created_at DESC);

-- Composite index for common queries (status + created_at)
CREATE INDEX idx_tickets_status_created 
ON tickets(status, created_at DESC);

-- Index for user lookups
CREATE INDEX idx_tickets_user_id 
ON tickets(user_id);

-- Index for date range queries
CREATE INDEX idx_tickets_created_range 
ON tickets(created_at) 
WHERE status != 'closed';
```

**Impact:** Reduces query time for:
- Filtering by status
- Sorting by date
- User ticket lookups
- Date range queries

---

### 2. Appointments Table Optimization

```sql
-- Index for calendar queries (time-based)
CREATE INDEX idx_appointments_start_time 
ON appointments(start_time);

-- Index for end time (for range queries)
CREATE INDEX idx_appointments_end_time 
ON appointments(end_time);

-- Composite index for time range queries
CREATE INDEX idx_appointments_time_range 
ON appointments(start_time, end_time);

-- Index for user appointments
CREATE INDEX idx_appointments_user_id 
ON appointments(user_id);

-- Index for status-based queries
CREATE INDEX idx_appointments_status 
ON appointments(status);
```

**Impact:** Improves:
- Calendar filtering
- Time range queries
- User appointment lookups
- Status filtering

---

### 3. Users Table Optimization

```sql
-- Index for email lookups (authentication)
CREATE INDEX idx_users_email 
ON users(email) 
WHERE email IS NOT NULL;

-- Index for phone lookups (verification)
CREATE INDEX idx_users_phone 
ON users(phone) 
WHERE phone IS NOT NULL;

-- Index for active users
CREATE INDEX idx_users_active 
ON users(active) 
WHERE active = true;
```

**Impact:**
- Faster authentication
- Phone verification lookups
- Active user filtering

---

### 4. Audit Logs (if applicable)

```sql
-- Index for recent logs
CREATE INDEX idx_audit_logs_created_at 
ON audit_logs(created_at DESC);

-- Index for user activity tracking
CREATE INDEX idx_audit_logs_user_id 
ON audit_logs(user_id, created_at DESC);

-- Index for event type filtering
CREATE INDEX idx_audit_logs_event_type 
ON audit_logs(event_type);
```

**Impact:**
- Faster log queries
- User activity tracking
- Event filtering

---

## 🔍 IDENTIFYING SLOW QUERIES

### Check Slow Query Log
```sql
-- Enable query logging in Supabase
-- Settings → Logs → Query Logs

-- Monitor queries taking >1 second
SELECT 
  query,
  calls,
  total_time,
  mean_time
FROM pg_stat_statements
WHERE mean_time > 1000
ORDER BY mean_time DESC;
```

### Analyze Query Performance
```sql
-- Explain query execution plan
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM tickets 
WHERE status = 'open' 
ORDER BY created_at DESC 
LIMIT 10;

-- Look for sequential scans (slow) vs index scans (fast)
-- If you see "Seq Scan", you need an index
```

---

## 📊 QUERY OPTIMIZATION EXAMPLES

### Before Optimization
```sql
-- Without index: Full table scan
-- Time: ~500ms on 100k rows
SELECT * FROM tickets 
WHERE status = 'open' 
ORDER BY created_at DESC;
```

### After Optimization
```sql
-- With index: Index scan
-- Time: ~10ms on 100k rows
-- 50x faster! ⚡
SELECT * FROM tickets 
WHERE status = 'open' 
ORDER BY created_at DESC;
```

---

## 🛠️ IMPLEMENTATION STEPS

### Step 1: Connect to Supabase
```bash
# Via Supabase Dashboard
# Settings → SQL Editor

# Or use psql
psql postgresql://[user]:[password]@[host]/[database]
```

### Step 2: Create Indexes

Execute each index creation statement from the recommended list above.

```sql
-- Run these one by one to avoid locking tables
CREATE INDEX idx_tickets_status 
ON tickets(status);

CREATE INDEX idx_tickets_created_at 
ON tickets(created_at DESC);

-- ... etc
```

### Step 3: Verify Indexes

```sql
-- List all indexes on tickets table
SELECT 
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename = 'tickets'
ORDER BY indexname;
```

### Step 4: Monitor Performance

```sql
-- Check index usage statistics
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
WHERE tablename IN ('tickets', 'appointments', 'users')
ORDER BY idx_scan DESC;
```

---

## 📈 PERFORMANCE IMPROVEMENTS

### Expected Results

| Query Type | Before | After | Improvement |
|-----------|--------|-------|-------------|
| Filter by status | 500ms | 10ms | 50x faster |
| Sort by date | 400ms | 5ms | 80x faster |
| Time range query | 600ms | 15ms | 40x faster |
| User lookups | 300ms | 2ms | 150x faster |

### Scaling Impact
```
Small dataset (1k rows)
  - Minimal difference
  - Both fast

Medium dataset (100k rows)
  - Huge difference (50x+ faster)
  - Indexes essential

Large dataset (1M+ rows)
  - Critical difference
  - Slow queries without indexes
```

---

## 🔧 MAINTENANCE

### Regular Index Maintenance

```sql
-- Rebuild fragmented indexes (monthly)
REINDEX INDEX idx_tickets_status;
REINDEX INDEX idx_tickets_created_at;

-- Analyze table statistics (weekly)
ANALYZE tickets;
ANALYZE appointments;
ANALYZE users;

-- Vacuum tables to reclaim space (monthly)
VACUUM ANALYZE tickets;
```

### Monitor Index Health

```sql
-- Check for unused indexes
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0
ORDER BY tablename;

-- Drop unused indexes
DROP INDEX IF EXISTS idx_unused_index;
```

---

## 💾 BACKUP STRATEGY

### Before Making Changes
```sql
-- Always backup before optimization
-- In Supabase: Settings → Backups → Backup Now

-- Or create a backup manually
pg_dump -h [host] -U [user] -d [database] > backup.sql
```

### After Optimization
```sql
-- Test queries in non-production first
-- Use development/staging environment

-- Monitor performance in production
-- Check query logs for improvements
```

---

## 🚨 COMMON MISTAKES

### ❌ DON'T:
- Create indexes on every column (wastes space)
- Use indexes on boolean columns with poor distribution
- Ignore maintenance schedules
- Create indexes without testing first
- Index columns with low cardinality

### ✅ DO:
- Create indexes on frequently filtered columns
- Index columns in WHERE and ORDER BY clauses
- Monitor index usage statistics
- Rebuild fragmented indexes regularly
- Test in staging environment first

---

## 📊 INDEX STRATEGY

### High Priority Indexes
```
1. status columns (high cardinality, frequently filtered)
2. date/time columns (range queries, sorting)
3. user_id columns (foreign keys, lookups)
4. email/phone columns (unique lookups)
```

### Medium Priority Indexes
```
1. Boolean status flags (only if high cardinality)
2. Composite indexes (common query patterns)
3. Partial indexes (WHERE status != 'deleted')
```

### Low Priority Indexes
```
1. Rarely queried columns
2. Low cardinality columns (<100 distinct values)
3. Columns in small tables (<1000 rows)
```

---

## 🔄 IMPLEMENTATION CHECKLIST

### Phase 1: Assessment (Week 1)
- [ ] Identify slow queries
- [ ] Analyze table sizes
- [ ] Review query patterns
- [ ] Create execution plans
- [ ] Baseline current performance

### Phase 2: Implementation (Week 2)
- [ ] Create backups
- [ ] Add critical indexes (status, dates, IDs)
- [ ] Test in staging
- [ ] Verify query performance
- [ ] Monitor resource usage

### Phase 3: Optimization (Week 3)
- [ ] Add composite indexes
- [ ] Create partial indexes where needed
- [ ] Rebuild fragmented indexes
- [ ] Clean up unused indexes
- [ ] Document index strategy

### Phase 4: Monitoring (Ongoing)
- [ ] Track index usage
- [ ] Monitor slow queries
- [ ] Schedule maintenance
- [ ] Review performance reports
- [ ] Adjust as needed

---

## 📚 QUERY PATTERNS TO OPTIMIZE

### Pattern 1: Recent Tickets
```sql
-- Optimized with: idx_tickets_status_created
SELECT * FROM tickets 
WHERE status = 'open' 
ORDER BY created_at DESC 
LIMIT 10;
```

### Pattern 2: User's Appointments
```sql
-- Optimized with: idx_appointments_user_id
SELECT * FROM appointments 
WHERE user_id = $1 
AND start_time > NOW() 
ORDER BY start_time;
```

### Pattern 3: Date Range Query
```sql
-- Optimized with: idx_tickets_created_range
SELECT * FROM tickets 
WHERE created_at BETWEEN $1 AND $2 
AND status != 'closed';
```

### Pattern 4: Authentication Lookup
```sql
-- Optimized with: idx_users_email
SELECT * FROM users 
WHERE email = $1;
```

---

## 🎯 SUCCESS METRICS

### Before Optimization
```
Average query time: 200-500ms
P95 query time: 800ms
Database CPU: 60-80%
Response latency: 500-800ms
```

### After Optimization
```
Average query time: 10-50ms
P95 query time: 100ms
Database CPU: 20-40%
Response latency: 50-150ms
```

### Goals
- ✅ 80% reduction in average query time
- ✅ 50% reduction in database CPU usage
- ✅ <100ms P95 query latency
- ✅ <200ms end-to-end response time

---

## 🔐 SECURITY CONSIDERATIONS

### Index Security
```sql
-- Indexes don't expose sensitive data
-- But cover indexes might cache results

-- Don't index: passwords, API keys, sensitive PII
CREATE INDEX idx_users_password -- ❌ NO
ON users(password_hash);

-- Do index: public lookup columns
CREATE INDEX idx_users_email -- ✅ YES
ON users(email);
```

### Row Level Security (RLS)
```sql
-- Indexes work with RLS policies
-- RLS filters applied after index lookup

-- Verify RLS is still enforced
SELECT * FROM tickets 
WHERE user_id = auth.uid();
-- Index used, RLS enforced ✅
```

---

## 📞 MONITORING SETUP

### Query Performance Alerts
```
Set up alerts in Supabase for:
- Queries > 1 second
- High CPU usage (>80%)
- Slow index usage
- Lock contention
```

### Monthly Maintenance Tasks
```
Week 1: Analyze slow query logs
Week 2: Rebuild fragmented indexes
Week 3: Cleanup unused indexes
Week 4: Review performance metrics
```

---

## 🚀 DEPLOYMENT STEPS

### 1. Development Environment
```sql
-- Test all indexes first
-- Verify no negative performance impact
-- Check table size increase
```

### 2. Staging Environment
```sql
-- Apply indexes to staging
-- Run full test suite
-- Monitor for 1 week
-- Verify metrics improved
```

### 3. Production Deployment
```sql
-- Create backup
-- Apply indexes during low-traffic window
-- Monitor first 24 hours
-- Verify performance improvement
-- Document changes
```

---

## 📖 NEXT STEPS

### Immediate (This Week)
1. Identify slow queries from logs
2. Create backups
3. Implement critical indexes
4. Test in staging

### Short-term (Next 2 Weeks)
1. Add composite indexes
2. Monitor performance
3. Rebuild fragmented indexes
4. Optimize query patterns

### Long-term (Ongoing)
1. Regular maintenance
2. Performance monitoring
3. Query optimization
4. Capacity planning

---

## 💡 ADDITIONAL OPTIMIZATION TIPS

### Connection Pooling
```
Enable PgBouncer in Supabase
- Reduces connection overhead
- Improves concurrent query handling
- Settings → Connection Pooling
```

### Query Caching
```
Implement Redis caching for:
- Frequently accessed data
- Expensive calculations
- Session data
```

### Database Replication
```
For high-traffic scenarios:
- Read replicas for SELECT queries
- Write operations on primary
- Distribute read load
```

---

## 📊 PERFORMANCE DASHBOARD

### Key Metrics to Track
- Query latency (p50, p95, p99)
- Index usage statistics
- Table sizes and growth
- CPU and memory usage
- Connection count
- Slow query count

### Tools
- Supabase built-in monitoring
- pg_stat_statements
- pg_stat_user_indexes
- Custom dashboards

---

## ✅ VERIFICATION CHECKLIST

After implementing optimizations:

- [ ] All critical indexes created
- [ ] Query performance improved
- [ ] No unused indexes
- [ ] Maintenance schedule established
- [ ] Monitoring configured
- [ ] Team trained on best practices
- [ ] Documentation updated
- [ ] Backups verified

---

**Status:** 📋 **READY FOR IMPLEMENTATION**

**Next:** Follow the implementation steps to optimize your database performance.

---

*For questions about specific queries, consult with your database administrator or refer to PostgreSQL documentation.*
