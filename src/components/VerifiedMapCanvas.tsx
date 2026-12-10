"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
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

interface PriorityMarkerStyle {
  hex: string;
  glow: string;
  pulse: boolean;
  badgeClass: string;
}

const PRIORITY_MARKER_STYLE: Record<PriorityLevel, PriorityMarkerStyle> = {
  Critical: {
    hex: "#EF4444",
    glow: "0 0 14px rgba(239, 68, 68, 0.95), 0 0 28px rgba(239, 68, 68, 0.5)",
    pulse: true,
    badgeClass: "border-red-500/40 bg-red-500/20 text-red-300",
  },
  High: {
    hex: "#F97316",
    glow: "0 0 12px rgba(249, 115, 22, 0.9), 0 0 22px rgba(249, 115, 22, 0.4)",
    pulse: true,
    badgeClass: "border-orange-500/40 bg-orange-500/20 text-orange-300",
  },
  Medium: {
    hex: "#3B82F6",
    glow: "0 0 12px rgba(59, 130, 246, 0.85), 0 0 20px rgba(59, 130, 246, 0.35)",
    pulse: false,
    badgeClass: "border-blue-500/40 bg-blue-500/20 text-blue-300",
  },
  Low: {
    hex: "#3B82F6",
    glow: "0 0 10px rgba(59, 130, 246, 0.75)",
    pulse: false,
    badgeClass: "border-blue-500/35 bg-blue-500/15 text-blue-200",
  },
};

function createRadarDivIcon(priority: PriorityLevel): L.DivIcon {
  const style = PRIORITY_MARKER_STYLE[priority];
  const pulseLayer = style.pulse
    ? `<span class="radar-pulse" style="background-color:${style.hex}55;"></span>`
    : `<span style="position:absolute;inset:3px;border-radius:9999px;background-color:${style.hex}33;"></span>`;

  return L.divIcon({
    className: "radar-marker-wrapper",
    html: `
      <div class="radar-marker" aria-hidden="true">
        ${pulseLayer}
        <span class="radar-core" style="background-color:${style.hex};box-shadow:${style.glow};"></span>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function TacticalMapController({ pins }: { pins: MappedPin[] }) {
  const map = useMap();
  const prevCountRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    const handleResize = () => map.invalidateSize();
    window.addEventListener("resize", handleResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", handleResize);
    };
  }, [map]);

  useEffect(() => {
    if (pins.length > prevCountRef.current && pins.length > 0) {
      const latest = pins[pins.length - 1];
      map.flyTo([latest.lat, latest.lng], Math.max(map.getZoom(), 10), {
        duration: 0.75,
      });
    }
    prevCountRef.current = pins.length;
  }, [map, pins]);

  return null;
}

/**
 * Client-only Leaflet map canvas rendering dark-styled OpenStreetMap tiles
 * and glowing priority markers for operator-confirmed incidents.
 *
 * @param props - Map center coordinates and resolved {@link MappedPin} list.
 * @returns Interactive Leaflet `MapContainer` element.
 */
export default function VerifiedMapCanvas({
  center,
  pins,
}: VerifiedMapCanvasProps) {
  const iconsByPriority = useMemo(
    () => ({
      Critical: createRadarDivIcon("Critical"),
      High: createRadarDivIcon("High"),
      Medium: createRadarDivIcon("Medium"),
      Low: createRadarDivIcon("Low"),
    }),
    []
  );

  return (
    <MapContainer
      center={center}
      zoom={9}
      scrollWheelZoom={true}
      className="z-0 h-full min-h-[380px] w-full rounded-lg border border-slate-800/80"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />

      <TacticalMapController pins={pins} />

      {pins.map(({ card, lat, lng, matchedPlace }) => {
        const markerStyle = PRIORITY_MARKER_STYLE[card.priority];
        return (
          <Marker
            key={card.id}
            position={[lat, lng]}
            icon={iconsByPriority[card.priority]}
          >
            <Popup>
              <div className="min-w-[230px] text-xs text-slate-200">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${markerStyle.badgeClass}`}
                  >
                    {card.priority}
                  </span>
                  <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    VERIFIED • {matchedPlace}
                  </span>
                </div>
                <p className="font-semibold text-white">{card.location}</p>
                <p className="mt-1 leading-relaxed text-slate-300">
                  {card.sanitized_message}
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-slate-800 pt-1.5 font-mono text-[10px] text-slate-400">
                  <span>HEADCOUNT: {card.people_count ?? "UNKNOWN"}</span>
                  <span>REPORTS: ×{card.report_count}</span>
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
