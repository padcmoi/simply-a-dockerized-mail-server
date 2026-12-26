import { applyDecorators } from "@nestjs/common";
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiSecurity, ApiTags } from "@nestjs/swagger";

export const MySpaceApi = () => applyDecorators(ApiTags("my-space"), ApiSecurity("apiToken"));

const recipientIdParam = () =>
  ApiParam({ name: "id", type: Number, example: 1, description: "Id of a recipient the caller owns" });
const aliasIdParam = () => ApiParam({ name: "id", type: Number, example: 1, description: "Id of an alias the caller owns" });

export const GetMyRecipientDocs = () =>
  applyDecorators(recipientIdParam(), ApiOperation({ summary: "Read one recipient the caller owns" }));

export const UpdateMyRecipientDocs = () =>
  applyDecorators(
    recipientIdParam(),
    ApiOperation({ summary: "Change the password or the active flag of a recipient the caller owns" })
  );

const autorouteExample = {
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

export const GetMyAutorouteDocs = () =>
  applyDecorators(
    recipientIdParam(),
    ApiOperation({
      summary: "Read the auto-routing of a mailbox the caller owns",
      description:
        "`folders` lists the mailbox's folders that can take auto-routing (the system folders never do), each with `enabled` when moving a mail from the Inbox into it writes or changes the sender's AUTOROUTER rule; no folder is enabled until the owner enables it. `rules` lists the AUTOROUTER rules of the mailbox's active Sieve script: `condition` is null while the rule is still the generated one on the sender's address and holds the test as rewritten in the webmail otherwise, and `folderEnabled` says whether the rule's folder is enabled.",
    }),
    ApiOkResponse({ schema: { example: autorouteExample } })
  );

export const UpdateMyAutorouteDocs = () =>
  applyDecorators(
    recipientIdParam(),
    ApiOperation({
      summary: "Choose the folders of a mailbox the caller owns that take auto-routing",
      description:
        "Replaces the whole list: a folder left out no longer takes auto-routing. Every name must be one of the `folders` the GET answers, under the name a mail client shows (`/` between levels), or the call is refused with `autoroute.unknownFolder`. The rules already written are not touched. Answers the same body as the GET.",
    }),
    ApiBody({ schema: { example: { folders: ["Factures"] } } }),
    ApiOkResponse({ schema: { example: autorouteExample } })
  );

export const GetMyAliasDocs = () => applyDecorators(aliasIdParam(), ApiOperation({ summary: "Read one alias the caller owns" }));

export const UpdateMyAliasDocs = () =>
  applyDecorators(aliasIdParam(), ApiOperation({ summary: "Change the destination of an alias the caller owns" }));

export const DeleteMyRecipientDocs = () =>
  applyDecorators(recipientIdParam(), ApiOperation({ summary: "Delete a recipient the caller owns" }));

export const DeleteMyAliasDocs = () =>
  applyDecorators(aliasIdParam(), ApiOperation({ summary: "Delete an alias the caller owns" }));

const domainIdParam = () =>
  ApiParam({ name: "domainId", type: Number, example: 1, description: "Id of a domain the caller is delegated on" });

export const ListMyDelegationsDocs = () =>
  applyDecorators(ApiOperation({ summary: "List the delegations the caller holds, with usage against each cap" }));

export const CreateMyRecipientDocs = () =>
  applyDecorators(
    domainIdParam(),
    ApiOperation({ summary: "Create an owned recipient within the caller's delegation on the domain" })
  );

export const CreateMyAliasDocs = () =>
  applyDecorators(
    domainIdParam(),
    ApiOperation({ summary: "Create an owned alias within the caller's delegation on the domain" })
  );
