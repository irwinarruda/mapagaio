import {
  createRootRoute,
  HeadContent,
  Link,
  Scripts,
} from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { iconLinks } from "~/client/shared/components/Logo";
import { PageMessage } from "~/client/shared/components/PageMessage";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { getRouteDictionary } from "~/client/shared/i18n/dictionary";
import { useApp } from "~/client/shared/stores/app";
import tailwindHref from "~/client/shared/styles/tailwind.css?url";
import type { PrefsDTO } from "~/shared/contracts/http/prefs";
import {
  DEFAULT_PREFS,
  resolvePrefs,
} from "~/shared/contracts/http/prefs-cookie";
import { Theme } from "~/shared/domain/prefs";

type PrefsRouteContext = {
  serverContext?: {
    prefs?: PrefsDTO;
  };
};

const fonts = [
  "ibm-plex-sans-latin",
  "chakra-petch-600-latin",
  "jetbrains-mono-latin",
];

function resolveRoutePrefs({ serverContext }: PrefsRouteContext): PrefsDTO {
  if (serverContext?.prefs) return serverContext.prefs;
  if (typeof document !== "undefined") {
    return resolvePrefs(document.cookie, navigator.language);
  }
  return DEFAULT_PREFS;
}

export const Route = createRootRoute({
  beforeLoad: resolveRoutePrefs,
  shellComponent: RootDocument,
  notFoundComponent: NotFoundRoute,
  errorComponent: BrokenRoute,
  head: ({ match }) => {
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
        { name: "color-scheme", content: "light dark" },
      ],
      links: [{ rel: "stylesheet", href: tailwindHref }, ...iconLinks],
    };
  },
});

function RootDocument({ children }: { children: ReactNode }) {
  const routePrefs = Route.useRouteContext();
  const prefs = usePrefs();
  const hydratePrefs = useApp((state) => state.hydratePrefs);
  useEffect(() => hydratePrefs(routePrefs), [hydratePrefs, routePrefs]);

  return (
    <html
      lang={prefs.locale}
      data-theme={prefs.theme === Theme.System ? undefined : prefs.theme}
    >
      <head>
        <HeadContent />
        {fonts.map((font) => (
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

function BrokenRoute() {
  const { broken } = useDictionary();
  return (
    <PageMessage body={broken.body} title={broken.title}>
      <Button onClick={() => window.location.reload()}>{broken.action}</Button>
    </PageMessage>
  );
}
