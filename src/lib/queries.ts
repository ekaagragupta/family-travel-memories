import { createSignedFileUrls } from "./auth";
import { getDb, toPlainRow, toPlainRows } from "./db";
import type {
  DashboardStats,
  Family,
  Folder,
  Invitation,
  ItineraryItem,
  MediaComment,
  MediaItem,
  MediaReactionSummary,
  ReactionEmoji,
  Trip,
  TripThemeColor,
  UserProfile,
} from "./types";

const REACTION_EMOJIS: ReactionEmoji[] = ["❤️", "😂", "🥹", "😍"];

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getFamilyById(familyId: string): Promise<Family | null> {
  const db = getDb();
  const row = (await db
    .prepare(`SELECT id, name, created_by, created_at FROM families WHERE id = ?`)
    .get(familyId)) as Family | undefined;
  return toPlainRow(row) ?? null;
}

export async function listFamilyMembers(
  familyId: string
): Promise<UserProfile[]> {
  const db = getDb();
  const rows = (await db
    .prepare(
      `SELECT u.id, u.family_id, u.email, u.display_name, u.avatar_url, u.role, u.bio, u.favorite_destination, u.created_at,
        (SELECT COUNT(*) FROM media m WHERE m.uploaded_by = u.id AND m.deleted_at IS NULL) AS upload_count,
        (SELECT COALESCE(SUM(m.file_size), 0) FROM media m WHERE m.uploaded_by = u.id AND m.deleted_at IS NULL) AS storage_bytes
       FROM users u
       WHERE u.family_id = ?
       ORDER BY CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END, u.created_at ASC`
    )
    .all(familyId)) as unknown as UserProfile[];
  return toPlainRows(rows);
}

export async function listInvitations(
  familyId: string
): Promise<Invitation[]> {
  const db = getDb();
  const rows = (await db
    .prepare(
      `SELECT i.*, u.display_name AS invited_by_name
       FROM invitations i
       LEFT JOIN users u ON u.id = i.invited_by
       WHERE i.family_id = ?
       ORDER BY i.created_at DESC`
    )
    .all(familyId)) as unknown as Invitation[];
  return toPlainRows(rows);
}

interface RawTripRow {
  id: string;
  family_id: string;
  created_by: string | null;
  title: string;
  destination: string;
  country: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  start_date: string;
  end_date: string;
  description: string;
  itinerary_json: string;
  places_visited_json: string;
  personal_notes: string;
  participants_json: string;
  cover_media_id: string | null;
  theme_color: TripThemeColor;
  is_favourite: number;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
  updated_at: string;
  photo_count: number;
  video_count: number;
  media_count: number;
  total_size: number;
  fallback_cover_id: string | null;
}

function mapTripRow(row: RawTripRow): Trip {
  const effectiveCoverId = row.cover_media_id || row.fallback_cover_id;
  const coverUrls = effectiveCoverId
    ? createSignedFileUrls(effectiveCoverId, row.family_id)
    : null;

  return {
    id: row.id,
    family_id: row.family_id,
    created_by: row.created_by,
    title: row.title,
    destination: row.destination,
    country: row.country,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    start_date: row.start_date,
    end_date: row.end_date,
    description: row.description,
    itinerary: safeJsonParse<ItineraryItem[]>(row.itinerary_json, []),
    places_visited: safeJsonParse<string[]>(row.places_visited_json, []),
    personal_notes: row.personal_notes,
    participants: safeJsonParse<string[]>(row.participants_json, []),
    cover_media_id: row.cover_media_id,
    cover_preview_url: coverUrls ? coverUrls.preview_url : null,
    theme_color: row.theme_color,
    is_favourite: Boolean(row.is_favourite),
    deleted_at: row.deleted_at,
    deleted_by: row.deleted_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    photo_count: Number(row.photo_count || 0),
    video_count: Number(row.video_count || 0),
    media_count: Number(row.media_count || 0),
    total_size: Number(row.total_size || 0),
  };
}

