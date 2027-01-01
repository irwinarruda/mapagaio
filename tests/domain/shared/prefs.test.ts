import { resolvePrefs } from "~/shared/contracts/http/prefs-cookie";
import { Locale, Theme } from "~/shared/domain/prefs";

test("follows the browser until the person chooses", () => {
  expect(resolvePrefs("", "pt-PT,pt;q=0.9").locale).toBe(Locale.Portuguese);
  expect(resolvePrefs("", "es-AR,es;q=0.9").locale).toBe(Locale.English);
  expect(resolvePrefs("", "").theme).toBe(Theme.System);
});

test("the address in English speaks English to whoever has chosen nothing", () => {
  expect(resolvePrefs("", "pt-BR", "/en").locale).toBe(Locale.English);
  expect(resolvePrefs("", "", "/").locale).toBe(Locale.Portuguese);
  const saved = encodeURIComponent('{"locale":"pt-BR","theme":"dark"}');
  expect(resolvePrefs(`mapagaio-prefs=${saved}`, "", "/en").locale).toBe(
    Locale.Portuguese,
  );
});

test("the saved choice wins, and a broken one is ignored", () => {
  const saved = encodeURIComponent('{"locale":"en","theme":"dark"}');
  expect(resolvePrefs(`mapagaio-prefs=${saved}`, "pt-BR")).toEqual({
    locale: Locale.English,
    theme: Theme.Dark,
  });
  const beside = `other=50%; mapagaio-prefs=${saved}; last=%E0%A4%A`;
  expect(resolvePrefs(beside, "pt-BR").theme).toBe(Theme.Dark);
  expect(resolvePrefs("mapagaio-prefs=%7Bnope", "pt-BR").locale).toBe(
    Locale.Portuguese,
  );
});
