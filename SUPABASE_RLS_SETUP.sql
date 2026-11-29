-- 🔐 SUPABASE RLS SETUP
-- Exécuter cette commande dans Supabase Dashboard → SQL Editor
-- Cette configuration active Row Level Security pour isoler les données utilisateur

-- Step 1: Enable RLS on tickets table
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- Step 2: Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can see own tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Admins can see all tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Users can create tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Admins can update tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Admins can delete tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Users can view own tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Users can view own tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Users can create own tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Admins can update all tickets" ON tickets CASCADE;
DROP POLICY IF EXISTS "Admins can delete all tickets" ON tickets CASCADE;

-- Step 3: Create profiles table for role management
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Step 4: Add user_id to tickets if not exists
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Step 5: Create RLS Policies

-- Policy 1: Users can view their own tickets OR admins can view all
CREATE POLICY "Users can view own tickets"
  ON tickets
  FOR SELECT
  USING (
    auth.uid() = user_id OR
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

-- Policy 2: Users can create tickets
CREATE POLICY "Users can create own tickets"
  ON tickets
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy 3: Admins can update any ticket
CREATE POLICY "Admins can update all tickets"
  ON tickets
  FOR UPDATE
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

-- Policy 4: Admins can delete any ticket
CREATE POLICY "Admins can delete all tickets"
  ON tickets
  FOR DELETE
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

-- Step 6: Verify RLS is enabled
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'tickets';
-- Should show: tickets | t (t = true = RLS enabled)

-- Step 7: Verify policies exist
SELECT schemaname, tablename, policyname, permissive, qual FROM pg_policies WHERE tablename = 'tickets';
-- Should show all policies created above

-- Step 8: Enable RLS on profiles table
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Step 9: Policies for profiles table
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;

CREATE POLICY "Users can view own profile"
  ON profiles
  FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON profiles
  FOR SELECT
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  USING (auth.uid() = id);

-- ✅ RLS SETUP COMPLETE
