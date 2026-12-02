import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, getAuthenticatedActor } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  const ctx = await getAuthenticatedActor();
  if (!ctx.member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectPath = `${ctx.member.id}/${Date.now()}-${safeName}`;
    const bytes = await file.arrayBuffer();

    const { error } = await admin.storage
      .from("task-evidence")
      .upload(objectPath, bytes, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: signed } = await admin.storage
      .from("task-evidence")
      .createSignedUrl(objectPath, 60 * 60 * 24 * 30);

    return NextResponse.json({
      ok: true,
      path: objectPath,
      url: signed?.signedUrl || objectPath,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
