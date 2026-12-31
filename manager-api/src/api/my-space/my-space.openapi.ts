import { applyDecorators } from "@nestjs/common";
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiSecurity, ApiTags } from "@nestjs/swagger";
import {
  AUTOROUTE_EXAMPLE,
  AUTOROUTE_STATE_DESCRIPTION,
  AUTOROUTE_UPDATE_DESCRIPTION,
} from "../../core/autoroute/autoroute.openapi";

export const MySpaceApi = () => applyDecorators(ApiTags("my-space"), ApiSecurity("apiToken"));

const recipientIdParam = () =>
  ApiParam({ name: "id", type: Number, example: 1, description: "Id of a recipient the caller owns" });
const aliasIdParam = () => ApiParam({ name: "id", type: Number, example: 1, description: "Id of an alias the caller owns" });

export const GetMyRecipientDocs = () =>
  applyDecorators(recipientIdParam(), ApiOperation({ summary: "Read one recipient the caller owns" }));

export const UpdateMyRecipientDocs = () =>
  applyDecorators(
    recipientIdParam(),
    ApiOperation({
      summary: "Change the password or the active flag of a recipient the caller owns",
      description: "A protected recipient answers 403 `protection.locked`, unless the body only changes its password.",
    })
  );

export const GetMyAutorouteDocs = () =>
  applyDecorators(
    recipientIdParam(),
    ApiOperation({
      summary: "Read the auto-routing of a mailbox the caller owns",
      description: AUTOROUTE_STATE_DESCRIPTION,
    }),
    ApiOkResponse({ schema: { example: AUTOROUTE_EXAMPLE } })
  );

export const UpdateMyAutorouteDocs = () =>
  applyDecorators(
    recipientIdParam(),
    ApiOperation({
      summary: "Choose the folders of a mailbox the caller owns that take auto-routing",
      description: AUTOROUTE_UPDATE_DESCRIPTION,
    }),
    ApiBody({ schema: { example: { folders: ["Factures"], deleteRulesOf: ["Été/Août"] } } }),
    ApiOkResponse({ schema: { example: AUTOROUTE_EXAMPLE } })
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
