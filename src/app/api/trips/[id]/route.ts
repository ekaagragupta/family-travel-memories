import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getTripById, listFoldersForTrip, listMedia } from "@/lib/queries";
import { removeStoredMediaFiles } from "@/lib/storage";
import type { ItineraryItem, TripThemeColor } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const trip = await getTripById(id, user.family_id);
  if (!trip) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }
  const [folders, media] = await Promise.all([
    listFoldersForTrip(id, user.family_id),
    listMedia(user.family_id, user.id, { tripId: id, limit: 1000 }),
  ]);
  return NextResponse.json({ trip, folders, media });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const trip = await getTripById(id, user.family_id);
  if (!trip) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  const body = (await request.json()) as {
    title?: string;
    destination?: string;
    country?: string;
    city?: string;
    latitude?: number | null;
    longitude?: number | null;
    start_date?: string;
    end_date?: string;
    description?: string;
    itinerary?: ItineraryItem[];
    places_visited?: string[];
    personal_notes?: string;
    participants?: string[];
    cover_media_id?: string | null;
    theme_color?: TripThemeColor;
    is_favourite?: boolean;
    restore?: boolean;
  };

  const db = getDb();
  const now = new Date().toISOString();

  if (body.restore) {
    if (user.role !== "admin" && trip.deleted_by !== user.id) {
      return NextResponse.json(
        { error: "Only family admins can restore deleted trips." },
        { status: 403 }
      );
    }
    await db.prepare(
      `UPDATE trips SET deleted_at = NULL, deleted_by = NULL, updated_at = ? WHERE id = ? AND family_id = ?`
    ).run(now, id, user.family_id);
    return NextResponse.json({ trip: await getTripById(id, user.family_id) });
  }

  const themeColor: TripThemeColor =
    body.theme_color &&
    ["blush", "sage", "lavender", "sky", "cream"].includes(body.theme_color)
      ? body.theme_color
      : trip.theme_color;

  await db.prepare(
    `UPDATE trips SET
      title = ?,
      destination = ?,
      country = ?,
      city = ?,
      latitude = ?,
      longitude = ?,
      start_date = ?,
      end_date = ?,
      description = ?,
      itinerary_json = ?,
      places_visited_json = ?,
      personal_notes = ?,
      participants_json = ?,
      cover_media_id = ?,
      theme_color = ?,
      is_favourite = ?,
      updated_at = ?
    WHERE id = ? AND family_id = ?`
  ).run(
    body.title !== undefined ? body.title.trim() : trip.title,
    body.destination !== undefined ? body.destination.trim() : trip.destination,
    body.country !== undefined ? body.country.trim() : trip.country,
    body.city !== undefined ? body.city.trim() : trip.city,
    body.latitude !== undefined ? body.latitude : trip.latitude,
    body.longitude !== undefined ? body.longitude : trip.longitude,
    body.start_date !== undefined ? body.start_date : trip.start_date,
    body.end_date !== undefined ? body.end_date : trip.end_date,
    body.description !== undefined ? body.description : trip.description,
    JSON.stringify(body.itinerary !== undefined ? body.itinerary : trip.itinerary),
    JSON.stringify(
      body.places_visited !== undefined ? body.places_visited : trip.places_visited
    ),
    body.personal_notes !== undefined ? body.personal_notes : trip.personal_notes,
    JSON.stringify(
      body.participants !== undefined ? body.participants : trip.participants
    ),
    body.cover_media_id !== undefined ? body.cover_media_id : trip.cover_media_id,
    themeColor,
    body.is_favourite !== undefined
      ? body.is_favourite
        ? 1
        : 0
      : trip.is_favourite
        ? 1
        : 0,
    now,
    id,
    user.family_id
  );

  return NextResponse.json({ trip: await getTripById(id, user.family_id) });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Only family admins can delete trips." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  const trip = await getTripById(id, user.family_id);
  if (!trip) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const permanent = searchParams.get("permanent") === "true";
  const db = getDb();

  if (!permanent) {
    const now = new Date().toISOString();
    await db.prepare(
      `UPDATE trips SET deleted_at = ?, deleted_by = ?, updated_at = ? WHERE id = ? AND family_id = ?`
    ).run(now, user.id, now, id, user.family_id);
    return NextResponse.json({ ok: true, softDeleted: true });
  }

  // Permanent delete: remove all original and preview files from object storage first
  const mediaRows = (await db
    .prepare(
      `SELECT original_storage_path, preview_storage_path FROM media WHERE trip_id = ? AND family_id = ?`
    )
    .all(id, user.family_id)) as unknown as Array<{
    original_storage_path: string;
    preview_storage_path: string | null;
  }>;

  for (const m of mediaRows) {
    await removeStoredMediaFiles(m.original_storage_path, m.preview_storage_path);
  }

  await db.prepare(`DELETE FROM trips WHERE id = ? AND family_id = ?`).run(
    id,
    user.family_id
  );
  return NextResponse.json({ ok: true, permanent: true });
}
