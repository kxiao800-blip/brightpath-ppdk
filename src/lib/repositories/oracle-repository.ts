import { randomBytes } from "node:crypto";
import { execute, type Binds } from "@/lib/db";
import {
  ENTITY_META,
  type EntityMap,
  type EntityName,
  type Many,
  type One,
  type OptionalOne,
  type RelationMeta,
} from "@/lib/entities";

/**
 * Generic Oracle repository (A1 Figure 3, "repository"): the only place that
 * builds SQL. Services pass plain objects; every value travels as a bind
 * variable and every identifier comes from ENTITY_META, so no caller input
 * can reach the SQL text.
 *
 * Relations are loaded with one extra query per relation, never one per row.
 */

type Row<E extends EntityName> = EntityMap[E]["row"];
type Relations<E extends EntityName> = EntityMap[E]["relations"];
type TargetOf<L> = L extends { target: infer T extends EntityName } ? T : never;

interface Filter<V> {
  equals?: V;
  not?: V;
  in?: V[];
  startsWith?: string;
  mode?: "insensitive";
}

export type Where<E extends EntityName> = {
  [K in keyof Row<E>]?: Row<E>[K] | Filter<Row<E>[K]>;
} & {
  [R in keyof Relations<E>]?: Where<TargetOf<Relations<E>[R]>>;
};

type OrderBy<E extends EntityName> = { [K in keyof Row<E>]?: "asc" | "desc" };

type RelationSelect<E extends EntityName> = {
  [R in keyof Relations<E>]?: true | FindArgs<TargetOf<Relations<E>[R]>>;
} & { _count?: { select: { [R in keyof Relations<E>]?: true } } };

export type Select<E extends EntityName> = { [K in keyof Row<E>]?: true } & RelationSelect<E>;

export interface FindArgs<E extends EntityName> {
  where?: Where<E>;
  orderBy?: OrderBy<E> | readonly OrderBy<E>[];
  take?: number;
  select?: Select<E>;
  include?: RelationSelect<E>;
}

type RelationResult<L, A> =
  L extends One<infer T>
    ? Result<T, A>
    : L extends OptionalOne<infer T>
      ? Result<T, A> | null
      : L extends Many<infer T>
        ? Result<T, A>[]
        : never;

type Picked<E extends EntityName, S> = {
  -readonly [K in keyof S & keyof Row<E>]: Row<E>[K];
} & {
  -readonly [R in keyof S & keyof Relations<E>]: RelationResult<Relations<E>[R], S[R]>;
} & (S extends { _count: { select: infer C } }
    ? { _count: { -readonly [K in keyof C]: number } }
    : unknown);

export type Result<E extends EntityName, A> = A extends { select: infer S }
  ? Picked<E, S>
  : A extends { include: infer I }
    ? Row<E> & Picked<E, I>
    : Row<E>;

type CreateData<E extends EntityName> = Partial<Row<E>> &
  Pick<Row<E>, EntityMap[E]["required"] & keyof Row<E>>;

type AnyRow = Record<string, unknown>;
interface AnyArgs {
  where?: AnyRow;
  orderBy?: AnyRow | AnyRow[];
  take?: number;
  select?: AnyRow;
  include?: AnyRow;
}

/** Oracle releases before 23ai accept at most 1000 entries in one IN list. */
const IN_LIST_LIMIT = 1000;

let idCounter = 0;
/** Sortable id: rows created in the same millisecond keep insertion order. */
export function newId(): string {
  idCounter = (idCounter + 1) % 36 ** 4;
  return (
    "c" +
    Date.now().toString(36).padStart(9, "0") +
    idCounter.toString(36).padStart(4, "0") +
    randomBytes(6).toString("hex")
  );
}

function columnOf(entity: EntityName, property: string): string {
  const column = ENTITY_META[entity].columns[property];
  if (!column) throw new Error(`Unknown property ${entity}.${property}`);
  return `"${column}"`;
}

/** Collects bind variables while a statement is being put together. */
class SqlBuilder {
  readonly binds: Binds = {};
  private bindCount = 0;
  private aliasCount = 0;

