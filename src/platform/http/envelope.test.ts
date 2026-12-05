import { AppError } from "./errors";
import { parseApiEnvelope } from "./envelope";

type Listing = { id: number; name: string };

describe("parseApiEnvelope", () => {
  it("returns a migrated boundary payload", () => {
    const response = {
      success: true,
      data: { id: 1, name: "Seoul stay" },
      error: null,
    };

    expect(parseApiEnvelope<Listing>(response)).toEqual(response.data);
  });

  it("returns a result envelope payload", () => {
    const response = {
      result: "SUCCESS",
      data: { id: 1, name: "Seoul stay" },
      error: null,
    };

    expect(parseApiEnvelope<Listing>(response)).toEqual(response.data);
  });

  it.each([{ success: true }, { result: "SUCCESS", data: null, error: null }])(
    "returns null for nullable command response %p",
    (response) => {
      expect(parseApiEnvelope<null>(response, { allowNull: true })).toBeNull();
    },
  );

  it.each([
    undefined,
    null,
    "<html>login</html>",
    {},
    { success: "true" },
    { result: "success", data: { id: 1 } },
    { result: true, data: { id: 1 } },
  ])("rejects malformed response %p", (response) => {
    expect(() => parseApiEnvelope(response)).toThrow(
      expect.objectContaining({
        kind: "invalid-response",
        code: "INVALID_API_RESPONSE",
      }),
    );
  });

  it.each([
    [{ success: true }, "invalid-response", "INVALID_API_RESPONSE"],
    [{ success: true, data: null }, "empty-data", "EMPTY_API_DATA"],
    [
      {
        success: false,
        error: {
          status: 409,
          code: "RESERVATION_CONFLICT",
          message: "backend-secret-message-canary",
        },
      },
      "conflict",
      "RESERVATION_CONFLICT",
    ],
    [
      { result: "SUCCESS", data: null, error: null },
      "empty-data",
      "EMPTY_API_DATA",
    ],
    [
      {
        result: "ERROR",
        data: null,
        error: {
          code: "RESERVATION_CONFLICT",
          message: "backend-secret-message-canary",
          data: null,
        },
      },
      "server",
      "RESERVATION_CONFLICT",
    ],
  ])(
    "maps an envelope failure to a secret-safe AppError",
    (response, kind, code) => {
      let thrownError: unknown;

      try {
        parseApiEnvelope(response);
      } catch (error) {
        thrownError = error;
      }

      expect(thrownError).toBeInstanceOf(AppError);
      expect(thrownError).toMatchObject({ kind, code });
      expect((thrownError as Error).message).not.toContain(
        "backend-secret-message-canary",
      );
      expect(JSON.stringify(thrownError)).not.toContain(
        "backend-secret-message-canary",
      );
    },
  );
});
