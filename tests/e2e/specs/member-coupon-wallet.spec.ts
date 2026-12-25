import {
  apiFailure,
  apiResponseLost,
  apiSuccess,
  type ApiHarness,
} from "../fixtures/api";
import { SYNTHETIC_USER_A, SYNTHETIC_USER_B } from "../fixtures/session";
import { test, expect } from "../fixtures/test";

const current = "/profile?mode=guest&tab=coupons";
const history = "/profile?mode=guest&tab=coupons-history";
const path = "/api/v1/members/me/coupons";
const trips = "/api/v1/profile/guest/reservations";
const notice = "방금 받은 쿠폰은 표시되기까지 시간이 걸릴 수 있어요.";
const empty = "현재 보유한 쿠폰이 없어요.";
const pageInfo = { current_size: 0, has_next: false, next_cursor: null };
const fixed = {
  coupon_id: 1,
  name: "여름 여행 할인",
  description: null,
  status: "AVAILABLE",
  discount_type: "FIXED_AMOUNT",
  discount_value: 10000,
  min_payment_price: 0,
  max_discount_amount: null,
  usable_from: "2026-06-30T15:00:00Z",
  usable_until: "2026-07-01T14:59:59Z",
};
const percent = {
  ...fixed,
  coupon_id: 2,
  name: "주중 숙박 할인",
  discount_type: "PERCENTAGE",
  discount_value: 15,
  min_payment_price: 80000,
  max_discount_amount: 20000,
  usable_until: "2026-07-01T15:00:00Z",
};
const historyRows = [
  { ...fixed, status: "USED" },
  { ...percent, status: "EXPIRED", usable_until: "2026-07-01T01:00:00Z" },
];
const couponPage = (
  infos: (typeof fixed | typeof percent)[],
  cursor: string | null = null,
) =>
  apiSuccess({
    infos,
    page_info: {
      current_size: infos.length,
      has_next: cursor !== null,
      next_cursor: cursor,
    },
  });
const rows = (status: string) =>
  Array.from({ length: 20 }, (_, i) => ({
    ...fixed,
    coupon_id: i + 1,
    name: "여행 할인 " + (i + 1),
    status,
  }));
const secondPage = rows("AVAILABLE").map((row) => ({
  ...row,
  coupon_id: row.coupon_id + 20,
}));
const queries = (api: ApiHarness) =>
  api.matching("GET", path).map((request) => Object.fromEntries(request.query));

for (const width of [1280, 320]) {
  test(`opens the fourth guest menu and switches coupon tabs by keyboard at ${width}px`, async ({
    api,
    page,
    session,
  }) => {
    session.authenticate();
    await page.setViewportSize({ width, height: 850 });
    api.register(
      "GET",
      trips,
      apiSuccess({ reservations: [], page_info: pageInfo }),
    );
    api.register(
      "GET",
      "/api/v1/profile/host/accommodations",
      apiSuccess({ accommodations: [], page_info: pageInfo }),
    );
    api.register("GET", path, ({ query }) =>
      new Map(query).get("filterType") === "CURRENT"
        ? couponPage([fixed, percent])
        : couponPage(historyRows),
    );
    await page.goto("/profile");
    await expect(
      page.getByRole("heading", { name: "다가올 여행" }),
    ).toBeVisible();
    const guest = page.getByRole("tablist", { name: "게스트 프로필" });
    await expect(guest.getByRole("tab")).toHaveText([
      "다가올 여행",
      "이전 여행",
      "취소된 여행",
      "쿠폰함",
    ]);
    const wallet = guest.getByRole("tab", { name: "쿠폰함" });
    await expect(wallet).toBeInViewport({ ratio: 1 });
    const cancelled = guest.getByRole("tab", { name: "취소된 여행" });
    await cancelled.focus();
    await page.keyboard.press(width === 320 ? "ArrowRight" : "ArrowDown");
    await expect(wallet).toBeFocused();
    await expect(wallet).toHaveAttribute("aria-selected", "true");
    await expect(wallet).toBeInViewport({ ratio: 1 });
    await expect(page).toHaveURL(current);
    const held = page.getByRole("tab", { name: "보유 쿠폰" });
    await expect(held).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByText("10,000원 할인", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("15% 할인", { exact: true })).toBeVisible();
    await expect(
      page.getByText(/80,000원 이상 결제 시 · 최대 20,000원 할인/),
    ).toBeVisible();
    await expect(page.getByText("오늘 만료 · 23:59:59")).toBeVisible();
    await expect(
      page.getByText("오늘 만료 · 자정(다음 날 00:00)"),
    ).toBeVisible();
    await expect(page.getByText(notice)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /발급받기|적용하기/ }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(
      page.getByRole("button", { name: "새로고침" }),
    ).toBeInViewport();
    await page.getByRole("button", { name: "새로고침" }).focus();
    await page.keyboard.press("Tab");
    await expect(held).toBeFocused();
    await page.keyboard.press("ArrowRight");
    const past = page.getByRole("tab", { name: "사용 완료·만료" });
    await expect(past).toBeFocused();
    await expect(past).toBeInViewport({ ratio: 1 });
    expect(
      await past.evaluate((el) => getComputedStyle(el).boxShadow),
    ).not.toBe("none");
    await expect(past).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(history);
    await expect(page.getByText("사용 완료", { exact: true })).toBeVisible();
    await expect(page.getByText("기간 만료", { exact: true })).toBeVisible();
    expect(queries(api)).toEqual([
      { filterType: "CURRENT", size: "20" },
      { filterType: "HISTORY", size: "20" },
    ]);
    await wallet.focus();
    await page.keyboard.press(width === 320 ? "ArrowLeft" : "ArrowUp");
    await expect(cancelled).toBeFocused();
    await page.keyboard.press(width === 320 ? "ArrowLeft" : "ArrowUp");
    await expect(guest.getByRole("tab", { name: "이전 여행" })).toBeFocused();
    await page.getByRole("tab", { name: "호스트" }).click();
    await expect(
      page.getByRole("tablist", { name: "호스트 프로필" }).getByRole("tab"),
    ).toHaveText(["숙소 관리", "예약 관리"]);
    await expect(page.getByRole("tab", { name: "쿠폰함" })).toHaveCount(0);
  });
}