  bind(value: unknown): string {
    const name = `b${this.bindCount++}`;
    this.binds[name] = typeof value === "boolean" ? Number(value) : value;
    return `:${name}`;
  }

  alias(): string {
    return `t${this.aliasCount++}`;
  }

  /** " WHERE …" for the filter, or an empty string when there is none. */
  where(entity: EntityName, alias: string, where: AnyRow | undefined): string {
    const conditions = this.conditions(entity, alias, where);
    return conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
  }

  private conditions(entity: EntityName, alias: string, where: AnyRow | undefined): string[] {
    return Object.entries(where ?? {}).map(([key, value]) => {
      const relation = ENTITY_META[entity].relations[key];
      if (relation) return this.exists(entity, alias, relation, value as AnyRow);
      return this.condition(`${alias}.${columnOf(entity, key)}`, value, `${entity}.${key}`);
    });
  }

  private exists(entity: EntityName, alias: string, relation: RelationMeta, where: AnyRow): string {
    const inner = this.alias();
    const join =
      relation.type === "belongsTo"
        ? `${inner}."ID" = ${alias}.${columnOf(entity, relation.key)}`
        : `${inner}.${columnOf(relation.target, relation.key)} = ${alias}."ID"`;
    const all = [join, ...this.conditions(relation.target, inner, where)].join(" AND ");
    return `EXISTS (SELECT 1 FROM ${ENTITY_META[relation.target].table} ${inner} WHERE ${all})`;
  }

  private condition(column: string, value: unknown, label: string): string {
    // A forgotten value must never widen a query into "every row".
    if (value === undefined) throw new Error(`Undefined filter value for ${label}`);
    if (value === null) return `${column} IS NULL`;
    if (typeof value !== "object" || value instanceof Date) return `${column} = ${this.bind(value)}`;

    const filter = value as Filter<unknown>;
    if (filter.in) return this.inList(column, filter.in);
    if (filter.startsWith !== undefined) {
      const escaped = filter.startsWith.replace(/[\\%_]/g, "\\$&");
      return `${column} LIKE ${this.bind(`${escaped}%`)} ESCAPE '\\'`;
    }
    if (filter.not === null) return `${column} IS NOT NULL`;
    if (filter.not !== undefined) return `${column} <> ${this.bind(filter.not)}`;
    if (filter.equals !== undefined && filter.equals !== null) {
      const bound = this.bind(filter.equals);
      return filter.mode === "insensitive"
        ? `UPPER(${column}) = UPPER(${bound})`
        : `${column} = ${bound}`;
    }
    throw new Error(`Unsupported filter for ${label}`);
  }

  inList(column: string, values: unknown[]): string {
    if (values.length === 0) return "1 = 0";
    const lists: string[] = [];
    for (let start = 0; start < values.length; start += IN_LIST_LIMIT) {
      const chunk = values.slice(start, start + IN_LIST_LIMIT).map((value) => this.bind(value));
      lists.push(`${column} IN (${chunk.join(", ")})`);
    }
    return lists.length === 1 ? lists[0] : `(${lists.join(" OR ")})`;
  }
}

function fromDatabase(entity: EntityName, raw: AnyRow): AnyRow {
  const { columns, booleans } = ENTITY_META[entity];
  return Object.fromEntries(
    Object.entries(columns).map(([property, column]) => {
      const value = raw[column] ?? null;
      return [property, booleans.includes(property) ? value === 1 : value];
    }),
  );
}

async function selectRows(entity: EntityName, args: AnyArgs): Promise<AnyRow[]> {
  const meta = ENTITY_META[entity];
  const sql = new SqlBuilder();
  const alias = sql.alias();
  const columns = Object.values(meta.columns).map((column) => `${alias}."${column}"`);
  const where = sql.where(entity, alias, args.where);

  const orders = [args.orderBy ?? []].flat().flatMap((entry) =>
    Object.entries(entry).map(
      ([key, direction]) =>
        `${alias}.${columnOf(entity, key)} ${direction === "desc" ? "DESC" : "ASC"}`,
    ),
  );
  // The id tie-break keeps rows with equal timestamps in insertion order.
  if (orders.length > 0) orders.push(`${alias}."ID" ASC`);
  const orderBy = orders.length > 0 ? ` ORDER BY ${orders.join(", ")}` : "";
  const limit = args.take === undefined ? "" : ` FETCH FIRST ${Math.trunc(args.take)} ROWS ONLY`;

  const { rows } = await execute<AnyRow>(
    `SELECT ${columns.join(", ")} FROM ${meta.table} ${alias}${where}${orderBy}${limit}`,
    sql.binds,
  );
  return rows.map((row) => fromDatabase(entity, row));
}

