import { Link } from "@tanstack/react-router";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { getHomeGuide } from "~/client/shared/i18n/homeGuide";
import { useApp } from "~/client/shared/stores/app";
import { HomePaths, Locale } from "~/shared/domain/prefs";

export function HomeGuide({ id }: { id: string }) {
  const { locale } = usePrefs();
  const chooseLocale = useApp((state) => state.chooseLocale);
  const t = getHomeGuide(locale);
  const otherLocale =
    locale === Locale.English ? Locale.Portuguese : Locale.English;

  return (
    <section
      aria-labelledby={id}
      className="relative z-20 border-line border-t bg-page px-5 pt-12 pb-safe sm:px-10 sm:pt-16 lg:col-span-2"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-12 pb-6">
        <div className="flex max-w-3xl flex-col gap-3">
          <h2
            className="scroll-mt-8 text-2xl leading-tight sm:text-3xl"
            id={id}
          >
            {t.title}
          </h2>
          <p className="text-pretty text-fg-muted text-lg">{t.lead}</p>
        </div>
        <ol className="grid gap-8 md:grid-cols-3">
          {t.steps.map(({ title, body }, index) => (
            <li className="flex flex-col gap-2" key={title}>
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-full bg-primary-soft font-mono text-primary-fg"
              >
                {index + 1}
              </span>
              <h3 className="text-title-sm">{title}</h3>
              <p className="text-pretty text-fg-reading">{body}</p>
            </li>
          ))}
        </ol>
        <div className="grid gap-12 md:grid-cols-[2fr_3fr]">
          <div className="flex flex-col gap-4">
            <h2 className="text-title">{t.waysTitle}</h2>
            <ul className="flex list-disc flex-col gap-3 pl-5 text-fg-reading">
              {t.ways.map((way) => (
                <li key={way}>{way}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-4">
            <h2 className="text-title">{t.questionsTitle}</h2>
            {t.questions.map(({ title, body }) => (
              <div className="flex flex-col gap-1" key={title}>
                <h3 className="font-medium font-sans">{title}</h3>
                <p className="text-pretty text-fg-reading">{body}</p>
              </div>
            ))}
          </div>
        </div>
        <Link
          className="w-fit rounded-sm text-primary-fg underline underline-offset-4 hover:opacity-80"
          hrefLang={otherLocale}
          lang={otherLocale}
          onClick={() => chooseLocale(otherLocale)}
          to={HomePaths[otherLocale]}
        >
          {t.otherLanguage}
        </Link>
      </div>
    </section>
  );
}
