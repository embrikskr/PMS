/**
 * Google-innlogging vises bare når den faktisk er koblet til i Supabase
 * (Authentication → Providers → Google) og NEXT_PUBLIC_GOOGLE_LOGIN=on er satt.
 */
export const googleLoginEnabled = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "on";