export async function listTrips(
  familyId: string,
  options?: { includeDeleted?: boolean; onlyDeleted?: boolean }
): Promise<Trip[]> {
  const db = getDb();
  let whereClause = "t.family_id = ?";
  if (options?.onlyDeleted) {
    whereClause += " AND t.deleted_at IS NOT NULL";
  } else if (!options?.includeDeleted) {
    whereClause += " AND t.deleted_at IS NULL";
  }

  const rows = (await db
    .prepare(
      `SELECT t.*,
        (SELECT COUNT(*) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL AND m.media_type = 'image') AS photo_count,
        (SELECT COUNT(*) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL AND m.media_type = 'video') AS video_count,
        (SELECT COUNT(*) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL) AS media_count,
        (SELECT COALESCE(SUM(m.file_size), 0) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL) AS total_size,
        (SELECT m.id FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL ORDER BY m.is_favourite DESC, m.created_at ASC LIMIT 1) AS fallback_cover_id
       FROM trips t
       WHERE ${whereClause}
       ORDER BY t.start_date DESC, t.created_at DESC`
    )
    .all(familyId)) as unknown as RawTripRow[];

  return rows.map(mapTripRow);
}

export async function getTripById(
  tripId: string,
  familyId: string
): Promise<Trip | null> {
  const db = getDb();
  const row = (await db
    .prepare(
      `SELECT t.*,
        (SELECT COUNT(*) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL AND m.media_type = 'image') AS photo_count,
        (SELECT COUNT(*) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL AND m.media_type = 'video') AS video_count,
        (SELECT COUNT(*) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL) AS media_count,
        (SELECT COALESCE(SUM(m.file_size), 0) FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL) AS total_size,
        (SELECT m.id FROM media m WHERE m.trip_id = t.id AND m.deleted_at IS NULL ORDER BY m.is_favourite DESC, m.created_at ASC LIMIT 1) AS fallback_cover_id
       FROM trips t
       WHERE t.id = ? AND t.family_id = ?`
    )
    .get(tripId, familyId)) as unknown as RawTripRow | undefined;

  return row ? mapTripRow(row) : null;
}

export async function listFoldersForTrip(
  tripId: string,
  familyId: string
): Promise<Folder[]> {
  const db = getDb();
  const rows = (await db
    .prepare(
      `SELECT f.*,
        (SELECT COUNT(*) FROM media m WHERE m.folder_id = f.id AND m.deleted_at IS NULL) AS media_count
       FROM folders f
       WHERE f.trip_id = ? AND f.family_id = ?
       ORDER BY f.sort_order ASC, f.created_at ASC`
    )
    .all(tripId, familyId)) as unknown as Folder[];
  return toPlainRows(rows);
}

interface RawMediaRow {
  id: string;
  family_id: string;
  trip_id: string;
  trip_title?: string;
  trip_destination?: string;
  folder_id: string | null;
  folder_name?: string | null;
  uploaded_by: string;
  uploader_name?: string;
  uploader_avatar?: string | null;
  media_type: "image" | "video";
  original_filename: string;
  mime_type: string;
  file_size: number;
  sha256: string;
  original_storage_path: string;
  preview_storage_path: string | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  fps: string | null;
  codec: string | null;
  caption: string;
  description: string;
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  taken_at: string | null;
  exif_json: string;
  is_favourite: number;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
}

