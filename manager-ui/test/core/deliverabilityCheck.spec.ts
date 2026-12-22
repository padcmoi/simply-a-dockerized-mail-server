import { describe, it, expect } from "vitest";
import { checkTextId } from "~/utils/deliverabilityCheck";

describe("checkTextId", () => {
  it("words every relay row once, and leaves the other checks alone", () => {
    expect(checkTextId("relay-spf-1")).toBe("relay-spf");
    expect(checkTextId("relay-auth-5")).toBe("relay-auth");
    expect(checkTextId("spf-covers-ip")).toBe("spf-covers-ip");
    expect(checkTextId("open-relay")).toBe("open-relay");
  });
});
