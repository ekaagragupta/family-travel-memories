"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TRIP_THEMES, formatDateRange } from "@/lib/format";
import type { Trip } from "@/lib/types";

interface TravelMapClientProps {
  trips: Trip[];
  selectedTripId?: string | null;
  onSelectTrip?: (tripId: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function TravelMapClient({
  trips,
  selectedTripId,
  onSelectTrip,
}: TravelMapClientProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [24, 25],
      zoom: 2,
      minZoom: 2,
      scrollWheelZoom: true,
    });

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
        maxZoom: 18,
      }
    ).addTo(map);

    mapRef.current = map;
    const markers = markersRef.current;

    return () => {
      map.remove();
      mapRef.current = null;
      markers.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();

    const pinned = trips.filter(
      (t) =>
        typeof t.latitude === "number" &&
        typeof t.longitude === "number" &&
        !Number.isNaN(t.latitude) &&
        !Number.isNaN(t.longitude)
    );

    const bounds: L.LatLngExpression[] = [];

    for (const trip of pinned) {
      const lat = trip.latitude!;
      const lng = trip.longitude!;
      bounds.push([lat, lng]);

      const theme = TRIP_THEMES[trip.theme_color] || TRIP_THEMES.blush;

      const icon = L.divIcon({
        className: "custom-travel-pin",
        iconSize: [34, 42],
        iconAnchor: [17, 42],
        popupAnchor: [0, -38],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="width:32px;height:32px;border-radius:9999px;background:${theme.dot};border:3px solid #ffffff;box-shadow:0 4px 12px rgba(45,36,32,0.28);display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;">
              ✈
            </div>
            <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #ffffff;margin-top:-2px;"></div>
          </div>
        `,
      });

      const coverImg = trip.cover_preview_url
        ? `<img src="${escapeHtml(trip.cover_preview_url)}" alt="${escapeHtml(
            trip.title
          )}" style="width:100%;height:110px;object-fit:cover;border-radius:12px;margin-bottom:8px;" />`
        : `<div style="width:100%;height:70px;border-radius:12px;background:#FAF5EE;display:flex;align-items:center;justify-content:center;margin-bottom:8px;color:#8C7B72;font-size:12px;">📷 ${trip.media_count ?? 0} memories</div>`;

      const popupHtml = `
        <div style="width:220px;font-family:var(--font-sans),sans-serif;padding:4px;">
          ${coverImg}
          <div style="font-size:11px;font-weight:700;color:#B85466;margin-bottom:2px;">📍 ${escapeHtml(
            trip.destination
          )}</div>
          <div style="font-size:14px;font-weight:700;color:#2D2420;margin-bottom:4px;">${escapeHtml(
            trip.title
          )}</div>
          <div style="font-size:11px;color:#8C7B72;margin-bottom:10px;">
            ${escapeHtml(formatDateRange(trip.start_date, trip.end_date))} · ${
        trip.media_count ?? 0
      } memories
          </div>
          <a href="/trips/${escapeHtml(
            trip.id
          )}" style="display:block;text-align:center;background:#D97A88;color:#ffffff;font-size:12px;font-weight:600;padding:7px 12px;border-radius:10px;text-decoration:none;">
            Open Trip Album →
          </a>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon }).addTo(map);
      marker.bindPopup(popupHtml);
      marker.on("click", () => {
        onSelectTrip?.(trip.id);
      });
      markersRef.current.set(trip.id, marker);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 7);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50], maxZoom: 10 });
    }
  }, [trips, onSelectTrip]);

  useEffect(() => {
    if (!selectedTripId || !mapRef.current) return;
    const marker = markersRef.current.get(selectedTripId);
    if (marker) {
      mapRef.current.setView(marker.getLatLng(), 8, { animate: true });
      marker.openPopup();
    }
  }, [selectedTripId]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[520px] sm:h-[600px] rounded-[26px] border border-[#EADFD3] overflow-hidden scrapbook-shadow z-10"
    />
  );
}
