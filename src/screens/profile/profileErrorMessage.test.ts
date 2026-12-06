import { AppError } from "../../platform/http/errors";
import { toHostListingActionErrorMessage } from "./profileErrorMessage";

const backendError = (code: string) =>
  new AppError({ kind: "validation", code, message: "hidden", status: 400 });

describe("toHostListingActionErrorMessage", () => {
  it.each([
    ["A003", "게시된 상태의 숙소만 미게시할 수 있습니다."],
    ["A006", "숙소를 게시하려면 이미지를 1장 이상 등록해야 합니다."],
    ["A009", "숙소 게시를 위한 필수 정보가 누락되거나 유효하지 않습니다."],
  ])("explains the %s listing action failure", (code, message) => {
    expect(toHostListingActionErrorMessage(backendError(code))).toBe(message);
  });

  it("falls back to the generic message for an unknown validation code", () => {
    expect(toHostListingActionErrorMessage(backendError("C001"))).toBe(
      "숙소 관리 요청을 처리하지 못했습니다.",
    );
  });
});
