import sellerHarvestPortrait from "@/assets/photos/seller-harvest-portrait.webp";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata = {
  title: "Create account | Multi-Driver Transport",
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Join as a Driver, Seller, Buyer or Pit-Stop Provider."
      photo={sellerHarvestPortrait}
    >
      <RegisterForm />
    </AuthShell>
  );
}
