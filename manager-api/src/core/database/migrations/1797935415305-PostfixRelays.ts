import { MigrationInterface, QueryRunner } from "typeorm";

export class PostfixRelays1797935415305 implements MigrationInterface {
  name = "PostfixRelays1797935415305";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`postfix_relays\` (\`id\` varchar(32) NOT NULL, \`position\` tinyint UNSIGNED NOT NULL, \`provider\` enum ('brevo', 'custom') NOT NULL, \`host\` varchar(253) NOT NULL, \`port\` smallint UNSIGNED NOT NULL, \`username\` varchar(255) NOT NULL, \`spf\` varchar(255) NOT NULL, \`secret_cipher\` text NOT NULL, \`created_at\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP(), \`updated_at\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP() ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE \`postfix_relays\``);
  }
}
