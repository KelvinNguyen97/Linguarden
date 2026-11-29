import type { ExamProfile } from "@linguarden/core";
import jlptData from "./jlpt.json";

export const jlpt = jlptData as unknown as ExamProfile;
export const examProfiles: Record<string, ExamProfile> = { jlpt };
