"use client";
import { GoogleOAuthProvider } from '@react-oauth/google';

export default function GoogleProvider({ children }) {
  return (
    <GoogleOAuthProvider clientId="136157174344-djsnd6g67ikv02t30f62dpg75koffhbc.apps.googleusercontent.com">
      {children}
    </GoogleOAuthProvider>
  );
}
