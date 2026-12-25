import { useQuery } from "@tanstack/react-query";
import {
  createAccommodationDetailQueryOptions,
  createAccommodationAvailabilityQueryOptions,
  type AccommodationDetailQueryOptions,
  type AccommodationAvailabilityQueryOptions,
} from "./readQueryOptions";
import type { AccommodationDetail } from "../model/accommodationDetail";
import type { AccommodationAvailability } from "../model/accommodationAvailability";
import { accommodationReadQueryKeys } from "./queryKeys";

export type {
  AccommodationDetailQueryOptions,
  AccommodationAvailabilityQueryOptions,
} from "./readQueryOptions";

export const useAccommodationDetailReadQuery = (
  options: AccommodationDetailQueryOptions,
) =>
  useQuery<
    AccommodationDetail,
    Error,
    AccommodationDetail | null,
    ReturnType<typeof accommodationReadQueryKeys.detail>
  >(createAccommodationDetailQueryOptions(options));

export const useAccommodationAvailabilityReadQuery = (
  options: AccommodationAvailabilityQueryOptions,
) =>
  useQuery<
    AccommodationAvailability,
    Error,
    AccommodationAvailability | null,
    ReturnType<typeof accommodationReadQueryKeys.availability>
  >(createAccommodationAvailabilityQueryOptions(options));
