import { buildDocPdf, type Built } from "../pdf";
import { layoutSchedule, type ScheduleLayoutOptions } from "./layout";
import type { ScheduleData } from "./types";

export function buildSchedulePdf(d: ScheduleData, opts: ScheduleLayoutOptions = {}): Promise<Built> {
  return buildDocPdf((m) => layoutSchedule(d, m, opts), {
    title: opts.blank ? "Blank weekly homeschool schedule" : "Weekly homeschool schedule",
    subject: "Weekly homeschool schedule",
    creator: "Homeschool schedule template",
  });
}
