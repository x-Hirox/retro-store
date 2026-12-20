/**
 * Shared Zod schemas for API request validation.
 * Prefer these over ad-hoc checks for new sensitive endpoints.
 * Existing controllers still use validate.ts helpers — migrate gradually.
 */
import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .min(6)
  .max(120);

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
  /** Optional Turnstile token when client widget is enabled. */
  turnstileToken: z.string().trim().min(1).max(2048).optional(),
});

export const orderItemSchema = z.object({
  product: z.string().min(1).max(64),
  quantity: z.number().int().min(1).max(20),
  color: z.string().trim().max(40).optional(),
});

export const createOrderBodySchema = z.object({
  orderItems: z.array(orderItemSchema).min(1).max(30),
  shippingAddress: z
    .object({
      fullName: z.string().trim().max(80).optional(),
      address: z.string().trim().min(1).max(120),
      city: z.string().trim().min(1).max(60),
      postalCode: z.string().trim().max(20).optional(),
      phone: z.string().trim().min(1).max(40),
    })
    .passthrough(),
  paymentMethod: z.string().trim().max(32).optional(),
  shippingZone: z.string().trim().max(32).optional(),
  deliveryMethod: z.enum(["standard", "wolt"]).optional(),
  applyStoreCredit: z.boolean().optional(),
  turnstileToken: z.string().trim().min(1).max(2048).optional(),
});

export type LoginBody = z.infer<typeof loginBodySchema>;
export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;
