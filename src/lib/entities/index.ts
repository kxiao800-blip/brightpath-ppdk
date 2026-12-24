/**
 * Entity layer (A1 Figure 3, "entity"): the persistent domain model.
 *
 * Interfaces describe one row of each Oracle table; ENTITY_META tells the
 * repository layer which table, columns and relations belong to it. Nothing
 * here talks to the database. Table names follow the A1 class diagram:
 *   User → APP_USER, LearningClass → LEARNING_CLASS,
 *   LearningActivity → LEARNING_ACTIVITY, ActivityAttempt → ACTIVITY_ATTEMPT,
 *   StudentReward → STUDENT_REWARD.
 */

export type StaffRole = "TEACHER" | "ADMIN";
export type EngineType = "PAIRING" | "LISTEN_PICK" | "COUNTING" | "PUZZLE" | "COLOR_MATCH";
export type LearningCategory =
  | "LITERACY"
  | "NUMERACY"
  | "COGNITIVE"
  | "COMMUNICATION"
  | "LIVING_SKILLS";
export type ContentSource = "PRESET" | "TEACHER_CREATED";
export type Difficulty = "EASY" | "NORMAL";
export type BindingStatus = "ACTIVE" | "UNBOUND";
export type SyncSource = "ONLINE" | "OFFLINE_SYNC";
export type ActivityItemKind = "PROMPT" | "OPTION";

