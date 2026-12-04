import { z } from "zod";
import { loyaltyPhoneSchema } from "./loyalty-phone";

export const manualPointsInput = z.object({
  phone: loyaltyPhoneSchema,
  points: z.number().int().min(1).max(1000000),
  reason: z.string().trim().min(1).max(250),
  requestId: z.string().uuid(),
});