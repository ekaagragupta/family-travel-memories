# Little World — Family Travel Memories ❤️

A private, warm, scrapbook-inspired full-stack digital family travel diary built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **Framer Motion**, **Leaflet**, **Sharp**, **FFmpeg/FFprobe**, **exifr**, and **Archiver**.

Every photo and video uploaded by your family is stored in **100% untouched original quality** (zero compression, zero resizing, zero format conversion), with separate lightweight preview thumbnails generated for fast gallery browsing.

---

## Key Features

- **Private Family Workspace & Collaboration**:
  - Secure email/password authentication (`scrypt` + HMAC-SHA256 HTTP-only session cookies, or Supabase Auth).
  - Shareable family invitation links (`/invite/[token]`) with Admin and Member roles.
  - Sensible deletion permissions: members can delete their own uploads; admins can delete any file or trip.
  - **Recycle Bin** (`/recycle-bin`) for recovering soft-deleted photos, videos, and trips.
- **Separate Album/Folder for Every Trip**:
  - Dedicated pages (`/trips/[id]`) with cover customization, pastel scrapbook themes, participants, itinerary, places visited, and personal notes.
  - Subfolders inside each trip (e.g., `Day 1 – Beach and Sunset`, `Day 2 – Water Sports`), with rename, move, and folder ZIP download.
- **Original Quality Photo & Video Preservation**:
  - Exact original bytes written to private object storage (`data/storage/originals/` or private Supabase Storage buckets) with SHA-256 verification.
  - Resumable chunked uploads (`2 MB` chunks with retry) for large 4K videos and batches.
  - Full-resolution viewer with zoom/pan for photos and HTTP `206` byte-range streaming video player.
  - Single-file original downloads, multi-select ZIP downloads, and **"Download Entire Trip (.zip)"** in zero-compression STORE mode.
- **Scrapbook & Discovery**:
  - **Memory of the Day**, **Important Travel Dates & Anniversaries**, **Chronological Timeline** (`/timeline`), **Interactive Leaflet Travel Map** (`/map`), **Favourites** (`/favourites`), **Recently Added** (`/recently-added`), **Reactions (`❤️ 😂 🥹 😍`)**, and **Comments**.

---

## Running Locally (Zero External Setup Required)

By default, the app runs out-of-the-box using its built-in **Local SQLite (`data/family-memories.db`) + Private Local Object Storage (`data/storage/`)**:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and create your family travel diary!

---

## Optional: Connecting Supabase PostgreSQL, Auth & Private Storage

To deploy with Supabase cloud database and private buckets:

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Open your Supabase project's **SQL Editor** and execute [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql). This creates all relational tables, Row-Level Security (RLS) policies, and private `family-originals` / `family-previews` storage buckets.
3. Fill in `.env.local`:
   ```env
   STORAGE_PROVIDER=supabase
   AUTH_SECRET=your-long-random-secret
   NEXT_PUBLIC_APP_URL=https://your-domain.com
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```
4. Restart the Next.js server.
# family-travel-memories
