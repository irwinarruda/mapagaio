import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { ErrorNote } from "~/client/shared/components/ErrorNote";
import { LegalLinks } from "~/client/shared/components/LegalLinks";
import { HomeLogo } from "~/client/shared/components/Logo";
import { PrefsMenu } from "~/client/shared/components/PrefsMenu";
import { Spinner } from "~/client/shared/components/Spinner";
import { Button } from "~/client/shared/components/ui/button";
import { Input } from "~/client/shared/components/ui/input";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { RoomTask } from "~/modules/rooms/client/app/entities/RoomTask";
import { labelPlayer } from "~/modules/rooms/client/app/utils/players";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import { ProfileFields } from "~/modules/rooms/client/components/ProfileFields";
import { isSameName } from "~/modules/rooms/domain/profile";
import { MaxPasswordLength } from "~/modules/rooms/domain/room-settings";

const ShownPlayers = 6;
const ShownSeats = 8;

export function JoinForm({ code }: { code: string }) {
  const { join: t, errors } = useDictionary();
  const preview = useApp((state) => state.roomPreview);
  const joinRoom = useApp((state) => state.joinRoom);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const task = useApp((state) => state.runningTask);
  const roomError = useApp((state) => state.roomError);
  const name = useApp((state) => state.nameDraft);
  const password = useApp((state) => state.passwordDraft);
  const writePassword = useApp((state) => state.writePassword);
  const players = preview?.players ?? [];
  const emptySeats = players.filter(({ isOnline }) => !isOnline);
  const isEntering = task?.kind === RoomTask.Join;
  const isJoining = isEntering && task.target === undefined;
  const joiningSeat = isEntering ? task.target : undefined;
  const isBack = emptySeats.some((seat) => isSameName(seat.name, name));

  return (
    <div className="flex min-h-dvh flex-col px-5 pt-safe pb-safe">
      <header className="flex items-center justify-between">
        <HomeLogo />
        <PrefsMenu />
      </header>
      <main className="mx-auto grid w-full max-w-md flex-1 place-items-center">
        <form
          className="flex w-full animate-rise flex-col gap-5 rounded-2xl border border-line bg-surface p-6 shadow-lg"
          onSubmit={(event) => {
            event.preventDefault();
            void joinRoom(code);
          }}
        >
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="text-title">{t.title}</h1>
              <span className="font-mono text-fg-muted tracking-widest">
                {code}
              </span>
            </div>
            <p className="text-fg-muted text-sm">
              {formatText(t.inside, {
                names: players
                  .slice(0, ShownPlayers)
                  .map(labelPlayer)
                  .join(", "),
              })}
              {players.length > ShownPlayers && " …"}
            </p>
            {preview?.isPlaying && (
              <p className="text-sm text-warning">{t.playing}</p>
            )}
          </div>
          <ProfileFields hasFocus />
          {preview?.asksPassword && (
            <div className="flex flex-col gap-1.5">
              <label
                className="flex items-center gap-1.5 text-fg-muted text-sm"
                htmlFor="room-password"
              >
                <Lock className="size-3.5" />
                {t.password}
              </label>
              <Input
                autoCapitalize="none"
                autoComplete="off"
                className="h-12! rounded-xl px-3.5 text-base!"
                id="room-password"
                maxLength={MaxPasswordLength}
                onChange={(event) => writePassword(event.target.value)}
                placeholder={t.passwordHint}
                spellCheck={false}
                value={password}
              />
            </div>
          )}
          {isBack && (
            <p className="text-sm text-success" role="status">
              {t.back}
            </p>
          )}
          <Button
            aria-busy={isJoining}
            className="h-13! rounded-xl text-base"
            disabled={isRoomBusy}
            type="submit"
          >
            {isJoining && <Spinner className="size-5!" />}
            {isBack ? t.actionBack : t.action}
          </Button>
          <ErrorNote code={roomError} messages={errors} />
          {emptySeats.length > 0 && (
            <section className="flex flex-col gap-2 border-line border-t pt-4">
              <h2 className="font-normal font-sans text-fg-muted text-sm">
                {t.empty}
              </h2>
              <div className="flex flex-wrap gap-2">
                {emptySeats.slice(0, ShownSeats).map((seat) => (
                  <Button
                    aria-busy={joiningSeat === seat.name}
                    className="h-11! max-w-full rounded-xl px-3"
                    disabled={isRoomBusy}
                    key={seat.name}
                    onClick={() => void joinRoom(code, seat)}
                    variant="secondary"
                  >
                    {joiningSeat === seat.name ? (
                      <Spinner className="size-6.25!" />
                    ) : (
                      <Avatar className="text-xl" emoji={seat.emoji} />
                    )}
                    <span className="truncate">{seat.name}</span>
                  </Button>
                ))}
              </div>
            </section>
          )}
          <Link
            className="self-center rounded-md px-2 py-1 text-fg-muted text-sm hover:text-fg hover:underline"
            to="/"
          >
            {t.missingAction}
          </Link>
        </form>
      </main>
      <footer className="mx-auto flex w-full max-w-md justify-center pt-4 text-fg-muted text-sm">
        <LegalLinks />
      </footer>
    </div>
  );
}
