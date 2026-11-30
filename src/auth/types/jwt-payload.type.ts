export type JwtPayload = {
  sub: string;
  email: string;
  username: string;
};

export type RefreshJwtPayload = JwtPayload & {
  refreshToken: string;
};