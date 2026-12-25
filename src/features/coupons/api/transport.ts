import {
  requestApiData,
  requestApiDataNullable,
} from "../../../platform/http/request";

type CouponApiTransportRequest = Parameters<typeof requestApiData>[0];

export interface CouponApiTransport {
  request<T>(request: CouponApiTransportRequest): Promise<NonNullable<T>>;
  requestNullable<T>(request: CouponApiTransportRequest): Promise<T | null>;
}

export const platformCouponApiTransport: CouponApiTransport = {
  request: requestApiData,
  requestNullable: requestApiDataNullable,
};