export async function enrichMediaRows(
  rows: RawMediaRow[],
  currentUserId: string
): Promise<MediaItem[]> {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => "?").join(",");

  const reactionRows = toPlainRows(
    (await db
      .prepare(
        `SELECT r.media_id, r.emoji, r.user_id, u.display_name
         FROM reactions r
         JOIN users u ON u.id = r.user_id
         WHERE r.media_id IN (${placeholders})`
      )
      .all(...ids)) as unknown as Array<{
      media_id: string;
      emoji: ReactionEmoji;
      user_id: string;
      display_name: string;
    }>
  );

  const commentRows = toPlainRows(
    (await db
      .prepare(
        `SELECT c.id, c.media_id, c.user_id, u.display_name AS user_name, u.avatar_url AS user_avatar, c.content, c.created_at
         FROM comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.media_id IN (${placeholders})
         ORDER BY c.created_at ASC`
      )
      .all(...ids)) as unknown as MediaComment[]
  );

  const reactionsByMedia = new Map<string, typeof reactionRows>();
  for (const rr of reactionRows) {
    const arr = reactionsByMedia.get(rr.media_id) ?? [];
    arr.push(rr);
    reactionsByMedia.set(rr.media_id, arr);
  }

  const commentsByMedia = new Map<string, MediaComment[]>();
  for (const cr of commentRows) {
    const arr = commentsByMedia.get(cr.media_id) ?? [];
    arr.push(cr);
    commentsByMedia.set(cr.media_id, arr);
  }

  return rows.map((row) => {
    const urls = createSignedFileUrls(row.id, row.family_id);
    const mReactions = reactionsByMedia.get(row.id) ?? [];
    const reactions: MediaReactionSummary[] = REACTION_EMOJIS.map((emoji) => {
      const matches = mReactions.filter((r) => r.emoji === emoji);
      return {
        emoji,
        count: matches.length,
        reacted_by_me: matches.some((r) => r.user_id === currentUserId),
        users: matches.map((r) => ({ id: r.user_id, display_name: r.display_name })),
      };
    });
    const comments = commentsByMedia.get(row.id) ?? [];

    return {
      id: row.id,
      family_id: row.family_id,
      trip_id: row.trip_id,
      trip_title: row.trip_title,
      trip_destination: row.trip_destination,
      folder_id: row.folder_id,
      folder_name: row.folder_name,
      uploaded_by: row.uploaded_by,
      uploader_name: row.uploader_name,
      uploader_avatar: row.uploader_avatar,
      media_type: row.media_type,
      original_filename: row.original_filename,
      mime_type: row.mime_type,
      file_size: Number(row.file_size),
      sha256: row.sha256,
      width: row.width,
      height: row.height,
      duration_seconds: row.duration_seconds,
      fps: row.fps,
      codec: row.codec,
      caption: row.caption,
      description: row.description,
      location_name: row.location_name,
      latitude: row.latitude,
      longitude: row.longitude,
      taken_at: row.taken_at,
      exif: safeJsonParse<Record<string, unknown>>(row.exif_json, {}),
      is_favourite: Boolean(row.is_favourite),
      deleted_at: row.deleted_at,
      deleted_by: row.deleted_by,
      created_at: row.created_at,
      preview_url: urls.preview_url,
      original_url: urls.original_url,
      download_url: urls.download_url,
      reactions,
      comments,
      comment_count: comments.length,
    };
  });
}

