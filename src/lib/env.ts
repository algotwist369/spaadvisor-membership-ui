import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url(),
  NEXT_PUBLIC_RAZORPAY_KEY: z.string().min(1),
  // Key for decrypting `{ _enc: true }` API responses. Optional so a missing key
  // never takes the whole app down; encrypted responses then fail as normal errors.
  NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY: z.string().min(1).optional(),
});

export const env = envSchema.parse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_RAZORPAY_KEY: process.env.NEXT_PUBLIC_RAZORPAY_KEY,
  NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY: process.env.NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY,
});
