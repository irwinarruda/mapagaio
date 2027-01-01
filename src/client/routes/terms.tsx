import { createFileRoute } from "@tanstack/react-router";
import {
  IssuesUrl,
  LegalExternalLink,
  LegalPage,
  LegalSection,
  RepoUrl,
} from "~/client/shared/components/LegalPage";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { getRouteDictionary } from "~/client/shared/i18n/dictionary";
import { describeAddress } from "~/client/shared/utils/siteHead";

export const Route = createFileRoute("/terms")({
  head({ match }) {
    const { terms } = getRouteDictionary(match);
    const address = describeAddress("/terms");
    return {
      ...address,
      meta: [
        ...address.meta,
        { title: `${terms.title} · Mapagaio` },
        { name: "description", content: terms.lead },
      ],
    };
  },
  component: TermsRoute,
});

function TermsRoute() {
  const { terms: t, legal } = useDictionary();

  usePageTitle(t.title);

  return (
    <LegalPage lead={t.lead} title={t.title}>
      <LegalSection title={t.aboutTitle}>
        <p>{t.aboutBody}</p>
      </LegalSection>
      <LegalSection title={t.roomsTitle}>
        <p>{t.roomsConduct}</p>
        <p>{t.roomsVisibility}</p>
        <p>{t.roomsSeats}</p>
      </LegalSection>
      <LegalSection title={t.abuseTitle}>
        <p>{t.abuseBody}</p>
      </LegalSection>
      <LegalSection title={t.thirdPartyTitle}>
        <p>{t.thirdPartyMedia}</p>
        <p>{t.thirdPartyIndependent}</p>
      </LegalSection>
      <LegalSection title={t.serviceTitle}>
        <p>{t.serviceAsIs}</p>
        <p>{t.serviceLicense}</p>
        <LegalExternalLink href={RepoUrl}>{legal.repoLink}</LegalExternalLink>
      </LegalSection>
      <LegalSection title={t.contactTitle}>
        <p>{t.contactBody}</p>
        <LegalExternalLink href={IssuesUrl}>
          {legal.issuesLink}
        </LegalExternalLink>
      </LegalSection>
    </LegalPage>
  );
}
