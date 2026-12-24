# Tasks

## 1. 쿠폰 발급 확인 흐름과 백엔드 계약 맞추기 (PR 하나)

- [x] 1.1 계약 JSON을 백엔드와 맞춘다. `member-coupons.json`과 `coupon-campaigns.json`을 백엔드 `core/core-api/src/test/resources/contracts/`의 것으로 바꾸고 `coupon-issue-status.json`을 더한다. 테스트에서 `UNAVAILABLE` 기대를 먼저 빼고 타입, 매퍼(응답을 화면용 값으로 바꾸는 함수), 버튼 문구에서 지운다. `__fixtures__/README.md`의 상태 설명과 백엔드 경로를 고친다. 검증: 세 파일이 백엔드와 `diff`로 같음, `src/`와 `tests/`에 쿠폰의 `UNAVAILABLE`과 "비활성 쿠폰"이 없음, `couponApi.test.ts`와 `accommodationBookingSectionsViewModel.test.ts` 통과
- [x] 1.2 확인 API 호출을 실패 테스트부터 더한다(`couponApiFactory.ts`, `couponApiPort.ts`). 검증: 계약 JSON의 세 상태를 읽고, 모르는 상태를 거절하고, 본문 없이 `GET /coupons/{id}/issue`를 부르는 테스트 통과
- [x] 1.3 확인 함수 `couponIssueConfirmation.ts`를 실패 테스트부터 구현한다. 백엔드 `docs/api/coupons.md`의 "발급 응답 × 확인 결과" 표를 테스트 표로 옮긴다. 검증: 가짜 시계로 999ms에는 0번, 1초에 1번, 2,999ms까지 1번, 3초에 2번 부름. `SAVED` 뒤에는 더 부르지 않음. 중단하면 남은 확인을 부르지 않음. 확정과 모름에서 `SAVING` 뒤 `NOT_ISSUED`의 결과가 서로 다름
- [x] 1.4 오류 문구를 실패 테스트부터 고친다(`accommodationDetailErrors.ts`). 검증: `CP001`, `CP012`, `CP015`가 명세의 문구이고 `CP004`가 없음
- [x] 1.5 발급 처리를 새 흐름으로 바꾼다(`useAccommodationCouponCommand.ts`). 옛 동작을 기대하는 테스트를 먼저 명세대로 고쳐 실패를 확인한다. 검증: 발급 뒤 내 쿠폰 목록을 읽지 않고 자동 적용하지 않음, 응답 유실도 확인함, 거절이면 확인하지 않고 캠페인 목록만 다시 읽음, 확인 중 날짜를 바꿔도 이어 감, 화면 이탈·로그아웃·401 뒤에는 확인과 안내가 없음, 발급 POST는 한 번
- [x] 1.6 결과를 화면에 잇는다(`accommodationBookingSectionsViewModel.ts`, `AccommodationDetailController.tsx`, `AccommodationDetailScreen.tsx`). 실패 테스트부터 쓴다. 검증: `saved`는 "적용하기"나 "금액 조건 미달", `received`는 잠긴 "발급 완료", 안내 토스트의 닫기 이름은 "알림 닫기", 확인 중 예약하기는 견적을 요청하지 않음
- [x] 1.7 e2e(브라우저를 자동으로 움직이는 테스트)를 고친다. `reservation-payment-characterization.spec.ts`의 `CP003` 시나리오를 새 흐름으로 바꾸고, 받기 → 저장 확인 → 적용, `CP012`, `CP015` 시나리오를 더한다. `local-core.spec.ts`는 "발급받기" 뒤 "적용하기"를 한 번 더 누르게 고친다. 검증: `npm run verify:browser` 통과, `local-core`는 타입 검사만 하고 실행하지 않았다고 적음
- [x] 1.8 전체 검사를 돌린다. 검증: Node 22로 `npm run verify` 통과, 첫 화면 번들 크기를 구현 전 131.34kB와 비교해 결과에 적음, `openspec-verify-change`에 남은 지적 없음
- [ ] 1.9 새 백엔드와 함께 브라우저로 확인한다. 백엔드를 띄우는 방법은 이 작업 전에 사용자에게 묻는다. 검증: 아래 표의 결과가 모두 같고, 응답을 실제로 만들었는지 브라우저에서 바꿨는지를 항목마다 적음

브라우저 확인(1.9). 주소는 `http://localhost:3000/accommodations/{숙소 ID}?checkIn={날짜}&checkOut={날짜}`이고 로그인한 상태다. 예약 카드의 "쿠폰" 영역에서 조작한다.

| 조작                                                    | 기대 결과                                                                               |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| "발급받기"를 누른다                                     | "처리 중" → 약 1초 뒤 "보유 쿠폰"과 "적용하기". 결제 예정 금액은 그대로                 |
| 이어서 "적용하기"를 누른다                              | "적용 중", 할인 금액 반영                                                               |
| 다른 탭에서 이미 받은 쿠폰의 "발급받기"를 누른다        | 오류 없이 "적용하기"로 바뀜                                                             |
| 발급이 멈춘 상태(`CP012`)에서 누른다                    | "지금은 쿠폰 요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.", 버튼은 "발급받기" |
| 저장이 밀린 상태(확인이 두 번 모두 `SAVING`)에서 누른다 | 약 3초 뒤 "쿠폰을 받았어요. 쿠폰함에 곧 표시됩니다", 버튼은 "발급 완료"                 |
| 결과를 모르는 상태(`CP015`, 확인도 `CP015`)에서 누른다  | 약 3초 뒤 "발급 결과를 확인하고 있습니다. 쿠폰함에서 확인해 주세요", 버튼은 "발급받기"  |
| "발급받기"를 누르고 바로 날짜를 바꾼다                  | 확인이 이어져 바뀐 금액 기준으로 표시                                                   |

## Workflow follow-up

- Codex 리뷰, push, PR은 각각 사용자에게 묻고 한다.
- 리뷰 수정이 끝난 뒤 머지 전에 같은 PR에서 이 변경을 아카이브한다.
- 머지는 운영 백엔드가 배포된 뒤 사용자가 한다.
