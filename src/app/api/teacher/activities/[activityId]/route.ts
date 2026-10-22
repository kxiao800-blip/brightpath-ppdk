import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import {
  deleteActivity,
  getActivityForEdit,
  updateActivity,
  type ContentInput,
} from "@/lib/services/content";

/**
 * /api/teacher/activities/[activityId] (T8.4):
 *  GET    — editor payload (metadata + questions rebuilt from items)
 *  PATCH  — edit content, revision + 1; history keeps the answered revision
 *  DELETE — soft delete; child queues lose it, reports keep the past
 */

export async function GET(
  req: Request,
  { params }: { params: Promise<{ activityId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const { activityId } = await params;
  return toResponse(await getActivityForEdit(activityId));
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ activityId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const body = await readJson<ContentInput>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { activityId } = await params;
  return toResponse(await updateActivity(activityId, body));
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ activityId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const { activityId } = await params;
  return toResponse(await deleteActivity(activityId));
}
