import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const sourceDirectory = new URL(".", import.meta.url);

describe("application route coverage", () => {
  it("renders every screen declared by the Screen union", async () => {
    const [typesSource, appSource] = await Promise.all([
      readFile(new URL("./types.ts", sourceDirectory), "utf8"),
      readFile(new URL("./main.tsx", sourceDirectory), "utf8"),
    ]);

    const screenUnion = typesSource.match(/export type Screen *= *([^;]+);/s)?.[1];
    expect(screenUnion, "Screen union must remain discoverable").toBeTruthy();

    const routes = [...screenUnion!.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    expect(routes.length).toBeGreaterThan(0);
    expect(new Set(routes).size, "Screen union must not contain duplicate routes").toBe(routes.length);

    const missingRenderers = routes.filter((route) =>
      !appSource.includes(`screen==="${route}"`) && !appSource.includes(`screen === "${route}"`),
    );

    expect(missingRenderers, "Every declared route needs an explicit screen renderer").toEqual([]);
  });
});
