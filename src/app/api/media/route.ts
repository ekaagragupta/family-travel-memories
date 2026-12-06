import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { listMedia } from "@/lib/queries";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const tripId = searchParams.get("tripId") || undefined;
  const folderIdParam = searchParams.get("folderId");
  const folderId =
    folderIdParam === "__unfiled__"
      ? null
      : folderIdParam || undefined;
  const onlyFavourites = searchParams.get("favourites") === "true";
  const onlyDeleted = searchParams.get("deleted") === "true";
  const uploaderId = searchParams.get("uploaderId") || undefined;
  const mediaTypeParam = searchParams.get("mediaType");
  const mediaType =
    mediaTypeParam === "image" || mediaTypeParam === "video"
      ? mediaTypeParam
      : undefined;
  const search = searchParams.get("search") || undefined;
  const limit = Number(searchParams.get("limit") || 200);
  const offset = Number(searchParams.get("offset") || 0);

  const items = await listMedia(user.family_id, user.id, {
    tripId,
    folderId,
    onlyFavourites,
    onlyDeleted,
    uploaderId,
    mediaType,
    search,
    limit,
    offset,
  });

  return NextResponse.json({ items });
}
