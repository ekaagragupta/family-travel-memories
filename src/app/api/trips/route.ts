import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listTrips } from "@/lib/queries";
import type { ItineraryItem, TripThemeColor } from "@/lib/types";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const onlyDeleted = searchParams.get("deleted") === "true";
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const year = searchParams.get("year") || "";
  const onlyFav = searchParams.get("favourites") === "true";

  let trips = await listTrips(user.family_id, { onlyDeleted });

  if (search) {
    trips = trips.filter(
      (t) =>
        t.title.toLowerCase().includes(search) ||
        t.destination.toLowerCase().includes(search) ||
        t.country.toLowerCase().includes(search) ||
        t.city.toLowerCase().includes(search) ||
        t.description.toLowerCase().includes(search) ||
        t.participants.some((p) => p.toLowerCase().includes(search))
    );
  }
  if (year) {
    trips = trips.filter((t) => t.start_date.startsWith(year));
  }
  if (onlyFav) {
    trips = trips.filter((t) => t.is_favourite);
  }

  return NextResponse.json({ trips });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    theme_color?: TripThemeColor;
    starter_folders?: string[];
  };

  const title = (body.title || "").trim();
  const destination = (body.destination || "").trim();
  const startDate = (body.start_date || "").trim();
  const endDate = (body.end_date || startDate).trim();

  if (!title || !destination || !startDate) {
    return NextResponse.json(
      { error: "Trip name, destination, and start date are required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const themeColor: TripThemeColor = ["blush", "sage", "lavender", "sky", "cream"].includes(
    body.theme_color || ""
  )
    ? (body.theme_color as TripThemeColor)
    : "blush";

  await db.prepare(
    `INSERT INTO trips (
      id, family_id, created_by, title, destination, country, city,
      latitude, longitude, start_date, end_date, description,
      itinerary_json, places_visited_json, personal_notes, participants_json,
      theme_color, is_favourite, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    user.family_id,
    user.id,
    title,
    destination,
    (body.country || "").trim(),
    (body.city || "").trim(),
    typeof body.latitude === "number" ? body.latitude : null,
    typeof body.longitude === "number" ? body.longitude : null,
    startDate,
    endDate,
    (body.description || "").trim(),
    JSON.stringify(body.itinerary || []),
    JSON.stringify(body.places_visited || []),
    (body.personal_notes || "").trim(),
    JSON.stringify(body.participants || [user.display_name]),
    themeColor,
    now,
    now
  );

  // Create any starter subfolders requested (e.g., "Day 1 – Arrival")
  const starterFolders = (body.starter_folders || [])
    .map((f) => f.trim())
    .filter(Boolean);
  for (const [idx, folderName] of starterFolders.entries()) {
    await db.prepare(
      `INSERT INTO folders (id, trip_id, family_id, created_by, name, description, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, '', ?, ?)`
    ).run(crypto.randomUUID(), id, user.family_id, user.id, folderName, idx, now);
  }

  return NextResponse.json({ id }, { status: 201 });
}
