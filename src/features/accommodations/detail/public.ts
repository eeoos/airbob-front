// Presentation exports live in ui/ so cache consumers do not load detail views.
export type { AccommodationDetail } from "./model/accommodationDetail";
export { createAccommodationDetailQueryCacheProjection } from "./cache/accommodationDetailQueryCacheProjection";
export {
  useAccommodationDetailReadQuery,
  useAccommodationAvailabilityReadQuery,
} from "./queries/readQueries";
export type { AccommodationDetailQueryOptions } from "./queries/readQueries";
export type { AccommodationAvailability } from "./model/accommodationAvailability";
export { toAccommodationBookingViewModel } from "./lib/accommodationBookingViewModel";
export { toAccommodationDetailViewModel } from "./lib/accommodationDetailViewModel";
