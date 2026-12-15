"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const LeafletView = dynamic(() => import("./leaflet-view").then((m) => m.LeafletView), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

interface MiniMapProps {
  lat: number;
  lng: number;
  radiusM?: number;
  zoom?: number;
  className?: string;
}

/** Read-only asset locator with the recorded radius overlaid. */
export function MiniMap({ lat, lng, radiusM, zoom = 17, className }: MiniMapProps) {
  return (
    <LeafletView
      lat={lat}
      lng={lng}
      zoom={zoom}
      radiusM={radiusM}
      className={className}
      classNameMap="h-[180px]"
    />
  );
}
