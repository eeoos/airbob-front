interface AccommodationDetailAddressSummaryWire {
  readonly country: string;
  readonly state: string | null;
  readonly city: string;
  readonly district: string | null;
}

interface AccommodationDetailCoordinateWire {
  readonly latitude: number | null;
  readonly longitude: number | null;
}

interface AccommodationDetailHostWire {
  readonly nickname: string;
  readonly thumbnail_image_url: string | null;
}

interface AccommodationDetailPolicyWire {
  readonly max_occupancy: number;
  readonly infant_occupancy: number;
  readonly pet_occupancy: number;
}

interface AccommodationDetailAmenityWire {
  readonly type: string;
  readonly count: number;
}

interface AccommodationDetailImageWire {
  readonly id: number;
  readonly image_url: string;
}

interface AccommodationDetailReviewSummaryWire {
  readonly total_count: number;
  readonly average_rating: number;
}

export interface AccommodationDetailWire {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly type: string;
  readonly base_price: number;
  readonly currency: string;
  readonly check_in_time: string;
  readonly check_out_time: string;
  readonly time_zone_id: string;
  readonly is_in_wishlist: boolean;
  readonly address_summary: AccommodationDetailAddressSummaryWire;
  readonly coordinate: AccommodationDetailCoordinateWire;
  readonly host: AccommodationDetailHostWire;
  readonly policy: AccommodationDetailPolicyWire;
  readonly amenities: readonly AccommodationDetailAmenityWire[];
  readonly images: readonly AccommodationDetailImageWire[];
  readonly review_summary: AccommodationDetailReviewSummaryWire;
}

interface AccommodationUnavailableDateRangeWire {
  readonly start_date: string;
  readonly end_date_exclusive: string;
}

export interface AccommodationAvailabilityWire {
  readonly booking_window_start_inclusive: string;
  readonly booking_window_end_exclusive: string;
  readonly unavailable_ranges: readonly AccommodationUnavailableDateRangeWire[];
}
