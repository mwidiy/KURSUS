export interface ProfileData {
  id: string;
  display_name: string;
  theme: "light" | "dark";
  dev_bypass_cooling: boolean;
}

export interface ChapterProgressData {
  id: string;
  chapter_number: number;
  stage1_status: "locked" | "active" | "completed";
  stage2_status: "locked" | "active" | "completed";
  stage3_status: "locked" | "active" | "completed";
  stage4_status: "locked" | "active" | "completed";
  stage3_completed_at: string | null;
  stage4_unlock_at: string | null;
  chapter_completed: boolean;
}

export interface Stage1BlockData {
  id: string;
  block_code: "1A" | "1B" | "1C";
  current_streak: number;
  total_answered: number;
  correct_count: number;
  types_completed: string[];
  completed: boolean;
}

export interface Stage2BucketData {
  id: string;
  frame_id: string;
  mastery_score: number;
  current_tier: number;
  attempts: number;
  wrong_count: number;
  requeue_after_turn: number;
}

export interface Stage3RepData {
  id: string;
  item_id: string;
  mode: "shadow_text" | "blind_shadow" | "audio_trigger" | "dictation";
  passed: boolean;
  best_score: number;
  best_response_ms: number | null;
  attempts: number;
  last_transcript: string | null;
}

export interface Stage4SessionData {
  id: string;
  scenario: "formal" | "casual";
  status: "in_progress" | "passed" | "failed";
  turn_count: number;
  messages: {
    role: "ai" | "user";
    text: string;
    isCurveball?: boolean;
    timestamp: string;
  }[];
  mission_checklist: Record<string, boolean>;
  curveball_triggered: boolean;
  curveball_passed: boolean;
  grammar_accuracy: number | null;
  evaluation: {
    missionsCompleted: Record<string, boolean>;
    allMissionsDone: boolean;
    missionsCount: number;
    missionsTotal: number;
    grammarAccuracy: number;
    curveballPassed: boolean;
    summaryId: string;
    mistakes: string[];
    passed: boolean;
  } | null;
}

export interface ProgressPayload {
  profile: ProfileData;
  chapter: ChapterProgressData;
  stage1Blocks: Stage1BlockData[];
  stage2Buckets: Stage2BucketData[];
  stage2Meta: {
    total_interactions: number;
    active_tier: 1 | 2 | 3;
    current_streak: number;
    tier1_completed: boolean;
    tier2_completed: boolean;
    tier3_completed: boolean;
  };
  stage3Reps: Stage3RepData[];
  stage4Sessions: Stage4SessionData[];
  percentages: {
    stage1Pct: number;
    stage2Pct: number;
    stage3Pct: number;
    stage4Pct: number;
  };
  coolingRemainingSeconds: number;
  errorCount: number;
}
