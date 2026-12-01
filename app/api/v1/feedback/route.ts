/**
 * /api/v1/feedback
 *
 * GET  → the public ideas board, most-voted first, with the viewer's votes.
 * POST → `{ type: "bug" | "idea" | "other", text, groupId?, appInfo? }` sends
 *        feedback (an idea gets the sender's own vote). Returns 201. The app
 *        sends multipart/form-data instead when it adds a `screenshot`
 *        (image, max 4 MB; same fields as text parts).
 */
import { api, ApiError, badRequest, oneOf, readJson, str } from "@/lib/api/http";
import { BLOB_ACCESS } from "@/lib/photo";
import { MAX_PHOTO_BYTES } from "@/lib/services/games";
import { requireApiUser } from "@/lib/api/session";
import { getIdeas, submitFeedback, type FeedbackType } from "@/lib/db/feedback";
import { requireGroupMember } from "@/lib/db/authz";

const TYPES: FeedbackType[] = ["bug", "idea", "other"];

export const GET = api(async (req) => ({ ideas: await getIdeas(await requireApiUser(req)) }));

export const POST = api(async (req) => {
  const userId = await requireApiUser(req);
  const isForm = (req.headers.get("content-type") ?? "").startsWith("multipart/form-data");
  const form = isForm ? await req.formData().catch(() => null) : null;
  if (isForm && !form) throw new ApiError(400, "bad_request", "Expected multipart/form-data");
  const body: Record<string, unknown> = form
    ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"))
    : await readJson(req);
  const type = oneOf(body, "type", TYPES);
  const text = str(body, "text", 1000);
  if (text.length < 3) throw badRequest("Feedback is too short");
  // Only link a crew the sender is actually in.
  const groupId =
    typeof body.groupId === "string"
      ? await requireGroupMember(userId, body.groupId).then(
          () => body.groupId as string,
          () => null,
        )
      : null;
  const appInfo = typeof body.appInfo === "string" && body.appInfo.trim() ? body.appInfo.trim().slice(0, 200) : null;
  const screenshotUrl = await storeScreenshot(userId, form?.get("screenshot") ?? null);
  await submitFeedback({ userId, type, text, groupId, appInfo, screenshotUrl });
  return new Response(null, { status: 201 });
});

/** Stores the optional screenshot in Vercel Blob; null when there is none. */
async function storeScreenshot(userId: string, file: unknown): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!file.type.startsWith("image/")) throw badRequest("The screenshot must be an image");
  if (file.size > MAX_PHOTO_BYTES) throw badRequest("The screenshot is too large (max 4 MB)");
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  const { put } = await import("@vercel/blob");
  const blob = await put(`feedback/${userId}/${Date.now()}.jpg`, file, { access: BLOB_ACCESS, contentType: file.type });
  return blob.url;
}
