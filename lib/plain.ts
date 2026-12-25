// Soru metnindeki LaTeX'i liste görünümü için sade metne çevirir (tam görünüm tahtada).
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "n": "ⁿ", "-": "⁻", "+": "⁺" };
export function plainMath(s: string) {
  let t = s;
  for (let i = 0; i < 3; i++) t = t.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)").replace(/\\sqrt\{([^{}]*)\}/g, "√($1)");
  t = t.replace(/\^\{([^{}]*)\}|\^(\w)/g, (_m, a, b) => { const v = a ?? b; return [...v].every((c: string) => SUP[c]) ? [...v].map((c: string) => SUP[c]).join("") : `^${v}`; })
    .replace(/_\{([^{}]*)\}/g, "_$1")
    .replace(/\\(cdot|times)/g, (_m, k) => (k === "cdot" ? "·" : "×")).replace(/\\div/g, "÷").replace(/\\pi/g, "π").replace(/\\(leq|le)\b/g, "≤").replace(/\\(geq|ge)\b/g, "≥").replace(/\\neq/g, "≠")
    .replace(/\\(left|right|displaystyle|,|;|!|quad)/g, " ").replace(/\\text\{([^{}]*)\}/g, "$1").replace(/\\([a-zA-Z]+)/g, "$1")
    .replace(/[{}$]/g, "").replace(/\(([\w.²³√]+)\)\/\(([\w.²³√]+)\)/g, "$1/$2").replace(/\s+/g, " ").trim();
  return t;
}
