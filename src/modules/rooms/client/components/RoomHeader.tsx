import { Link, useNavigate } from "@tanstack/react-router";
import { House, LogOut } from "lucide-react";
import { HomeLogo } from "~/client/shared/components/Logo";
import { PrefsMenu } from "~/client/shared/components/PrefsMenu";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";

export function RoomHeader({ isSolo }: { isSolo: boolean }) {
  const { lobby: t } = useDictionary();
  const navigate = useNavigate();
  const leaveRoom = useApp((state) => state.leaveRoom);

  return (
    <header className="flex items-center justify-between px-5 pt-safe pb-2 lg:px-8">
      <HomeLogo hasButtonsBeside />
      <div className="flex items-center gap-1">
        <PrefsMenu />
        {isSolo ? (
          <Button nativeButton={false} render={<Link to="/" />} variant="ghost">
            <House />
            {t.home}
          </Button>
        ) : (
          <Button
            onClick={() => void leaveRoom().then(() => navigate({ to: "/" }))}
            variant="ghost"
          >
            <LogOut />
            {t.leave}
          </Button>
        )}
      </div>
    </header>
  );
}
