export function deriveAvatarInitial(username: string): string {
  return username.trim().charAt(0).toUpperCase();
}
