import { Column, Entity, PrimaryColumn } from "typeorm";
import { RELAY_PROVIDERS, type RelayProvider } from "../postfix/postfix-settings.validation";

// Kept in local mode, for a return to relay mode. `secret_cipher` is AES-256-GCM sealed with the pepper.
@Entity({ name: "postfix_relays" })
export class PostfixRelay {
  @PrimaryColumn({ name: "id", type: "varchar", length: 32 })
  id!: string;

  @Column({ name: "position", type: "tinyint", unsigned: true })
  position!: number;

  @Column({ name: "provider", type: "enum", enum: RELAY_PROVIDERS })
  provider!: RelayProvider;

  @Column({ name: "host", type: "varchar", length: 253 })
  host!: string;

  @Column({ name: "port", type: "smallint", unsigned: true })
  port!: number;

  @Column({ name: "username", type: "varchar", length: 255 })
  username!: string;

  @Column({ name: "spf", type: "varchar", length: 255 })
  spf!: string;

  @Column({ name: "secret_cipher", type: "text" })
  secretCipher!: string;

  @Column({ name: "created_at", type: "datetime", default: () => "CURRENT_TIMESTAMP" })
  createdAt!: Date;

  @Column({
    name: "updated_at",
    type: "datetime",
    default: () => "CURRENT_TIMESTAMP",
    onUpdate: "CURRENT_TIMESTAMP",
  })
  updatedAt!: Date;
}
