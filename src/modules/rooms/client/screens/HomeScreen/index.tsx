import {
  lazyRouteComponent,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { ArrowRight, Play, Users, X } from "lucide-react";
import { type SubmitEvent, Suspense, useEffect } from "react";
import { ErrorNote } from "~/client/shared/components/ErrorNote";
import { LegalLinks } from "~/client/shared/components/LegalLinks";
import { Logo } from "~/client/shared/components/Logo";
import { PrefsMenu } from "~/client/shared/components/PrefsMenu";
import { Spinner } from "~/client/shared/components/Spinner";
import { Button } from "~/client/shared/components/ui/button";
import { Input } from "~/client/shared/components/ui/input";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { RoomTask } from "~/modules/rooms/client/app/entities/RoomTask";
import { ProfileFields } from "~/modules/rooms/client/components/ProfileFields";
import {
  normalizeRoomCode,
  RoomCodePattern,
} from "~/modules/rooms/domain/room-code";
import { HomeGuide as GuideOnServer } from "./HomeGuide";
import { HomeMap } from "./HomeMap";
import { PublicRooms } from "./PublicRooms";

const ShownPlayers = 3;
const GuideId = "how-it-works";
const HomeGuide = createIsomorphicFn()
  .server(() => GuideOnServer)
  .client(() => lazyRouteComponent(() => import("./HomeGuide"), "HomeGuide"))();

export function HomeScreen() {
  const { home: t, lobby, errors } = useDictionary();
  const navigate = useNavigate();
  const router = useRouter();
  const createRoom = useApp((state) => state.createRoom);
  const loadPlayer = useApp((state) => state.loadPlayer);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const roomError = useApp((state) => state.roomError);
  const joinFromHome = useApp((state) => state.joinFromHome);
  const findKeptSeat = useApp((state) => state.findKeptSeat);
  const prepareEntry = useApp((state) => state.prepareEntry);
  const taskKind = useApp((state) => state.runningTask?.kind);
  const isCreating = taskKind === RoomTask.Create;
  const isOpeningSolo = taskKind === RoomTask.PlaySolo;

  usePageTitle();

  async function goTo(code: string) {
    await navigate({ to: "/r/$code", params: { code } });
  }

  useEffect(() => {
    loadPlayer();
    void findKeptSeat();
  }, [findKeptSeat, loadPlayer]);

  useEffect(() => {
    prepareEntry();
    void Promise.all([
      router.loadRouteChunk(router.routesById["/r/$code"]),
      import("~/modules/rooms/client/screens/LobbyScreen"),
    ]).catch(() => {});
  }, [prepareEntry, router]);

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-page lg:grid lg:grid-cols-[minmax(30rem,5fr)_7fr]">
      <main className="relative z-10 flex min-h-dvh flex-col gap-6 px-5 pt-safe pb-safe sm:px-10 lg:bg-surface lg:shadow-2xl">
        <header className="flex items-center justify-between">
          <Logo />
          <PrefsMenu />
        </header>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-end gap-7 pt-50 sm:justify-center sm:pt-0">
          <div className="flex animate-rise flex-col gap-3">
            <h1 className="text-4xl leading-tight sm:text-5xl">{t.title}</h1>
            <p className="text-pretty text-fg-muted text-lg">{t.lead}</p>
          </div>
          <KeptSeatCard onReturn={(code) => void goTo(code)} />
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void createRoom(undefined, goTo);
            }}
          >
            <ProfileFields />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button
                aria-busy={isCreating}
                className="h-13! rounded-xl text-base"
                disabled={isRoomBusy}
                type="submit"
              >
                {isCreating ? (
                  <Spinner className="size-5!" />
                ) : (
                  <Users className="size-5!" />
                )}
                {t.create}
              </Button>
              <Button
                aria-busy={isOpeningSolo}
                className="h-13! rounded-xl text-base"
                disabled={isRoomBusy}
                onClick={() => void createRoom(lobby.you, goTo)}
                variant="secondary"
              >
                {isOpeningSolo ? (
                  <Spinner className="size-5!" />
                ) : (
                  <Play className="size-5!" />
                )}
                {t.solo}
              </Button>
            </div>
          </form>
          <CodeForm onEnter={(code) => void joinFromHome(code, goTo)} />
          <ErrorNote code={roomError} messages={errors} />
          <PublicRooms
            onEnter={(code) =>
              void joinFromHome(code, goTo, RoomTask.JoinListed)
            }
          />
        </div>
        <footer className="mx-auto flex w-full max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-1 text-fg-muted text-sm">
          <span>{t.free}</span>
          <div className="flex items-center gap-3">
            <a
              className="rounded-sm hover:text-fg hover:underline hover:underline-offset-4"
              href={`#${GuideId}`}
            >
              {t.howItWorks}
            </a>
            <LegalLinks />
          </div>
        </footer>
      </main>
      <HomeMap />
      <Suspense>
        <HomeGuide id={GuideId} />
      </Suspense>
    </div>
  );
}

