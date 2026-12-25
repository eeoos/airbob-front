import { createCouponApi } from "./couponApiFactory";
import { platformCouponApiTransport } from "./transport";

export const couponApi = createCouponApi(platformCouponApiTransport);
