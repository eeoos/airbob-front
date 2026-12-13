import { requestApiData } from "../../../platform/http/request";
import type {
  GuestReservationDetailWire,
  GuestReservationPageWire,
  HostReservationDetailWire,
  HostReservationPageWire,
} from "./reservationReadContracts";
import { reservationReadApi } from "./reservationReadApi";
import hostStayContract from "./__fixtures__/host-reservation-stay-payment.json";

vi.mock("../../../platform/http/request", () => ({
  requestApiData: vi.fn(),
}));

const mockRequestApiData = vi.mocked(requestApiData);

const RESERVATION_UID = "7f3c1b2a-9d4e-4c6f-8a1b-2e5d7c9f0a11";

const accommodation = {
  id: 7,
  name: "테스트 숙소",
  thumbnail_url: null,
} as const;

const member = {
  nickname: "회원",
  thumbnail_image_url: null,
} as const;

const pageInfo = {
  current_size: 0,
  has_next: false,
  next_cursor: null,
} as const;

const address = {
  country: "대한민국",
  state: null,
  city: "서울",
  district: null,
  street: "와우산로",
  detail: null,
  postal_code: "04000",
} as const;

const detailBase = {
  reservation_uid: RESERVATION_UID,
  reservation_code: "R-1",
  status: "CONFIRMED",
  created_at: "2026-07-01T00:00:00Z",
  guest_count: 2,
  check_in_date_time: "2026-07-10T15:00:00Z",
  check_out_date_time: "2026-07-12T11:00:00Z",
  time_zone_id: "Asia/Seoul",
  request_message: null,
  accommodation,
  address,
  payment: null,
} as const;

describe("reservation read API adapter", () => {
  beforeEach(() => {
    mockRequestApiData.mockReset();
  });

  it.each([
    ["guest", "/profile/guest/reservations"],
    ["host", "/profile/host/reservations"],
  ] as const)(
    "preserves the %s list path, params, and AbortSignal",
    async (audience, path) => {
      const wire: GuestReservationPageWire | HostReservationPageWire = {
        page_info: pageInfo,
        reservations: [],
      };
      mockRequestApiData.mockResolvedValue(wire);
      const signal = new AbortController().signal;

      await expect(
        reservationReadApi.getList(
          audience,
          {
            cursor: "cursor-1",
            filterType: "PAST",
            size: 20,
          },
          { signal },
        ),
      ).resolves.toMatchObject({ audience });
      expect(mockRequestApiData).toHaveBeenCalledWith({
        method: "GET",
        path,
        params: {
          cursor: "cursor-1",
          filterType: "PAST",
          size: 20,
        },
        signal,
      });
    },
  );

  it.each([
    [
      "guest",
      `/profile/guest/reservations/${RESERVATION_UID}`,
      {
        ...detailBase,
        payment_allowed: false,
        hold_expires_at: null,
        server_time: "2026-07-01T00:00:00Z",
        can_write_review: true,
        check_in_time: "15:00:00",
        check_out_time: "11:00:00",
        coordinate: { latitude: 37.5, longitude: 127 },
        host: member,
      } satisfies GuestReservationDetailWire,
    ],
    [
      "host",
      `/profile/host/reservations/${RESERVATION_UID}`,
      {
        ...detailBase,
        guest: member,
      } satisfies HostReservationDetailWire,
    ],
  ] as const)(
    "preserves the %s detail path and maps its audience",
    async (audience, path, wire) => {
      mockRequestApiData.mockResolvedValue(wire);
      const signal = new AbortController().signal;

      await expect(
        reservationReadApi.getDetail(audience, RESERVATION_UID, { signal }),
      ).resolves.toMatchObject({ audience, reservationUid: RESERVATION_UID });
      expect(mockRequestApiData).toHaveBeenCalledWith({
        method: "GET",
        path,
        signal,
      });
      expect(mockRequestApiData.mock.calls.at(0)?.at(0)).not.toHaveProperty(
        "params",
      );
    },
  );

  it("reads the host contract with only the original payment amount", async () => {
    mockRequestApiData.mockResolvedValue(hostStayContract);

    const detail = await reservationReadApi.getDetail(
      "host",
      hostStayContract.reservation_uid,
    );

    expect(detail.payment).toEqual({ totalAmount: 100001 });
  });

  it.each([
    "..%2F..%2Fadmin",
    "reservation-123",
    "1-1-1-1-1",
    "7f3c1b2a9d4e4c6f8a1b2e5d7c9f0a11",
    "{7f3c1b2a-9d4e-4c6f-8a1b-2e5d7c9f0a11}",
  ])(
    "rejects the non-UUID reservation UID %s before transport",
    async (uid) => {
      await expect(
        reservationReadApi.getDetail("guest", uid),
      ).rejects.toMatchObject({
        code: "INVALID_RESERVATION_UID",
        kind: "validation",
      });
      expect(mockRequestApiData).not.toHaveBeenCalled();
    },
  );

  it("sends an upper-case UUID as written", async () => {
    const upperCaseUid = RESERVATION_UID.toUpperCase();
    mockRequestApiData.mockResolvedValue({
      ...detailBase,
      guest: member,
    } satisfies HostReservationDetailWire);

    await reservationReadApi.getDetail("host", upperCaseUid);

    expect(mockRequestApiData).toHaveBeenCalledWith({
      method: "GET",
      path: `/profile/host/reservations/${upperCaseUid}`,
      signal: undefined,
    });
  });
});
