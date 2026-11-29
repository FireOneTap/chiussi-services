-- 🔐 SUPABASE RLS SETUP - ALTERNATIVE (Si la première version échoue)
-- Exécuter cette commande dans Supabase Dashboard → SQL Editor
-- Cette version est plus robuste pour les policies existantes

-- Step 1: Disable and re-enable RLS to reset
ALTER TABLE tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- Step 2: Create or replace profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Step 3: Add user_id to tickets if not exists
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Step 4: Create RLS Policies (simplified)

-- Policy 1: Users can view their own tickets OR admins can view all
CREATE POLICY tickets_select ON tickets
  FOR SELECT
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Policy 2: Users can create tickets
CREATE POLICY tickets_insert ON tickets
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy 3: Admins can update all tickets
CREATE POLICY tickets_update ON tickets
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Policy 4: Admins can delete all tickets
CREATE POLICY tickets_delete ON tickets
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Step 5: Enable RLS on profiles table
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Policies for profiles table
CREATE POLICY profiles_select ON profiles
  FOR SELECT
  USING (auth.uid() = id OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY profiles_update ON profiles
  FOR UPDATE
  USING (auth.uid() = id);

-- Step 6: Verify RLS is enabled
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename IN ('tickets', 'profiles');
-- Should show: tickets | t and profiles | t

-- ✅ RLS SETUP COMPLETE
