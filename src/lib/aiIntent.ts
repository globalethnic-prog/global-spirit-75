export interface AiPlaybackIntent {
  autoPlay: boolean;
  startProgram: boolean;
  intervalMin: number;
  switchMode: "interval" | "track";
}

function normalizeForIntent(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:«»"'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Deterministic fallback detector for Greek & English AI concierge queries
 * asking to start playback immediately or build an automatic rotating program.
 */
export function detectAiPlaybackIntent(
  query: string,
  modelHints?: {
    autoPlay?: boolean;
    startProgram?: boolean;
    intervalMin?: number;
    switchMode?: "interval" | "track";
  }
): AiPlaybackIntent {
  const norm = normalizeForIntent(query);

  const wantsTrackSwitch =
    /(?:τελειω\S*\s+(?:το\s+)?τραγουδ\S*|τελος\s+(?:του\s+)?τραγουδ\S*|ανα\s+τραγουδ\S*|καθε\s+τραγουδ\S*|μετα\s+(?:απο\s+)?καθε\s+τραγουδ\S*|when\s+(?:the\s+)?(?:song|track)\s+ends|after\s+(?:each|every)\s+(?:song|track)|per\s+(?:song|track)|every\s+(?:song|track))/iu.test(
      norm
    );

  const wantsProgramFromText =
    wantsTrackSwitch ||
    /(?:^|\s)(?:προγραμμα\S*|αυτοματ\S*|ροη\S*|λιστα\S*|εναλλαγ\S*|playlist\S*|program\S*|schedule\S*|rotation\S*|auto\s*-?\s*dj|queue)(?:\s|$)/iu.test(
      norm
    );

  const wantsAutoPlayFromText =
    /(?:^|\s)(?:αμεσως|ξεκινα\S*|παιξε\S*|παιζεις|παιζει|αρχισε\S*|συντονισου|start\s+playing|play\s+now|play\s+immediately|auto\s*play|tune\s+in|listen\s+now)(?:\s|$)/iu.test(
      norm
    );

  // Extract explicit interval like "καθε 10 λεπτα" or "every 20 min"
  let parsedInterval: number | undefined;
  const intervalMatch = norm.match(
    /(?:^|\s)(?:καθε|ανα|every)\s+(\d{1,3})\s*(?:λεπτ\S*|λ(?:\s|$)|min(?:utes?)?(?:\s|$))/iu
  );
  if (intervalMatch) {
    const val = Number.parseInt(intervalMatch[1], 10);
    if (Number.isFinite(val) && val >= 1 && val <= 180) {
      parsedInterval = val;
    }
  }

  const startProgram = Boolean(modelHints?.startProgram || wantsProgramFromText);
  const autoPlay = Boolean(modelHints?.autoPlay || wantsAutoPlayFromText || startProgram);

  const wantsExplicitTimer =
    parsedInterval !== undefined ||
    /(?:χρονόμετρ\S*|χρονομετρ\S*|timer|fixed\s+interval|every\s+few\s+minutes)/iu.test(norm);

  const switchMode: "interval" | "track" =
    wantsTrackSwitch || !wantsExplicitTimer
      ? "track"
      : "interval";

  const rawInterval = parsedInterval ?? modelHints?.intervalMin ?? 15;
  const intervalMin =
    Number.isFinite(rawInterval) && rawInterval >= 1 && rawInterval <= 180
      ? Math.round(rawInterval)
      : 15;

  return {
    autoPlay,
    startProgram,
    intervalMin,
    switchMode,
  };
}
