import type { NextRequest } from 'next/server'
import { requirePermission } from '@/lib/rbac'
import { apiError, json } from '@/lib/server/http'
// Legal information is maintained in source; there is no public.mentions table.
export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, 'view:admin')
    return json({ success: true, mentions: [], count: 0 })
  } catch (error) { return apiError(error) }
}
