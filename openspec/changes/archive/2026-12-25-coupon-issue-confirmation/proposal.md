# Proposal

## Why

새 백엔드(`airbob` `origin/main` `9b1158e5`)에서 쿠폰 발급 API의 201은 "발급이 확정됐다"는 뜻이고, 쿠폰은 곧이어 저장된다. 지금 숙소 상세 화면은 발급 직후 내 쿠폰 목록을 다시 읽어 그 쿠폰을 찾으므로, 저장이 조금만 늦어도 발급에 성공한 회원에게 오류 문구를 보인다.

발급됐는지 아직 모른다는 새 오류 503/`CP015`도 지금은 일반 실패 문구로 보인다.

## What Changes

- 발급이 확정되면(201, 409/`CP003`) 1초 뒤와 3초 뒤 최대 두 번 확인 API `GET /api/v1/coupons/{couponId}/issue`를 부른다. 내 쿠폰 목록을 다시 읽어 찾던 동작은 없앤다.
- 저장이 확인되면(`SAVED`) 그 쿠폰을 보유 쿠폰으로 바꿔 "적용하기"를 보인다. **BREAKING** 발급과 예약 적용이 한 번에 되던 동작이 없어지고, 회원이 "적용하기"를 눌러야 적용된다.
- 두 번 확인해도 저장되지 않았으면 백엔드 명세의 문구로 알린다. 발급은 확정됐고 저장만 남은 쿠폰은 버튼을 "발급 완료"로 잠근다.
- 503/`CP015`를 받거나 발급 요청의 응답을 받지 못하면 실패로 단정하지 않고 같은 방법으로 확인한다.
- 503/`CP012`에는 매진이 아니라 잠시 후 다시 시도하라고 안내한다. `CP001` 문구를 "발급이 끝났거나 없는 쿠폰입니다."로 바꾸고, 백엔드에 없는 `CP004` 문구를 지운다.
- 확인하는 동안 숙박 날짜를 바꿔도 확인을 이어 간다. 지금은 날짜를 바꾸면 진행 중인 발급 처리가 안내 없이 끊긴다.
- 백엔드에서 없어진 보유 쿠폰 상태 `UNAVAILABLE`을 지우고, 계약 JSON 사본(백엔드 응답 예시를 두 저장소가 똑같이 갖고 테스트에 쓰는 파일)을 백엔드와 맞춘다.

### 제외하는 범위

- 캠페인 목록의 "이미 받음" 표시, 두 쿠폰 목록의 다음 페이지 읽기, `Retry-After` 헤더. 보유 쿠폰이 20개를 넘으면 이미 받은 캠페인이 "발급받기"로 보일 수 있는 한계는 그대로 남는다. 누르면 `CP003`을 거쳐 보유 쿠폰으로 바뀐다.
- "쿠폰함"이라는 화면이나 이름을 새로 만드는 일. 문구는 백엔드 명세 그대로 쓴다.
- 예약 확인 화면의 쿠폰 고르기, 견적, 결제.
- 쿠폰 영역의 디자인 변경.

## Capabilities

### New Capabilities

- `accommodation-coupons`: 숙소 상세 화면에서 쿠폰을 받고, 저장을 확인하고, 예약에 적용하는 동작과 안내 문구

### Modified Capabilities

없음. `openspec/specs`에 아직 명세가 없다.

## Impact

**선행 조건**

- 백엔드의 확인 API와 `CP015`는 `airbob` `origin/main`에 머지돼 있다. 백엔드를 고칠 일은 없다.
- **운영에는 백엔드를 먼저 배포해야 한다.** 옛 백엔드에는 확인 API가 없다. 이 저장소는 머지하면 Vercel이 배포하므로, 머지 시점은 백엔드 배포 뒤로 사용자가 정한다.

**코드**

- `src/screens/accommodation-detail/`: 발급 처리(`useAccommodationCouponCommand.ts`), 오류 문구(`accommodationDetailErrors.ts`), 화면 연결(`AccommodationDetailController.tsx`, `AccommodationDetailScreen.tsx`)
- `src/features/accommodations/detail/`: 확인 API 호출(`api/`, `ports/`), 상태 타입(`model/coupon.ts`), 버튼 문구(`lib/accommodationBookingSectionsViewModel.ts`), 계약 JSON과 설명(`api/__fixtures__/`)
- 테스트: 위 파일의 단위 테스트, `tests/e2e/specs/reservation-payment-characterization.spec.ts`(옛 동작을 고정한 `CP003` 시나리오), `tests/local-integration/specs/local-core.spec.ts`(발급 뒤 자동 적용을 기대함)

**의존성과 저장 데이터**

- 새 npm 패키지는 없다. 브라우저에 새로 저장하는 값도 없다.