export async function listMedia(
  familyId: string,
  currentUserId: string,
  filters?: {
    tripId?: string;
    folderId?: string | null;
    onlyFavourites?: boolean;
    onlyDeleted?: boolean;
    uploaderId?: string;
    mediaType?: "image" | "video";
    search?: string;
    limit?: number;
    offset?: number;
  }
): Promise<MediaItem[]> {
  const db = getDb();
  const conditions: string[] = ["m.family_id = ?"];
  const params: (string | number)[] = [familyId];

  if (filters?.onlyDeleted) {
    conditions.push("m.deleted_at IS NOT NULL");
  } else {
    conditions.push("m.deleted_at IS NULL");
    conditions.push("t.deleted_at IS NULL");
  }

  if (filters?.tripId) {
    conditions.push("m.trip_id = ?");
    params.push(filters.tripId);
  }

  if (filters?.folderId === null) {
    conditions.push("m.folder_id IS NULL");
  } else if (filters?.folderId) {
    conditions.push("m.folder_id = ?");
    params.push(filters.folderId);
  }

  if (filters?.onlyFavourites) {
    conditions.push("m.is_favourite = 1");
  }

  if (filters?.uploaderId) {
    conditions.push("m.uploaded_by = ?");
    params.push(filters.uploaderId);
  }

  if (filters?.mediaType) {
    conditions.push("m.media_type = ?");
    params.push(filters.mediaType);
  }

  if (filters?.search && filters.search.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    conditions.push(
      "(LOWER(m.caption) LIKE ? OR LOWER(m.description) LIKE ? OR LOWER(m.location_name) LIKE ? OR LOWER(m.original_filename) LIKE ? OR LOWER(t.title) LIKE ? OR LOWER(t.destination) LIKE ?)"
    );
    params.push(q, q, q, q, q, q);
  }

  const limit = filters?.limit ?? 500;
  const offset = filters?.offset ?? 0;
  params.push(limit, offset);

  const rows = (await db
    .prepare(
      `SELECT m.*,
        t.title AS trip_title,
        t.destination AS trip_destination,
        f.name AS folder_name,
        u.display_name AS uploader_name,
        u.avatar_url AS uploader_avatar
       FROM media m
       JOIN trips t ON t.id = m.trip_id
       LEFT JOIN folders f ON f.id = m.folder_id
       JOIN users u ON u.id = m.uploaded_by
       WHERE ${conditions.join(" AND ")}
       ORDER BY COALESCE(m.taken_at, m.created_at) DESC, m.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params)) as unknown as RawMediaRow[];

  return enrichMediaRows(rows, currentUserId);
}

export async function getDashboardStats(
  familyId: string
): Promise<DashboardStats> {
  const db = getDb();
  const tripCountRow = (await db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM trips WHERE family_id = ? AND deleted_at IS NULL`
    )
    .get(familyId)) as { cnt: number };

  const mediaStats = (await db
    .prepare(
      `SELECT
        COUNT(*) AS total_media,
        SUM(CASE WHEN m.media_type = 'image' THEN 1 ELSE 0 END) AS total_photos,
        SUM(CASE WHEN m.media_type = 'video' THEN 1 ELSE 0 END) AS total_videos,
        COALESCE(SUM(m.file_size), 0) AS total_storage_bytes
       FROM media m
       JOIN trips t ON t.id = m.trip_id
       WHERE m.family_id = ? AND m.deleted_at IS NULL AND t.deleted_at IS NULL`
    )
    .get(familyId)) as {
    total_media: number;
    total_photos: number | null;
    total_videos: number | null;
    total_storage_bytes: number;
  };

  const destRows = (await db
    .prepare(
      `SELECT destination, country, city
       FROM trips
       WHERE family_id = ? AND deleted_at IS NULL`
    )
    .all(familyId)) as Array<{ destination: string; country: string; city: string }>;

  const destCounts = new Map<string, number>();
  const countries = new Set<string>();
  const cities = new Set<string>();
  const destinations = new Set<string>();

  for (const row of destRows) {
    const dest = row.destination.trim();
    if (dest) {
      destinations.add(dest.toLowerCase());
      destCounts.set(dest, (destCounts.get(dest) ?? 0) + 1);
    }
    if (row.country.trim()) countries.add(row.country.trim().toLowerCase());
    if (row.city.trim()) cities.add(row.city.trim().toLowerCase());
  }

  const topDestinations = Array.from(destCounts.entries())
    .map(([destination, count]) => ({ destination, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    total_trips: Number(tripCountRow?.cnt || 0),
    total_photos: Number(mediaStats?.total_photos || 0),
    total_videos: Number(mediaStats?.total_videos || 0),
    total_media: Number(mediaStats?.total_media || 0),
    total_destinations: destinations.size,
    countries_count: countries.size,
    cities_count: cities.size,
    total_storage_bytes: Number(mediaStats?.total_storage_bytes || 0),
    top_destinations: topDestinations,
  };
}

export async function getMemoryOfTheDay(
  familyId: string,
  currentUserId: string
): Promise<MediaItem | null> {
  const all = await listMedia(familyId, currentUserId, { limit: 200 });
  if (all.length === 0) return null;

  // Prefer older memories or favourite memories, seeded deterministically by today's date
  const todayKey = new Date().toISOString().slice(0, 10);
  let seed = 0;
  for (let i = 0; i < todayKey.length; i++) {
    seed = (seed * 31 + todayKey.charCodeAt(i)) % 1000003;
  }
  return all[seed % all.length];
}
