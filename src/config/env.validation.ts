const REQUIRED_STRINGS = [
  'DATABASE_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

export function validateEnv(config: Record<string, unknown>) {
  for (const key of REQUIRED_STRINGS) {
    const value = config[key];
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`Missing or invalid environment variable: ${key}`);
    }
  }

  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    if ((config[key] as string).length < 32) {
      throw new Error(`${key} must be at least 32 characters long`);
    }
  }

  if (config['JWT_ACCESS_SECRET'] === config['JWT_REFRESH_SECRET']) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(config['DATABASE_URL'] as string);
  } catch {
    throw new Error('DATABASE_URL must be a valid URL');
  }

  if (
    parsedUrl.protocol !== 'postgresql:' &&
    parsedUrl.protocol !== 'postgres:'
  ) {
    throw new Error('DATABASE_URL must use the PostgreSQL protocol');
  }

  return config;
}