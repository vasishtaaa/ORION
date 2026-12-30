import { AccessPage } from "@/components/layout/AccessPage";

export const metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function Login() {
  return <AccessPage mode="login" />;
}
