import { Link, useMatch } from "react-router-dom";
import { invitationBannerText } from "../../../lib/teamInvites";
import { useTeamInvitations } from "./TeamInvitationsContext";
import styles from "./TeamInvitationsBanner.module.scss";

const TeamInvitationsBanner = () => {
  const { state, invitations } = useTeamInvitations();
  const onTeamPage = useMatch("/dashboard/team");
  if (state !== "loaded" || invitations.length === 0 || onTeamPage) return null;

  return (
    <div role="status" className={styles.banner}>
      <span>{invitationBannerText(invitations.length)}</span>
      <Link to="/dashboard/team" className={styles.link}>
        Review
      </Link>
    </div>
  );
};

export default TeamInvitationsBanner;
