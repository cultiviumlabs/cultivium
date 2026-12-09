import type { Week } from "../../domain/nutrition-programs/week";

export type WeekRepository = {
  findById(id: string): Promise<Week | undefined>;
  listByProgram(programId: string): Promise<readonly Week[]>;
  insert(week: Week): Promise<void>;
  update(week: Week): Promise<void>;
  remove(id: string): Promise<void>;
};