test("restores history on reload and back without requesting trips", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  api.register("GET", path, couponPage([]));
  await page.goto(history);
  const message = page.getByText("사용 완료하거나 만료된 쿠폰이 없어요.");
  await expect(message).toBeVisible();
  await page.reload();
  await expect(message).toBeVisible();
  await page.goto(current);
  await expect(page.getByText(empty)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(history);
  await expect(message).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "사용 완료·만료", selected: true }),
  ).toBeVisible();
  expect(api.matching("GET", trips)).toHaveLength(0);
});

test("refreshes an empty wallet once after delayed storage", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.register("GET", path, async () => {
    if (queries(api).length === 1) return couponPage([]);
    await pending;
    return couponPage([fixed]);
  });
  await page.goto(current);
  await expect(page.getByText(empty)).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  const refresh = page.getByRole("button", { name: "새로고침" });
  await refresh.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(refresh).toBeDisabled();
  release();
  await expect(page.getByText(fixed.name)).toBeVisible();
  await expect(page.getByText(notice)).toBeVisible();
  expect(queries(api)).toEqual(
    Array(2).fill({ filterType: "CURRENT", size: "20" }),
  );
});

test("retries the lost history cursor below 20 retained cards and stops at the end", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  const cursor = "next+/page==";
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.register("GET", path, async ({ query }) => {
    if (!new Map(query).has("cursor")) return couponPage(rows("USED"), cursor);
    if (queries(api).length === 2) {
      await pending;
      return apiResponseLost();
    }
    return couponPage([{ ...fixed, coupon_id: 21, status: "EXPIRED" }]);
  });
  await page.goto(history);
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(20);
  await cards.last().scrollIntoViewIfNeeded();
  const progress = page.getByText("쿠폰을 더 불러오는 중입니다.");
  await expect(progress).toBeVisible();
  const lastBottom = await cards
    .last()
    .evaluate((card) => card.getBoundingClientRect().bottom);
  expect(
    await progress.evaluate((message) => message.getBoundingClientRect().top),
  ).toBeGreaterThanOrEqual(lastBottom);
  release();
  const retry = page.getByRole("button", { name: "다시 시도" });
  await expect(retry).toBeVisible();
  await expect(cards).toHaveCount(20);
  await retry.click();
  await expect(cards).toHaveCount(21);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards.last()).toContainText(fixed.name);
  const first = { filterType: "HISTORY", size: "20" };
  expect(queries(api)).toEqual([
    first,
    { ...first, cursor },
    { ...first, cursor },
  ]);
});

