import {
  createRootRoute,
  type ErrorComponentProps,
  HeadContent,
  Link,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import { type ReactNode, useEffect, useLayoutEffect } from "react";
import { IconLinks } from "~/client/shared/components/Logo";
import { PageMessage } from "~/client/shared/components/PageMessage";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { getRouteDictionary } from "~/client/shared/i18n/dictionary";
import { useApp } from "~/client/shared/stores/app";
import tailwindHref from "~/client/shared/styles/tailwind.css?url";
import { ShareMeta } from "~/client/shared/utils/siteHead";
import { RoomProgress } from "~/modules/rooms/client/components/RoomProgress";
import type { PrefsDTO } from "~/shared/contracts/http/prefs";
import {
  DefaultPrefs,
  resolvePrefs,
} from "~/shared/contracts/http/prefs-cookie";
import { Theme } from "~/shared/domain/prefs";

type PrefsRouteContext = {
  location: { pathname: string };
  serverContext?: {
    prefs?: PrefsDTO;
    postHogToken?: string;
    turnstileSiteKey?: string;
  };
};

type RootRouteContext = PrefsDTO & {
  postHogToken?: string;
  turnstileSiteKey?: string;
};

const Fonts = [
  "ibm-plex-sans-latin",
  "chakra-petch-600-latin",
  "jetbrains-mono-latin",
];

function readMeta(name: string) {
  if (
    typeof document === "undefined" ||
    typeof document.querySelector !== "function"
  ) {
    return undefined;
  }
  return (
    document.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ??
    undefined
  );
}

function resolveRoutePrefs({
  location,
  serverContext,
}: PrefsRouteContext): RootRouteContext {
  if (serverContext?.prefs) {
    return {
      ...serverContext.prefs,
      postHogToken: serverContext.postHogToken,
      turnstileSiteKey: serverContext.turnstileSiteKey,
    };
  }
  if (typeof document !== "undefined") {
    return {
      ...resolvePrefs(document.cookie, navigator.language, location.pathname),
      postHogToken: readMeta("posthog-token"),
      turnstileSiteKey: readMeta("turnstile-site-key"),
    };
  }
  return DefaultPrefs;
}

export const Route = createRootRoute({
  beforeLoad: resolveRoutePrefs,
  shellComponent: RootDocument,
  notFoundComponent: NotFoundRoute,
  errorComponent: BrokenRoute,
  head({ match }) {
    const { meta } = getRouteDictionary(match);
    return {
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
        },
        { title: meta.title },
        { name: "description", content: meta.description },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.description },
        ...ShareMeta,
        { name: "color-scheme", content: "light dark" },
      ],
      links: [{ rel: "stylesheet", href: tailwindHref }, ...IconLinks],
    };
  },
});

function RootDocument({ children }: { children: ReactNode }) {
  const { locale, theme, postHogToken, turnstileSiteKey } =
    Route.useRouteContext();
  const openedPath = useRouterState({
    select({ resolvedLocation }) {
      return resolvedLocation?.pathname;
    },
  });
  const prefs = usePrefs();
  const hydratePrefs = useApp((state) => state.hydratePrefs);
  const startAnalytics = useApp((state) => state.startAnalytics);
  const viewPage = useApp((state) => state.viewPage);
  const unlockGameSounds = useApp((state) => state.unlockGameSounds);
  useEffect(
    () => hydratePrefs({ locale, theme }),
    [hydratePrefs, locale, theme],
  );
  useLayoutEffect(
    () => startAnalytics(postHogToken),
    [startAnalytics, postHogToken],
  );
  useEffect(() => {
    if (openedPath) viewPage();
  }, [viewPage, openedPath]);
  useEffect(unlockGameSounds, [unlockGameSounds]);

  return (
    <html
      lang={prefs.locale}
      data-theme={prefs.theme === Theme.System ? undefined : prefs.theme}
    >
      <head>
        <HeadContent />
        {postHogToken && <meta content={postHogToken} name="posthog-token" />}
        {turnstileSiteKey && (
          <meta content={turnstileSiteKey} name="turnstile-site-key" />
        )}
        {Fonts.map((font) => (
          <link
            key={font}
            rel="preload"
            href={`/fonts/${font}.woff2`}
            as="font"
            type="font/woff2"
            crossOrigin=""
          />
        ))}
      </head>
      <body suppressHydrationWarning={import.meta.env.DEV}>
        <div className="isolate">{children}</div>
        <RoomProgress />
        <Scripts />
      </body>
    </html>
  );
}

function NotFoundRoute() {
  const { notFound } = useDictionary();
  usePageTitle();

  return (
    <PageMessage body={notFound.body} title={notFound.title}>
      <Button nativeButton={false} render={<Link to="/" />}>
        {notFound.action}
      </Button>
    </PageMessage>
  );
}

function BrokenRoute({ error }: ErrorComponentProps) {
  const { broken } = useDictionary();
  const reportError = useApp((state) => state.reportError);

  useEffect(() => reportError(error), [reportError, error]);

  return (
    <PageMessage body={broken.body} title={broken.title}>
      <Button onClick={() => window.location.reload()}>{broken.action}</Button>
    </PageMessage>
  );
}