/** Loads the requested relations, then keeps only the selected properties. */
async function shape(entity: EntityName, rows: AnyRow[], args: AnyArgs): Promise<AnyRow[]> {
  const requested = args.select ?? args.include;
  if (!requested || rows.length === 0) return rows;

  const meta = ENTITY_META[entity];
  const shaped: AnyRow[] = rows.map((row) =>
    args.select
      ? Object.fromEntries(
          Object.keys(requested)
            .filter((key) => key in meta.columns)
            .map((key) => [key, row[key]]),
        )
      : { ...row },
  );

  for (const [name, options] of Object.entries(requested)) {
    if (name in meta.columns) continue;
    if (name === "_count") {
      const wanted = Object.keys((options as { select: AnyRow }).select);
      const counts = await Promise.all(wanted.map((key) => countRelated(entity, key, rows)));
      shaped.forEach((target, i) => {
        target._count = Object.fromEntries(
          wanted.map((key, k) => [key, counts[k].get(rows[i].id as string) ?? 0]),
        );
      });
      continue;
    }

    const relation = meta.relations[name];
    if (!relation) throw new Error(`Unknown property ${entity}.${name}`);
    const relationArgs: AnyArgs = options === true ? {} : (options as AnyArgs);
    const [localKey, remoteKey] =
      relation.type === "belongsTo" ? [relation.key, "id"] : ["id", relation.key];
    const keys = [...new Set(rows.map((row) => row[localKey]).filter((key) => key !== null))];
    const related =
      keys.length === 0
        ? []
        : await selectRows(relation.target, {
            where: { ...relationArgs.where, [remoteKey]: { in: keys } },
            orderBy: relationArgs.orderBy,
          });
    const relatedShaped = await shape(relation.target, related, relationArgs);

    const grouped = new Map<unknown, AnyRow[]>();
    related.forEach((row, i) => {
      const bucket = grouped.get(row[remoteKey]) ?? [];
      bucket.push(relatedShaped[i]);
      grouped.set(row[remoteKey], bucket);
    });
    shaped.forEach((target, i) => {
      const matches = grouped.get(rows[i][localKey]) ?? [];
      target[name] =
        relation.type === "hasMany" ? matches.slice(0, relationArgs.take) : (matches[0] ?? null);
    });
  }
  return shaped;
}

async function countRelated(
  entity: EntityName,
  name: string,
  rows: AnyRow[],
): Promise<Map<string, number>> {
  const relation = ENTITY_META[entity].relations[name];
  const sql = new SqlBuilder();
  const key = columnOf(relation.target, relation.key);
  const owners = sql.inList(key, rows.map((row) => row.id));
  const { rows: counts } = await execute<{ K: string; N: number }>(
    `SELECT ${key} AS K, COUNT(*) AS N FROM ${ENTITY_META[relation.target].table}` +
      ` WHERE ${owners} GROUP BY ${key}`,
    sql.binds,
  );
  return new Map(counts.map((row) => [row.K, row.N]));
}

export class OracleRepository<E extends EntityName> {
  constructor(private readonly entity: E) {}

  async findMany<const A extends FindArgs<E>>(args?: A): Promise<Result<E, A>[]> {
    const query = (args ?? {}) as unknown as AnyArgs;
    const rows = await selectRows(this.entity, query);
    return (await shape(this.entity, rows, query)) as Result<E, A>[];
  }

  async findFirst<const A extends FindArgs<E>>(args?: A): Promise<Result<E, A> | null> {
    const rows = await this.findMany({ ...args, take: 1 } as unknown as A);
    return rows[0] ?? null;
  }

