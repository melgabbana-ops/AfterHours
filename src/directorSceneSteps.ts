import { DIRECTOR_SCENE_LIMITS, getDirectorSceneDraftMetrics } from "./directorSceneDraft";

export function getDirectorSceneStepLines(value: string): string[] {
  return value.split(/\r\n?|\n/);
}

export function updateDirectorSceneStepLine(value: string, index: number, nextValue: string): string {
  const lines = getDirectorSceneStepLines(value);
  if (!Number.isInteger(index) || index < 0 || index >= lines.length) return value;

  const nextLines = [...lines];
  nextLines[index] = nextValue;
  const nextValueText = nextLines.join("\n");
  return nextValueText.length <= DIRECTOR_SCENE_LIMITS.stepsText ? nextValueText : value;
}

export function moveDirectorSceneStepLine(value: string, index: number, direction: -1 | 1): string {
  const lines = getDirectorSceneStepLines(value);
  const targetIndex = index + direction;
  if (!Number.isInteger(index) || index < 0 || index >= lines.length || targetIndex < 0 || targetIndex >= lines.length) {
    return value;
  }

  const nextLines = [...lines];
  [nextLines[index], nextLines[targetIndex]] = [nextLines[targetIndex], nextLines[index]];
  return nextLines.join("\n");
}

export function removeDirectorSceneStepLine(value: string, index: number): string {
  const lines = getDirectorSceneStepLines(value);
  if (!Number.isInteger(index) || index < 0 || index >= lines.length) return value;
  if (lines.length === 1) return "";

  const nextLines = [...lines];
  nextLines.splice(index, 1);
  return nextLines.join("\n");
}

export function addDirectorSceneStepLine(value: string): string {
  const lines = getDirectorSceneStepLines(value);
  // An empty final row is already available for editing; do not stack blank rows.
  if (!lines[lines.length - 1]?.trim()) return value;

  const stepCount = getDirectorSceneDraftMetrics({
    title: "",
    description: "",
    stepsText: value,
  }).stepCount;
  if (stepCount >= DIRECTOR_SCENE_LIMITS.steps || value.length >= DIRECTOR_SCENE_LIMITS.stepsText) return value;

  const nextValue = value + "\n";
  return nextValue.length <= DIRECTOR_SCENE_LIMITS.stepsText ? nextValue : value;
}
