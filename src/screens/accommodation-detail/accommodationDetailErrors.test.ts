import { AppError } from "../../platform/http/errors";
import { toAccommodationErrorMessage } from "./accommodationDetailErrors";

describe("toAccommodationErrorMessage", () => {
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
