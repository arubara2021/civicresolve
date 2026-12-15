"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type AnyMap = any;

interface LeafletViewProps {
  lat: number;
  lng: number;
  /** Draw the asset radius circle in metres. */
  radiusM?: number;
  zoom?: number;
  /** When true the map accepts clicks and reports coordinates back. */
  interactive?: boolean;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
  classNameMap?: string;
}

/**
 * Leaflet is imported entirely inside an effect so the module never touches the
 * server bundle. Combined with `ssr: false` on the wrapper this removes any
 * possibility of an SSR / hydration mismatch from the map.
 */
export function LeafletView({
  lat,
  lng,
  radiusM,
  zoom = 16,
  interactive = false,
  onPick,
  className,
  classNameMap,
}: LeafletViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<AnyMap>(null);
  const markerRef = useRef<AnyMap>(null);
  const circleRef = useRef<AnyMap>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    let disposed = false;
    let map: AnyMap = null;

    (async () => {
      const mod = (await import("leaflet")) as AnyMap;
      const L: AnyMap = mod?.default ?? mod;
      await import("leaflet/dist/leaflet.css");
      if (disposed || !containerRef.current || mapRef.current) return;

      map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom,
        zoomControl: interactive,
        attributionControl: true,
        scrollWheelZoom: interactive,
        dragging: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        keyboard: interactive,
      });
      mapRef.current = map;

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);

      const icon = L.divIcon({
        className: "",
        html: '<div class="civic-map-pin"></div>',
        iconSize: [24, 30],
        iconAnchor: [12, 30],
      });

      markerRef.current = L.marker([lat, lng], { icon, interactive: false }).addTo(map);

      if (radiusM && radiusM > 0) {
        circleRef.current = L.circle([lat, lng], {
          radius: radiusM,
          color: "#1D4ED8",
          weight: 1,
          fillColor: "#1D4ED8",
          fillOpacity: 0.06,
          dashArray: "4 4",
          interactive: false,
        }).addTo(map);
      }

      if (interactive && onPickRef.current) {
        map.on("click", (e: AnyMap) => {
          const { lat: nlat, lng: nlng } = e.latlng;
          onPickRef.current?.(Number(nlat.toFixed(6)), Number(nlng.toFixed(6)));
        });
      }

      // Leaflet measures the container after layout; give it a tick.
      setTimeout(() => map?.invalidateSize(), 60);
    })().catch(() => {
      /* Tiles or library unavailable — the container degrades to a flat surface. */
    });

    return () => {
      disposed = true;
      try {
        map?.remove();
      } catch {
        /* already removed */
      }
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // Mount once; prop changes are handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      map.setView([lat, lng], map.getZoom(), { animate: true });
      markerRef.current?.setLatLng([lat, lng]);
      if (circleRef.current) circleRef.current.setLatLng([lat, lng]);
    } catch {
      /* map not ready */
    }
  }, [lat, lng]);

  return (
    <div className={cn("relative overflow-hidden rounded-lg border border-[#E2E8F0]", className)}>
      <div ref={containerRef} className={cn("h-full w-full", classNameMap)} />
    </div>
  );
}
