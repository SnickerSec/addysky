import type { PracticeAnswer, ReadingProgress } from '@/lib/retentionStore';
import { courseTopics, type Course } from './uaCourse';
import { practiceSet, setProgress, type PracticeSet } from './uaPractice';
import type { Topic } from './units';

/** The parts of a save the study plan reads. */
export interface StudyState {
  readings: Record<string, ReadingProgress>;
  completedNodeIds: string[];
  practice: Record<string, PracticeAnswer>;
}

/** The practice set that goes with a module: one per AY 101 module, and a quiz set on the AY 102 quiz weeks. */
export function modulePracticeSet(course: Course, index: number): PracticeSet | undefined {
  if (course.code === 'AY 102') {
    const quiz = course.modules[index]?.note?.match(/^Quiz (\d)/)?.[1];
    return quiz ? practiceSet(`ay102-quiz${quiz}`) : undefined;
  }
  return practiceSet(`ay101-${index + 1}`);
}

export interface Tally {
  done: number;
  total: number;
}

export interface CourseProgress {
  readings: Tally;
  activities: Tally;
  /** Practice questions whose latest answer was right. */
  practice: Tally;
}

/** A reading can appear in more than one module; count it once. */
function uniqueTopics(course: Course): Topic[] {
  const byReading = new Map<string, Topic>();
  for (const t of course.modules.flatMap(courseTopics)) if (!byReading.has(t.reading)) byReading.set(t.reading, t);
  return [...byReading.values()];
}

const isRead = (s: StudyState, t: Topic) => !!s.readings[t.reading]?.read;
const activityDone = (s: StudyState, t: Topic) => !!t.nodeId && s.completedNodeIds.includes(t.nodeId);

export function courseProgress(course: Course, s: StudyState): CourseProgress {
  const topics = uniqueTopics(course);
  const withActivity = topics.filter((t) => t.nodeId);
  const sets = [...new Set(course.modules.map((_, i) => modulePracticeSet(course, i)).filter((x): x is PracticeSet => !!x))];
  const practice = sets.map((set) => setProgress(set, s.practice));
  return {
    readings: { done: topics.filter((t) => isRead(s, t)).length, total: topics.length },
    activities: { done: withActivity.filter((t) => activityDone(s, t)).length, total: withActivity.length },
    practice: { done: practice.reduce((n, p) => n + p.right, 0), total: practice.reduce((n, p) => n + p.total, 0) },
  };
}

export type StudyStep =
  | { kind: 'read'; moduleIndex: number; topic: Topic }
  | { kind: 'activity'; moduleIndex: number; topic: Topic }
  | { kind: 'practice'; moduleIndex: number; set: PracticeSet; toGo: number };

/**
 * The first unfinished thing in course order. Within a module: each topic's reading, then its
 * activity, then the module's practice set until every question in it has been answered right.
 */
export function nextStep(course: Course, s: StudyState): StudyStep | null {
  for (const [moduleIndex, m] of course.modules.entries()) {
    for (const topic of courseTopics(m)) {
      if (!isRead(s, topic)) return { kind: 'read', moduleIndex, topic };
      if (topic.nodeId && !activityDone(s, topic)) return { kind: 'activity', moduleIndex, topic };
    }
    const set = modulePracticeSet(course, moduleIndex);
    if (set) {
      const toGo = setProgress(set, s.practice).toDo.length;
      if (toGo > 0) return { kind: 'practice', moduleIndex, set, toGo };
    }
  }
  return null;
}