test("requires login, retries the first read, then drops cards on a 401 during pagination", async ({
  api,
  page,
  session,
}) => {
  await page.route("https://images.unsplash.com/**", (route) =>
    route.fulfill({ status: 204 }),
  );
  api.register("GET", path, ({ query }) => {
    if (new Map(query).has("cursor")) {
      session.clear();
      return apiFailure(401, "M004", "로그인이 필요합니다.");
    }
    return queries(api).length === 1
      ? apiResponseLost()
      : couponPage(rows("AVAILABLE"), "next");
  });
  await page.goto(current);
  const login = page.getByRole("dialog", { name: "로그인" });
  await expect(login).toBeVisible();
  expect(queries(api)).toHaveLength(0);
  await login.getByLabel("이메일").fill(SYNTHETIC_USER_A.email);
  await login.getByLabel("비밀번호").fill("synthetic-password");
  await login.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(current);
  await expect(page.getByText("쿠폰을 불러오지 못했어요.")).toBeVisible();
  await expect(page.getByText(empty)).toHaveCount(0);
  const retry = page.getByRole("button", { name: "다시 시도" });
  await retry.click();
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(20);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(login).toBeVisible();
  await expect(cards).toHaveCount(0);
  await expect(retry).toHaveCount(0);
  expect(queries(api)).toHaveLength(3);
});

test("keeps keyboard focus through another failed first read", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.register("GET", path, async () => {
    if (queries(api).length > 1) await pending;
    return apiFailure(503, "C003", "일시 오류");
  });
  await page.goto(current);
  const retry = page.getByRole("button", { name: "다시 시도" });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("쿠폰을 불러오는 중입니다.")).toBeInViewport();
  await expect(retry).toBeFocused();
  await expect(retry).toBeDisabled();
  await page.keyboard.press("Enter");
  release();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(retry).toBeEnabled();
  await expect(retry).toBeFocused();
  expect(queries(api)).toHaveLength(2);
});

test("rejects a late wallet response from the previous account", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.register("GET", path, async () => {
    if (queries(api).length === 1) {
      await pending;
      return couponPage([fixed]);
    }
    return couponPage([percent]);
  });
  await page.goto(current);
  await expect.poll(() => queries(api).length).toBe(1);
  session.authenticate(SYNTHETIC_USER_B);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText(percent.name)).toBeVisible();
  release();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(page.getByText(fixed.name)).toHaveCount(0);
  await expect(page.getByText(percent.name)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("shows refresh failure beside the refresh button above a long wallet", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.register("GET", path, async ({ query }) => {
    if (new Map(query).has("cursor")) return couponPage(secondPage);
    if (queries(api).length === 1)
      return couponPage(rows("AVAILABLE"), "second");
    if (queries(api).length === 3) {
      await pending;
      return apiFailure(503, "C003", "일시 오류");
    }
    return couponPage([fixed]);
  });
  await page.goto(current);
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(20);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(40);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "새로고침" }).click();
  await expect(
    page.getByText("쿠폰 목록을 갱신하는 중입니다."),
  ).toBeInViewport();
  release();
  const retry = page.getByRole("button", { name: "다시 시도" });
  await expect(retry).toBeInViewport();
  await expect(cards).toHaveCount(40);
  await retry.click();
  await expect(cards).toHaveCount(1);
  await expect(retry).toHaveCount(0);
  expect(queries(api).map((q) => q.cursor)).toEqual([
    undefined,
    "second",
    undefined,
    undefined,
  ]);
});

test("keeps repeated cursor recovery failures below retained cards", async ({
  api,
  page,
  session,
}) => {
  session.authenticate();
  api.register("GET", path, () => {
    const request = queries(api).length;
    if (request === 1) return couponPage(rows("AVAILABLE"), "second");
    if (request === 2) return couponPage(secondPage, "third");
    if (request === 3) return apiFailure(400, "C010", "유효하지 않은 커서");
    if (request <= 5) return apiFailure(503, "C003", "일시 오류");
    return couponPage([fixed]);
  });
  await page.goto(current);
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(20);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(40);
  await cards.last().scrollIntoViewIfNeeded();
  const retry = page.getByRole("button", { name: "다시 시도" });
  const expectRetryBelowCards = async () => {
    await expect(cards).toHaveCount(40);
    await expect(retry).toBeVisible();
    const lastBottom = await cards
      .last()
      .evaluate((card) => card.getBoundingClientRect().bottom);
    const retryTop = await retry.evaluate(
      (button) => button.getBoundingClientRect().top,
    );
    expect(retryTop).toBeGreaterThanOrEqual(lastBottom);
  };
  await expectRetryBelowCards();
  await retry.scrollIntoViewIfNeeded();
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => queries(api).length).toBe(5);
  await expect(page.getByRole("alert")).toBeVisible();
  await expectRetryBelowCards();
  await expect(retry).toBeInViewport();
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cards).toHaveCount(1);
  await expect(retry).toHaveCount(0);
  expect(queries(api).map((q) => q.cursor)).toEqual([
    undefined,
    "second",
    "third",
    undefined,
    undefined,
    undefined,
  ]);
});
