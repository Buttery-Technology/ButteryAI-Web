import { useId, useRef, useState } from "react";
import { filterCountries } from "../../../lib/profileForm";
import { COUNTRIES } from "../../../lib/countries";
import { useClickAway } from "../Team/useClickAway";
import team from "../Team/Team.module.scss";
import styles from "./Account.module.scss";

interface Props {
  id: string;
  value: string;
  onChange: (country: string) => void;
  disabled?: boolean;
}

const CountrySelect = ({ id, value, onChange, disabled }: Props) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listID = useId();
  const options = filterCountries(COUNTRIES, query);

  useClickAway(rootRef, open, () => setOpen(false));

  const choose = (country: string) => {
    onChange(country);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={rootRef} className={styles.countryField}>
      <button
        id={id}
        type="button"
        className={styles.countryButton}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listID : undefined}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={value ? undefined : styles.placeholder}>{value || "Select your country"}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className={styles.countryPopover}>
          <input
            className={team.search}
            type="search"
            placeholder="Search countries..."
            aria-label="Search countries"
            value={query}
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
          />
          <div id={listID} className={styles.countryList} role="listbox" aria-label="Countries">
            {options.map((country) => (
              <button
                key={country}
                type="button"
                role="option"
                aria-selected={country === value}
                className={`${styles.countryOption} ${country === value ? styles.countryOptionActive : ""}`}
                onClick={() => choose(country)}
              >
                {country}
              </button>
            ))}
            {options.length === 0 && <p className={team.hint}>No matching countries.</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export default CountrySelect;
