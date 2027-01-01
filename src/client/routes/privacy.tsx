import { createFileRoute } from "@tanstack/react-router";
import {
  IssuesUrl,
  LegalExternalLink,
  LegalPage,
  LegalSection,
} from "~/client/shared/components/LegalPage";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { getRouteDictionary } from "~/client/shared/i18n/dictionary";
import { describeAddress } from "~/client/shared/utils/siteHead";

export const Route = createFileRoute("/privacy")({
  head({ match }) {
    const { privacy } = getRouteDictionary(match);
    const address = describeAddress("/privacy");
    return {
      ...address,
      meta: [
        ...address.meta,
        { title: `${privacy.title} · Mapagaio` },
        { name: "description", content: privacy.lead },
      ],
    };
  },
  component: PrivacyRoute,
});

function PrivacyRoute() {
  const { privacy: t, legal } = useDictionary();

  usePageTitle(t.title);

  return (
    <LegalPage lead={t.lead} title={t.title}>
      <LegalSection title={t.controllerTitle}>
        <p>{t.controllerBody}</p>
      </LegalSection>
      <LegalSection title={t.serverTitle}>
        <p>{t.serverIntro}</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t.serverRooms}</li>
          <li>{t.serverLimits}</li>
          <li>{t.serverLogs}</li>
        </ul>
      </LegalSection>
      <LegalSection title={t.browserTitle}>
        <p>{t.browserIntro}</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t.browserSession}</li>
          <li>{t.browserPrefs}</li>
          <li>{t.browserLocal}</li>
        </ul>
      </LegalSection>
      <LegalSection title={t.analyticsTitle}>
        <p>{t.analyticsIntro}</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t.analyticsEvents}</li>
          <li>{t.analyticsNever}</li>
          <li>{t.analyticsIp}</li>
          <li>{t.analyticsRetention}</li>
        </ul>
      </LegalSection>
      <LegalSection title={t.thirdPartyTitle}>
        <p>{t.thirdPartyIntro}</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t.thirdPartyCloudflare}</li>
          <li>{t.thirdPartyYoutube}</li>
          <li>{t.thirdPartyMap}</li>
          <li>{t.thirdPartyPostHog}</li>
        </ul>
      </LegalSection>
      <LegalSection title={t.rightsTitle}>
        <p>{t.rightsBasis}</p>
        <p>{t.rightsBody}</p>
        <LegalExternalLink href={IssuesUrl}>
          {legal.issuesLink}
        </LegalExternalLink>
      </LegalSection>
    </LegalPage>
  );
}
