import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Languages, Plus, RotateCcw, Send, Volume2 } from "lucide-react";
import { SCENARIOS, TutorReply, inLanguage, runSkill, tutorPrompt, type ChatTurn, type Scenario } from "@linguarden/content";
import { MicButton } from "../components/AsrSettings";
import { Markup } from "../components/Markup";
import { aiErrorMessage } from "../lib/live";
import { aiReady, getAiSettings } from "../lib/ai";
import { skillContext, withAi } from "../lib/skill";
import { speak, stopSpeaking } from "../lib/speech";
import { store, type ChatMessage } from "../lib/store";
import { useTrack } from "../lib/track";

export function Tutor({ onSettings }: { onSettings?: () => void }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    void getAiSettings().then((s) => setReady(aiReady(s)));
  }, []);
  const { track, level } = useTrack();
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [session, setSession] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [corrections, setCorrections] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [added, setAdded] = useState<Set<string>>(new Set());
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);
  useEffect(() => () => stopSpeaking(), []);

  const ask = async (sessionId: number, history: ChatMessage[], message: string) => {
    setBusy(true);
    setError("");
    try {
      const ctx = await skillContext(track, level);
      const turns: ChatTurn[] = history.map((m) => ({ role: m.role, content: m.content }));
      const reply = await withAi((llm) => runSkill(llm, tutorPrompt(ctx, { scenario: scenario ?? "free", history: turns, message, corrections }), TutorReply, (r) => inLanguage(r.reply, track.language)));
      await store.addChatMessage(sessionId, "tutor", reply.reply, reply);
      setMessages(await store.chatMessages(sessionId));
    } catch (e) {
      setError(aiErrorMessage(e));
    }
    setBusy(false);
  };

  const start = async (s: Scenario) => {
    setScenario(s);
    const id = await store.createChat(track.language, s);
    setSession(id);
    setMessages([]);
    await ask(id, [], "");
  };

  const send = async () => {
    const text = input.trim();
    if (!text || session === null || busy) return;
    setInput("");
    await store.addChatMessage(session, "learner", text);
    const history = await store.chatMessages(session);
    setMessages(history);
    await ask(session, history.slice(0, -1), text);
  };

  /** Asks again for the last turn that got no reply (the learner's message is already saved). */
  const retry = async () => {
    if (session === null || busy) return;
    const history = await store.chatMessages(session);
    const last = history[history.length - 1];
    if (last?.role === "learner") await ask(session, history.slice(0, -1), last.content);
    else await ask(session, history, "");
  };

  const plant = async (w: { word: string; reading?: string; meaning: string }) => {
    await store.addReview(w.word, w.reading ?? null, w.word, w.meaning);
    setAdded((s) => new Set(s).add(w.word));
  };

  if (!scenario) {
    return (
      <div className="page-inner">
        <h1 className="title">{t("tutor.title")}</h1>
        <p className="subtitle">{t("tutor.sub", { language: track.languageName, level })}</p>
        {ready === false && (
          <p className="notice">{t("tutor.needsAi")} {onSettings && <button type="button" className="btn link" onClick={onSettings}>{t("side.choose")}</button>}</p>
        )}
        <div className="scenarios">
          {SCENARIOS.map((s) => (
            <button key={s} type="button" className="card scenario" disabled={ready === false} onClick={() => void start(s)}>
              <b>{t(`tutor.scenario.${s}`)}</b>
              <span className="note">{t(`tutor.scenarioSub.${s}`)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page-inner chat-page">
      <div className="spread" style={{ marginBottom: 12 }}>
        <div>
          <h1 className="title" style={{ fontSize: 22 }}>{t(`tutor.scenario.${scenario}`)}</h1>
          <span className="note">{track.languageName} · {level}</span>
        </div>
        <div className="hstack">
          <label className="toggle">
            <input type="checkbox" checked={corrections} onChange={(e) => setCorrections(e.target.checked)} />
            <span>{t("tutor.corrections")}</span>
          </label>
          <button type="button" className="btn bordered" onClick={() => { stopSpeaking(); setScenario(null); }}>{t("tutor.end")}</button>
        </div>
      </div>
      <div className="chat">
        {messages.map((m) => {
          const r = m.role === "tutor" ? (m.extra as TutorReply | null) : null;
          const next = messages[messages.indexOf(m) + 1];
          const fix = m.role === "learner" && next?.role === "tutor" ? (next.extra as TutorReply | null)?.corrections ?? [] : [];
          return (
            <div key={m.id} className={`bubble-row ${m.role}`}>
              <div className={`bubble ${m.role}`}>
                <div className="jp selectable"><Markup text={m.content} /></div>
                {r && (
                  <div className="bubble-tools">
                    <button type="button" className="btn icon" title={t("tutor.listen")} onClick={() => void speak([{ speaker: "F", text: r.reply }], { lang: track.language }).catch(() => {})}><Volume2 /></button>
                    <button type="button" className="btn icon" title={t("tutor.translate")} onClick={() => setShown((s) => { const n = new Set(s); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); return n; })}><Languages /></button>
                  </div>
                )}
                {r && shown.has(m.id) && <div className="note selectable">{r.translation}</div>}
                {r && r.newWords.length > 0 && (
                  <div className="chips">
                    {r.newWords.map((w) => (
                      <button key={w.word} type="button" className="chip" disabled={added.has(w.word)} onClick={() => void plant(w)} title={t("tutor.plant")}>
                        <span className="jp">{w.word}</span> <small>{w.meaning}</small> {added.has(w.word) ? "✓" : <Plus size={12} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {fix.length > 0 && (
                <div className="fix selectable">
                  {fix.map((c, i) => (
                    <div key={i}><s className="jp">{c.original}</s> → <b className="jp"><Markup text={c.corrected} /></b><div className="note">{c.note}</div></div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {busy && <div className="bubble-row tutor"><div className="bubble tutor typing"><i /><i /><i /></div></div>}
        <div ref={end} />
      </div>
      {error && (
        <div className="hstack" style={{ margin: "6px 0" }}>
          <p className="note err" style={{ margin: 0 }}>{error}</p>
          {session !== null && <button type="button" className="btn bordered" disabled={busy} onClick={() => void retry()}><RotateCcw /> {t("tutor.retry")}</button>}
        </div>
      )}
      <form className="composer glass" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <textarea className="jp" rows={1} value={input} placeholder={t("tutor.placeholder", { language: track.languageName })} aria-label={t("tutor.placeholder", { language: track.languageName })}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
        <MicButton lang={track.language} onText={(x) => x && setInput((v) => (v.trim() ? `${v.trim()} ${x}` : x))} onError={setError} />
        <button type="submit" className="btn prominent icon" disabled={!input.trim() || busy} aria-label={t("tutor.send")}><Send /></button>
      </form>
    </div>
  );
}
