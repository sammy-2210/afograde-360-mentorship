"use client";

import { trackEvent } from "./analytics";

/** Space left above the name field for the sticky header and the field label. */
const FIELD_TOP_OFFSET_PX = 200;

/** Farther than this, jump instead of a slow smooth scroll down a long page. */
const SMOOTH_SCROLL_MAX_PX = 2500;

/**
 * Takes the visitor straight to the "Candidate Full Name" input when the form
 * is open, or to the registration section's status heading when it is not
 * (closed, paused, payment screen), fulfilling PRD FR-02 & Section 18.2.
 */
export function navigateToRegistrationForm(ctaLocation: string): void {
  trackEvent("register_cta_clicked", { cta_location: ctaLocation });

  if (typeof document === "undefined") return;

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = prefersReducedMotion ? "auto" : "smooth";

  const nameField = document.getElementById(
    "field-fullName"
  ) as HTMLInputElement | null;

  if (nameField && !nameField.disabled) {
    // Focus inside the tap itself: mobile browsers only open the keyboard for
    // a focus that happens during the user's gesture.
    nameField.focus({ preventScroll: true });
    const top = Math.max(
      0,
      nameField.getBoundingClientRect().top + window.scrollY - FIELD_TOP_OFFSET_PX
    );
    const distance = Math.abs(top - window.scrollY);
    window.scrollTo({
      top,
      behavior: distance > SMOOTH_SCROLL_MAX_PX ? "auto" : behavior,
    });
    trackEvent("registration_form_opened", { cta_location: ctaLocation });
    return;
  }

  const section = document.getElementById("register");
  section?.scrollIntoView({ behavior, block: "start" });

  // Allow smooth scroll to initiate before moving focus
  window.setTimeout(() => {
    const fallbackHeading = document.getElementById(
      "registration-active-heading"
    ) as HTMLElement | null;
    fallbackHeading?.focus({ preventScroll: true });
  }, 320);
}
