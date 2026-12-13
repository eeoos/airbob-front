import { AppError } from "../../../platform/http/errors";

// The backend answers 400/C004 to a reservation UID that is not written as a 36-character UUID.
const RESERVATION_UID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const toReservationUidPathSegment = (reservationUid: string): string => {
  if (!RESERVATION_UID_PATTERN.test(reservationUid)) {
    throw new AppError({
      kind: "validation",
      code: "INVALID_RESERVATION_UID",
      message: "The reservation UID is not a UUID.",
    });
  }

  return reservationUid;
};
