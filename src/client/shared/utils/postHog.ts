import { ErrorTrackingExtensions } from "posthog-js/dist/extension-bundles";
import {
  type CaptureResult,
  posthog,
} from "posthog-js/dist/module.slim.no-external";

const RoomCode = /(\/r\/|\/api\/v1\/rooms\/)[^/?#\s"'\\)]+/gi;
const ParameterOtherThanCampaign = /([?&#](?!utm_)[^=?&#\s]+)=[^&#\s"'\\)]*/gi;

export function openPostHog(token: string) {
  return posthog.init(token, {
    api_host: "https://us.i.posthog.com",
    cookieless_mode: "always",
    person_profiles: "never",
    mask_personal_data_properties: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    autocapture: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    capture_pageview: false,
    capture_pageleave: true,
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    extensionClasses: ErrorTrackingExtensions,
    before_send: hidePrivateText,
  });
}

function hidePrivateText(event: CaptureResult | null): CaptureResult | null {
  if (!event) return event;
  const cleaned = JSON.parse(JSON.stringify(event), (_key, value) =>
    typeof value === "string" ? cleanAddresses(value) : value,
  );
  return { ...cleaned, timestamp: event.timestamp };
}

function cleanAddresses(text: string) {
  return text
    .replace(RoomCode, "$1:code")
    .replace(ParameterOtherThanCampaign, "$1=<masked>");
}
