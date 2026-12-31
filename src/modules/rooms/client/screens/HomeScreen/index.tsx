import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Play, Users } from "lucide-react";
import { type SubmitEvent, useEffect } from "react";
import { ErrorNote } from "~/client/shared/components/ErrorNote";
import { LegalLinks } from "~/client/shared/components/LegalLinks";
import { Logo } from "~/client/shared/components/Logo";
import { PrefsMenu } from "~/client/shared/components/PrefsMenu";
import { Button } from "~/client/shared/components/ui/button";
import { Input } from "~/client/shared/components/ui/input";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { ProfileFields } from "~/modules/rooms/client/components/ProfileFields";
import {
  normalizeRoomCode,
  RoomCodePattern,
} from "~/modules/rooms/domain/room-code";
import { HomeMap } from "./HomeMap";
import { PublicRooms } from "./PublicRooms";

const ShownPlayers = 3;

export function HomeScreen() {
  const { home: t, lobby, errors } = useDictionary();
  const navigate = useNavigate();
  const createRoom = useApp((state) => state.createRoom);
  const loadPlayer = useApp((state) => state.loadPlayer);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const roomError = useApp((state) => state.roomError);
  const joinFromHome = useApp((state) => state.joinFromHome);
  const findKeptSeat = useApp((state) => state.findKeptSeat);

  usePageTitle();

  async function goTo(code: string) {
    await navigate({ to: "/r/$code", params: { code } });
  }

  async function play(soloName?: string) {
    const code = await createRoom(soloName);
    if (code) await goTo(code);
  }

  async function enter(code: string) {
    if (await joinFromHome(code)) await goTo(code);
  }

  useEffect(() => {
    loadPlayer();
    void findKeptSeat();
  }, [findKeptSeat, loadPlayer]);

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
          <KeptSeatCard />
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void play();
            }}
          >
            <ProfileFields />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button
                className="h-13! rounded-xl text-base"
                disabled={isRoomBusy}
                type="submit"
              >
                <Users className="size-5!" />
                {t.create}
              </Button>
              <Button
                className="h-13! rounded-xl text-base"
                disabled={isRoomBusy}
                onClick={() => void play(lobby.you)}
                variant="secondary"
              >
                <Play className="size-5!" />
                {t.solo}
              </Button>
            </div>
          </form>
          <CodeForm onEnter={(code) => void enter(code)} />
          <ErrorNote code={roomError} messages={errors} />
          <PublicRooms onEnter={(code) => void enter(code)} />
        </div>
        <footer className="mx-auto flex w-full max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-1 text-fg-muted text-sm">
          <span>{t.free}</span>
          <LegalLinks />
        </footer>
      </main>
      <HomeMap />
    </div>
  );
}

function KeptSeatCard() {
  const { home: t } = useDictionary();
  const seat = useApp((state) => state.keptSeat);
  if (!seat) return undefined;
  const { code, others } = seat;
  const names = others.slice(0, ShownPlayers).join(", ");

  return (
    <section className="flex animate-rise items-center gap-3 rounded-2xl border border-line-strong bg-primary-soft p-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="text-title-sm">{t.keptTitle}</h2>
        <p className="text-fg-muted text-sm">
          {formatText(names ? t.keptBody : t.keptAlone, { code, names })}
          {others.length > ShownPlayers && " …"}
        </p>
      </div>
      <Button
        className="h-12! rounded-xl px-4 text-base"
        nativeButton={false}
        render={<Link params={{ code }} to="/r/$code" />}
      >
        {t.keptAction}
        <ArrowRight />
      </Button>
    </section>
  );
}

function CodeForm({ onEnter }: { onEnter: (code: string) => void }) {
  const { home: t } = useDictionary();
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const typed = useApp((state) => state.codeDraft);
  const writeCode = useApp((state) => state.writeCode);
  const code = normalizeRoomCode(typed);
  const isValid = RoomCodePattern.test(code);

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
          className="h-12! rounded-xl px-4"
          disabled={isRoomBusy || !isValid}
          type="submit"
          variant="secondary"
        >
          {t.join}
          <ArrowRight />
        </Button>
      </div>
    </form>
  );
}
