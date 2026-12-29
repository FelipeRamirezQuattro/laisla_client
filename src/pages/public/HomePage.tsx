import { useEffect, useState } from "react";
import { publicApi } from "../../api/public";
import type { Event } from "../../types";
import "./home/home.css";
import { HomeHero } from "./home/HomeHero";
import { HomeReasons } from "./home/HomeReasons";
import { HomeMenuPreview } from "./home/HomeMenuPreview";
import { HomeEvents } from "./home/HomeEvents";
import { HomeIslena } from "./home/HomeIslena";
import { HomeDinner } from "./home/HomeDinner";
import { HomeBooking } from "./home/HomeBooking";
import { HomeLocation } from "./home/HomeLocation";

export function HomePage() {
  const [publicEvents, setPublicEvents] = useState<Event[]>([]);
  const [imagesMode, setImagesMode] = useState(false);
  const [eventsStatus, setEventsStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;

    publicApi.getEvents().then(
      ({ data }) => {
        if (!active) return;
        setPublicEvents(data);
        setEventsStatus("ready");
      },
      () => {
        if (!active) return;
        setPublicEvents([]);
        setEventsStatus("error");
      },
    );

    return () => {
      active = false;
    };
  }, []);

  const calendarEvents = publicEvents
    .filter((event) => event.type !== "dinner-with-strangers")
    .slice(0, 3);
  const dinnerEvent =
    publicEvents.find((event) => event.type === "dinner-with-strangers") ?? null;

  return (
    <div className="li-home">
      <div>
        <HomeHero />
        <HomeReasons />
        <HomeMenuPreview />
        <HomeEvents events={calendarEvents} status={eventsStatus} />
        <HomeIslena />
        <HomeDinner dinnerEvent={dinnerEvent} />
        <HomeBooking />
        <HomeLocation />
      </div>
    </div>
  );
}
