import { questionsFor, type PracticeQuestion, type PracticeSet } from '@/data/uaPractice';

export interface ExamQuestion {
  question: PracticeQuestion;
  /** The chosen module it counts towards. */
  setId: string;
}

export interface ExamModuleScore {
  set: PracticeSet;
  right: number;
  total: number;
}

export interface ExamResult {
  right: number;
  total: number;
  /** Questions left blank. They score nothing, but aren't saved as wrong answers. */
  blank: number;
  modules: ExamModuleScore[];
  /** Questions answered wrong or left blank, in exam order, with the option picked. */
  missed: Array<{ question: PracticeQuestion; picked: number | null }>;
  /** Readings of the missed questions, without repeats. */
  topics: string[];
  /** What to save: one entry for each question that was answered. */
  answers: Array<{ id: string; right: boolean }>;
}

export const EXAM_LENGTHS = [10, 20, 30];

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Each chosen module's questions. One shared by two modules counts only towards the first. */
function pools(sets: PracticeSet[]): ExamQuestion[][] {
  const seen = new Set<string>();
  return sets.map((set) =>
    questionsFor(set)
      .filter((q) => !seen.has(q.id) && !!seen.add(q.id))
      .map((question) => ({ question, setId: set.id })),
  );
}

export function examPoolSize(sets: PracticeSet[]): number {
  return pools(sets).reduce((n, p) => n + p.length, 0);
}

/**
 * Picks the questions: one from each module in turn, so every module gets a fair share, and within
 * a module a new topic before a second question on the same one. Then mixes them all together.
 */
export function buildExam(sets: PracticeSet[], length: number, random: () => number = Math.random): ExamQuestion[] {
  const queues = shuffle(pools(sets), random).map((pool) => {
    const used = new Map<string, number>();
    return shuffle(pool, random)
      .map((q) => {
        const turn = used.get(q.question.reading) ?? 0;
        used.set(q.question.reading, turn + 1);
        return { q, turn };
      })
      .sort((a, b) => a.turn - b.turn)
      .map(({ q }) => q);
  });
  const picked: ExamQuestion[] = [];
  while (picked.length < length && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      const q = queue.shift();
      if (q && picked.length < length) picked.push(q);
    }
  }
  return shuffle(picked, random);
}

/** `picks` maps a question ID to the option chosen; option 0 is the right one. */
export function gradeExam(exam: ExamQuestion[], sets: PracticeSet[], picks: Record<string, number>): ExamResult {
  const isRight = (q: ExamQuestion) => picks[q.question.id] === 0;
  const missed = exam.filter((q) => !isRight(q)).map(({ question }) => ({ question, picked: picks[question.id] ?? null }));
  return {
    right: exam.length - missed.length,
    total: exam.length,
    blank: missed.filter((m) => m.picked === null).length,
    modules: sets
      .map((set) => {
        const own = exam.filter((q) => q.setId === set.id);
        return { set, right: own.filter(isRight).length, total: own.length };
      })
      .filter((m) => m.total > 0),
    missed,
    topics: [...new Set(missed.map((m) => m.question.reading))],
    answers: exam.filter((q) => picks[q.question.id] !== undefined).map((q) => ({ id: q.question.id, right: isRight(q) })),
  };
}
