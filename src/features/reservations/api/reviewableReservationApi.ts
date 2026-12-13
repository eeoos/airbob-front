import {
  requestApiData,
  type ApiDataRequest,
} from "../../../platform/http/request";
import type { ReviewableReservationApiPort } from "../ports/reviewableReservationApiPort";
import type { ReviewableReservationWire } from "./reviewableReservationContracts";
import { toReviewableReservation } from "./reviewableReservationMapper";
import { toReservationUidPathSegment } from "./reservationUidPathSegment";

type ReviewableReservationApiTransport = <T>(
  request: ApiDataRequest,
) => Promise<NonNullable<T>>;

const createReviewableReservationApi = (
  request: ReviewableReservationApiTransport,
): ReviewableReservationApiPort => ({
  async getReviewableReservation(reservationUid, options) {
    const reservationUidPathSegment =
      toReservationUidPathSegment(reservationUid);
    const wire = await request<ReviewableReservationWire>({
      method: "GET",
      path: `/profile/guest/reservations/${reservationUidPathSegment}`,
      signal: options?.signal,
    });

    return toReviewableReservation(wire);
  },
});

export const reviewableReservationApi =
  createReviewableReservationApi(requestApiData);
