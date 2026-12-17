import React from "react";
import usePokemonStore, { Language } from "../../store";
import "./LanguageSelector.css";

const LanguageSelector = () => {
  const { language, setLanguage } = usePokemonStore();
  const languages = [
    { flagEmoji: "🇩🇪", code: "de", label: "Deutsch" },
    { flagEmoji: "🇬🇧", code: "en", label: "English" },
    { flagEmoji: "🇪🇸", code: "es", label: "Español" },
    { flagEmoji: "🇫🇷", code: "fr", label: "Français" },
    { flagEmoji: "🇮🇹", code: "it", label: "Italiano" },
    { flagEmoji: "🇯🇵", code: "ja", label: "日本語" },
    { flagEmoji: "🇰🇷", code: "ko", label: "한국어" },
  ];

  return (
    <select
      className="language-selector"
      aria-label="Language"
      value={language}
      onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
        setLanguage(event.target.value as Language)
      }
    >
      {languages.map((item) => (
        <option key={item.code} value={item.code}>
          {item.flagEmoji} {item.label}
        </option>
      ))}
    </select>
  );
};

export default LanguageSelector;
