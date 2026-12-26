import type { Locales } from "../../Locales";

export default {
  validation: {
    failed: "Some fields were rejected",
  },
  recipients: {
    // A bare "@" opens a linked message (@:some.key) for vue-i18n's compiler
    // and fails the whole file; `{'@'}` is its literal-interpolation escape.
    postmasterReserved: "postmaster{'@'} is reserved and provisioned automatically for every domain",
    alreadyExists: "{email} already exists",
    notFound: "Recipient #{id} no longer exists in {domain}",
    postmasterImmutable: "The postmaster mailbox is managed automatically and cannot be modified",
    postmasterUndeletable: "The postmaster mailbox is managed automatically and cannot be deleted",
    dmarcReportsReserved: "dmarc_reports{'@'} is reserved and provisioned automatically for every domain",
    dmarcReportsUnassignable: "The dmarc_reports mailbox cannot be assigned to an account",
    dmarcReportsImmutable: "The dmarc_reports mailbox is managed automatically and cannot be modified",
    dmarcReportsUndeletable: "The dmarc_reports mailbox is managed automatically and cannot be deleted",
    quotaBelowUsage: "The quota cannot go below the {usedMb} MB {email} already stores",
    quotaExceedsDomain:
      "Only {availableMb} MB left on {domain}: its quota is {domainQuotaMb} MB, of which {allocatedMb} MB are already allocated to its other recipients",
    windowReversed: "The end date cannot come before the start date",
  },
  domains: {
    windowReversed: "The domain's end date cannot come before its start date",
  },
  aliases: {
    windowReversed: "The alias's end date cannot come before its start date",
  },
  mail: {
    notConfigured: "Outbound mail is not configured, so nothing can be sent",
    otpInvalid: "Invalid or expired verification code",
    sendFailed: "Sending failed: {detail}",
  },
  delegations: {
    quotaExceedsDomain: "Cannot grant {requestedMb} MB on {domain}: only {grantableMb} MB can still be committed",
    ownerNotDelegable: "The domain owner already manages everything and needs no delegation",
    noDelegation: "You have no delegation on this domain",
    recipientCapReached: "You've reached your mailbox cap ({max})",
    aliasCapReached: "You've reached your alias cap ({max})",
    reserveExceeded:
      "That mailbox wouldn't fit your granted quota ({usedMb} of {reservedMb} MB used, {requestedMb} MB requested)",
  },
  auth: {
    wrongPassword: "The current password is incorrect",
  },
  mfa: {
    challengeExpired: "The sign-in has expired, start again from the beginning",
    invalidCode: "This code is not valid",
    invalidAnswer: "That is not the expected answer",
    tooManyAttempts: "Too many wrong answers, try again in a few minutes",
    resendTooSoon: "A code has just been sent, give it a moment",
    methodUnavailable: "That way is not available for this account",
  },
  securityQuestion: {
    alreadySet: "Your security question is already set and cannot change",
    required: "Choose your security question first",
  },
  postfix: {
    domainNotHosted: "{domain} is not an active domain hosted on this server",
    relaySecretMissing: "No key is stored for the relay {host}: type it in",
  },
  protection: {
    locked: "This item is protected: it can be neither edited, nor deleted, nor given another owner",
    domainHoldsProtected: "This domain holds {count} protected mailbox(es) or alias(es) and cannot be deleted",
  },
  backup: {
    notConfigured: "The backup is not installed on the server",
    alreadyInstalled: "The backup is already installed on the server",
    notListening:
      "The server does not listen for the manager: run ./backup.sh once on the server, as root, at the root of the project",
    fileUnavailable: "This archive is not on the server anymore",
    retrievalBusy: "An archive is already being downloaded from the off-site server",
  },
  autoroute: {
    unknownFolder: "{folder} is not a folder of this mailbox that can take auto-routing",
  },
  twoFactor: {
    alreadyEnabled: "Two-factor authentication is already enabled",
    notEnabled: "Two-factor authentication is not enabled",
    noSetupPending: "No setup is pending: start again from the beginning",
    invalidCode: "This code is not valid",
    tooManyAttempts: "Too many wrong codes, try again in a few minutes",
    challengeExpired: "The sign-in has expired, start again from the beginning",
  },
} satisfies Locales["apiErrors"];
