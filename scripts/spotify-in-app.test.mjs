import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const radio = readFileSync(new URL("../src/RadioRoom.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/radio-local.css", import.meta.url), "utf8");

describe("Spotify stays inside AFTER HOURS Radio", () => {
  it("renders the supplied playlist through Spotify's embedded player", () => {
    expect(radio).toContain('className="spotify-embed-player"');
    expect(radio).toContain('open.spotify.com/embed/playlist/');
    expect(radio).toContain('loading="lazy"');
  });

  it("does not describe Spotify playback as an external redirect", () => {
    expect(radio).toContain("Spotify levert de muziekstream.");
    expect(radio).toContain("Spotify provides the music stream.");
    expect(radio).not.toContain("Spotify opent extern.");
    expect(radio).not.toContain("Spotify opens externally.");
    expect(styles).not.toContain(".spotify-open");
  });
});
