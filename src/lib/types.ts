export type UserRole = "admin" | "member";
export type TripThemeColor = "blush" | "sage" | "lavender" | "sky" | "cream";
export type MediaType = "image" | "video";
export type ReactionEmoji = "❤️" | "😂" | "🥹" | "😍";

export interface Family {
  id: string;
  name: string;
  created_by: string | null;
  created_at: string;
}

export interface UserProfile {
  id: string;
  family_id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  bio: string;
  favorite_destination: string;
  created_at: string;
  upload_count?: number;
  storage_bytes?: number;
}

export interface Invitation {
  id: string;
  family_id: string;
  email: string;
  role: UserRole;
  token: string;
  invited_by: string | null;
  invited_by_name?: string;
  accepted_by: string | null;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
}

export interface ItineraryItem {
  day: string;
  title: string;
  notes: string;
}

export interface Trip {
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
  itinerary: ItineraryItem[];
  places_visited: string[];
  personal_notes: string;
  participants: string[];
  cover_media_id: string | null;
  cover_preview_url?: string | null;
  theme_color: TripThemeColor;
  is_favourite: boolean;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
  updated_at: string;
  photo_count?: number;
  video_count?: number;
  media_count?: number;
  total_size?: number;
}

export interface Folder {
  id: string;
  trip_id: string;
  family_id: string;
  created_by: string | null;
  name: string;
  description: string;
  sort_order: number;
  created_at: string;
  media_count?: number;
}

export interface MediaReactionSummary {
  emoji: ReactionEmoji;
  count: number;
  reacted_by_me: boolean;
  users: { id: string; display_name: string }[];
}

export interface MediaComment {
  id: string;
  media_id: string;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  content: string;
  created_at: string;
}

export interface MediaItem {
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
  media_type: MediaType;
  original_filename: string;
  mime_type: string;
  file_size: number;
  sha256: string;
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
  exif: Record<string, unknown>;
  is_favourite: boolean;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
  preview_url: string;
  original_url: string;
  download_url: string;
  reactions?: MediaReactionSummary[];
  comments?: MediaComment[];
  comment_count?: number;
}

export interface DashboardStats {
  total_trips: number;
  total_photos: number;
  total_videos: number;
  total_media: number;
  total_destinations: number;
  countries_count: number;
  cities_count: number;
  total_storage_bytes: number;
  top_destinations: { destination: string; count: number }[];
}
