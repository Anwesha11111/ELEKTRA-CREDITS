import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, getAuthenticatedActor } from "@/lib/supabase/admin";
import { FOUNDER_MEMBERS, PDF_ROSTER_MEMBERS } from "@/data/seed";

/**
 * Provisions Supabase Auth accounts for Lakhan (quantumcoder93@gmail.com) and
 * Team Elektra Official (team.elektra@rvce.edu.in) with a temporary demo password
 * (flagged with must_change_password: true), and upserts the 93-member PDF roster
 * without colliding with Anwesha's existing Founder row.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const demoPassword = String(body.demoPassword || "");
    if (demoPassword.length < 6) {
      return NextResponse.json(
        { error: "Temporary demo password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { count: linkedCount } = await admin
      .from("members")
      .select("*", { count: "exact", head: true })
      .not("auth_user_id", "is", null);

    if ((linkedCount ?? 0) > 0) {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member || ctx.member.role_level !== 1) {
        return NextResponse.json(
          { error: "Only a Level 01 Founder can provision accounts." },
          { status: 403 }
        );
      }
    }

    const [{ data: roles }, { data: verticals }, { data: existingUsers }, { data: existingMembers }] =
      await Promise.all([
        admin.from("roles").select("id, slug"),
        admin.from("verticals").select("id, slug"),
        admin.auth.admin.listUsers({ perPage: 1000 }),
        admin.from("members").select("id, email, member_code, auth_user_id"),
      ]);

    const roleIdBySlug = new Map((roles || []).map((r) => [r.slug, r.id]));
    const verticalIdBySlug = new Map((verticals || []).map((v) => [v.slug, v.id]));
    const authUserByEmail = new Map(
      (existingUsers?.users || []).map((u) => [(u.email || "").toLowerCase(), u.id])
    );
    const memberByEmail = new Map(
      (existingMembers || []).map((m) => [m.email.toLowerCase(), m])
    );

    const verticalSlugFromSeedId = (seedId: string) => {
      if (seedId === "vert-software") return "software-ai";
      if (seedId === "vert-embedded") return "embedded-pcb";
      if (seedId === "vert-autonomous") return "autonomous";
      if (seedId === "vert-powertrain") return "powertrain";
      if (seedId === "vert-mech") return "mechanical-cad";
      return "operations-media";
    };

    const targetFounders = [
      ...FOUNDER_MEMBERS,
      ...PDF_ROSTER_MEMBERS.filter((m) => m.role_slug === "founder"),
    ];

    for (const f of targetFounders) {
      const email = f.email.toLowerCase();
      let authId = authUserByEmail.get(email);
      const isAnwesha = email === "anweshamohapatra1531@gmail.com";

      if (!authId) {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          password: demoPassword,
          email_confirm: true,
          user_metadata: {
            full_name: f.full_name,
            must_change_password: !isAnwesha,
          },
        });
        if (createErr) {
          return NextResponse.json(
            { error: `Failed creating auth for ${email}: ${createErr.message}` },
            { status: 400 }
          );
        }
        authId = created.user.id;
      } else if (!isAnwesha) {
        await admin.auth.admin.updateUserById(authId, {
          password: demoPassword,
          user_metadata: {
            full_name: f.full_name,
            must_change_password: true,
          },
        });
      }
      authUserByEmail.set(email, authId);
    }

    const allToSeed = [...FOUNDER_MEMBERS, ...PDF_ROSTER_MEMBERS];
    let upserted = 0;

    for (const m of allToSeed) {
      const email = m.email.toLowerCase();
      const existing = memberByEmail.get(email);
      const roleId = roleIdBySlug.get(m.role_slug) ?? roleIdBySlug.get("member");
      const vertId =
        verticalIdBySlug.get(verticalSlugFromSeedId(m.primary_vertical_id)) ?? null;
      const authId = authUserByEmail.get(email) ?? existing?.auth_user_id ?? null;

      if (existing) {
        const { error: updErr } = await admin
          .from("members")
          .update({
            auth_user_id: authId,
            role_id: roleId,
            designation: m.designation,
          })
          .eq("id", existing.id);
        if (!updErr) upserted++;
      } else {
        const safeCode =
          m.member_code.startsWith("ELK-2026-")
            ? m.member_code.replace("ELK-2026-", "ELK-MEM-")
            : m.member_code;
        const { error: insErr } = await admin.from("members").insert({
          auth_user_id: authId,
          member_code: safeCode,
          full_name: m.full_name,
          email,
          role_id: roleId,
          designation: m.designation,
          primary_vertical_id: vertId,
          joining_date: m.joining_date,
          status: m.status,
          is_newcomer: m.is_newcomer,
        });
        if (!insErr) upserted++;
      }
    }

    return NextResponse.json({
      ok: true,
      foundersProvisioned: targetFounders.map((f) => f.email),
      totalMembersUpserted: upserted,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Provisioning failed" },
      { status: 500 }
    );
  }
}
