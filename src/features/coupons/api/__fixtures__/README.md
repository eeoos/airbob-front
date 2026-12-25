# Coupon response contracts

The JSON examples cover the fields used by booking in the backend's
`core/core-api/src/test/resources/contracts` fixtures. The backend verifies
its fixtures against response DTOs in `CouponResponseDtoJsonTest`.

- `coupon-campaigns.json` covers upcoming, open and sold-out campaigns with
  separate issuance and usage periods.
- `member-coupons.json` covers available, upcoming, used and expired owned
  coupons, including available coupons from sold-out and ended campaigns.
- `coupon-issue-status.json` contains the three issue results `SAVED`, `SAVING`
  and `NOT_ISSUED`.

Both lists include `page_info`. Accommodation detail and reservation review
read only the first page of owned coupons without filters or a cursor.
Detail checks issuance separately before offering a saved coupon for application.

Period strings are ISO 8601 instants with UTC `Z`. The adapter requires an explicit
timezone (`Z` or an offset); timezone-less strings are invalid. The shared coupon
view model formats instants in `Asia/Seoul`, including when the browser uses a
different timezone. Both accommodation detail and reservation review use it.
The UI uses the server's status rather than inferring eligibility from the browser
clock. Selection refreshes the owned coupon status; quote and checkout remain
authoritative for the discount and final eligibility.

Campaign responses do not expose `issued_quantity`, and the UI does not display
remaining stock. Coupon creation and editing have no frontend screen in this
repository; any future admin input must send an instant with `Z` or an explicit
offset. Deploy this contract with the backend's V30 UTC migration and API changes.
