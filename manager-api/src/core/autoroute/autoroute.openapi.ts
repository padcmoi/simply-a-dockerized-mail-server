export const AUTOROUTE_EXAMPLE = {
  folders: [
    { name: "Factures", enabled: true },
    { name: "Été/Août", enabled: false },
  ],
  rules: [
    { sender: "billing@example.com", folder: "Factures", condition: null, disabled: false, folderEnabled: true },
    {
      sender: "news@example.org",
      folder: "Été/Août",
      condition: 'allof (address :contains "From" "@example.org")',
      disabled: false,
      folderEnabled: false,
    },
  ],
};

export const AUTOROUTE_STATE_DESCRIPTION =
  "`folders` lists the mailbox's folders that can take auto-routing (the system folders never do), each with `enabled` when moving a mail from the Inbox into it writes or changes the sender's AUTOROUTER rule; no folder is enabled until one is enabled here. `rules` lists the AUTOROUTER rules of the mailbox's active Sieve script: `condition` is null while the rule is still the generated one on the sender's address and holds the test as rewritten in the webmail otherwise, and `folderEnabled` says whether the rule's folder is enabled.";

export const AUTOROUTE_UPDATE_DESCRIPTION =
  "Replaces the whole list: a folder left out no longer takes auto-routing. Every name must be one of the `folders` the GET answers, under the name a mail client shows (`/` between levels), or the call is refused with `autoroute.unknownFolder`. `deleteRulesOf` names folders whose AUTOROUTER rules are deleted from the active Sieve script, the folders the manager switched off; every other rule is left as it is. A protected mailbox takes it too: auto-routing is a mail client setting, not the mailbox itself. Answers the same body as the GET.";
