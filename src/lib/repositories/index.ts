import { execute } from "@/lib/db";
import { OracleRepository } from "./oracle-repository";

/** One repository per entity; services use these and never write SQL. */
export const repo = {
  user: new OracleRepository("user"),
  learningClass: new OracleRepository("learningClass"),
  student: new OracleRepository("student"),
  deviceBinding: new OracleRepository("deviceBinding"),
  learningActivity: new OracleRepository("learningActivity"),
  activityItem: new OracleRepository("activityItem"),
  assignment: new OracleRepository("assignment"),
  activityAttempt: new OracleRepository("activityAttempt"),
  studentReward: new OracleRepository("studentReward"),
};

export { closeDatabase, isUniqueViolation, withTransaction } from "@/lib/db";

/** Hold the active tablet row until the attempt and best score are committed. */
export async function lockActiveBinding(studentId: string, bindingId: string): Promise<boolean> {
  const { rows } = await execute(
    `SELECT ID FROM DEVICE_BINDING
     WHERE ID = :bindingId AND STUDENT_ID = :studentId AND STATUS = 'ACTIVE'
     FOR UPDATE`,
    { bindingId, studentId },
  );
  return rows.length === 1;
}

export function totalStarsFor(studentId: string) {
  return repo.studentReward.sum("bestStars", { where: { studentId } });
}
