"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const LeafletView = dynamic(
  () => import("./leaflet-view").then((m) => m.LeafletView),
  {
    ssr: false,
    loading: () => <Skeleton className="h-full w-full rounded-none" />,
  }
);

interface MapPickerProps {
  lat: number;
  lng: number;
  onPick: (lat: number, lng: number) => void;
  radiusM?: number;
  zoom?: number;
  className?: string;
}

/** Click-to-place pin picker used by the citizen report intake form. */
export function MapPicker({ lat, lng, onPick, radiusM, zoom = 16, className }: MapPickerProps) {
  return (
    <LeafletView
      lat={lat}
      lng={lng}
      zoom={zoom}
      interactive
      onPick={onPick}
      radiusM={radiusM}
      className={className}
      classNameMap="h-[300px] cursor-crosshair"
    />
  );
}
