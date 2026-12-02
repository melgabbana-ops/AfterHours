import React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { DIRECTOR_SCENE_LIMITS, getDirectorSceneDraftMetrics } from "./directorSceneDraft";
import {
  addDirectorSceneStepLine,
  getDirectorSceneStepLines,
  moveDirectorSceneStepLine,
  removeDirectorSceneStepLine,
  updateDirectorSceneStepLine,
} from "./directorSceneSteps";

type DirectorSceneStepsEditorProps = {
  value: string;
  onChange: (value: string) => void;
  language: "nl" | "en";
};

export default function DirectorSceneStepsEditor({
  value,
  onChange,
  language,
}: DirectorSceneStepsEditorProps) {
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const lines = getDirectorSceneStepLines(value);
  const textareaRefs = React.useRef<Array<HTMLTextAreaElement | null>>([]);
  const pendingFocusIndex = React.useRef<number | null>(null);
  const [announcement, setAnnouncement] = React.useState("");

  React.useEffect(() => {
    const index = pendingFocusIndex.current;
    if (index === null) return;
    textareaRefs.current[index]?.focus();
    pendingFocusIndex.current = null;
  }, [value]);
  const stepCount = getDirectorSceneDraftMetrics({ title: "", description: "", stepsText: value }).stepCount;
  const canAdd = Boolean(lines[lines.length - 1]?.trim())
    && stepCount < DIRECTOR_SCENE_LIMITS.steps
    && value.length < DIRECTOR_SCENE_LIMITS.stepsText;

  return (
    <section className="cw-scene-steps-editor" role="group" aria-labelledby="director-scene-steps-heading">
      <div className="cw-scene-steps-editor__header">
        <div>
          <h3 id="director-scene-steps-heading">{t("Scènefases", "Scene steps")}</h3>
          <p>{t("Bewerk iedere fase afzonderlijk. Verplaats fases om de volgorde te bepalen.", "Edit each step individually. Move steps to set their order.")}</p>
        </div>
        <button
          type="button"
          className="cw-scene-steps-add"
          onClick={() => { pendingFocusIndex.current = lines.length; setAnnouncement(t(`Nieuwe fase toegevoegd. Totaal: ${stepCount + 1}.`, `New step added. Total: ${stepCount + 1}.`)); onChange(addDirectorSceneStepLine(value)); }}
          disabled={!canAdd}
          aria-label={t("Fase toevoegen", "Add step")}
        >
          <Plus size={16} aria-hidden="true" />
          <span>{t("Fase toevoegen", "Add step")}</span>
        </button>
      </div>

      <p className="cw-scene-step-sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
      <ol className="cw-scene-steps-list" aria-label={t("Bewerkbare scènefases", "Editable scene steps")}>
        {lines.map((line, index) => {
          const availableCharacters = Math.max(0, DIRECTOR_SCENE_LIMITS.stepsText - value.length);
          const inputLimit = line.length + availableCharacters;
          return (
            <li className="cw-scene-step-row" key={index}>
              <span className="cw-scene-step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <label className="cw-scene-step-input">
                <span className="cw-scene-step-sr-only">{t("Fase " + (index + 1), "Step " + (index + 1))}</span>
                <textarea
                  rows={2}
                  ref={(element) => { textareaRefs.current[index] = element; }}
                  value={line}
                  maxLength={Math.max(line.length, inputLimit)}
                  aria-describedby="director-scene-step-count"
                  onChange={(event) => onChange(updateDirectorSceneStepLine(value, index, event.target.value))}
                />
              </label>
              <div className="cw-scene-step-actions">
                <button
                  type="button"
                  onClick={() => { pendingFocusIndex.current = index - 1; setAnnouncement(t("Fase " + (index + 1) + " één positie omhoog verplaatst.", "Step " + (index + 1) + " moved up one position.")); onChange(moveDirectorSceneStepLine(value, index, -1)); }}
                  disabled={index === 0}
                  aria-label={t("Fase " + (index + 1) + " omhoog", "Move step " + (index + 1) + " up")}
                >
                  <ArrowUp size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => { pendingFocusIndex.current = index + 1; setAnnouncement(t("Fase " + (index + 1) + " één positie omlaag verplaatst.", "Step " + (index + 1) + " moved down one position.")); onChange(moveDirectorSceneStepLine(value, index, 1)); }}
                  disabled={index === lines.length - 1}
                  aria-label={t("Fase " + (index + 1) + " omlaag", "Move step " + (index + 1) + " down")}
                >
                  <ArrowDown size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="cw-scene-step-remove"
                  onClick={() => { pendingFocusIndex.current = Math.min(index, Math.max(0, lines.length - 2)); setAnnouncement(t("Fase " + (index + 1) + " verwijderd.", "Step " + (index + 1) + " removed.")); onChange(removeDirectorSceneStepLine(value, index)); }}
                  disabled={lines.length === 1 && !line.trim()}
                  aria-label={t("Fase " + (index + 1) + " verwijderen", "Remove step " + (index + 1))}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
