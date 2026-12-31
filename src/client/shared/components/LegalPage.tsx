import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { LegalLinks } from "./LegalLinks";
import { HomeLogo } from "./Logo";
import { PrefsMenu } from "./PrefsMenu";

export const RepoUrl = "https://github.com/irwinarruda/mapagaio";
export const IssuesUrl = "https://github.com/irwinarruda/mapagaio/issues";

export function LegalPage({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const { legal } = useDictionary();

  return (
    <div className="flex min-h-dvh flex-col bg-page px-5 pt-safe pb-safe sm:px-10">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between">
        <HomeLogo />
        <PrefsMenu />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 py-8 sm:gap-8 sm:py-12">
        <div className="flex animate-rise flex-col gap-3">
          <Link
            className="inline-flex w-fit items-center gap-1.5 rounded-sm text-fg-muted text-sm hover:text-fg hover:underline hover:underline-offset-4"
            to="/"
          >
            <ArrowLeft className="size-4" />
            {legal.back}
          </Link>
          <h1 className="text-3xl leading-tight sm:text-4xl">{title}</h1>
          <p className="text-pretty text-base text-fg-muted sm:text-lg">
            {lead}
          </p>
        </div>
        <article className="flex flex-col gap-6 rounded-2xl border border-line bg-surface p-6 shadow-sm sm:gap-7 sm:p-8">
          {children}
        </article>
      </main>
      <footer className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-4 border-line border-t pt-5 text-fg-muted text-sm">
        <Link
          className="rounded-sm hover:text-fg hover:underline hover:underline-offset-4"
          to="/"
        >
          {legal.back}
        </Link>
        <LegalLinks />
      </footer>
    </div>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5 border-line border-t pt-6 first:border-t-0 first:pt-0 sm:pt-7">
      <h2 className="text-fg text-title-sm">{title}</h2>
      <div className="flex flex-col gap-2.5 text-fg-reading leading-relaxed">
        {children}
      </div>
    </section>
  );
}

export function LegalExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      className="w-fit rounded-sm text-primary-fg underline underline-offset-4 hover:opacity-80"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}
