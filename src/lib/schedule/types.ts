// Weekly homeschool schedule data. Nothing leaves the browser.

export type ScheduleKind = "time" | "subject";
/** "all" = everyone (or the one shared schedule), otherwise a child's id. */
export type Who = string;

export type Kid = { id: string; name: string };

/** By time: a block of `minutes` from `start`, one text per day (Mon–Sat). */
export type Block = { id: string; start: string; minutes: number; who: Who; cells: string[] };
/** By subject: a subject done on the ticked days, `minutes` each time. */
export type SubjectRow = { id: string; name: string; minutes: number; who: Who; days: boolean[] };

export type ScheduleData = {
  kind: ScheduleKind;
  saturday: boolean;
  /** One shared schedule, or a colour per child. */
  perChild: boolean;
  kids: Kid[];
  blocks: Block[];
  subjects: SubjectRow[];
};
