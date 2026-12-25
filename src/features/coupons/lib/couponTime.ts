const couponTimeFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export const displayTime = (
  instant: string | number,
  withSeconds = false,
): string => {
  const parts = Object.fromEntries(
    couponTimeFormatter
      .formatToParts(new Date(instant))
      .map(({ type, value }) => [type, value]),
  );
  const seconds =
    withSeconds && parts.second !== "00" ? `:${parts.second}` : "";
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}${seconds}`;
};
