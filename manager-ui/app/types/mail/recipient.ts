export type ReservedMailbox = "postmaster" | "dmarc_reports";

// A mailbox, in the shapes the API answers with.

// The administration list's row: quota and usage plus the edit stamp.
export interface RecipientRow {
  id: number;
  isProtected: number;
  email: string;
  quota: string;
  usedBytes: string;
  active: number;
  // The account the mailbox belongs to, joined by the list route: the id is
  // what the owner column links to, the address is what it shows. Both null
  // when the mailbox belongs to nobody.
  ownerId: string | null;
  ownerEmail: string | null;
  userStartDate: string | null;
  userEndDate: string | null;
  // `virtual_users.last_activity` carries `ON UPDATE current_timestamp()`: it
  // stamps the row's last edit, not mail traffic. Postfix-legacy name, kept.
  lastActivity: string | null;
  createdAt: string;
  reserved: ReservedMailbox | null;
}

// What the edit page loads: no activity stamp, but the owner it can hand over.
export interface RecipientDetail {
  id: number;
  email: string;
  quota: string;
  usedBytes: string;
  active: number;
  ownerEmail: string | null;
  createdAt: string;
  lastActivity: string | null;
  userStartDate: string | null;
  userEndDate: string | null;
  reserved: ReservedMailbox | null;
}

// What an account owns, from the admin account detail and the profile.
export interface OwnedRecipientSummary {
  id: number;
  email: string;
  domain: string;
  active: boolean;
  // Sent by the personal space's overview only.
  protected?: boolean;
  quota: string;
  userStartDate?: string | null;
  userEndDate?: string | null;
  createdAt?: string;
  lastActivity?: string | null;
}

// The personal space's reading of the same mailbox, usage included.
export interface OwnedRecipient extends OwnedRecipientSummary {
  usedBytes: string;
}

// The auto-routing of an owned mailbox: its folders that can take it, each with
// its switch, and the AUTOROUTER rules its Sieve script holds.
export interface AutorouteFolder {
  name: string;
  enabled: boolean;
}

export interface AutorouteRule {
  sender: string;
  folder: string;
  // The test as rewritten in the webmail; null while it is the generated one.
  condition: string | null;
  disabled: boolean;
  folderEnabled: boolean;
}

export interface MailboxAutoroute {
  folders: AutorouteFolder[];
  rules: AutorouteRule[];
}

export interface RecipientHeadroom {
  domainQuota: number;
  allocated: number;
  available: number;
}
