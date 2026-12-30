import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appointmentRequests } from "@/db/schema";
import { ApiError, handler, readJson } from "@/lib/api";
import { requireStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";

/** Staff can move an appointment request through its workflow states. */
export const POST = handler(async (req) => {
  const staff = await requireStaff();
  const body = z
    .object({ id: z.string().uuid(), status: z.enum(["requested", "scheduled", "completed", "cancelled"]) })
    .parse(await readJson(req));
  const [updated] = await db
    .update(appointmentRequests)
    .set({ status: body.status })
    .where(eq(appointmentRequests.id, body.id))
    .returning({ id: appointmentRequests.id });
  if (!updated) throw new ApiError(404, "not_found");
  await audit({ id: staff.id, email: staff.email }, "doctor.appointment_update", { type: "appointment", id: body.id }, { status: body.status });
  return { ok: true };
});
