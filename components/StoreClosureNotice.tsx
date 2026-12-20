"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { CalendarDays, Clock3, Store } from "lucide-react";

import type { StoreServiceStatuses } from "@/lib/store/getStoreStatus";

import styles from "./StoreClosureNotice.module.css";

function formatClosurePeriod(
  startDate: string,
  endDate: string,
  locale: string,
) {
  const formatter = new Intl.DateTimeFormat(
    locale === "en" ? "en-GB" : "da-DK",
    {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  );

  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
    return "";
  }

  if (startDate === endDate) {
    return formatter.format(start);
  }

  return formatter.formatRange(start, end);
}

export default function StoreClosureNotice() {
  const pathname = usePathname();

  if (pathname !== "/" && pathname !== "/menu") {
    return null;
  }

  return <ClosureBanner />;
}

function ClosureBanner() {
  const locale = useLocale();

  const [statuses, setStatuses] = useState<StoreServiceStatuses | null>(null);

  useEffect(() => {
    let active = true;
    let fetching = false;

    const controller = new AbortController();

    const refresh = async () => {
      if (fetching || document.visibilityState === "hidden") {
        return;
      }

      fetching = true;

      try {
        const response = await fetch("/api/store/service-status", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) return;

        const data = (await response.json()) as StoreServiceStatuses;

        if (active && data?.pickup && data?.delivery) {
          setStatuses(data);
        }
      } catch {
        // Keep the previous status if a refresh fails.
      } finally {
        fetching = false;
      }
    };

    void refresh();

    const interval = window.setInterval(() => {
      void refresh();
    }, 30_000);

    const handleRefresh = () => {
      void refresh();
    };

    window.addEventListener("focus", handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);

    return () => {
      active = false;
      controller.abort();

      window.clearInterval(interval);

      window.removeEventListener("focus", handleRefresh);
      document.removeEventListener("visibilitychange", handleRefresh);
    };
  }, []);

  if (!statuses) return null;

  const services = [statuses.pickup, statuses.delivery];

  const bothClosed = services.every((service) => !service.canOrder);

  const hasExplicitClosure = services.some(
    (service) =>
      service.closureSource === "global" ||
      service.closureSource === "service" ||
      service.closureSource === "planned",
  );

  if (!bothClosed || !hasExplicitClosure) {
    return null;
  }

  const isEnglish = locale === "en";

  const isPlannedClosure = services.some(
    (service) => service.closureSource === "planned",
  );

  const isPaused =
    !isPlannedClosure &&
    services.some((service) => service.status === "paused");

  const plannedNotice = isPlannedClosure
    ? (statuses.pickup.plannedNotice ?? statuses.delivery.plannedNotice)
    : undefined;

  const customMessage = isEnglish
    ? plannedNotice?.messageEn?.trim()
    : plannedNotice?.messageDa?.trim();

  const period = plannedNotice
    ? formatClosurePeriod(
        plannedNotice.startDate,
        plannedNotice.endDate,
        locale,
      )
    : "";

  const title = isPlannedClosure
    ? isEnglish
      ? "We are temporarily closed"
      : "Vi holder midlertidigt lukket"
    : isPaused
      ? isEnglish
        ? "Online ordering is paused"
        : "Onlinebestilling er sat på pause"
      : isEnglish
        ? "Online ordering is temporarily closed"
        : "Onlinebestilling er midlertidigt lukket";

  const description =
    customMessage ||
    (isPaused
      ? isEnglish
        ? "We are taking a short break. Please try again later."
        : "Vi holder en kort pause. Prøv venligst igen senere."
      : isEnglish
        ? "We are currently unable to accept online orders. Thank you for your understanding."
        : "Vi kan desværre ikke modtage onlinebestillinger lige nu. Tak for din forståelse.");

  const NoticeIcon = isPaused ? Clock3 : Store;

  return (
    <aside
      className={styles.wrapper}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className={styles.notice}>
        <div className={styles.italianStripe} aria-hidden="true" />

        <div className={styles.content}>
          <div className={styles.iconBox}>
            <NoticeIcon size={28} strokeWidth={1.8} aria-hidden="true" />
          </div>

          <div className={styles.text}>
            <h2 className={styles.title}>{title}</h2>

            {period && (
              <div className={styles.period}>
                <CalendarDays size={16} aria-hidden="true" />
                <span>{period}</span>
              </div>
            )}

            <p className={styles.description}>{description}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
