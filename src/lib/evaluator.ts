export function normalizeGerman(input: string): string {
  return input
    .toLowerCase()
    .replace(/[„“"'.!?¡¿,;:()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeGermanAscii(input: string): string {
  return normalizeGerman(input)
    .replace(/ß/g, "ss")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue");
}

export function isDeterministicGermanMatch(
  userInput: string,
  expected: string,
  variants: string[] = []
): { matched: boolean; usedAsciiFallback: boolean } {
  const normUser = normalizeGerman(userInput);
  if (!normUser) return { matched: false, usedAsciiFallback: false };

  const candidates = [expected, ...variants];
  for (const c of candidates) {
    if (normalizeGerman(c) === normUser) {
      return { matched: true, usedAsciiFallback: false };
    }
  }

  const asciiUser = normalizeGermanAscii(userInput);
  for (const c of candidates) {
    if (normalizeGermanAscii(c) === asciiUser) {
      return { matched: true, usedAsciiFallback: true };
    }
  }

  return { matched: false, usedAsciiFallback: false };
}

export function tokenSimilarityPercent(userInput: string, expected: string): number {
  const uTokens = normalizeGermanAscii(userInput).split(" ").filter(Boolean);
  const eTokens = normalizeGermanAscii(expected).split(" ").filter(Boolean);
  if (eTokens.length === 0) return 0;
  if (uTokens.length === 0) return 0;

  let matches = 0;
  const remaining = [...uTokens];
  for (const target of eTokens) {
    const idx = remaining.findIndex(
      (tok) => tok === target || levenshtein(tok, target) <= (target.length > 4 ? 1 : 0)
    );
    if (idx !== -1) {
      matches++;
      remaining.splice(idx, 1);
    }
  }

  const lengthPenalty = Math.max(0, uTokens.length - eTokens.length) * 0.5;
  const rawPct = ((matches - lengthPenalty * 0.25) / eTokens.length) * 100;
  return Math.max(0, Math.min(100, Math.round(rawPct)));
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

export function normalizeDictation(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s\-_.,/]+/g, "")
    .trim();
}

export interface StageBlockRow {
  block_code: string;
  current_streak: number;
  completed: boolean;
}

export interface Stage2BucketRow {
  frame_id: string;
  mastery_score: number;
}

export interface Stage3RepRow {
  passed: boolean;
}

export interface Stage4SessionRow {
  scenario: string;
  status: string;
}

export interface Stage2MetaRow {
  current_streak?: number;
  tier1_completed?: boolean;
  tier2_completed?: boolean;
  tier3_completed?: boolean;
}

export function computeStagePercentages(params: {
  blocks: StageBlockRow[];
  buckets: Stage2BucketRow[];
  stage2Meta?: Stage2MetaRow | null;
  reps: Stage3RepRow[];
  sessions: Stage4SessionRow[];
}) {
  // Stage 1: 3 blocks * 4 streak = 12 points total
  const s1Points = params.blocks.reduce((acc, b) => {
    return acc + (b.completed ? 4 : Math.min(4, b.current_streak));
  }, 0);
  const stage1Pct = Math.round((s1Points / 12) * 100);

  // Stage 2: 3 Tiers * 3 streak = 9 points total
  const m = params.stage2Meta;
  const doneTiers =
    (m?.tier1_completed ? 1 : 0) +
    (m?.tier2_completed ? 1 : 0) +
    (m?.tier3_completed ? 1 : 0);
  const s2Points =
    doneTiers >= 3 ? 9 : doneTiers * 3 + Math.min(3, m?.current_streak ?? 0);
  const stage2Pct = Math.min(100, Math.round((s2Points / 9) * 100));

  // Stage 3: 36 oral + 10 dictation = 46 total
  const s3Passed = params.reps.filter((r) => r.passed).length;
  const stage3Pct = Math.round((s3Passed / 46) * 100);

  // Stage 4: 2 scenarios (formal + casual)
  const formalPassed = params.sessions.some((s) => s.scenario === "formal" && s.status === "passed");
  const casualPassed = params.sessions.some((s) => s.scenario === "casual" && s.status === "passed");
  const stage4Pct = (formalPassed ? 50 : 0) + (casualPassed ? 50 : 0);

  return { stage1Pct, stage2Pct, stage3Pct, stage4Pct };
}