  /** Lookup by id or another unique column. */
  async findUnique<const A extends FindArgs<E> & { where: Where<E> }>(
    args: A,
  ): Promise<Result<E, A> | null> {
    return this.findFirst(args);
  }

  async findUniqueOrThrow<const A extends FindArgs<E> & { where: Where<E> }>(
    args: A,
  ): Promise<Result<E, A>> {
    const row = await this.findFirst(args);
    if (!row) throw new Error(`${this.entity} not found`);
    return row;
  }

  async count(args: { where?: Where<E> } = {}): Promise<number> {
    return this.aggregate("COUNT(*)", args.where);
  }

  async sum(field: keyof Row<E> & string, args: { where?: Where<E> } = {}): Promise<number> {
    return this.aggregate(`COALESCE(SUM(${columnOf(this.entity, field)}), 0)`, args.where);
  }

  private async aggregate(expression: string, where: Where<E> | undefined): Promise<number> {
    const sql = new SqlBuilder();
    const alias = sql.alias();
    const filter = sql.where(this.entity, alias, where as AnyRow | undefined);
    const { rows } = await execute<{ N: number }>(
      `SELECT ${expression} AS N FROM ${ENTITY_META[this.entity].table} ${alias}${filter}`,
      sql.binds,
    );
    return rows[0].N;
  }

  async create<const A extends { data: CreateData<E>; select?: Select<E> }>(
    args: A,
  ): Promise<Result<E, A>> {
    const meta = ENTITY_META[this.entity];
    const row: AnyRow = { id: newId(), ...meta.defaults() };
    for (const [key, value] of Object.entries(args.data)) {
      if (value !== undefined) row[key] = value;
    }

    const sql = new SqlBuilder();
    const names = Object.keys(row).map((key) => columnOf(this.entity, key));
    const values = Object.values(row).map((value) => sql.bind(value));
    await execute(
      `INSERT INTO ${meta.table} (${names.join(", ")}) VALUES (${values.join(", ")})`,
      sql.binds,
    );

    const stored = Object.fromEntries(
      Object.keys(meta.columns).map((key) => [key, row[key] ?? null]),
    );
    const [result] = await shape(this.entity, [stored], { select: args.select as AnyRow });
    return result as Result<E, A>;
  }

  /** Updates exactly one row, found by id or another unique column. */
  async update<const A extends { where: Where<E>; data: Partial<Row<E>>; select?: Select<E> }>(
    args: A,
  ): Promise<Result<E, A>> {
    const meta = ENTITY_META[this.entity];
    const [current] = await selectRows(this.entity, { where: args.where as AnyRow, take: 1 });
    if (!current) throw new Error(`${this.entity} to update was not found`);

    const changes: AnyRow = "updatedAt" in meta.columns ? { updatedAt: new Date() } : {};
    for (const [key, value] of Object.entries(args.data)) {
      if (value !== undefined) changes[key] = value;
    }
    if (Object.keys(changes).length > 0) {
      const sql = new SqlBuilder();
      const assignments = Object.entries(changes).map(
        ([key, value]) => `${columnOf(this.entity, key)} = ${sql.bind(value)}`,
      );
      await execute(
        `UPDATE ${meta.table} SET ${assignments.join(", ")} WHERE "ID" = ${sql.bind(current.id)}`,
        sql.binds,
      );
    }
    const [result] = await shape(this.entity, [{ ...current, ...changes }], {
      select: args.select as AnyRow,
    });
    return result as Result<E, A>;
  }

  async deleteMany(args: { where: Where<E> }): Promise<{ count: number }> {
    const sql = new SqlBuilder();
    const alias = sql.alias();
    const filter = sql.where(this.entity, alias, args.where as AnyRow);
    if (!filter) throw new Error(`Refusing to delete every ${this.entity} row`);
    const { rowsAffected } = await execute(
      `DELETE FROM ${ENTITY_META[this.entity].table} ${alias}${filter}`,
      sql.binds,
    );
    return { count: rowsAffected };
  }
}