function KeptSeatCard({ onReturn }: { onReturn: (code: string) => void }) {
  const { home: t } = useDictionary();
  const seat = useApp((state) => state.keptSeat);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const giveUpKeptSeat = useApp((state) => state.giveUpKeptSeat);
  const taskKind = useApp((state) => state.runningTask?.kind);
  const isGivingUp = taskKind === RoomTask.GiveUpSeat;
  if (!seat) return undefined;
  const { code, others } = seat;
  const names = others.slice(0, ShownPlayers).join(", ");

  return (
    <section className="relative flex animate-rise items-center gap-3 rounded-2xl border border-line-strong bg-primary-soft p-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="text-title-sm">{t.keptTitle}</h2>
        <p className="text-fg-muted text-sm">
          {formatText(names ? t.keptBody : t.keptAlone, { code, names })}
          {others.length > ShownPlayers && " …"}
        </p>
      </div>
      <Button
        className="h-12! rounded-xl px-4 text-base"
        disabled={isRoomBusy}
        onClick={() => onReturn(code)}
      >
        {t.keptAction}
        <ArrowRight />
      </Button>
      <Button
        aria-busy={isGivingUp}
        aria-label={t.keptGiveUp}
        className="absolute -top-3 -right-3 size-7! rounded-full border-line-strong shadow-sm after:absolute after:-inset-x-2 after:-top-4 after:bottom-0"
        disabled={isRoomBusy}
        onClick={() => void giveUpKeptSeat()}
        size="icon"
        title={t.keptGiveUp}
        variant="secondary"
      >
        {isGivingUp ? <Spinner /> : <X />}
      </Button>
    </section>
  );
}

function CodeForm({ onEnter }: { onEnter: (code: string) => void }) {
  const { home: t } = useDictionary();
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const taskKind = useApp((state) => state.runningTask?.kind);
  const typed = useApp((state) => state.codeDraft);
  const writeCode = useApp((state) => state.writeCode);
  const code = normalizeRoomCode(typed);
  const isValid = RoomCodePattern.test(code);
  const isEntering = taskKind === RoomTask.Join;

  function join(event: SubmitEvent) {
    event.preventDefault();
    if (isValid) onEnter(code);
  }

  return (
    <form
      className="flex flex-col gap-1.5 border-line border-t pt-5"
      onSubmit={join}
    >
      <label className="text-fg-muted text-sm" htmlFor="room-code">
        {t.codeLabel}
      </label>
      <div className="flex gap-2">
        <Input
          autoCapitalize="characters"
          autoComplete="off"
          className="h-12! rounded-xl px-3.5 font-mono text-base! uppercase tracking-[0.2em] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
          id="room-code"
          onChange={(event) => writeCode(event.target.value)}
          placeholder={t.codePlaceholder}
          spellCheck={false}
          value={typed}
        />
        <Button
          aria-busy={isEntering}
          className="h-12! rounded-xl px-4"
          disabled={isRoomBusy || !isValid}
          type="submit"
          variant="secondary"
        >
          {t.join}
          {isEntering ? <Spinner /> : <ArrowRight />}
        </Button>
      </div>
    </form>
  );
}
