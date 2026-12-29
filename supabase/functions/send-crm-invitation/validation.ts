export type InvitationForValidation = {
  status: string;
  expires_at: string;
};

export function normalizeInvitationEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isInvitationUsable(invitation: InvitationForValidation, now = Date.now()): boolean {
  const expiresAt = Date.parse(invitation.expires_at);
  return invitation.status === "pending" && Number.isFinite(expiresAt) && expiresAt > now;
}