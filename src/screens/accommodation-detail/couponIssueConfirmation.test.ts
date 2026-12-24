import { confirmCouponIssue } from "./couponIssueConfirmation";

describe("coupon issue confirmation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const start = (
    confirmed: boolean,
    check: Parameters<typeof confirmCouponIssue>[0]["check"],
    controller = new AbortController(),
  ) =>
    confirmCouponIssue({
      confirmed,
      check,
      signal: controller.signal,
      isCurrent: () => true,
    });

  it.each([
    // First and last checks, then verdicts for 201/CP003 and CP015 respectively.
    ["SAVING", "SAVED", "saved", "saved"],
    ["NOT_ISSUED", "SAVED", "saved", "saved"],
    ["CP015", "SAVED", "saved", "saved"],
    ["SAVING", "SAVING", "received", "received"],
    ["SAVING", "NOT_ISSUED", "unresolved", "received"],
    ["SAVING", "CP015", "received", "received"],
    ["NOT_ISSUED", "SAVING", "received", "received"],
    ["NOT_ISSUED", "NOT_ISSUED", "unresolved", "unresolved"],
    ["NOT_ISSUED", "CP015", "received", "unresolved"],
    ["CP015", "SAVING", "received", "received"],
    ["CP015", "NOT_ISSUED", "unresolved", "unresolved"],
    ["CP015", "CP015", "received", "unresolved"],
  ] as const)("handles %s then %s", async (first, last, confirmed, unknown) => {
    for (const [issued, expected] of [
      [true, confirmed],
      [false, unknown],
    ] as const) {
      const check = vi.fn();
      for (const status of [first, last]) {
        if (status === "CP015") check.mockRejectedValueOnce({ code: status });
        else check.mockResolvedValueOnce(status);
      }
      const result = start(issued, check);
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(result).resolves.toBe(expected);
      expect(check).toHaveBeenCalledTimes(2);
    }
  });

  it("measures both checks from the issue response", async () => {
    const check = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => setTimeout(() => resolve("SAVING"), 600)),
      )
      .mockResolvedValue("SAVED");
    const result = start(true, check);
    await vi.advanceTimersByTimeAsync(999);
    expect(check).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1999);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(check).toHaveBeenCalledTimes(2);
    await expect(result).resolves.toBe("saved");
  });

  it("waits for a slow first check and immediately makes the overdue second check", async () => {
    const check = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => setTimeout(() => resolve("SAVING"), 2500)),
      )
      .mockResolvedValue("SAVED");
    const result = start(false, check);
    await vi.advanceTimersByTimeAsync(3499);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(check).toHaveBeenCalledTimes(2);
    await expect(result).resolves.toBe("saved");
  });

  it("stops at the first SAVED", async () => {
    const check = vi.fn().mockResolvedValue("SAVED");
    const result = start(false, check);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(result).resolves.toBe("saved");
    expect(check).toHaveBeenCalledTimes(1);
  });

  it.each([0, 1])("stops when aborted after %i checks", async (count) => {
    const controller = new AbortController();
    const check = vi.fn().mockResolvedValue("SAVING");
    const result = start(true, check, controller);
    await vi.advanceTimersByTimeAsync(count * 1000);
    controller.abort();
    await vi.advanceTimersByTimeAsync(5000);
    expect(check).toHaveBeenCalledTimes(count);
    await expect(result).resolves.toBeUndefined();
  });
});
