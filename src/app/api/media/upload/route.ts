import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { finalizeIngestedOriginalFile } from "@/lib/media-ingest";
import { getTripById } from "@/lib/queries";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const tripId = String(form.get("tripId") || "");
    const folderIdRaw = form.get("folderId");
    const folderId =
      typeof folderIdRaw === "string" && folderIdRaw.trim()
        ? folderIdRaw.trim()
        : null;
    const caption = String(form.get("caption") || "");
    const description = String(form.get("description") || "");
    const locationName = String(form.get("locationName") || "");

    const trip = await getTripById(tripId, user.family_id);
    if (!trip || trip.deleted_at) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }

    if (folderId) {
      const db = getDb();
      const folder = await db
        .prepare(
          `SELECT id FROM folders WHERE id = ? AND trip_id = ? AND family_id = ?`
        )
        .get(folderId, tripId, user.family_id);
      if (!folder) {
        return NextResponse.json(
          { error: "Subfolder not found in this trip." },
          { status: 404 }
        );
      }
    }

    const files = form
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Please attach at least one photo or video." },
        { status: 400 }
      );
    }

    const uploaded = [];
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const item = await finalizeIngestedOriginalFile({
        familyId: user.family_id,
        tripId,
        folderId,
        uploadedBy: user.id,
        originalFilename: file.name,
        providedMimeType: file.type,
        caption,
        description,
        locationName,
        sourceBuffer: buffer,
      });
      uploaded.push(item);
    }

    return NextResponse.json({ items: uploaded }, { status: 201 });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to upload memory.",
      },
      { status: 400 }
    );
  }
}
