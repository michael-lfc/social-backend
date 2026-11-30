// What the owner can see about themselves
export const selfUserSelect = {
  id: true,
  email: true,
  username: true,
  firstName: true,
  lastName: true,
  bio: true,
  avatarUrl: true,
  createdAt: true,
};

// What everyone else can see (no email)
export const publicUserSelect = {
  id: true,
  username: true,
  firstName: true,
  lastName: true,
  bio: true,
  avatarUrl: true,
  createdAt: true,
};