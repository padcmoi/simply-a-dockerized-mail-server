import { describe, it, expect } from "vitest";
import { activityDetail } from "~/utils/activity-detail";

describe("activityDetail", () => {
  it("reads each changed field as a diff, the old value in red and the new one in green", () => {
    const { diffs, facts } = activityDetail({ sendingEnabled: true, changes: { sendHour: { from: 3, to: 23 } } });
    expect(diffs).toEqual([
      {
        name: "sendHour",
        lines: [
          { sign: "-", text: "3" },
          { sign: "+", text: "23" },
        ],
        added: 1,
        removed: 1,
        opaque: false,
      },
    ]);
    expect(facts).toEqual([{ key: "sendingEnabled", value: "true" }]);
  });

  it("shows a value set for the first time as an addition only", () => {
    const { diffs } = activityDetail({ changes: { quota: { from: null, to: "10485760" } } });
    expect(diffs[0]?.lines).toEqual([{ sign: "+", text: "10485760" }]);
  });

  it("keeps a secret opaque, with no value to show", () => {
    const { diffs } = activityDetail({ changes: { password: { changed: true } } });
    expect(diffs[0]).toMatchObject({ name: "password", opaque: true, lines: [] });
  });

  it("lists a set replaced whole one member per line", () => {
    const { diffs } = activityDetail({ changes: { permissions: { added: ["dkim:rotate"], removed: ["dkim:view", "dkim:edit"] } } });
    expect(diffs[0]).toMatchObject({ added: 1, removed: 2 });
  });

  it("has nothing to read on a line without details, such as a sign-in", () => {
    expect(activityDetail(null)).toEqual({ diffs: [], facts: [] });
  });
});
