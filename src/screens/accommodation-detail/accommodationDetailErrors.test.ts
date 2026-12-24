import { AppError } from "../../platform/http/errors";
import { toAccommodationErrorMessage } from "./accommodationDetailErrors";

describe("toAccommodationErrorMessage", () => {
  it.each([
    ["CP001", 404, "발급이 끝났거나 없는 쿠폰입니다."],
    [
      "CP012",
      503,
      "지금은 쿠폰 요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    ],
    ["CP015", 503, "발급 결과를 확인하고 있습니다. 쿠폰함에서 확인해 주세요"],
  ])("explains %s using the coupon contract", (code, status, message) => {
    expect(toAccommodationErrorMessage({ code, status })).toBe(message);
  });

  it("explains that a host cannot book their own accommodation", () => {
    expect(
      toAccommodationErrorMessage(
        new AppError({
          kind: "http",
          code: "R027",
          message: "raw backend message",
          status: 403,
        }),
      ),
    ).toBe("본인 숙소는 예약할 수 없습니다.");
  });
});
