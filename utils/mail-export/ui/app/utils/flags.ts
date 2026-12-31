// "FR" -> "i-circle-flags-fr": a flag drawn as an SVG icon, never an emoji,
// which Windows shows as two bare letters.
export function countryFlagIcon(code: string) {
  return `i-circle-flags-${/^[a-z]{2}$/i.test(code) ? code.toLowerCase() : "xx"}`;
}
