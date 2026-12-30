import { createFileRoute } from "@tanstack/react-router";
import { HomeScreen } from "~/modules/rooms/client/screens/HomeScreen";

export const Route = createFileRoute("/")({ component: HomeScreen });
