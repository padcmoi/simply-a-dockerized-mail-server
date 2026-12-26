import { z } from "zod";

// The folders of a mailbox that take auto-routing, the whole list at once;
// every name is checked against the mailbox's folders in AutorouteService.
export const updateAutorouteSchema = z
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

export type UpdateAutorouteDto = z.infer<typeof updateAutorouteSchema>;
