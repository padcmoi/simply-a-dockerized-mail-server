import { MigrationInterface, QueryRunner } from "typeorm";

export class PostfixRelayProviders1797939930173 implements MigrationInterface {
  name = "PostfixRelayProviders1797939930173";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`postfix_relays\` CHANGE \`provider\` \`provider\` enum ('brevo', 'ses', 'scaleway', 'mailgun-eu', 'mailgun', 'sendgrid', 'postmark', 'mailjet', 'sparkpost-eu', 'sparkpost', 'smtp2go', 'elastic-email', 'mandrill', 'google-workspace', 'custom') NOT NULL`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`postfix_relays\` CHANGE \`provider\` \`provider\` enum ('brevo', 'custom') NOT NULL`);
  }
}
