"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { MapPin, ShieldCheck } from "lucide-react";
import type { UiDictionary } from "@/lib/i18n";
import type { ControlRoomCard } from "./types";
import type { MappedPin } from "./VerifiedMapCanvas";

const VerifiedMapCanvas = dynamic(() => import("./VerifiedMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] w-full items-center justify-center rounded-lg border border-slate-800 bg-slate-950 text-xs text-slate-400">
      Loading West Bengal Crisis Map...
    </div>
  ),
});

export const HALDIA_CENTER: [number, number] = [22.0667, 88.0698];

interface PlaceCoord {
  label: string;
  lat: number;
  lng: number;
  aliases: string[];
}

const WEST_BENGAL_COORDS: PlaceCoord[] = [
  {
    label: "Durgachak, Haldia",
    lat: 22.0695,
    lng: 88.1112,
    aliases: ["durgachak"],
  },
  {
    label: "Haldia Dock Complex",
    lat: 22.0185,
    lng: 88.0887,
    aliases: ["haldia dock", "haldia port", "dock complex"],
  },
  {
    label: "Haldia Township",
    lat: 22.0257,
    lng: 88.0622,
    aliases: ["haldia township", "haldia"],
  },
  {
    label: "Sutahata",
    lat: 22.138,
    lng: 88.105,
    aliases: ["sutahata"],
  },
  {
    label: "Mahishadal",
    lat: 22.1774,
    lng: 87.9912,
    aliases: ["mahishadal"],
  },
  {
    label: "Nandigram",
    lat: 22.0053,
    lng: 87.9892,
    aliases: ["nandigram"],
  },
  {
    label: "Sector V, Salt Lake",
    lat: 22.5735,
    lng: 88.4331,
    aliases: ["sector v", "sector 5"],
  },
  {
    label: "Sector 4, Salt Lake",
    lat: 22.5675,
    lng: 88.4125,
    aliases: ["sector 4"],
  },
  {
    label: "Salt Lake, Kolkata",
    lat: 22.5867,
    lng: 88.4171,
    aliases: ["salt lake", "bidhannagar"],
  },
  {
    label: "Ballygunge, Kolkata",
    lat: 22.528,
    lng: 88.3659,
    aliases: ["ballygunge"],
  },
  {
    label: "Park Circus, Kolkata",
    lat: 22.5431,
    lng: 88.3652,
    aliases: ["park circus"],
  },
  {
    label: "Howrah Station",
    lat: 22.5839,
    lng: 88.3426,
    aliases: ["howrah"],
  },
  {
    label: "Jadavpur, Kolkata",
    lat: 22.4989,
    lng: 88.3697,
    aliases: ["jadavpur"],
  },
  {
    label: "New Town, Kolkata",
    lat: 22.5922,
    lng: 88.4847,
    aliases: ["new town", "rajarhat"],
  },
  {
    label: "Kolkata",
    lat: 22.5726,
    lng: 88.3639,
    aliases: ["kolkata", "calcutta"],
  },
  {
    label: "Medinipur College Road",
    lat: 22.431,
    lng: 87.315,
    aliases: ["college road"],
  },
  {
    label: "Medinipur Station",
    lat: 22.4215,
    lng: 87.326,
    aliases: ["medinipur station", "midnapore station"],
  },
  {
    label: "Medinipur",
    lat: 22.4257,
    lng: 87.3199,
    aliases: ["medinipur", "midnapore", "paschim medinipur"],
  },
  {
    label: "Kharagpur",
    lat: 22.346,
    lng: 87.232,
    aliases: ["kharagpur"],
  },
  {
    label: "Tamluk",
    lat: 22.2974,
    lng: 87.9219,
    aliases: ["tamluk", "purba medinipur"],
  },
  {
    label: "Contai",
    lat: 21.7781,
    lng: 87.7517,
    aliases: ["contai", "kanthi"],
  },
  {
    label: "Digha",
    lat: 21.6266,
    lng: 87.5074,
    aliases: ["digha"],
  },
  {
    label: "Diamond Harbour",
    lat: 22.1927,
    lng: 88.1895,
    aliases: ["diamond harbour"],
  },
  {
    label: "Kakdwip",
    lat: 21.876,
    lng: 88.1853,
    aliases: ["kakdwip"],
  },
  {
    label: "Sagar Island",
    lat: 21.6525,
    lng: 88.0753,
    aliases: ["sagar", "gangasagar"],
  },
  {
    label: "Canning / Sundarbans",
    lat: 22.3106,
    lng: 88.6579,
    aliases: ["canning", "sundarbans", "sundarban"],
  },
];

/**
 * Resolves a human-readable West Bengal location string to coordinates.
 * Returns null if no recognized place matches so unverified/unknown places are never guessed.
 */
export function resolveWestBengalCoordinates(
  location: string | null
): { label: string; lat: number; lng: number } | null {
  if (!location || location.trim() === "") {
    return null;
  }

  const lower = location.toLowerCase();
  for (const place of WEST_BENGAL_COORDS) {
    if (place.aliases.some((alias) => lower.includes(alias))) {
      return { label: place.label, lat: place.lat, lng: place.lng };
    }
  }

  return null;
}

interface VerifiedMapProps {
  cards: ControlRoomCard[];
  t: UiDictionary;
}

export default function VerifiedMap({ cards, t }: VerifiedMapProps) {
  const { pins, excludedCount } = useMemo(() => {
    const resolvedPins: MappedPin[] = [];
    const seenCoords = new Map<string, number>();

    for (const card of cards) {
      // CRITICAL RULE: Plot pins ONLY if explicitly confirmed by operator AND valid location resolves.
      if (card.operator_status !== "confirmed") {
        continue;
      }
      if (!card.location || card.location.trim() === "") {
        continue;
      }

      const coords = resolveWestBengalCoordinates(card.location);
      if (!coords) {
        continue;
      }

      const coordKey = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
      const countAtSpot = seenCoords.get(coordKey) ?? 0;
      seenCoords.set(coordKey, countAtSpot + 1);

      const offset = countAtSpot * 0.0035;
      resolvedPins.push({
        card,
        lat: coords.lat + offset,
        lng: coords.lng + offset,
        matchedPlace: coords.label,
      });
    }

    return {
      pins: resolvedPins,
      excludedCount: cards.length - resolvedPins.length,
    };
  }, [cards]);

  return (
    <section
      aria-label={t.mapTitle}
      className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
          <MapPin className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          {t.mapTitle}
        </h2>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t.mapVerifiedCount}: {pins.length}
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 font-medium text-slate-300">
            {t.mapExcludedCount}: {excludedCount}
          </span>
        </div>
      </div>

      <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-200">
        {t.mapRuleBanner}
      </p>

      <VerifiedMapCanvas center={HALDIA_CENTER} pins={pins} />

      {pins.length === 0 && (
        <p className="text-xs text-slate-400">{t.mapEmptyNotice}</p>
      )}
    </section>
  );
}
