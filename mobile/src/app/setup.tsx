/**
 * The old local profile setup ("Set up your profile": name and district).
 * Sign-in now goes Welcome → Log in / Sign up / Google → onboarding (Kindl's
 * intro, then Pick your home spot in app/onboarding/), which asks for the
 * same things. Kept as a redirect so old links and the root layout's
 * `setup` entry still resolve; remove both together.
 */
import { Redirect } from 'expo-router';

export default function SetupScreen() {
  return <Redirect href="/welcome" />;
}
