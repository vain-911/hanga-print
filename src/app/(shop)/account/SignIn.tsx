"use client";
import { useRouter } from "next/navigation";
import { PhoneVerify } from "@/components/shop/PhoneVerify";
export function SignIn() {
  const router = useRouter();
  return <PhoneVerify cta="Send code" onVerified={() => router.refresh()} />;
}
