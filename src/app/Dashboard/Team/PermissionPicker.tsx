import { groupPermissions, permissionLabel } from "../../../lib/teamAccess";
import styles from "./Team.module.scss";

interface Props {
  available: readonly string[];
  locked?: readonly string[];
  selected: ReadonlySet<string>;
  onToggle: (key: string) => void;
}

const PermissionPicker = ({ available, locked = [], selected, onToggle }: Props) => {
  const groups = groupPermissions(available);

  return (
    <div className={styles.pickerGroups}>
      {groups.map((group) => (
        <fieldset key={group.category} className={styles.pickerGroup}>
          <legend>{group.category}</legend>
          {group.permissions.map((permission) => (
            <label key={permission.key} className={styles.checkRow}>
              <input type="checkbox" checked={selected.has(permission.key)} onChange={() => onToggle(permission.key)} />
              <span>{permission.label}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {locked.length > 0 && (
        <div className={styles.lockedBox}>
          <p>Included, but you can't change these because you don't hold them:</p>
          <div className={styles.chipRow}>
            {locked.map((key) => (
              <span key={key} className={styles.chip}>{permissionLabel(key)}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PermissionPicker;
