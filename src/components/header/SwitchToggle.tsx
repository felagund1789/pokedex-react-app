import "./SwitchToggle.css";

type SwitchToggleProps = {
  label: string;
  accessibleLabel: string;
  checked: boolean;
  onClick: () => void;
};

const SwitchToggle = ({ label, accessibleLabel, checked, onClick }: SwitchToggleProps) => (
  <button
    type="button"
    className="switch-toggle"
    role="switch"
    aria-label={accessibleLabel}
    aria-checked={checked}
    onClick={onClick}
  >
    <span>{label}</span>
    <span className="switch-toggle__options" aria-hidden="true">
      <span className={!checked ? "selected" : undefined}>Off</span>
      <span className={checked ? "selected" : undefined}>On</span>
    </span>
  </button>
);

export default SwitchToggle;
