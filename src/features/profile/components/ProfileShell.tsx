import type { ReactNode } from "react";
import { useResponsiveLayout } from "../../../shared/styles/useResponsiveLayout";
import { requireCssModuleClass } from "../../../shared/styles/requireCssModuleClass";
import { Tabs } from "../../../shared/ui/Tabs/Tabs";
import styles from "./ProfileShell.module.css";

export type GuestProfileTab = "upcoming" | "past" | "cancelled" | "coupons";
export type HostProfileSection = "listings" | "reservations";
export type ProfileMode = "guest" | "host";

const guestNavItems = [
  { value: "upcoming", label: "다가올 여행" },
  { value: "past", label: "이전 여행" },
  { value: "cancelled", label: "취소된 여행" },
  { value: "coupons", label: "쿠폰함" },
] satisfies ReadonlyArray<{ value: GuestProfileTab; label: string }>;

const hostNavItems = [
  { value: "listings", label: "숙소 관리" },
  { value: "reservations", label: "예약 관리" },
] satisfies ReadonlyArray<{ value: HostProfileSection; label: string }>;

const modeItems = [
  { value: "guest", label: "게스트" },
  { value: "host", label: "호스트" },
] satisfies ReadonlyArray<{ value: ProfileMode; label: string }>;

interface ProfileShellBaseProps {
  readonly children: ReactNode;
  readonly onModeChange: (mode: ProfileMode) => void;
}

export type ProfileShellProps = ProfileShellBaseProps &
  (
    | {
        readonly mode: "guest";
        readonly activeTab: GuestProfileTab;
        readonly onTabChange: (tab: GuestProfileTab) => void;
      }
    | {
        readonly mode: "host";
        readonly activeTab: HostProfileSection;
        readonly onTabChange: (section: HostProfileSection) => void;
      }
  );

export function ProfileShell(props: ProfileShellProps) {
  const responsiveLayout = useResponsiveLayout();
  const sectionOrientation =
    responsiveLayout === "desktop" ? "vertical" : "horizontal";

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>프로필</h1>
          <p className={styles.subtitle}>
            여행 기록과 호스팅 작업을 한곳에서 확인하세요.
          </p>
        </div>
        <Tabs
          ariaLabel="프로필 모드"
          className={requireCssModuleClass(styles.modeToggle)}
          items={modeItems}
          selectedTabClassName={requireCssModuleClass(styles.active)}
          tabClassName={requireCssModuleClass(styles.toggleButton)}
          value={props.mode}
          variant="plain"
          onValueChange={props.onModeChange}
        />
      </div>
      <div className={styles.content}>
        <div className={styles.sidebar}>
          {props.mode === "guest" ? (
            <Tabs
              ariaLabel="게스트 프로필"
              className={`${requireCssModuleClass(styles.nav)} ${requireCssModuleClass(styles.guestNav)}`}
              items={guestNavItems}
              selectedTabClassName={requireCssModuleClass(styles.active)}
              tabClassName={requireCssModuleClass(styles.navItem)}
              value={props.activeTab}
              orientation={sectionOrientation}
              variant="plain"
              onValueChange={props.onTabChange}
            />
          ) : (
            <Tabs
              ariaLabel="호스트 프로필"
              className={requireCssModuleClass(styles.nav)}
              items={hostNavItems}
              selectedTabClassName={requireCssModuleClass(styles.active)}
              tabClassName={requireCssModuleClass(styles.navItem)}
              value={props.activeTab}
              orientation={sectionOrientation}
              variant="plain"
              onValueChange={props.onTabChange}
            />
          )}
        </div>
        <div className={styles.main}>{props.children}</div>
      </div>
    </div>
  );
}
