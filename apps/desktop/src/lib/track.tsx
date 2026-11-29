/** The current study track (language + exam style) and level, shared by all screens. */
import { createContext, useContext } from "react";
import type { ExamProfile } from "@linguarden/core";
import type { Track } from "@linguarden/exams";

export interface TrackState {
  track: Track;
  level: string;
  setLevel: (level: string) => void;
  setTrack: (exam: string) => void;
}

export const TrackContext = createContext<TrackState | null>(null);

export function useTrack(): TrackState & { profile: ExamProfile } {
  const c = useContext(TrackContext);
  if (!c) throw new Error("TrackContext missing");
  return { ...c, profile: c.track.profile };
}

export const readingSections = (p: ExamProfile) => p.sections.filter((s) => !s.requires).map((s) => s.id);
export const listeningSections = (p: ExamProfile) => p.sections.filter((s) => s.requires === "audio").map((s) => s.id);
export const levelLabel = (p: ExamProfile, level: string) => p.levelLabels?.[level] ?? level;
export const typeLabel = (p: ExamProfile, id: string) => p.types.find((t) => t.id === id)?.label ?? id;
export const sectionOf = (p: ExamProfile, typeId: string) => p.types.find((t) => t.id === typeId)?.section ?? "";
export const sectionLabel = (p: ExamProfile, id: string) => p.sections.find((s) => s.id === id)?.label ?? id;
