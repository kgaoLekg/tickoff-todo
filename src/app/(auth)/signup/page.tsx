import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Sign up · Tickoff" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/");
  return <AuthForm key="signup" mode="signup" />;
}
