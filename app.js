"use strict";

document.querySelectorAll("[data-tabs]").forEach((group) => {
  const tabList = group.querySelector("[data-tablist]");
  const tabs = [...tabList.querySelectorAll("[data-tab]")];
  const panels = tabs.map((tab) => group.querySelector(`[data-panel="${tab.dataset.tab}"]`));
  tabList.setAttribute("role", "tablist");

  function selectTab(index, moveFocus = false) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute("aria-selected", String(selected));
      panels[position].hidden = !selected;
    });
    if (moveFocus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    tab.addEventListener("click", () => selectTab(index));
    tab.addEventListener("keydown", (event) => {
      let destination;
      switch (event.key) {
        case "ArrowRight": destination = (index + 1) % tabs.length; break;
        case "ArrowLeft": destination = (index + tabs.length - 1) % tabs.length; break;
        case "Home": destination = 0; break;
        case "End": destination = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectTab(destination, true);
    });
  });
  selectTab(0);
});

const distanceInput = document.querySelector("#cross-width");
const distanceOutput = document.querySelector("#width-value");
const radios = [...document.querySelectorAll('input[name="scenario"]')];
const scene = document.querySelector("#road-scene");
const pedestrian = document.querySelector("#person");
const phaseLabel = document.querySelector("#phase-label");
const clock = document.querySelector("#clock");
const fixedBar = document.querySelector("#fixed-bar");
const selectedBar = document.querySelector("#selected-bar");
const fixedValue = document.querySelector("#fixed-value");
const selectedValue = document.querySelector("#selected-value");
const selectedLabel = document.querySelector("#selected-label");
const result = document.querySelector("#scenario-result");
const runStatus = document.querySelector("#run-status");
const runButton = document.querySelector("#run");
const runLabel = document.querySelector("#run-label");
const resetButton = document.querySelector("#reset");

const referenceSpeed = 120;
const slowSpeed = 65;
const fallbackSpeed = 60;
const startMargin = 3;
const millisecondsPerSecond = 310;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let animationFrame = null;

function crossingTime(distance, centimetersPerSecond) {
  return Math.ceil((distance * 100) / centimetersPerSecond) + startMargin;
}

function readScenario() {
  const distance = Number(distanceInput.value);
  const scenario = radios.find((radio) => radio.checked).value;
  const fallback = scenario === "falla";
  const reference = crossingTime(distance, referenceSpeed);
  const required = crossingTime(distance, scenario === "habitual" ? referenceSpeed : slowSpeed);
  const applied = fallback ? crossingTime(distance, fallbackSpeed) : Math.max(reference, required);
  return { distance, reference, required, applied, fallback };
}

function showFrame(phase, label, elapsed, progress) {
  scene.dataset.phase = phase;
  phaseLabel.textContent = label;
  clock.textContent = `${Math.floor(elapsed)} s`;
  const position = reducedMotion.matches && progress < 1 ? 0 : progress;
  pedestrian.style.setProperty("--person-y", `${86 - (72 * position)}%`);
}

function resetPlayback() {
  if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
  animationFrame = null;
  runLabel.textContent = "Simular";
  runStatus.textContent = "";
  showFrame("ready", "Listo para simular", 0, 0);
}

function updateScenario() {
  resetPlayback();
  const { distance, reference, required, applied, fallback } = readScenario();
  distanceOutput.value = `${distance} m`;
  distanceInput.setAttribute("aria-valuetext", `${distance} metros`);
  fixedValue.textContent = `${reference} s`;
  selectedValue.textContent = `${applied} s`;
  selectedLabel.textContent = fallback ? "Plan de respaldo" : "Despeje adaptativo";
  fixedBar.style.setProperty("--amount", `${(reference / applied) * 100}%`);
  selectedBar.style.setProperty("--amount", "100%");
  if (fallback) {
    result.textContent = `El sensor deja de aportar datos. El controlador usa el plan de respaldo ilustrativo de ${applied} s.`;
  } else if (required > reference) {
    result.textContent = `La referencia queda ${required - reference} s corta. La simulación extiende el intervalo para cubrir el cruce.`;
  } else {
    result.textContent = `Los ${reference} s de referencia cubren el cruce en este escenario. La extensión permanece inactiva.`;
  }
}

function playScenario() {
  resetPlayback();
  const { reference, required, applied, fallback } = readScenario();
  const start = performance.now();
  runLabel.textContent = "Repetir";
  runStatus.textContent = "Simulación iniciada.";

  function frame(now) {
    const elapsed = Math.min(applied, Math.max(0, (now - start) / millisecondsPerSecond));
    const progress = Math.min(1, Math.max(0, (elapsed - startMargin) / (required - startMargin)));
    if (elapsed >= applied) {
      showFrame("done", "Despeje completado", applied, 1);
      runStatus.textContent = `Simulación terminada. Despeje completado dentro de un intervalo de ${applied} segundos.`;
      animationFrame = null;
      return;
    }
    if (fallback) {
      showFrame("respaldo", "Plan de respaldo activo", elapsed, progress);
    } else if (elapsed >= reference) {
      showFrame("extension", "Extensión en curso", elapsed, progress);
    } else {
      showFrame("cruce", "Cruce en curso", elapsed, progress);
    }
    animationFrame = window.requestAnimationFrame(frame);
  }

  animationFrame = window.requestAnimationFrame(frame);
}

radios.forEach((radio) => radio.addEventListener("change", updateScenario));
distanceInput.addEventListener("input", updateScenario);
runButton.addEventListener("click", playScenario);
resetButton.addEventListener("click", () => {
  distanceInput.value = "9";
  radios.find((radio) => radio.value === "pausado").checked = true;
  updateScenario();
  runStatus.textContent = "Simulador reiniciado.";
});
updateScenario();
