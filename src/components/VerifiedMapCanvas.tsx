"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import type { PriorityLevel } from "@/agents/types";
import type { ControlRoomCard } from "./types";

export interface MappedPin {
  card: ControlRoomCard;
  lat: number;
  lng: number;
  matchedPlace: string;
}

interface VerifiedMapCanvasProps {
  center: [number, number];
  pins: MappedPin[];
}

const PRIORITY_COLOR: Record<PriorityLevel, string> = {
  Critical: "#dc2626",
  High: "#f97316",
  Medium: "#f59e0b",
  Low: "#38bdf8",
};

export default function VerifiedMapCanvas({
  center,
  pins,
}: VerifiedMapCanvasProps) {
  return (
    <MapContainer
      center={center}
      zoom={9}
      scrollWheelZoom={true}
      className="h-[360px] w-full rounded-lg border border-slate-800 z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {pins.map(({ card, lat, lng, matchedPlace }) => {
        const color = PRIORITY_COLOR[card.priority];
        return (
          <CircleMarker
            key={card.id}
            center={[lat, lng]}
            radius={card.priority === "Critical" ? 11 : 9}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: color,
              fillOpacity: 0.9,
            }}
          >
            <Popup>
              <div className="min-w-[200px] text-xs text-slate-900">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-bold uppercase text-red-700">
                    {card.priority}
                  </span>
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Verified ({matchedPlace})
                  </span>
                </div>
                <p className="font-semibold text-slate-900">
                  {card.location}
                </p>
                <p className="mt-1 text-slate-700">{card.sanitized_message}</p>
                <div className="mt-1.5 text-[11px] text-slate-600">
                  People: {card.people_count ?? "Unknown"} | Reports:{" "}
                  {card.report_count}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
