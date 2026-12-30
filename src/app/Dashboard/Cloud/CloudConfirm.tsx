import { useState } from "react";
import team from "../Team/Team.module.scss";

interface Props {
  label: string;
  action: string;
  message: string;
  danger?: boolean;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
}

const CloudConfirm = ({ label, action, message, danger, disabled, onConfirm }: Props) => {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button type="button" className={danger ? team.dangerButton : team.smallButton} disabled={disabled} onClick={() => setArmed(true)}>
        {label}
      </button>
    );
  }

  return (
    <div role="group" aria-label={`${action}?`} className={team.warning}>
      <p>
        <strong>{action}?</strong> {message}
      </p>
      <div className={team.formActions}>
        <button
          type="button"
          className={danger ? team.dangerButton : team.primaryButton}
          disabled={disabled}
          onClick={() => {
            setArmed(false);
            void onConfirm();
          }}
        >
          {action}
        </button>
        <button type="button" className={team.ghostButton} onClick={() => setArmed(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default CloudConfirm;
