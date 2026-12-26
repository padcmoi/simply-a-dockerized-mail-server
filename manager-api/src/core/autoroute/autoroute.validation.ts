import { z } from "zod";

const folderName = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^\r\n]+$/, "A folder name holds no line break");

// The folders of a mailbox that take auto-routing, the whole list at once;
// every name is checked against the mailbox's folders in AutorouteService.
// `deleteRulesOf`: the folders switched off whose AUTOROUTER rules are deleted.
export const updateAutorouteSchema = z
  .object({
    folders: z.array(folderName).max(1000),
    deleteRulesOf: z.array(folderName).max(1000).optional(),
  })
  .strict();

export type UpdateAutorouteDto = z.infer<typeof updateAutorouteSchema>;
