import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();
    const supabase = await createServerSupabaseClient();

    // First-time Founder setup (strictly allowed ONLY when members table is empty)
    if (body.action === "bootstrap_founder") {
      const { count } = await admin
        .from("members")
        .select("*", { count: "exact", head: true });

      if ((count ?? 0) > 0) {
        return NextResponse.json(
          { error: "Founder account already exists. Public registration is disabled." },
          { status: 403 }
        );
      }

      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const fullName = String(body.fullName || "").trim();
      const usn = body.usn ? String(body.usn).trim() : null;

      if (!email || password.length < 6 || !fullName) {
        return NextResponse.json(
          { error: "Full name, valid email, and password (min 6 chars) are required." },
          { status: 400 }
        );
      }

      const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (authErr || !createdAuth.user) {
        return NextResponse.json(
          { error: authErr?.message || "Failed to create Founder auth account." },
          { status: 400 }
        );
      }

      const { data: founderRole } = await admin
        .from("roles")
        .select("id")
        .eq("slug", "founder")
        .single();

      const { data: firstVertical } = await admin
        .from("verticals")
        .select("id")
        .limit(1)
        .single();

      const { error: memErr } = await admin.from("members").insert({
        auth_user_id: createdAuth.user.id,
        member_code: "ELK-2026-001",
        full_name: fullName,
        usn,
        email,
        role_id: founderRole!.id,
        designation: "Founder",
        primary_vertical_id: firstVertical?.id ?? null,
        status: "active",
        is_newcomer: false,
      });

      if (memErr) {
        return NextResponse.json({ error: memErr.message }, { status: 400 });
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInErr) {
        return NextResponse.json({ error: signInErr.message }, { status: 400 });
      }

      return NextResponse.json({ ok: true });
    }

    // Standard invite-only Member ID or Email login
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email / Member ID and password are required." },
        { status: 400 }
      );
    }

    let loginEmail = identifier.toLowerCase();
    if (!loginEmail.includes("@")) {
      const { data: mem } = await admin
        .from("members")
        .select("email, status")
        .ilike("member_code", identifier)
        .single();

      if (!mem) {
        return NextResponse.json(
          { error: "No invited member found for that Member ID." },
          { status: 401 }
        );
      }
      if (mem.status === "suspended") {
        return NextResponse.json(
          { error: "Account is suspended. Contact Team Elektra leadership." },
          { status: 403 }
        );
      }
      loginEmail = mem.email;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password,
    });

    if (signInError) {
      return NextResponse.json({ error: signInError.message }, { status: 401 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
