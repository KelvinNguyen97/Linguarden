import { useEffect, useState } from "react";
import { aiReady, getAiSettings } from "./ai";

/** Whether the chosen AI provider can be used (null while loading). Screens that need AI disable their actions when false. */
export function useAiReady(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    void getAiSettings().then((s) => setReady(aiReady(s)));
  }, []);
  return ready;
}
