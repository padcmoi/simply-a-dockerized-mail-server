import { z } from "zod";
import { MIN_RECIPIENT_QUOTA_BYTES } from "../domains/recipients/recipients.validation";

// Owner-side edit of a mailbox the caller owns: password, the active flag and
// the quota. The quota change is only honoured under a delegation on the
// mailbox's domain and a raise spends the delegated budget (checked in
// MySpaceService). The address is the mailbox identity and is never accepted.
// At least one field must be present so an empty body is a 400, not a silent
// 200.
export const updateMyRecipientSchema = z
  .object({
    password: z.string().min(8).max(255).optional(),
    active: z.boolean().optional(),
    quota: z
      .number()
      .int()
      .min(MIN_RECIPIENT_QUOTA_BYTES, `Recipient quota must be at least ${MIN_RECIPIENT_QUOTA_BYTES} bytes (1 MB)`)
      .optional(),
    userStartDate: z.iso.date().nullable().optional(),
    userEndDate: z.iso.date().nullable().optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.password !== undefined ||
      v.active !== undefined ||
      v.quota !== undefined ||
      v.userStartDate !== undefined ||
      v.userEndDate !== undefined,
    { message: "Provide a password, an active flag, a quota or a validity date to update" }
  );

// Owner-side edit of an alias the caller owns: only the destination. The source
// is the address the domain owner handed over and is never rebuilt from the body.
export const updateMyAliasSchema = z
  .object({
    destination: z
      .email()
      .max(255)
      .transform((v) => v.toLowerCase())
      .optional(),
    userStartDate: z.iso.date().nullable().optional(),
    userEndDate: z.iso.date().nullable().optional(),
  })
  .strict()
  .refine((v) => v.destination !== undefined || v.userStartDate !== undefined || v.userEndDate !== undefined, {
    message: "Provide a destination or a validity date to update",
  });

// The folders of an owned mailbox that take auto-routing, the whole list at
// once; every name is checked against the mailbox's folders in AutorouteService.
export const updateMyAutorouteSchema = z
  .object({
    folders: z
      .array(
        z
          .string()
          .min(1)
          .max(255)
          .regex(/^[^\r\n]+$/, "A folder name holds no line break")
      )
      .max(1000),
  })
  .strict();

export type UpdateMyRecipientDto = z.infer<typeof updateMyRecipientSchema>;
export type UpdateMyAliasDto = z.infer<typeof updateMyAliasSchema>;
export type UpdateMyAutorouteDto = z.infer<typeof updateMyAutorouteSchema>;
