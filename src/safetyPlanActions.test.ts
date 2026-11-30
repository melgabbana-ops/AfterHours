import { describe, expect, it } from "vitest";
import { getSafetyPlanClearConfirmation } from "./safetyPlanActions";

describe("safety plan clear confirmation", () => {
  it("provides a clear Dutch confirmation", () => {
    expect(getSafetyPlanClearConfirmation("nl")).toBe(
      "Weet je zeker dat je de lokale veiligheidsafspraken van dit profiel wilt wissen? Dit kan niet ongedaan worden gemaakt.",
    );
  });

  it("provides a clear English confirmation", () => {
    expect(getSafetyPlanClearConfirmation("en")).toBe(
      "Are you sure you want to delete this profile's local safety agreements? This cannot be undone.",
    );
  });
});
