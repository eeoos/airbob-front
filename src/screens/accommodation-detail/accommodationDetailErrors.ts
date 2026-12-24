import {
  readBooleanField,
  readStringField,
} from "../../shared/lib/readStringField";

export const getAccommodationErrorCode = (error: unknown): string | null =>
  readStringField(error, "code");

export const getAccommodationErrorKind = (error: unknown): string | null =>
  readStringField(error, "kind");

const getAccommodationErrorStatus = (error: unknown): number | null =>
  typeof error === "object" &&
  error !== null &&
  "status" in error &&
  typeof error.status === "number"
    ? error.status
    : null;

export const isAccommodationDetailTerminalError = (error: unknown): boolean =>
  getAccommodationErrorCode(error) === "A001" ||
  getAccommodationErrorStatus(error) === 404 ||
  readBooleanField(error, "retryable") !== true;

export const couponIssuePendingMessage =
  "발급 결과를 확인하고 있습니다. 쿠폰함에서 확인해 주세요";

export const toAccommodationErrorMessage = (error: unknown): string => {
  const code = getAccommodationErrorCode(error);
  const byCode: Readonly<Record<string, string>> = {
    A001: "존재하지 않거나 삭제된 숙소입니다.",
    CP001: "발급이 끝났거나 없는 쿠폰입니다.",
    CP002: "쿠폰이 모두 소진되었습니다.",
    CP005: "발급할 수 없는 쿠폰입니다.",
    CP012: "지금은 쿠폰 요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    CP015: couponIssuePendingMessage,
    R002: "해당 날짜는 다른 예약과 겹쳐 예약이 불가능합니다.",
    R003: "동시에 많은 예약이 시도되어 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    R027: "본인 숙소는 예약할 수 없습니다.",
  };
  if (code && byCode[code]) return byCode[code];
  if (getAccommodationErrorStatus(error) === 404) {
    return "존재하지 않거나 삭제된 숙소입니다.";
  }

  const kind = getAccommodationErrorKind(error);
  if (kind === "network" || kind === "timeout") {
    return "네트워크 연결을 확인한 뒤 다시 시도해주세요.";
  }
  if (kind === "authentication") return "로그인이 필요합니다.";

  return "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.";
};
