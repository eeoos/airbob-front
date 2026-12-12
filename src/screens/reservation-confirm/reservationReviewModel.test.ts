import { reviewFailureMessage } from "./reservationReviewModel";

describe("reviewFailureMessage", () => {
  it("explains that a host cannot book their own accommodation", () => {
    expect(reviewFailureMessage("R027")).toBe(
      "본인 숙소는 예약할 수 없습니다.",
    );
  });
});
