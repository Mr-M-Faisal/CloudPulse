export const modes = { dark: "Midnight", light: "Light", amoled: "AMOLED", system: "System" };
export const accents = {
  mint: ["Mint Green", "#5EEAD4"],
  blue: ["Electric Blue", "#3B82F6"],
  purple: ["Royal Purple", "#8B5CF6"],
  emerald: ["Emerald Green", "#10B981"],
  orange: ["Sunset Orange", "#F97316"],
  rose: ["Rose Pink", "#F43F5E"],
  cyan: ["Cyan", "#06B6D4"],
};
export const initial = { theme: "dark", accent: "mint" };
export const storageKey = "cloudpulse-appearance";

export function appearance(value) {
  return {
    theme: Object.keys(modes).includes(value?.theme) ? value.theme : initial.theme,
    accent: Object.keys(accents).includes(value?.accent) ? value.accent : initial.accent,
  };
}

// Only constant allowlists enter the HTML. Keep static public pages cacheable.
export const beforePaint = `(()=>{try{
  const root=document.documentElement;
  let saved;
  try{saved=JSON.parse(localStorage.getItem("${storageKey}"))}catch{}
  if(!saved){
    const [theme,accent]=(document.cookie.split("; ").find(c=>c.startsWith("cp_look="))?.slice(8)||"").split(".");
    saved={theme,accent};
  }
  if(${JSON.stringify(Object.keys(modes))}.includes(saved?.theme))root.dataset.theme=saved.theme;
  if(${JSON.stringify(Object.keys(accents))}.includes(saved?.accent))root.dataset.accent=saved.accent;
}catch{}})()`;

export function applyAppearance(value) {
  const next = appearance(value);
  Object.assign(document.documentElement.dataset, next);
  return next;
}

export function remember(value, userId) {
  const next = applyAppearance(value);
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    /* session only */
  }
  try {
    document.cookie =
      "cp_look=" +
      next.theme +
      "." +
      next.accent +
      "; Path=/; SameSite=Lax; Max-Age=31536000" +
      (location.protocol === "https:" ? "; Secure" : "");
  } catch {
    /* session only */
  }
  if (userId) {
    for (const [name, option] of Object.entries(next)) {
      try {
        document.cookie =
          "cp_" +
          name +
          "_" +
          userId +
          "=" +
          option +
          "; Path=/; SameSite=Lax; Max-Age=31536000" +
          (location.protocol === "https:" ? "; Secure" : "");
      } catch {
        /* Storage can be disabled independently of cookies. */
      }
    }
  }
}
