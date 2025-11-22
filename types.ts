
export type Lang = 'bm' | 'zh';

export interface SubjectConfigItem {
  label: { [key in Lang]: string };
  code: string;
  color: string;
  index?: number;
}

export interface SubjectConfig {
  [key: string]: SubjectConfigItem;
}

export interface Student {
  id: number;
  name: string;
  session: string;
  term: string;
  grade: string;
  scores: { [key: string]: number };
  rank: number;
  total?: number;
  avg?: number;
  coreAvg?: number;
}

export interface RawData {
  rows: Student[];
  subjects: { key: string; code: string; color: string; label: { [key in Lang]: string }; index: number }[];
  headers: string[];
}

export interface FilterSelection {
  session: string;
  terms: string[];
  grades: string[];
  subjects: string[];
}

export interface FilterOptions {
  sessions: string[];
  terms: string[];
  grades: string[];
  subjects: string[];
}

export interface FilteredData {
  students: Student[];
  subjects: { key: string; code: string; color: string; label: { [key in Lang]: string }; index: number }[];
  meta: {
    year: string;
    termDisplay: string;
    gradeDisplay: string;
  };
  stats: {
    classAvg: number;
    passRate: number;
    galusCount: number;
    gradeDist: { name: string; value: number; color: string }[];
  };
}

export type CompareMode = 'none' | 'term' | 'grade' | 'cross';
