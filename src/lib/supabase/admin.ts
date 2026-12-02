import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { hasPermission } from "@/lib/rbac";
import { Member, PermissionCode, RoleSlug } from "@/types/elektra";

export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Supabase URL or SUPABASE_SERVICE_ROLE_KEY is missing.");
  }
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function getAuthenticatedActor(): Promise<{
  member: Member | null;
  overrides: Record<string, Partial<Record<PermissionCode, boolean>>>;
  error?: string;
}> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { member: null, overrides: {}, error: "Not authenticated" };
  }

  const admin = createAdminSupabaseClient();
  const { data: row, error } = await admin
    .from("members")
    .select("*, roles:role_id(slug, level)")
    .eq("auth_user_id", user.id)
    .single();

  if (error || !row) {
    return { member: null, overrides: {}, error: "Member profile not linked" };
  }

  const roleInfo = (row.roles as { slug: RoleSlug; level: 1 | 2 | 3 | 4 | 5 } | null) ?? {
    slug: "member" as RoleSlug,
    level: 5 as const,
  };

  const member: Member = {
    id: row.id,
    member_code: row.member_code,
    full_name: row.full_name,
    usn: row.usn,
    email: row.email,
    phone: row.phone,
    photo_url: row.photo_url,
    role_slug: roleInfo.slug,
    role_level: roleInfo.level,
    designation: row.designation,
    primary_vertical_id: row.primary_vertical_id,
    joining_date: row.joining_date,
    status: row.status,
    is_newcomer: row.is_newcomer,
    last_active_at: row.updated_at || row.created_at,
  };

  const { data: ovRows } = await admin
    .from("member_permission_overrides")
    .select("member_id, granted, permissions:permission_id(code)")
    .eq("member_id", member.id);

  const overrides: Record<string, Partial<Record<PermissionCode, boolean>>> = {};
  if (ovRows) {
    overrides[member.id] = {};
    for (const ov of ovRows) {
      const code = (ov.permissions as unknown as { code: PermissionCode } | null)?.code;
      if (code) overrides[member.id][code] = ov.granted;
    }
  }

  return { member, overrides };
}

export async function requirePermission(perm: PermissionCode) {
  const ctx = await getAuthenticatedActor();
  if (!ctx.member) {
    return { ok: false as const, status: 401, error: ctx.error || "Unauthorized" };
  }
  if (!hasPermission(ctx.member, perm, ctx.overrides)) {
    return { ok: false as const, status: 403, error: `Missing permission: ${perm}` };
  }
  return { ok: true as const, actor: ctx.member, overrides: ctx.overrides };
}
