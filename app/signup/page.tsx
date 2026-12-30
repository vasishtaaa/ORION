import { AccessPage } from "@/components/layout/AccessPage";

export const metadata = {
  title: "Create account",
  robots: { index: false, follow: false },
};

export default function Signup() {
  return <AccessPage mode="signup" />;
}
