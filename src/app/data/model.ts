export type Level = 'Beginner' | 'Intermediate' | 'Advanced';
export type Kind = 'plain' | 'safe' | 'bad' | 'key';
export type SceneNode = [x: number, y: number, icon: string, label: string];
export type Send = [from: string, to: string, text: string, kind: Kind];
export type Quiz = [question: string, correct: string, wrong1: string, wrong2: string, why: string];

export interface Step {
  title: string;
  body: string;
  send?: Send[];
  hot?: string[];
  ok?: string[];
  bad?: string[];
  off?: string[];
  note?: Record<string, string>;
  code?: string;
  out?: string;
  file?: string;
  script?: string;
  nocopy?: boolean;
}

/** What the drawing code needs. Lessons, missions and incidents all have it. */
export interface Diagram {
  id: string;
  nodes: Record<string, SceneNode>;
  links: [string, string][];
}

export interface LessonData extends Diagram {
  level: Level;
  title: string;
  blurb: string;
  steps: Step[];
  quiz: Quiz;
}

export interface Track {
  id: string;
  name: string;
  color: string;
  lessons: LessonData[];
}

export interface Lesson extends LessonData {
  track: Track;
}
