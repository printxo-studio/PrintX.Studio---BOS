import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { authenticateGoogleColleague } from '@/lib/auth';
import { createSessionToken, COOKIE_NAME } from '@/lib/session';

export const dynamic = 'force-dynamic';

const OAUTH_STATE_COOKIE = 'layers3d_google_oauth_state';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = `${url.protocol}//${url.host}`;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (oauthError) {
    return NextResponse.redirect(`${origin}/login?error=oauth_cancelled`);
  }

  const cookieStore = cookies();
  const savedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${origin}/login?error=invalid_state`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${origin}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/login?error=google_not_configured`);
  }

  try {
    // 1. Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=token_exchange_failed`);
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      return NextResponse.redirect(`${origin}/login?error=token_missing`);
    }

    // 2. Fetch verified user profile
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=profile_fetch_failed`);
    }

    const profile = await userRes.json();
    if (!profile.email || profile.email_verified === false) {
      return NextResponse.redirect(`${origin}/login?error=unverified_email`);
    }

    // 3. Verify against dedicated ColleagueAccess DB
    const principal = await authenticateGoogleColleague({
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    });

    if (!principal) {
      return NextResponse.redirect(
        `${origin}/login?error=access_denied&email=${encodeURIComponent(profile.email)}`
      );
    }

    // 4. Issue BOS session cookie
    const token = await createSessionToken(
      {
        userId: principal.id,
        email: principal.email,
        name: principal.name,
        role: principal.role,
        allowedModules: principal.allowedModules,
        canEdit: principal.canEdit,
        canDelete: principal.canDelete,
        canViewFinancials: principal.canViewFinancials,
        authProvider: 'GOOGLE',
      },
      14
    );

    const response = NextResponse.redirect(`${origin}/`);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    const forwardedProto = request.headers.get('x-forwarded-proto') || '';
    const isHttps =
      forwardedProto.split(',')[0].trim() === 'https' ||
      request.url.startsWith('https://');

    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 14 * 24 * 60 * 60,
    });

    return response;
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }
}
