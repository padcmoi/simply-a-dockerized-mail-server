import type { Locales } from "../../Locales";

export default {
  validation: {
    failed: "Certains champs ont été refusés",
  },
  recipients: {
    // A bare "@" opens a linked message (@:some.key) for vue-i18n's compiler
    // and fails the whole file; `{'@'}` is its literal-interpolation escape.
    postmasterReserved: "postmaster{'@'} est réservé et provisionné automatiquement pour chaque domaine",
    alreadyExists: "{email} existe déjà",
    notFound: "Le destinataire #{id} n'existe plus dans {domain}",
    postmasterImmutable: "La boîte postmaster est gérée automatiquement et ne peut pas être modifiée",
    postmasterUndeletable: "La boîte postmaster est gérée automatiquement et ne peut pas être supprimée",
    dmarcReportsReserved: "dmarc_reports{'@'} est réservé et provisionné automatiquement pour chaque domaine",
    dmarcReportsUnassignable: "La boîte dmarc_reports ne peut pas être attribuée à un compte",
    dmarcReportsImmutable: "La boîte dmarc_reports est gérée automatiquement et ne peut pas être modifiée",
    dmarcReportsUndeletable: "La boîte dmarc_reports est gérée automatiquement et ne peut pas être supprimée",
    quotaBelowUsage: "Le quota ne peut pas descendre sous les {usedMb} Mo déjà occupés par {email}",
    quotaExceedsDomain:
      "Il ne reste que {availableMb} Mo sur {domain} : son quota est de {domainQuotaMb} Mo, dont {allocatedMb} Mo déjà attribués à ses autres destinataires",
    windowReversed: "La date de fin ne peut pas précéder la date de début",
  },
  domains: {
    windowReversed: "La date de fin du domaine ne peut pas précéder sa date de début",
  },
  aliases: {
    windowReversed: "La date de fin de l'alias ne peut pas précéder sa date de début",
  },
  mail: {
    notConfigured: "Le serveur de mail sortant n'est pas configuré, aucun envoi n'est possible",
    otpInvalid: "Code de vérification invalide ou expiré",
    sendFailed: "Échec de l'envoi : {detail}",
  },
  delegations: {
    quotaExceedsDomain: "Impossible d'octroyer {requestedMb} Mo sur {domain} : seuls {grantableMb} Mo restent engageables",
    ownerNotDelegable: "Le propriétaire du domaine gère déjà tout et n'a besoin d'aucune délégation",
    noDelegation: "Vous n'avez aucune délégation sur ce domaine",
    recipientCapReached: "Vous avez atteint votre plafond de boîtes ({max})",
    aliasCapReached: "Vous avez atteint votre plafond d'alias ({max})",
    reserveExceeded:
      "Cette boîte dépasserait votre quota octroyé ({usedMb} sur {reservedMb} Mo utilisés, {requestedMb} Mo demandés)",
  },
  auth: {
    wrongPassword: "Le mot de passe actuel est incorrect",
  },
  mfa: {
    challengeExpired: "La connexion a expiré, recommencez depuis le début",
    invalidCode: "Ce code n'est pas valide",
    invalidAnswer: "Cette réponse n'est pas la bonne",
    tooManyAttempts: "Trop de réponses refusées, réessayez dans quelques minutes",
    resendTooSoon: "Un code vient d'être envoyé, patientez un instant",
    methodUnavailable: "Cette méthode n'est pas disponible pour ce compte",
  },
  securityQuestion: {
    alreadySet: "Votre question de sécurité est déjà enregistrée et ne peut plus changer",
    required: "Choisissez d'abord votre question de sécurité",
  },
  postfix: {
    domainNotHosted: "{domain} n'est pas un domaine actif hébergé sur ce serveur",
    relaySecretMissing: "Aucune clé n'est enregistrée pour le relais {host} : saisissez-la",
  },
  protection: {
    locked: "Cet élément est protégé : il ne peut être ni modifié, ni supprimé, ni changer de propriétaire",
    domainHoldsProtected: "Ce domaine contient {count} boîte(s) ou alias protégé(s) et ne peut pas être supprimé",
  },
  backup: {
    notConfigured: "La sauvegarde n'est pas installée sur le serveur",
    alreadyInstalled: "La sauvegarde est déjà installée sur le serveur",
    notListening:
      "Le serveur n'attend pas les demandes du manager : lancer une fois ./backup.sh sur le serveur, en root, à la racine du projet",
    fileUnavailable: "Cette archive n'est plus sur le serveur",
    retrievalBusy: "Une archive est déjà en cours de téléchargement depuis le serveur distant",
  },
  autoroute: {
    unknownFolder: "{folder} n'est pas un dossier de cette boîte qui peut prendre le tri automatique",
  },
  twoFactor: {
    alreadyEnabled: "L'authentification à deux facteurs est déjà activée",
    notEnabled: "L'authentification à deux facteurs n'est pas activée",
    noSetupPending: "Aucune activation en cours : recommencez depuis le début",
    invalidCode: "Ce code n'est pas valide",
    tooManyAttempts: "Trop de codes refusés, réessayez dans quelques minutes",
    challengeExpired: "La connexion a expiré, recommencez depuis le début",
  },
} satisfies Locales["apiErrors"];
