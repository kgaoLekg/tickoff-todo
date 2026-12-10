import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Log in · Tickoff" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return <AuthForm key="login" mode="login" />;
}
