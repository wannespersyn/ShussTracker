/**
 * Selected crew
 *
 * Which of the user's crews the Home and Crew tabs show. Defaults to the
 * first crew in the list; a switch is remembered on the device. Favourite
 * crews (star in the crew switcher, kept on the device) come first in
 * `crews`, so every crew list follows: favourites, then the rest, each by
 * most games.
 * `version` / `invalidate` let screens refetch after a write. The selected
 * crew's rules set the wording (mama / reset). The look is per user, see
 * src/theme.ts.
 *
 * Exports: CrewProvider, useCrew
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import { useAuth } from "@/auth/AuthProvider";
import type { CrewSummary } from "@/api/types";
import { useT } from "@/lib/i18n";

const KEY = "shussapp.crew";
const FAV_KEY = "shussapp.favCrews";
type Ctx = {
  /** Favourites first, then the rest; within each: most games first. */
  crews: CrewSummary[];
  isFav: (id: string) => boolean;
  toggleFav: (id: string) => void;
  crew: CrewSummary | null;
  setCrewId: (id: string) => void;
  /** Bumped after a write (e.g. a logged game) so crew screens refetch. */
  version: number;
  invalidate: () => void;
};
const CrewContext = createContext<Ctx | null>(null);

export function CrewProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const [crewId, setCrewIdState] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then(setCrewIdState)
      .catch(() => {});
    SecureStore.getItemAsync(FAV_KEY)
      .then((v) => {
        const list: unknown = v ? JSON.parse(v) : [];
        if (Array.isArray(list)) setFavs(list.filter((x): x is string => typeof x === "string"));
      })
      .catch(() => {});
  }, []);

  const value = useMemo<Ctx>(() => {
    const fav = (id: string) => favs.includes(id);
    const crews = [...(me?.crews ?? [])].sort((a, b) => Number(fav(b.id)) - Number(fav(a.id)) || b.games - a.games);
    return {
      crews,
      isFav: fav,
      toggleFav: (id) => {
        const next = fav(id) ? favs.filter((x) => x !== id) : [...favs, id];
        setFavs(next);
        SecureStore.setItemAsync(FAV_KEY, JSON.stringify(next)).catch(() => {});
      },
      crew: crews.find((c) => c.id === crewId) ?? crews[0] ?? null,
      setCrewId: (id) => {
        setCrewIdState(id);
        SecureStore.setItemAsync(KEY, id).catch(() => {});
      },
      version,
      invalidate: () => setVersion((v) => v + 1),
    };
  }, [me, crewId, version, favs]);

  const { setCenterZone } = useT();
  const zone = value.crew?.rules.centerZone ?? "mama";
  useEffect(() => setCenterZone(zone), [zone, setCenterZone]);

  return <CrewContext.Provider value={value}>{children}</CrewContext.Provider>;
}

export function useCrew() {
  const ctx = useContext(CrewContext);
  if (!ctx) throw new Error("useCrew() must be used inside <CrewProvider>");
  return ctx;
}
