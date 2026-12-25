import type { AuthenticatedSessionScope } from "../../../platform/session/sessionScope";
import type { SessionQueryScope } from "../../../platform/query/sessionScope";
import { testSessionRuntimeLeaseId } from "../../../test/sessionFixtures";
import { couponReadQueryKeys } from "./queryKeys";

const authenticatedScope = {
  subject: "subject:member_7",
  epoch: 4,
  runtimeLeaseId: testSessionRuntimeLeaseId,
} as AuthenticatedSessionScope;

describe("coupon read query keys", () => {
  it("scopes authenticated coupon reads", () => {
    expect(couponReadQueryKeys.couponCampaigns(authenticatedScope)).toEqual([
      "accommodation",
      "coupons",
      "campaigns",
      {
        session: {
          subject: authenticatedScope.subject,
          epoch: authenticatedScope.epoch,
        },
      },
    ]);
  });

  it("represents anonymous coupon state without inventing a subject", () => {
    const anonymousScope: SessionQueryScope = { subject: null, epoch: 9 };

    expect(couponReadQueryKeys.couponCampaigns(anonymousScope)).toEqual([
      "accommodation",
      "coupons",
      "campaigns",
      { session: { subject: null, epoch: 9 } },
    ]);
  });
});