export interface User {
  id: string;
  email: string;
  /** Optional short staff number, usable instead of the email at sign-in. */
  staffId: string | null;
  passwordHash: string;
  name: string;
  photoUrl: string | null;
  role: StaffRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface LearningClass {
  id: string;
  name: string;
  classCode: string;
  teacherId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Data minimisation: display name and avatar only. Soft-deleted, never erased. */
export interface Student {
  id: string;
  displayName: string;
  avatar: string;
  photoUrl: string | null;
  classId: string;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeviceBinding {
  id: string;
  studentId: string;
  /** SHA-256 of the device token; the raw token never reaches server storage. */
  tokenHash: string;
  status: BindingStatus;
  boundAt: Date;
  unboundAt: Date | null;
  lastSeenAt: Date | null;
}

export interface LearningActivity {
  id: string;
  titleEn: string;
  titleMs: string | null;
  engineType: EngineType;
  category: LearningCategory;
  source: ContentSource;
  /** +1 on every edit; attempts remember the revision they answered. */
  revision: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Items sharing a groupId form one question: one PROMPT plus its OPTIONs. */
export interface ActivityItem {
  id: string;
  activityId: string;
  kind: ActivityItemKind;
  groupId: string;
  order: number;
  promptEn: string | null;
  promptMs: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
  answerValue: string | null;
  isCorrect: boolean;
  createdAt: Date;
}

export interface Assignment {
  id: string;
  activityId: string;
  studentId: string;
  difficulty: Difficulty;
  assignedAt: Date;
  assignedById: string | null;
  createdAt: Date;
}

/** Append-only: one row per finished run, keyed by the tablet's UUID. */
export interface ActivityAttempt {
  id: string;
  assignmentId: string;
  studentId: string;
  activityRevision: number;
  correctCount: number;
  totalItems: number;
  durationMs: number;
  completedAt: Date;
  syncedFrom: SyncSource;
  createdAt: Date;
}

/** Best stars per assignment; a child's total is the sum of these rows. */
export interface StudentReward {
  id: string;
  assignmentId: string;
  studentId: string;
  bestStars: number;
  achievedAt: Date;
  resultId: string;
  createdAt: Date;
  updatedAt: Date;
}

/* ---- compile-time map used by the typed repositories ------------------- */

export type EntityName =
  | "user"
  | "learningClass"
  | "student"
  | "deviceBinding"
  | "learningActivity"
  | "activityItem"
  | "assignment"
  | "activityAttempt"
  | "studentReward";

export interface One<T extends EntityName> {
  kind: "one";
  target: T;
}
export interface OptionalOne<T extends EntityName> {
  kind: "optionalOne";
  target: T;
}
export interface Many<T extends EntityName> {
  kind: "many";
  target: T;
}

export interface EntityMap {
  user: {
    row: User;
    required: "email" | "passwordHash" | "name" | "role";
    relations: { classes: Many<"learningClass"> };
  };
  learningClass: {
    row: LearningClass;
    required: "name" | "classCode";
    relations: { teacher: OptionalOne<"user">; students: Many<"student"> };
  };
  student: {
    row: Student;
    required: "displayName" | "avatar" | "classId";
    relations: { class: One<"learningClass">; bindings: Many<"deviceBinding"> };
  };
  deviceBinding: {
    row: DeviceBinding;
    required: "studentId" | "tokenHash";
    relations: { student: One<"student"> };
  };
  learningActivity: {
    row: LearningActivity;
    required: "titleEn" | "engineType";
    relations: { items: Many<"activityItem">; assignments: Many<"assignment"> };
  };
  activityItem: {
    row: ActivityItem;
    required: "activityId" | "kind";
    relations: { activity: One<"learningActivity"> };
  };
  assignment: {
    row: Assignment;
    required: "activityId" | "studentId";
    relations: {
      activity: One<"learningActivity">;
      student: One<"student">;
      best: OptionalOne<"studentReward">;
    };
  };
  activityAttempt: {
    row: ActivityAttempt;
    required: Exclude<keyof ActivityAttempt, "createdAt">;
    relations: { assignment: One<"assignment">; student: One<"student"> };
  };
  studentReward: {
    row: StudentReward;
    required: "assignmentId" | "studentId" | "bestStars" | "achievedAt" | "resultId";
    relations: { assignment: One<"assignment"> };
  };
}

/* ---- runtime metadata -------------------------------------------------- */

export interface RelationMeta {
  /** belongsTo: this row holds the key. hasOne/hasMany: the target rows do. */
  type: "belongsTo" | "hasOne" | "hasMany";
  target: EntityName;
  key: string;
}

export interface EntityMeta {
  table: string;
  /** Property name → column name. */
  columns: Record<string, string>;
  booleans: string[];
  defaults: () => Record<string, unknown>;
  relations: Record<string, RelationMeta>;
}

/** createdAt → CREATED_AT */
const columnsOf = (...names: string[]): Record<string, string> =>
  Object.fromEntries(
    names.map((name) => [name, name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()]),
  );

const created = () => ({ createdAt: new Date() });
const createdAndUpdated = () => ({ createdAt: new Date(), updatedAt: new Date() });

export const ENTITY_META: Record<EntityName, EntityMeta> = {
  user: {
    table: "APP_USER",
    columns: columnsOf(
      "id",
      "email",
      "staffId",
      "passwordHash",
      "name",
      "photoUrl",
      "role",
      "createdAt",
      "updatedAt",
    ),
    booleans: [],
    defaults: createdAndUpdated,
    relations: { classes: { type: "hasMany", target: "learningClass", key: "teacherId" } },
  },
  learningClass: {
    table: "LEARNING_CLASS",
    columns: columnsOf("id", "name", "classCode", "teacherId", "createdAt", "updatedAt"),
    booleans: [],
    defaults: createdAndUpdated,
    relations: {
      teacher: { type: "belongsTo", target: "user", key: "teacherId" },
      students: { type: "hasMany", target: "student", key: "classId" },
    },
  },
  student: {
    table: "STUDENT",
    columns: columnsOf(
      "id",
      "displayName",
      "avatar",
      "photoUrl",
      "classId",
      "deletedAt",
      "createdAt",
      "updatedAt",
    ),
    booleans: [],
    defaults: createdAndUpdated,
    relations: {
      class: { type: "belongsTo", target: "learningClass", key: "classId" },
      bindings: { type: "hasMany", target: "deviceBinding", key: "studentId" },
    },
  },
  deviceBinding: {
    table: "DEVICE_BINDING",
    columns: columnsOf(
      "id",
      "studentId",
      "tokenHash",
      "status",
      "boundAt",
      "unboundAt",
      "lastSeenAt",
    ),
    booleans: [],
    defaults: () => ({ status: "ACTIVE", boundAt: new Date() }),
    relations: { student: { type: "belongsTo", target: "student", key: "studentId" } },
  },
  learningActivity: {
    table: "LEARNING_ACTIVITY",
    columns: columnsOf(
      "id",
      "titleEn",
      "titleMs",
      "engineType",
      "category",
      "source",
      "revision",
      "deletedAt",
      "createdAt",
      "updatedAt",
    ),
    booleans: [],
    defaults: () => ({
      category: "COGNITIVE",
      source: "PRESET",
      revision: 1,
      ...createdAndUpdated(),
    }),
    relations: {
      items: { type: "hasMany", target: "activityItem", key: "activityId" },
      assignments: { type: "hasMany", target: "assignment", key: "activityId" },
    },
  },
  activityItem: {
    table: "ACTIVITY_ITEM",
    columns: {
      ...columnsOf(
        "id",
        "activityId",
        "kind",
        "groupId",
        "promptEn",
        "promptMs",
        "imageUrl",
        "audioUrl",
        "answerValue",
        "isCorrect",
        "createdAt",
      ),
      order: "ITEM_ORDER", // ORDER is a reserved word
    },
    booleans: ["isCorrect"],
    defaults: () => ({ groupId: "1", order: 0, isCorrect: false, ...created() }),
    relations: { activity: { type: "belongsTo", target: "learningActivity", key: "activityId" } },
  },
  assignment: {
    table: "ASSIGNMENT",
    columns: columnsOf(
      "id",
      "activityId",
      "studentId",
      "difficulty",
      "assignedAt",
      "assignedById",
      "createdAt",
    ),
    booleans: [],
    defaults: () => ({ difficulty: "NORMAL", assignedAt: new Date(), ...created() }),
    relations: {
      activity: { type: "belongsTo", target: "learningActivity", key: "activityId" },
      student: { type: "belongsTo", target: "student", key: "studentId" },
      best: { type: "hasOne", target: "studentReward", key: "assignmentId" },
    },
  },
  activityAttempt: {
    table: "ACTIVITY_ATTEMPT",
    columns: columnsOf(
      "id",
      "assignmentId",
      "studentId",
      "activityRevision",
      "correctCount",
      "totalItems",
      "durationMs",
      "completedAt",
      "syncedFrom",
      "createdAt",
    ),
    booleans: [],
    defaults: created,
    relations: {
      assignment: { type: "belongsTo", target: "assignment", key: "assignmentId" },
      student: { type: "belongsTo", target: "student", key: "studentId" },
    },
  },
  studentReward: {
    table: "STUDENT_REWARD",
    columns: columnsOf(
      "id",
      "assignmentId",
      "studentId",
      "bestStars",
      "achievedAt",
      "resultId",
      "createdAt",
      "updatedAt",
    ),
    booleans: [],
    defaults: createdAndUpdated,
    relations: { assignment: { type: "belongsTo", target: "assignment", key: "assignmentId" } },
  },
};
